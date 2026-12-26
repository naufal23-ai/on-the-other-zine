"use client";

import { BookOpen, ChevronLeft, ChevronRight, RectangleVertical } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { A_SERIES } from "@/components/ItemCover";
import { FoldReader } from "@/components/FoldReader";
import { PageCanvas } from "@/components/PageCanvas";
import { HEXAGON } from "@/lib/flexagon";
import { readerStops } from "@/lib/fold";
import { outlineClip, pageOutline } from "@/lib/folder";
import { catalogPageSource, pageSpeech } from "@/lib/render/catalog";
import { holeClip } from "@/lib/tunnel";
import type { CatalogPage, ZineTemplateId } from "@/types/zine";

const FlipBook = dynamic(() => import("@/components/three/FlipBook"), { ssr: false });

export function ZineReader({
  pages,
  title,
  folderTotal,
  templateId,
}: {
  pages: CatalogPage[];
  title: string;
  /** Jumlah halaman utuh bila zine ini Folder Tab: halamannya bertab dan bercoak. */
  folderTotal?: number;
  /** Diisi bila halamannya lengkap, supaya zine yang bukan buku digerakkan lipatannya. */
  templateId?: ZineTemplateId;
}) {
  const [mode, setMode] = useState<"buku" | "halaman">("buku");
  const [spread, setSpread] = useState(0);
  const [single, setSingle] = useState(0);
  const swipe = useRef<number | null>(null);
  const sources = useMemo(() => pages.map(catalogPageSource), [pages]);
  const aspect = pages[0].aspect ?? A_SERIES;
  const leaves = Math.ceil(pages.length / 2);

  const clip = folderTotal
    ? outlineClip(pageOutline(single, folderTotal))
    : templateId === "flexagon"
      ? outlineClip(HEXAGON)
      : templateId === "tunnel-book"
        ? holeClip(single)
        : undefined;
  /** Zine Tanpa Ujung dan Zine Terowongan tidak dibuka seperti buku. */
  const folding = useMemo(() => (templateId ? readerStops(templateId) : null), [templateId]);

  const book = mode === "buku";
  const position = book ? spread : single;
  const last = book ? (folding ? folding.stops.length - 1 : leaves) : pages.length - 1;
  const endless = book && folding?.loopAt !== undefined;
  const move = useCallback(
    (step: 1 | -1) => {
      const next = endless
        ? (position + step + last + 1) % (last + 1)
        : Math.min(last, Math.max(0, position + step));
      if (book) setSpread(next);
      else setSingle(next);
    },
    [book, endless, last, position]
  );

  const visible = book && folding
    ? folding.stops[spread].pages.map((i) => pages[i])
    : book
    ? [pages[spread * 2 - 1], pages[spread * 2]].filter((p): p is CatalogPage => !!p)
    : [pages[single]];
  const numbers = visible.map((p) => pages.indexOf(p) + 1);
  const counter = book && folding ? folding.stops[spread].label : `Halaman ${numbers.join(" dan ")} dari ${pages.length}`;

  const switchMode = () => {
    if (folding) {
      if (book) setSingle(folding.stops[spread].pages[0]);
      else setSpread(Math.max(0, folding.stops.findIndex((s) => s.pages.includes(single))));
      setMode(book ? "halaman" : "buku");
    } else if (book) {
      setSingle(Math.min(pages.length - 1, Math.max(0, spread * 2 - (spread > 0 ? 1 : 0))));
      setMode("halaman");
    } else {
      setSpread(Math.ceil(single / 2));
      setMode("buku");
    }
  };

  return (
    <section
      aria-label={`Baca ${title}`}
      tabIndex={0}
      className="alas-potong relative text-white"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(1);
        else if (e.key === "ArrowLeft") move(-1);
        else return;
        e.preventDefault();
      }}
    >
      <div
        className="lebar relative h-(--tinggi) cursor-pointer py-4 [--tinggi:min(74dvh,46rem)] max-sm:[--tinggi:62dvh]"
        style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={(e) => {
          if (swipe.current === null) return;
          const travel = e.clientX - swipe.current;
          swipe.current = null;
          // Lipatan 3D digeser untuk diputar dan diintip, bukan untuk pindah halaman.
          if (book && folding && Math.abs(travel) > 6) return;
          if (Math.abs(travel) > 36) {
            move(travel < 0 ? 1 : -1);
            return;
          }
          const box = e.currentTarget.getBoundingClientRect();
          move(e.clientX - box.left > box.width / 2 ? 1 : -1);
        }}
      >
        {book && folding && templateId ? (
          <FoldReader template={templateId} pages={sources} aspect={aspect} {...folding} stop={spread} className="size-full" />
        ) : book ? (
          <FlipBook pages={sources} aspect={aspect} spread={spread} folderTotal={folderTotal} className="size-full" />
        ) : (
          <div className="grid h-full place-items-center">
            <div
              className={`max-w-full ${clip ? "drop-shadow-[0_14px_16px_rgb(0_0_0/0.35)]" : "shadow-angkat"}`}
              style={{ width: `min(100%, calc((var(--tinggi) - 3rem) * ${pages[single].aspect ?? aspect}))` }}
            >
              <PageCanvas
                source={sources[single]}
                aspect={pages[single].aspect ?? aspect}
                label={pageSpeech(pages[single])}
                background={pages[single].bgColor}
                clip={clip}
              />
            </div>
          </div>
        )}
      </div>

      <div className="lebar flex flex-wrap items-center justify-between gap-3 pb-6">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => move(-1)} disabled={!endless && position === 0} aria-label="Halaman sebelumnya" className="tombol tombol-kertas px-3">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" onClick={() => move(1)} disabled={!endless && position === last} aria-label="Halaman berikutnya" className="tombol tombol-kertas px-3">
            <ChevronRight className="size-5" />
          </button>
          <p aria-live="polite" className="ml-2 text-sm tabular-nums">
            {counter}
            {book && <span className="sr-only">. {visible.map(pageSpeech).join(" ")}</span>}
          </p>
        </div>
        <button type="button" onClick={switchMode} className="tombol tombol-garis border-white/60">
          {book ? <RectangleVertical className="size-5" /> : <BookOpen className="size-5" />}
          {book ? "Per halaman" : folding ? "Lipatan 3D" : "Buku 3D"}
        </button>
      </div>
    </section>
  );
}
