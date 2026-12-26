"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { DemoNote, Eyelets } from "@/components/home/ShopFloor";
import { LapakThing } from "@/components/LapakThing";
import { matchesQuery, SearchBox } from "@/components/SearchBox";
import { KIND_LABELS } from "@/lib/format";
import { useZineStore } from "@/lib/store";
import type { CatalogItemKind } from "@/types/zine";

const chip =
  "tombol min-h-11 px-3.5 ring-1 ring-current/40 aria-pressed:bg-kasir aria-pressed:text-pekat aria-pressed:ring-kasir";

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
  const found = goods.filter((i) => matchesQuery(i, search) && (!kind || i.kind === kind));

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
