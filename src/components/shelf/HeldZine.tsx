"use client";

import { ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { A_SERIES } from "@/components/ItemCover";
import { PageCanvas } from "@/components/PageCanvas";
import { CoverThumb } from "@/components/shelf/CoverThumb";
import { bookPrice, coverStyle, Spine } from "@/components/shelf/ShelfBook";
import { catalogPageSource, pageSpeech } from "@/lib/render/catalog";
import { isBook } from "@/lib/shelf";
import { ZINE_TEMPLATES } from "@/lib/templates";
import type { CatalogItem } from "@/types/zine";

/** Hanya halaman di sekitar yang terbuka yang digambar. */
const KEEP_AROUND = 2;
const WIDE = "(min-width: 64rem)";
/** Tertutup, zinenya sedikit menoleh supaya punggung dan tebalnya terlihat. */
const REST = { x: 5, y: 18 };
/** Tepi halaman yang bertumpuk tampak sedikit bergeser, seperti booklet asli. */
const CREEP = 1.6;

const hold = (x: number, y: number) => `rotateX(${x}deg) rotateY(${y}deg)`;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const IN_HAND = "translate3d(0px, 0px, 0px) scale3d(1, 1, 1) rotateY(0deg)";

/** Posisi, ukuran, dan sudut bukunya di rak, diukur dari titik tengah panggung. */
function shelfPose(id: string, stage: HTMLElement, book: HTMLElement) {
  const bookHeight = book.offsetHeight;
  const thickness = book.querySelector<HTMLElement>(".tepi.punggung")?.offsetWidth ?? 1;
  const body = document.querySelector<HTMLElement>(`[data-zine="${CSS.escape(id)}"] .badan`);
  const spine = body?.querySelector(".punggung")?.getBoundingClientRect();
  if (!body || !spine) return null;
  const cover = body.querySelector(".muka-depan")?.getBoundingClientRect() ?? spine;
  const left = Math.min(spine.left, cover.left);
  const right = Math.max(spine.right, cover.right);
  const top = Math.min(spine.top, cover.top);
  const bottom = Math.max(spine.bottom, cover.bottom);
  const middle = stage.getBoundingClientRect();
  const m = new DOMMatrixReadOnly(getComputedStyle(body).transform);
  const turned = (Math.atan2(m.m31, m.m33) * 180) / Math.PI;
  const scale = body.offsetHeight / bookHeight;
  return {
    transform:
      `translate3d(${(left + right) / 2 - (middle.left + middle.width / 2)}px, ` +
      `${(top + bottom) / 2 - (middle.top + middle.height / 2)}px, 0px) scale3d(${scale}, ${scale}, ${scale}) rotateY(${90 + turned}deg)`,
    // Punggung di rak dilebihkan supaya judulnya terbaca; di tangan setebal aslinya.
    // Diregangkan di bukunya sendiri, supaya tidak mencong saat zinenya menoleh.
    scale: `1 1 ${body.offsetWidth / scale / Math.max(1, thickness)}`,
  };
}

const blurb = (item: CatalogItem) => item.description || item.tagline;

/** Sampul belakang buku: keterangan penjualnya dan label harga. */
function Blurb({ item }: { item: CatalogItem }) {
  return (
    <span className="sampul-belakang">
      <span className="judul-belakang">{item.tagline}</span>
      {item.description && <span className="isi-belakang">{item.description}</span>}
      <span className="label-belakang">
        <span>{bookPrice(item)}</span>
        {item.condition && <small>{item.condition}</small>}
      </span>
    </span>
  );
}

export function HeldZine({
  item,
  closing,
  onPutBack,
  onGone,
}: {
  item: CatalogItem;
  /** Sedang dikembalikan ke rak. */
  closing: boolean;
  onPutBack: () => void;
  onGone: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLDivElement>(null);
  /** Bukunya sendiri; tebalnya diregangkan selama terbang. */
  const bound = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const turn = useRef(REST.y);
  const drag = useRef<{ x: number; y: number; turn: number; onBook: boolean; far: boolean } | null>(null);
  const [page, setPage] = useState(0);
  const [wide, setWide] = useState(true);
  const [dragging, setDragging] = useState(false);
  /** Isi halaman baru digambar setelah zinenya mendarat, supaya terbangnya mulus. */
  const [landed, setLanded] = useState(false);

  // Buku preloved tidak dibaca di sini: yang bisa dilihat sampul depan dan belakangnya.
  const book = isBook(item);
  const [behind, setBehind] = useState(false);
  const pages = useMemo(() => (book ? item.pages.slice(0, 1) : item.pages), [book, item.pages]);
  const sources = useMemo(() => pages.map(catalogPageSource), [pages]);
  const aspect = pages[0].aspect ?? A_SERIES;
  const leaves = Math.ceil(pages.length / 2);
  const last = pages.length - 1;
  const turned = Math.ceil(page / 2);
  const shut = page === 0;
  const shutBack = turned === leaves;

  const pose = (x: number, y: number) => {
    turn.current = y;
    if (grip.current) grip.current.style.transform = hold(x, y);
  };

  /** Memperlihatkan salah satu sampulnya; `half` adalah jumlah setengah putaran. */
  const face = (half: number) => {
    const back = Math.abs(half) % 2 === 1;
    pose(REST.x, half * 180 + (back ? -REST.y : REST.y));
    setBehind(back);
  };
  const halves = () => Math.round(turn.current / 180);

  const go = (next: number) => {
    const target = Math.min(last, Math.max(0, next));
    if (target === 0) pose(REST.x, REST.y);
    else pose(0, 0);
    setLanded(true);
    setPage(target);
  };
  const step = (by: 1 | -1) => {
    if (book) return face(halves() + by);
    if (!wide) return go(page + by);
    // Dua halaman sekaligus: sampul, lalu 2–3, 4–5, dan seterusnya.
    const spread = turned + by;
    go(spread <= 0 ? 0 : spread * 2 - 1);
  };

  useEffect(() => {
    const query = matchMedia(WIDE);
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // Halaman di belakangnya diam; lebar scrollbar diganti supaya tidak bergeser.
  useLayoutEffect(() => {
    const root = document.documentElement;
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (bar > 0) root.style.paddingRight = `${bar}px`;
    return () => {
      root.style.overflow = "";
      root.style.paddingRight = "";
    };
  }, []);

  // Ditarik dari rak.
  useLayoutEffect(() => {
    const box = dialog.current;
    const book = flight.current;
    if (!box || !book || !stage.current) return;
    if (!box.open) box.showModal();
    primary.current?.focus();
    const from = calm() ? null : shelfPose(item.id, stage.current, book);
    // Menoleh sambil terbang, mulai dari sudutnya di rak.
    pose(REST.x, REST.y);
    if (!from) {
      setLanded(true);
      return;
    }
    const timing = { duration: 860, easing: "cubic-bezier(0.22, 0.9, 0.18, 1)" };
    const thin = bound.current?.animate([{ scale: from.scale }, { scale: "1 1 1" }], timing);
    const fly = book.animate(
      [
        { transform: from.transform },
        { transform: IN_HAND },
      ],
      timing
    );
    fly.onfinish = () => setLanded(true);
    return () => {
      fly.onfinish = null;
      fly.cancel();
      thin?.cancel();
    };
  }, [item.id]);

  // Dikembalikan: sampul ditutup sambil terbang ke tempatnya.
  const gone = useRef(onGone);
  gone.current = onGone;
  useEffect(() => {
    const book = flight.current;
    if (!closing || !book || !stage.current) return;
    setPage(0);
    pose(0, 0);
    const to = calm() ? null : shelfPose(item.id, stage.current, book);
    if (!to) {
      gone.current();
      return;
    }
    const timing: KeyframeAnimationOptions = {
      duration: 620,
      easing: "cubic-bezier(0.5, 0, 0.15, 1)",
      fill: "forwards",
    };
    const thicken = bound.current?.animate([{ scale: "1 1 1" }, { scale: to.scale }], timing);
    const fly = book.animate(
      [
        { transform: IN_HAND },
        { transform: to.transform },
      ],
      timing
    );
    fly.onfinish = () => gone.current();
    return () => {
      fly.onfinish = null;
      fly.cancel();
      thicken?.cancel();
    };
  }, [closing, item.id]);

  const visible = (wide ? [turned * 2 - 1, turned * 2] : [page]).filter((i) => i >= 0 && i <= last);
  const counter = `Halaman ${visible.map((i) => i + 1).join(" dan ")} dari ${pages.length}`;
  // Di layar sempit hanya satu halaman yang di tengah: kanan untuk genap, kiri untuk ganjil.
  const shift = shut ? -0.5 : shutBack ? 0.5 : wide ? 0 : page % 2 ? 0.5 : -0.5;

  const release = (e: React.PointerEvent) => {
    const start = drag.current;
    drag.current = null;
    setDragging(false);
    if (!start) return;
    const travel = e.clientX - start.x;
    if (!start.far) {
      if (!start.onBook) return onPutBack();
      if (shut) {
        // Sampul belakang sedang di depan: balikkan dulu.
        if (!book && halves() % 2) face(0);
        else step(1);
        return;
      }
      const box = e.currentTarget.getBoundingClientRect();
      step(e.clientX > box.left + box.width / 2 ? 1 : -1);
      return;
    }
    if (shut) {
      face(halves());
    } else if (Math.abs(travel) > 36) {
      step(travel < 0 ? 1 : -1);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label={item.title}
      data-pulang={closing || undefined}
      className="tangan"
      style={{ "--aspek": aspect } as React.CSSProperties}
      onCancel={(e) => {
        e.preventDefault();
        onPutBack();
      }}
      onClose={onGone}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        else if (e.key === "ArrowLeft") step(-1);
        else return;
        e.preventDefault();
      }}
    >
      <div className="tirai" onClick={onPutBack} />

      <div
        ref={stage}
        className="panggung"
        data-geret={dragging || undefined}
        data-terbuka={!shut || undefined}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            turn: turn.current,
            onBook: !!(e.target as Element).closest(".jilid"),
            far: false,
          };
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!start) {
            // Mengikuti kursor sedikit, seperti dipegang.
            if (e.pointerType !== "mouse" || closing || calm()) return;
            const box = e.currentTarget.getBoundingClientRect();
            const x = (e.clientX - box.left) / box.width - 0.5;
            const y = (e.clientY - box.top) / box.height - 0.5;
            const half = Math.round(turn.current / 180);
            const base = shut ? half * 180 + (half % 2 ? -REST.y : REST.y) : 0;
            if (grip.current) {
              grip.current.style.transform = hold((shut ? REST.x : 0) - y * 7, base + x * (shut ? 14 : 5));
            }
            return;
          }
          const dx = e.clientX - start.x;
          if (!start.far && Math.hypot(dx, e.clientY - start.y) < 7) return;
          start.far = true;
          if (shut) {
            setDragging(true);
            pose(REST.x - (e.clientY - start.y) * 0.12, start.turn + dx * 0.55);
          }
        }}
        onPointerUp={release}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
        }}
      >
        <div
          ref={flight}
          className="terbang"
          style={
            {
              ...coverStyle(item),
              "--h": "var(--th)",
              "--tebal-asli": Math.min(0.09, Math.max(2.5, item.spineThicknessMm) / 150),
            } as React.CSSProperties
          }
        >
          <span
            className="bayang-pegang"
            style={{ "--lebar-bayang": shut || shutBack ? 1 : 1.8 } as React.CSSProperties}
          />
          <div ref={grip} className="pegang">
            <div ref={bound} className="jilid" data-tutup={shut || undefined} style={{ "--geser": shift } as React.CSSProperties}>
              {Array.from({ length: leaves }, (_, i) => {
                const flipped = i < turned;
                const depth = flipped ? 0.5 - (leaves - 1 - i) / leaves : 0.5 - i / leaves;
                const under = flipped ? turned - 1 - i : i - turned;
                const creep = shut || shutBack ? 0 : Math.min(under, 8) * (flipped ? -CREEP : CREEP);
                const near = i >= turned - 1 - KEEP_AROUND && i <= turned + KEEP_AROUND;
                return (
                  <div
                    key={i}
                    className="helai"
                    aria-hidden="true"
                    style={{
                      transform: `translate3d(${creep}px, 0px, calc(var(--tebal-pegang) * ${depth.toFixed(4)})) rotateY(${flipped ? -180 : 0}deg)`,
                    }}
                  >
                    {[i * 2, i * 2 + 1].map((n) => (
                      <span
                        key={n}
                        className={`sisi ${n % 2 ? "balik" : ""}`}
                        style={{ background: pages[n]?.bgColor ?? (book ? item.coverPaper : undefined) }}
                      >
                        {book && n === 1 && <Blurb item={item} />}
                        {n === 0 && <CoverThumb page={pages[0]} aspect={aspect} facing />}
                        {landed && near && pages[n] && (
                          <PageCanvas
                            source={sources[n]}
                            aspect={pages[n].aspect ?? aspect}
                            label={pages[n].label}
                            background={n === 0 ? undefined : pages[n].bgColor}
                            className="relative"
                          />
                        )}
                      </span>
                    ))}
                  </div>
                );
              })}
              <Spine item={item} className="tepi" />
              <span className="tepi tepi-kertas tepi-buka" />
              <span className="tepi tepi-kertas tepi-atas" />
              <span className="tepi tepi-kertas tepi-bawah" />
            </div>
          </div>
        </div>
      </div>

      <div className="keterangan relative flex flex-col justify-center lg:py-10 lg:pr-10">
        <div className="selalu-terang bg-kertas-terang px-5 pt-5 pb-6 text-tinta shadow-angkat sm:px-8 lg:rounded-[3px] lg:px-7 lg:py-8">
          <div className="flex items-center gap-2">
            {!book && (
              <>
                <button type="button" onClick={() => step(-1)} disabled={shut} aria-label="Halaman sebelumnya" className="tombol tombol-garis px-3">
                  <ChevronLeft className="size-5" />
                </button>
                <button type="button" onClick={() => step(1)} disabled={page === last || shutBack} aria-label="Halaman berikutnya" className="tombol tombol-garis px-3">
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
            <p aria-live="polite" className={`text-sm leading-snug ${book ? "" : "ml-1"}`}>
              {book ? (
                "Seret atau ketuk untuk memutar bukunya"
              ) : shut ? (
                "Seret untuk memutar, ketuk untuk membuka"
              ) : (
                <span className="tabular-nums">{counter}</span>
              )}
              <span className="sr-only">
                . {behind && book ? `Sampul belakang. ${blurb(item)}` : visible.map((i) => pageSpeech(pages[i])).join(" ")}
              </span>
            </p>
          </div>

          <h2 className="judul mt-5 text-3xl lg:text-4xl">{item.title}</h2>
          <p className="mt-2">
            {book ? "dijual oleh" : "oleh"}{" "}
            <Link href={`/kreator/${item.creatorHandle}`} className="font-bold underline">
              {item.creatorName}
            </Link>
            {item.city && `, ${item.city}`}
          </p>
          <p className="mt-4 text-tinta-2 max-lg:hidden">{item.tagline}</p>
          <dl className="mt-5 text-[0.9375rem] max-lg:hidden">
            {(book
              ? [
                  ["Harga", bookPrice(item)],
                  ["Kondisi", item.condition],
                  ["Isi", item.paperSpec],
                ]
              : [
                  ["Lipatan", item.templateId && ZINE_TEMPLATES[item.templateId].name],
                  ["Bahan", item.paperSpec],
                  ["Unduhan", item.allowFreeDownload ? "Boleh dibawa pulang" : "Hanya dibaca di sini"],
                ]
            ).map(
              ([label, value]) =>
                value && (
                  <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-3 border-t border-garis py-2">
                    <dt className="text-tinta-2">{label}</dt>
                    <dd className="font-medium">{value}</dd>
                  </div>
                )
            )}
          </dl>

          <div className="mt-5 grid grid-cols-2 gap-2.5 lg:mt-6 lg:grid-cols-1">
            <button
              type="button"
              ref={primary}
              onClick={() => (!book && (page === last || shutBack) ? go(0) : step(1))}
              className="tombol tombol-utama max-lg:px-2"
            >
              {book
                ? "Balik bukunya"
                : shut
                  ? "Buka zinenya"
                  : page === last || shutBack
                    ? "Tutup sampulnya"
                    : "Balik halaman"}
            </button>
            <button type="button" onClick={onPutBack} className="tombol tombol-garis max-lg:order-3 max-lg:col-span-2">
              <Undo2 className="size-5" /> Kembalikan ke rak
            </button>
            <Link href={`/karya/${item.slug}`} className="tombol tombol-tinta max-lg:px-2 lg:order-first lg:hidden">
              {book ? "Cara membeli" : "Detail zine"}
            </Link>
            <Link href={`/karya/${item.slug}`} className="tombol tombol-garis max-lg:hidden">
              {book ? "Detail dan cara membeli" : item.allowFreeDownload ? "Detail dan unduhan" : "Detail zine"}
            </Link>
          </div>
        </div>
      </div>
    </dialog>
  );
}
