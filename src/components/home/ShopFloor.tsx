"use client";

import Link from "next/link";
import { StandingBook } from "@/components/ItemCover";
import { LapakThing } from "@/components/LapakThing";
import { useZineStore } from "@/lib/store";

export function DemoNote({ className = "" }: { className?: string }) {
  return (
    <p className={`text-sm ${className}`}>
      Isinya masih contoh buatan kami, sampai karya pertama dari kamu masuk.
    </p>
  );
}

export function ArchiveShelf() {
  const { catalog } = useZineStore();
  const zines = catalog.filter((i) => i.kind === "archive-zine").slice(0, 6);

  return (
    <section className="py-20 lg:py-28">
      <div className="lebar">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <h2 className="judul text-5xl sm:text-6xl">Ambil satu dari rak.</h2>
            <p className="mt-4 max-w-[38rem] text-lg text-tinta-2">
              Zine di arsip bisa dibuka dan dibaca sampai habis, gratis. Pembuatnya yang menentukan
              boleh diunduh atau tidak.
            </p>
          </div>
          <Link href="/arsip" className="tombol tombol-tinta">
            Buka semua arsip
          </Link>
        </div>
      </div>

      <div className="mt-12 overflow-x-auto overflow-y-hidden pt-6 [scrollbar-width:thin]">
        <div className="lebar min-w-[56rem]">
          <ul className="rak grid grid-cols-6 items-end gap-x-8 px-5">
            {zines.map((item, i) => (
              <li key={item.id} style={{ paddingInline: `${[0, 6, 2, 8, 0, 5][i]}%` }}>
                <Link href={`/karya/${item.slug}`} className="block" aria-label={`Baca ${item.title}`}>
                  <StandingBook item={item} />
                </Link>
              </li>
            ))}
          </ul>
          <div className="papan-rak relative" />
          <ul className="mt-4 grid grid-cols-6 gap-x-8 px-5 pb-5">
            {zines.map((item) => (
              <li key={item.id} className="leading-snug">
                <Link href={`/karya/${item.slug}`} className="font-semibold hover:underline" tabIndex={-1}>
                  {item.title}
                </Link>
                <p className="text-sm text-tinta-2">{item.creatorName}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {zines.some((z) => z.isDemo) && (
        <div className="lebar">
          <DemoNote className="text-tinta-2" />
        </div>
      )}
    </section>
  );
}

const TILTS = [-3, 2, -1.5, 3.5, -4, 1.5];

export function LapakTarp() {
  const { catalog } = useZineStore();
  const things = catalog.filter((i) => i.kind !== "archive-zine").slice(0, 6);

  return (
    <section className="terpal relative overflow-x-clip py-20 text-white lg:py-28">
      <Eyelets />
      <div className="lebar">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <h2 className="judul text-5xl sm:text-6xl">Gelar lapak di sini.</h2>
            <p className="mt-4 max-w-[38rem] text-lg text-white/90">
              Zine cetak, zine PDF, poster, buku preloved, dan merch. Pembeli menghubungi penjualnya
              langsung lewat WhatsApp, Instagram, atau tautan tokonya.
            </p>
          </div>
          <Link href="/lapak" className="tombol tombol-kertas">
            Lihat semua barang
          </Link>
        </div>
        <ul className="mt-14 grid grid-cols-2 items-end gap-x-8 gap-y-12 sm:grid-cols-3 lg:grid-cols-6 lg:gap-x-9">
          {things.map((item, i) => (
            <li key={item.id}>
              <LapakThing item={item} tilt={TILTS[i % TILTS.length]} />
            </li>
          ))}
        </ul>
        {things.some((t) => t.isDemo) && <DemoNote className="mt-10 text-white/85" />}
      </div>
    </section>
  );
}

export function Eyelets() {
  return (
    <div aria-hidden="true" className="absolute inset-x-0 top-0 flex justify-between px-4 pt-3">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`size-4 rounded-full border-[3px] border-[#d5d9e2] bg-[#0a1f55] shadow-kertas ${i % 2 ? "max-sm:hidden" : ""}`}
        />
      ))}
    </div>
  );
}

export function BringYours() {
  return (
    <section className="ajakan">
      <div className="lebar grid items-center gap-10 py-20 lg:grid-cols-[7fr_5fr] lg:py-24">
        <div>
          <h2 className="judul text-5xl sm:text-7xl">Sudah punya zine? Titip di sini.</h2>
          <p className="mt-5 max-w-[38rem] text-lg">
            Unggah PDF-nya, atau foto halamannya satu per satu. Arsipkan gratis, atau pasang harga
            dan jual cetakan aslinya.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 lg:justify-end">
          <Link href="/upload" className="tombol tombol-tinta min-h-13 px-6 text-lg">
            Titip karya
          </Link>
          <Link href="/maker" className="tombol tombol-garis min-h-13 px-6 text-lg">
            Bikin dari nol
          </Link>
        </div>
      </div>
    </section>
  );
}
