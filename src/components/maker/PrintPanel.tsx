"use client";

import { CircleCheck, TriangleAlert } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { PrintButton } from "@/components/PrintButton";
import { SheetPreview } from "@/components/SheetPreview";
import { impose, sideName } from "@/lib/imposition";
import { checkProject } from "@/lib/preflight";
import { preparePage } from "@/lib/render/page";
import { COLOR_MODES, PAPER_SIZES, PAPER_STOCKS, ZINE_TEMPLATES, cutsOwnShape, describeJob, hasTutorial, pageLabel } from "@/lib/templates";
import type { PaperSizeId, PaperStockId, PrintColorMode, ZineProject } from "@/types/zine";

interface Props {
  project: ZineProject;
  onChange: (patch: Partial<ZineProject>, key?: string) => void;
  onGoToPage: (index: number) => void;
}

function Choice<T extends string>({
  legend,
  name,
  value,
  options,
  onPick,
}: {
  legend: string;
  name: string;
  value: T;
  options: Array<{ id: T; label: string; note: string }>;
  onPick: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="grid grid-cols-3 gap-1.5">
        {options.map((o) => (
          <label
            key={o.id}
            className="cursor-pointer rounded-[3px] border-[1.5px] border-garis-tegas px-2 py-2.5 text-center text-sm font-semibold has-checked:border-tinta has-checked:bg-tinta has-checked:text-kertas-terang has-focus-visible:outline-3 has-focus-visible:outline-riso"
          >
            <input
              type="radio"
              name={name}
              checked={value === o.id}
              onChange={() => onPick(o.id)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-sm text-tinta-2">{options.find((o) => o.id === value)?.note}</p>
    </fieldset>
  );
}

function Check({
  label,
  note,
  checked,
  onChange,
}: {
  label: string;
  note: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-5 shrink-0 accent-tinta"
      />
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-tinta-2">{note}</span>
      </span>
    </label>
  );
}

export function PrintPanel({ project, onChange, onGoToPage }: Props) {
  const id = useId();
  const [side, setSide] = useState(0);
  const [imagesReady, setImagesReady] = useState(false);
  const template = ZINE_TEMPLATES[project.templateId];
  const plan = useMemo(
    () => impose(project.templateId, project.paperSize, project.includeBleedMarks, project.pages.length),
    [project.templateId, project.paperSize, project.includeBleedMarks, project.pages.length]
  );
  const info = describeJob({
    templateId: project.templateId,
    paperSize: project.paperSize,
    withMarks: project.includeBleedMarks,
    pageCount: project.pages.length,
  });

  useEffect(() => {
    let alive = true;
    Promise.all([...project.pages, project.posterBack].map(preparePage)).then(
      () => alive && setImagesReady(true)
    );
    return () => {
      alive = false;
    };
  }, [project.pages, project.posterBack]);

  const findings = useMemo(() => (imagesReady ? checkProject(project) : []), [project, imagesReady]);
  const current = Math.min(side, plan.sides.length - 1);

  return (
    <div className="grid gap-8 p-5 lg:grid-cols-[22rem_minmax(0,1fr)] lg:p-7">
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${id}-judul`} className="label">
              Judul
            </label>
            <input
              id={`${id}-judul`}
              value={project.title}
              maxLength={100}
              onChange={(e) => onChange({ title: e.target.value }, "judul")}
              className="isian"
            />
          </div>
          <div>
            <label htmlFor={`${id}-pembuat`} className="label">
              Pembuat
            </label>
            <input
              id={`${id}-pembuat`}
              value={project.authorName}
              maxLength={80}
              onChange={(e) => onChange({ authorName: e.target.value }, "pembuat")}
              className="isian"
            />
          </div>
        </div>

        <Choice
          legend="Kertas"
          name={`${id}-kertas`}
          value={project.paperSize}
          options={(Object.keys(PAPER_SIZES) as PaperSizeId[]).map((p) => ({ id: p, ...PAPER_SIZES[p] }))}
          onPick={(paperSize) => onChange({ paperSize })}
        />
        <Choice
          legend="Warna"
          name={`${id}-warna`}
          value={project.colorMode}
          options={(Object.keys(COLOR_MODES) as PrintColorMode[]).map((m) => ({ id: m, ...COLOR_MODES[m] }))}
          onPick={(colorMode) => onChange({ colorMode })}
        />
        <div>
          <label htmlFor={`${id}-jenis`} className="label">
            Jenis kertas yang diminta
          </label>
          <select
            id={`${id}-jenis`}
            value={project.paperStock}
            onChange={(e) => onChange({ paperStock: e.target.value as PaperStockId })}
            className="isian"
          >
            {PAPER_STOCKS.map((stock) => (
              <option key={stock}>{stock}</option>
            ))}
          </select>
        </div>

        <div className="space-y-4">
          {/* Yang digunting mengikuti bentuknya sendiri selalu punya bleed. */}
          {!cutsOwnShape(project.templateId) && (
            <Check
              label="Warna sampai ke tepi"
              note={
                project.paperSize === "A3+"
                  ? "Bleed 3 mm dan tanda potong. Dipotong jadi A3 pas."
                  : "Bleed 3 mm dan tanda potong. Zine-nya jadi sedikit lebih kecil setelah dipotong."
              }
              checked={project.includeBleedMarks}
              onChange={(includeBleedMarks) => onChange({ includeBleedMarks })}
            />
          )}
          {plan.sides.some((s) => s.lines.some((line) => line.kind === "lipat")) && (
            <Check
              label="Garis lipat tercetak"
              note={
                cutsOwnShape(project.templateId)
                  ? "Garis lipat ikut tercetak tipis. Garis guntingnya selalu tercetak."
                  : template.needsCut
                    ? "Garis lipat putus-putus dan garis gunting ikut tercetak tipis."
                    : "Garis lipat putus-putus ikut tercetak tipis."
              }
              checked={project.includeFoldLines}
              onChange={(includeFoldLines) => onChange({ includeFoldLines })}
            />
          )}
          <Check
            label="Kartu instruksi tukang cetak"
            note={`Dua halaman pertama: ukuran, sisi balik, skala, dan cara ${template.category === "zine" ? "melipat" : "merakit"}.`}
            checked={project.includeOperatorSheet}
            onChange={(includeOperatorSheet) => onChange({ includeOperatorSheet })}
          />
          {hasTutorial(project.templateId) && (
            <Check
              label="Tutorial merakit bergambar"
              note="Di akhir PDF, untukmu dan pembacamu: tiap langkah dengan gambar halamanmu sendiri."
              checked={project.includeTutorial ?? true}
              onChange={(includeTutorial) => onChange({ includeTutorial })}
            />
          )}
        </div>
      </div>

      <div className="min-w-0">
        {plan.sides.length > 1 && (
          <div role="group" aria-label="Sisi lembar" className="mb-3 flex flex-wrap gap-1.5">
            {plan.sides.map((s, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={i === current}
                onClick={() => setSide(i)}
                className="tombol tombol-garis min-h-10 px-3 text-sm aria-pressed:border-tinta aria-pressed:bg-tinta aria-pressed:text-kertas-terang"
              >
                {sideName(s)}
              </button>
            ))}
          </div>
        )}
        <div className="bg-kertas-redup p-4 sm:p-6">
          <div className="shadow-kertas">
            <SheetPreview project={project} sideIndex={current} />
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          {[
            ["Sisi", info.sides],
            [template.copies ? "Sekali cetak" : template.category === "zine" ? "Untuk 1 zine" : "Untuk 1 set", info.paper],
            ["Ukuran jadi", info.finished],
            ...(info.poster ? [["Dibuka penuh", info.poster]] : []),
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-tinta-2">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-6 border-t border-garis pt-5">
          <h3 className="flex items-center gap-2 font-bold">
            {findings.length === 0 ? (
              <>
                <CircleCheck className="size-5 text-[var(--hijau-ok)]" /> Tidak ada yang perlu
                diperbaiki
              </>
            ) : (
              <>
                <TriangleAlert className="size-5 text-merah" /> Periksa dulu {findings.length} hal
                ini
              </>
            )}
          </h3>
          {findings.length > 0 && (
            <ul className="mt-2 max-h-44 overflow-y-auto">
              {findings.map((f) => (
                <li key={`${f.pageIndex}-${f.message}`}>
                  <button
                    type="button"
                    onClick={() => onGoToPage(f.pageIndex)}
                    className="w-full py-1.5 text-left text-sm hover:underline"
                  >
                    <strong>
                      {f.pageIndex >= project.pages.length
                        ? (template.poster?.label ?? "Poster")
                        : pageLabel(project.templateId, f.pageIndex, project.pages.length)}
                    </strong>{" "}
                    {f.message}.
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="mt-6">
          <PrintButton project={project} className="tombol tombol-utama min-h-13 px-6 text-lg">
            Unduh PDF siap cetak
          </PrintButton>
        </div>
      </div>
    </div>
  );
}
