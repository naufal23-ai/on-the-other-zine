"use client";

import { useMemo } from "react";
import { PrintButton } from "@/components/PrintButton";
import { SheetPreview } from "@/components/SheetPreview";
import { createProject } from "@/lib/starter";
import { describeJob, paperLabel } from "@/lib/templates";
import type { ZineProject } from "@/types/zine";

export function PrinterCounter() {
  const project = useMemo<ZineProject>(
    () => ({ ...createProject("mini-8"), paperSize: "A3+", includeBleedMarks: true }),
    []
  );
  const info = describeJob({
    templateId: project.templateId,
    paperSize: project.paperSize,
    withMarks: true,
    pageCount: 8,
  });
  const facts = [
    ["Yang dicetak", "Halaman 3"],
    ["Kertas", paperLabel(project.paperSize)],
    ["Sisi", info.sides],
    ["Skala", "100%, jangan Fit to Page"],
    ["Jenis kertas", project.paperStock],
    ["Ukuran jadi", info.finished],
  ];

  return (
    <section className="meja-kasir selalu-terang">
      <div className="lebar grid items-center gap-x-14 gap-y-12 py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-28">
        <div>
          <h2 className="judul text-5xl sm:text-6xl">Tukang cetaknya tidak perlu bertanya.</h2>
          <p className="mt-6 max-w-[36rem] text-lg">
            Tiap PDF dibuka dengan kartu instruksi: kertas apa, bolak-balik atau tidak, dibalik di
            sisi mana, dilipat di garis mana. Halamannya sudah diputar dan diurutkan. Dialog cetak
            yang mendukung bahkan langsung terisi skala 100% dan sisi baliknya.
          </p>
          <p className="mt-4 max-w-[36rem] text-lg">
            Di pojok kartu ada garis 50 mm. Tempelkan penggaris: kalau pas, ukuran cetaknya benar.
          </p>
          <div className="mt-7">
            <PrintButton project={project} className="tombol tombol-tinta min-h-13 px-6 text-lg">
              Unduh contoh PDF
            </PrintButton>
          </div>
        </div>

        <div className="ruang-kartu relative min-w-0 pb-6 sm:pb-24">
          <div className="celah-cetak sm:mr-16">
            <SheetPreview project={project} className="shadow-angkat" />
          </div>
          <div className="kartu-instruksi relative mt-5 bg-kertas-terang p-5 shadow-angkat sm:absolute sm:right-0 sm:-bottom-2 sm:mt-0 sm:w-[24rem] sm:rotate-[1.5deg]">
            <p className="text-lg leading-tight font-bold">Kartu instruksi tukang cetak</p>
            <dl className="mt-3 text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-t border-garis py-1.5">
                  <dt className="shrink-0 text-tinta-2">{label}</dt>
                  <dd className="text-right font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
