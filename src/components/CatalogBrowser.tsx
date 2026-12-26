"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { DemoNote, Eyelets } from "@/components/home/ShopFloor";
import { StandingBook } from "@/components/ItemCover";
import { LapakThing } from "@/components/LapakThing";
import { KIND_LABELS } from "@/lib/format";
import { useZineStore } from "@/lib/store";
import type { CatalogItem, CatalogItemKind } from "@/types/zine";

function matches(item: CatalogItem, query: string): boolean {
  if (!query) return true;
  const haystack = [item.title, item.tagline, item.creatorName, item.city, ...item.tags]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

function SearchBox({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-tinta-2" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="isian min-h-12 pl-11"
      />
    </div>
  );
}

const chip =
  "tombol min-h-11 px-3.5 ring-1 ring-current/40 aria-pressed:bg-kasir aria-pressed:text-pekat aria-pressed:ring-kasir";

const INSETS = [0, 7, 3, 9, 1, 6];

export function ArchiveBrowser() {
  const { catalog } = useZineStore();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const search = useDeferredValue(query);

  const zines = useMemo(() => catalog.filter((i) => i.kind === "archive-zine"), [catalog]);
  const cities = useMemo(
    () => [...new Set(zines.map((z) => z.city).filter(Boolean))].sort(),
    [zines]
  );
  const found = zines.filter((z) => matches(z, search) && (!city || z.city === city));

  return (
    <div className="pb-24">
      <div className="lebar pt-12 lg:pt-16">
        <h1 className="judul text-5xl sm:text-7xl">Rak arsip</h1>
        <p className="mt-4 max-w-[38rem] text-lg text-tinta-2">
          Ambil, buka, baca sampai halaman terakhir. Semuanya gratis.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          <SearchBox value={query} onChange={setQuery} label="Cari judul, pembuat, atau tag" />
          <div role="group" aria-label="Kota" className="flex flex-wrap gap-2">
            {cities.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={city === c}
                onClick={() => setCity(city === c ? "" : c)}
                className={chip}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {found.length === 0 ? (
        <div className="lebar mt-20">
          <p className="judul text-4xl">Rak yang ini kosong.</p>
          <p className="mt-3 text-tinta-2">Coba kata lain, atau lihat semua kota.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCity("");
            }}
            className="tombol tombol-tinta mt-5"
          >
            Tampilkan semua
          </button>
        </div>
      ) : (
        <ul className="rak lebar mt-14 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {found.map((item, i) => (
            <li key={item.id} className="row-span-3 grid grid-rows-subgrid">
              <Link href={`/karya/${item.slug}`} className="group row-span-3 grid grid-rows-subgrid">
                <span
                  className="block self-end px-4 sm:px-6"
                  style={{ marginInline: `${INSETS[i % INSETS.length]}%` }}
                >
                  <StandingBook item={item} />
                </span>
                <span aria-hidden="true" className="papan-rak relative block rounded-none" />
                <span className="mt-4 mb-12 block px-4 sm:px-6">
                  <span className="block text-lg leading-tight font-bold group-hover:underline">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-sm text-tinta-2">
                    {item.creatorName}
                    {item.city && `, ${item.city}`}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {found.some((z) => z.isDemo) && (
        <div className="lebar mt-12">
          <DemoNote className="text-tinta-2" />
        </div>
      )}
    </div>
  );
}

const SHOP_KINDS: CatalogItemKind[] = [
  "shop-zine-print",
  "shop-zine-pdf",
  "poster",
  "preloved-book",
  "merch",
];
const TILTS = [-3, 2.5, -1.5, 3, -2.5, 1.5, -3.5];

export function LapakBrowser() {
  const { catalog } = useZineStore();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query);
  const asked = params.get("jenis") as CatalogItemKind | null;
  const kind = asked && SHOP_KINDS.includes(asked) ? asked : null;

  const goods = catalog.filter((i) => i.kind !== "archive-zine");
  const found = goods.filter((i) => matches(i, search) && (!kind || i.kind === kind));

  const pick = (next: CatalogItemKind | null) =>
    router.replace(next ? `${pathname}?jenis=${next}` : pathname, { scroll: false });

  return (
    <div className="terpal relative min-h-[80dvh] overflow-x-clip pb-24 text-white">
      <Eyelets />
      <div className="lebar pt-16 lg:pt-20">
        <h1 className="judul text-5xl sm:text-7xl">Lapak</h1>
        <p className="mt-4 max-w-[38rem] text-lg text-white/90">
          Pilih barangnya, lalu hubungi penjualnya langsung. Uang dan pengiriman diurus kalian
          berdua.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          <SearchBox value={query} onChange={setQuery} label="Cari barang, penjual, atau kota" />
          <div role="group" aria-label="Jenis barang" className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!kind} onClick={() => pick(null)} className={chip}>
              Semua
            </button>
            {SHOP_KINDS.map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => pick(k)} className={chip}>
                {KIND_LABELS[k]}
              </button>
            ))}
          </div>
        </div>

        {found.length === 0 ? (
          <div className="mt-20">
            <p className="judul text-4xl">Belum ada yang digelar di sini.</p>
            <p className="mt-3 text-white/90">Punya barangnya? Tempat ini masih kosong untukmu.</p>
            <Link href="/upload" className="tombol tombol-utama mt-5">
              Gelar lapakmu
            </Link>
          </div>
        ) : (
          <ul className="mt-16 grid grid-cols-2 items-end gap-x-8 gap-y-16 sm:grid-cols-3 sm:gap-x-12 lg:grid-cols-4 lg:gap-x-16">
            {found.map((item, i) => (
              <li key={item.id}>
                <LapakThing item={item} tilt={TILTS[i % TILTS.length]} />
              </li>
            ))}
          </ul>
        )}
        {found.some((i) => i.isDemo) && <DemoNote className="mt-14 text-white/85" />}
      </div>
    </div>
  );
}
