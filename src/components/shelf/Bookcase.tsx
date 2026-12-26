"use client";

import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DemoNote } from "@/components/home/ShopFloor";
import { matchesQuery, SearchBox } from "@/components/SearchBox";
import { HeldZine } from "@/components/shelf/HeldZine";
import { EmptyBay, ShelfBay } from "@/components/shelf/ShelfBay";
import { countGenres, genresOf, isGenre, SHELF_GENRES, type GenreId } from "@/lib/genre";
import { ARRANGEMENTS, arrangeShelf, emptyBays, isBook, onShelf, type Arrangement } from "@/lib/shelf";
import { useZineStore } from "@/lib/store";
import type { CatalogItem } from "@/types/zine";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Jumlah kolom lemari per lebar layar, dan kelas yang menampilkan bilik kosongnya. */
const COLUMNS = [
  { columns: 1, minRows: 1, show: "block", hide: "hidden" },
  { columns: 2, minRows: 2, show: "sm:block", hide: "sm:hidden" },
  { columns: 3, minRows: 2, show: "lg:block", hide: "lg:hidden" },
  { columns: 4, minRows: 2, show: "xl:block", hide: "xl:hidden" },
];

/** Lemari disambung sebanyak ini tiap kali ujungnya hampir terlihat. Habis dibagi 1 sampai 4 kolom. */
const BATCH = 24;

/** Zine terbang ke bilik barunya setiap kali rak disusun ulang. */
function useReshelving(root: React.RefObject<HTMLElement | null>, bays: unknown) {
  const before = useRef<Map<string, { x: number; y: number }> | null>(null);

  const measure = useCallback(() => {
    const spots = new Map<string, { x: number; y: number }>();
    const origin = root.current?.getBoundingClientRect();
    if (!origin) return spots;
    root.current?.querySelectorAll<HTMLElement>("[data-zine]").forEach((el) => {
      const box = el.getBoundingClientRect();
      spots.set(el.dataset.zine ?? "", { x: box.left - origin.left, y: box.bottom - origin.top });
    });
    return spots;
  }, [root]);

  useLayoutEffect(() => {
    const old = before.current;
    before.current = null;
    if (!old || calm()) return;
    const now = measure();
    const top = -(root.current?.getBoundingClientRect().top ?? 0);
    const onScreen = (y: number) => y > top - 100 && y < top + window.innerHeight + 400;
    let i = 0;
    root.current?.querySelectorAll<HTMLElement>("[data-zine]").forEach((el) => {
      const id = el.dataset.zine ?? "";
      const to = now.get(id);
      const from = old.get(id);
      if (!to) return;
      const dx = from ? from.x - to.x : 0;
      // Yang baru muncul turun dari papan di atasnya.
      const dy = from ? from.y - to.y : -48;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      if (!onScreen(to.y)) return;
      el.animate(
        [
          { transform: `translate3d(${dx}px, ${dy}px, 0px)` },
          { transform: `translate3d(${dx * 0.45}px, ${dy * 0.45 - 26}px, 0px)`, offset: 0.4 },
          { transform: "translate3d(0px, 0px, 0px)" },
        ],
        { duration: 720, delay: Math.min(i++, 12) * 28, easing: "cubic-bezier(0.3, 0.7, 0.15, 1)", fill: "backwards" }
      );
    });
  }, [bays, measure, root]);

  return useCallback(() => {
    before.current = measure();
  }, [measure]);
}

/** Alamat sekarang dengan beberapa nilai diganti; null menghapusnya. */
function urlWith(changes: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);
  for (const [name, value] of Object.entries(changes)) {
    if (value) params.set(name, value);
    else params.delete(name);
  }
  const query = params.toString();
  return window.location.pathname + (query && `?${query}`);
}

const inUrl = (name: string) => new URLSearchParams(window.location.search).get(name);

type Content = "zine" | "buku";

const CONTENTS: Array<{ id: Content | null; label: string }> = [
  { id: null, label: "Semua" },
  { id: "zine", label: "Zine" },
  { id: "buku", label: "Buku" },
];

/** Saringan ikut tercatat di alamat, jadi bisa dibagikan dan bertahan saat kembali dari halaman karya. */
function useFilters() {
  const [genre, setGenre] = useState<GenreId | null>(null);
  const [content, setContent] = useState<Content | null>(null);

  useEffect(() => {
    const sync = () => {
      const asked = inUrl("genre");
      const kind = inUrl("isi");
      setGenre(isGenre(asked) ? asked : null);
      setContent(kind === "zine" || kind === "buku" ? kind : null);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const filter = useCallback((next: { genre?: GenreId | null; content?: Content | null }) => {
    const changes: Record<string, string | null> = {};
    if (next.genre !== undefined) {
      setGenre(next.genre);
      changes.genre = next.genre;
    }
    if (next.content !== undefined) {
      setContent(next.content);
      changes.isi = next.content;
    }
    window.history.replaceState(null, "", urlWith(changes));
  }, []);

  return { genre, content, filter };
}

/** Zine yang dipegang ikut tercatat di alamat, jadi tombol kembali menaruhnya lagi. */
function useHeld() {
  const [held, setHeld] = useState<{ slug: string; closing: boolean } | null>(null);
  const pushed = useRef(false);

  useEffect(() => {
    const sync = () => {
      const slug = inUrl("ambil");
      if (!slug) pushed.current = false;
      setHeld((h) => (slug ? { slug, closing: false } : h && { ...h, closing: true }));
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const take = useCallback((item: CatalogItem) => {
    pushed.current = true;
    window.history.pushState(null, "", urlWith({ ambil: item.slug }));
    setHeld({ slug: item.slug, closing: false });
  }, []);

  const putBack = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
      return;
    }
    window.history.replaceState(null, "", urlWith({ ambil: null }));
    setHeld((h) => h && { ...h, closing: true });
  }, []);

  const gone = useCallback(() => setHeld(null), []);
  return { held, take, putBack, gone };
}

const choice =
  "tombol min-h-11 px-3.5 ring-1 ring-current/40 aria-pressed:bg-kasir aria-pressed:text-pekat aria-pressed:ring-kasir max-sm:px-3";

/** Sekat genre yang berdiri di atas lemari, seperti di toko buku. */
function GenreDividers({
  genres,
  total,
  chosen,
  onChoose,
}: {
  genres: Array<{ id: GenreId; label: string; count: number }>;
  total: number;
  chosen: GenreId | null;
  onChoose: (genre: GenreId | null) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);

  // Di layar sempit deretnya bisa digeser; sekat yang dipilih dibawa ke tengah.
  useEffect(() => {
    const box = strip.current;
    const tab = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !tab || box.scrollWidth <= box.clientWidth) return;
    box.scrollTo({
      left: tab.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2,
      behavior: calm() ? "auto" : "smooth",
    });
  }, [chosen]);

  return (
    <div ref={strip} role="group" aria-label="Genre" className="deret-sekat">
      {[{ id: null, label: "Semua genre", count: total }, ...genres].map(({ id, label, count }) => (
        <button
          key={label}
          type="button"
          aria-pressed={chosen === id}
          aria-label={`${label}, ${count}`}
          disabled={!count && chosen !== id}
          // Menekan sekat yang sedang dipilih mengembalikan semuanya.
          onClick={() => onChoose(chosen === id ? null : id)}
          className="sekat"
        >
          {label} <span className="sekat-jumlah">{count}</span>
        </button>
      ))}
    </div>
  );
}

export function ArchiveBrowser() {
  const { catalog } = useZineStore();
  const [query, setQuery] = useState("");
  const [arrangement, setArrangement] = useState<Arrangement>("kota");
  const search = useDeferredValue(query);
  const shelf = useRef<HTMLDivElement>(null);

  const { genre, content, filter } = useFilters();

  const items = useMemo(() => catalog.filter(onShelf), [catalog]);
  const pool = useMemo(
    () => items.filter((i) => (!content || isBook(i) === (content === "buku")) && matchesQuery(i, search)),
    [items, content, search]
  );
  const found = useMemo(() => (genre ? pool.filter((i) => genresOf(i).includes(genre)) : pool), [pool, genre]);
  // Sekatnya tetap di tempat; yang berubah hanya angkanya.
  const genres = useMemo(() => {
    const all = countGenres(items);
    const now = countGenres(pool);
    return SHELF_GENRES.filter((g) => all.has(g.id)).map((g) => ({ ...g, count: now.get(g.id) ?? 0 }));
  }, [items, pool]);
  const bays = useMemo(() => arrangeShelf(found, arrangement), [found, arrangement]);
  const [limit, setLimit] = useState(BATCH);
  const shown = useMemo(() => bays.slice(0, limit), [bays, limit]);
  const more = bays.length > shown.length;
  const end = useRef<HTMLDivElement>(null);
  const remember = useReshelving(shelf, bays);
  const { held, take, putBack, gone } = useHeld();
  const inHand = held && items.find((z) => z.slug === held.slug);
  const heldId = inHand ? inHand.id : null;

  // Setelah dialognya tertutup, fokus kembali ke zine yang tadi dipegang.
  const lastHeld = useRef<string | null>(null);
  useEffect(() => {
    if (heldId === null && lastHeld.current !== null) {
      shelf.current
        ?.querySelector<HTMLElement>(`[data-zine="${CSS.escape(lastHeld.current)}"] > a`)
        ?.focus({ preventScroll: true });
    }
    lastHeld.current = heldId;
  }, [heldId]);

  useEffect(() => {
    if (!more || !end.current) return;
    const seen = new IntersectionObserver(
      (entries) => entries.at(-1)?.isIntersecting && setLimit((n) => n + BATCH),
      { rootMargin: "900px" }
    );
    seen.observe(end.current);
    return () => seen.disconnect();
  }, [more, limit]);

  const gaps = COLUMNS.map((c) => emptyBays(bays.length, c.columns, c.minRows));
  // Di HP undangan menitip karya tetap ada satu.
  gaps[0] = Math.max(1, gaps[0]);

  const narrow = (next: Parameters<typeof filter>[0]) => {
    remember();
    filter(next);
    setLimit(BATCH);
  };

  const books = found.filter(isBook).length;

  return (
    <div className="pb-24">
      <div className="lebar pt-10 pb-10 lg:pt-12">
        <h1 className="judul text-5xl sm:text-7xl">Rak arsip</h1>
        <p className="mt-3 max-w-[36rem] text-lg text-tinta-2">
          Susuri punggungnya, lalu tarik satu. Zinenya gratis dibaca sampai habis, bukunya preloved
          dan dijual di lapak.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="w-full sm:w-88">
            <SearchBox
              value={query}
              onChange={(value) => {
                remember();
                setQuery(value);
                setLimit(BATCH);
              }}
              label="Cari judul, pembuat, kota, atau tag"
            />
          </div>
          <div role="group" aria-label="Isi rak" className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="mr-1 text-sm font-semibold text-tinta-2">
              Isi rak
            </span>
            {CONTENTS.map(({ id, label }) => (
              <button
                key={label}
                type="button"
                aria-pressed={content === id}
                onClick={() => content !== id && narrow({ content: id })}
                className={choice}
              >
                {label}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Susun rak menurut" className="flex flex-wrap items-center gap-2">
            <span aria-hidden="true" className="mr-1 text-sm font-semibold text-tinta-2 max-sm:w-full">
              Susun menurut
            </span>
            {ARRANGEMENTS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={arrangement === id}
                onClick={() => {
                  if (arrangement === id) return;
                  remember();
                  setArrangement(id);
                  setLimit(BATCH);
                }}
                className={choice}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p role="status" className="sr-only">
          {found.length - books} zine dan {books} buku di rak
        </p>
      </div>

      <div className="mx-auto max-w-[100rem] sm:px-6 lg:px-8">
        <GenreDividers genres={genres} total={pool.length} chosen={genre} onChoose={(id) => narrow({ genre: id })} />
        <div
          ref={shelf}
          className="lemari"
          onKeyDown={(e) => {
            const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            const links = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-zine] > a")];
            const at = links.indexOf(document.activeElement as HTMLElement);
            if (!by || at < 0) return;
            e.preventDefault();
            links[at + by]?.focus();
          }}
        >
          {found.length === 0 && (
            <div className="selalu-terang absolute top-24 left-1/2 z-10 w-[min(24rem,86%)] -translate-x-1/2 -rotate-1 bg-kertas-terang p-7 text-tinta shadow-angkat">
              <p className="judul text-4xl">Rak ini kosong.</p>
              <p className="mt-3 text-tinta-2">
                Tidak ada yang cocok. Coba {query ? "kata atau genre" : "genre"} lain.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  narrow({ genre: null, content: null });
                }}
                className="tombol tombol-tinta mt-5"
              >
                Tampilkan semua
              </button>
            </div>
          )}
          <div className="grid gap-x-(--tiang) sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((bay, i) => (
              <ShelfBay
                key={bay.key}
                bay={bay}
                order={i}
                taken={bay.zines.some((z) => z.id === heldId) ? heldId : null}
                onTake={take}
              />
            ))}
            {Array.from({ length: more ? 0 : Math.max(...gaps) }, (_, i) => (
              <EmptyBay
                key={i}
                kind={(search || !found.length) && i === 0 ? 2 : i}
                className={COLUMNS.map((c, at) => (i < gaps[at] ? c.show : c.hide)).join(" ")}
              />
            ))}
          </div>
          <div ref={end} className="kaki-lemari" />
        </div>
      </div>

      {items.some((z) => z.isDemo) && (
        <div className="lebar mt-12">
          <DemoNote className="text-tinta-2" />
        </div>
      )}

      {inHand && (
        <HeldZine key={inHand.id} item={inHand} closing={held.closing} onPutBack={putBack} onGone={gone} />
      )}
    </div>
  );
}
