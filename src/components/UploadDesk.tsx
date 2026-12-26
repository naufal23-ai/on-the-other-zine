"use client";

import { ArrowLeft, ArrowRight, FileUp, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { ItemForm } from "@/components/ItemForm";
import { ScannerGlass } from "@/components/ScannerGlass";
import { importImage, importPdf, type ImportedPage } from "@/lib/import-files";
import type { CatalogItemKind, CatalogPage } from "@/types/zine";

const KINDS: Array<{ id: CatalogItemKind; label: string; note: string }> = [
  { id: "archive-zine", label: "Arsipkan zine", note: "Gratis dibaca sampai habis" },
  { id: "shop-zine-print", label: "Jual zine cetak", note: "Kamu yang mengirim" },
  { id: "shop-zine-pdf", label: "Jual zine PDF", note: "Kamu yang mengirim berkasnya" },
  { id: "poster", label: "Poster", note: "Cetak, sablon, atau riso" },
  { id: "preloved-book", label: "Buku preloved", note: "Bekas tapi masih disayang" },
  { id: "merch", label: "Merch", note: "Stiker, totebag, kaos, pin" },
];

interface UploadedPage extends ImportedPage {
  id: string;
}

export function UploadDesk() {
  const id = useId();
  const [kind, setKind] = useState<CatalogItemKind>("archive-zine");
  const [pages, setPages] = useState<UploadedPage[]>([]);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const isZine = kind === "archive-zine" || kind.startsWith("shop-zine");

  async function take(files: File[]) {
    setError("");
    const problems: string[] = [];
    for (const file of files) {
      setProgress(`Membuka ${file.name}…`);
      try {
        const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
        const made = isPdf
          ? await importPdf(file, (done, total) =>
              setProgress(`Membuka ${file.name}, halaman ${done} dari ${total}…`)
            )
          : [await importImage(file, 1800)];
        setPages((prev) => [...prev, ...made.map((p) => ({ ...p, id: crypto.randomUUID() }))]);
      } catch (e) {
        problems.push(e instanceof Error ? e.message : `${file.name} tidak bisa dibuka.`);
      }
    }
    setProgress("");
    setError(problems.join(" "));
  }

  const move = (index: number, step: 1 | -1) =>
    setPages((prev) => {
      const next = [...prev];
      [next[index], next[index + step]] = [next[index + step], next[index]];
      return next;
    });

  const toCatalog = async (): Promise<CatalogPage[]> =>
    pages.map((p, i) => ({
      id: p.id,
      label: i === 0 ? (isZine ? "Sampul depan" : "Foto utama") : isZine ? `Halaman ${i + 1}` : `Foto ${i + 1}`,
      imageUrl: p.imageUrl,
      aspect: p.aspect,
      bgColor: "#ffffff",
      inkColor: "#161513",
      accentColor: "#ff4f9a",
    }));

  return (
    <div className="meja-titip">
      <div className="lebar py-12 lg:py-16">
        <h1 className="judul text-5xl sm:text-7xl">Titip karya</h1>
        <p className="mt-4 max-w-[38rem] text-lg text-tinta-2">
          Zine yang sudah jadi, poster, buku yang mau pindah rumah, atau merch.{" "}
          <Link href="/maker" className="font-semibold text-tinta underline">
            Belum punya zine? Bikin dulu.
          </Link>
        </p>

        <fieldset className="mt-10">
          <legend className="judul mb-4 text-3xl">Apa yang kamu titip?</legend>
          <div className="panel-jenis grid grid-cols-2 gap-2.5 lg:grid-cols-6">
            {KINDS.map((k) => (
              <label
                key={k.id}
                className="tombol-jenis cursor-pointer rounded-[3px] border-[1.5px] border-garis-tegas bg-kertas-terang p-3.5 has-checked:border-tinta has-checked:bg-kasir has-checked:text-pekat has-focus-visible:outline-3 has-focus-visible:outline-riso"
              >
                <input type="radio" name={`${id}-jenis`} checked={kind === k.id} onChange={() => setKind(k.id)} className="sr-only" />
                <span aria-hidden="true" className="lampu" />
                <span className="block leading-tight font-bold">{k.label}</span>
                <span className="mt-1 block text-sm leading-snug">{k.note}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-14 grid gap-x-14 gap-y-12 lg:grid-cols-2">
          <section>
            <div className="mesin-titip" data-kosong={pages.length === 0 || undefined}>
              <h2 className="judul text-3xl">{isZine ? "Halamannya" : "Fotonya"}</h2>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver(false);
                  void take([...e.dataTransfer.files]);
                }}
                data-seret={over || undefined}
                className={`alas-potong area-unggah mt-4 grid min-h-56 place-items-center p-6 text-center text-white ${over ? "outline-4 outline-riso" : ""}`}
              >
                <ScannerGlass kind={kind} pages={pages} busy={progress !== ""} onPick={() => input.current?.click()} />
                <div className="panel-depan">
                  <button type="button" disabled={progress !== ""} onClick={() => input.current?.click()} className="tombol tombol-utama">
                    <FileUp className="size-5" />
                    {isZine ? "Pilih PDF atau gambar" : "Pilih foto"}
                  </button>
                  <p className="mt-3 text-sm text-white/90" aria-live="polite">
                    {progress ||
                      (isZine
                        ? "Satu PDF berisi semua halaman, atau JPG, PNG, WebP satu per halaman. Bisa juga diseret ke sini."
                        : "JPG, PNG, atau WebP. Foto pertama jadi gambar utama.")}
                  </p>
                </div>
                <input
                  ref={input}
                  type="file"
                  multiple
                  hidden
                  accept={isZine ? "application/pdf,image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp"}
                  onChange={(e) => {
                    const files = [...(e.target.files ?? [])];
                    e.target.value = "";
                    void take(files);
                  }}
                />
              </div>
              {error && (
                <p role="alert" className="mt-3 font-medium text-merah">
                  {error}
                </p>
              )}

              {pages.length > 0 && (
                <ol className="baki-keluar mt-6 grid grid-cols-3 gap-4 sm:grid-cols-4">
                  {pages.map((page, i) => (
                    <li key={page.id}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={page.imageUrl} alt={`${isZine ? "Halaman" : "Foto"} ${i + 1}`} className="aspect-[1/1.414] w-full bg-white object-contain shadow-kertas" />
                      <div className="mt-1 flex items-center justify-between">
                        <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Geser ${i + 1} ke kiri`} className="grid size-9 place-items-center disabled:opacity-30">
                          <ArrowLeft className="size-4" />
                        </button>
                        <button type="button" onClick={() => setPages((prev) => prev.filter((p) => p.id !== page.id))} aria-label={`Buang ${i + 1}`} className="grid size-9 place-items-center hover:text-merah">
                          <X className="size-4" />
                        </button>
                        <button type="button" disabled={i === pages.length - 1} onClick={() => move(i, 1)} aria-label={`Geser ${i + 1} ke kanan`} className="grid size-9 place-items-center disabled:opacity-30">
                          <ArrowRight className="size-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>

          <section className="nota-titip selalu-terang self-start">
            <h2 className="judul mb-4 text-3xl">Keterangannya</h2>
            <ItemForm kind={kind} getPages={toCatalog} pageCount={pages.length} />
          </section>
        </div>
      </div>
    </div>
  );
}
