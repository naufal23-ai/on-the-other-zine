"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { context2d } from "@/lib/render/images";
import { drawStitch } from "@/lib/render/stitch";
import { STITCH_CELLS, fits, flipRows, mirrorRows, placeRows, originOf, rewrite, stitchStats } from "@/lib/stitch";
import { THREAD } from "@/lib/starter-stitch";
import { STITCH_FONTS, STITCH_FONT_IDS, wordRows } from "@/lib/stitch-fonts";
import { MOTIF_GROUPS, STITCH_MOTIFS, crossesOf, type MotifGroup, type StitchMotif } from "@/lib/stitch-motifs";
import type { CanvasElement, StitchCanvasElement, StitchFontId } from "@/types/zine";
import { Swatches } from "./Inspector";

const THUMB = 120;

function MotifThumb({ rows, color, accent }: { rows: string[]; color: string; accent: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const ctx = context2d(ref.current);
    const cell = Math.min(THUMB / rows[0].length, THUMB / rows.length, THUMB / 9) * 0.92;
    ctx.clearRect(0, 0, THUMB, THUMB);
    ctx.save();
    ctx.translate((THUMB - rows[0].length * cell) / 2, (THUMB - rows.length * cell) / 2);
    const el: StitchCanvasElement = { id: "", type: "stitch", ...placeRows(rows, [0, 0]), rotation: 0, zIndex: 0, color, accent, label: "" };
    drawStitch(ctx, el, cell * STITCH_CELLS, "sulam");
    ctx.restore();
  }, [rows, color, accent]);
  return <canvas ref={ref} width={THUMB} height={THUMB} aria-hidden="true" className="mx-auto block size-14 bg-[#f6f1e4]" />;
}

/** Contoh hurufnya memakai tulisan yang sedang diketik, atau nama fontnya. */
function WordPreview({ text, font }: { text: string; font: StitchFontId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const typed = wordRows(text, font);
  const name = STITCH_FONTS[font].name;
  // Yang terlalu lebar diganti huruf depannya, supaya silangnya tetap terbaca.
  const rows = [typed, wordRows(name, font), wordRows(name[0], font)].find(fits)!;
  const key = rows.join("\n");
  useEffect(() => {
    if (!ref.current) return;
    const drawn = key.split("\n");
    const [w, h] = [ref.current.width, ref.current.height];
    const ctx = context2d(ref.current);
    const cell = Math.min((w * 0.94) / drawn[0].length, (h * 0.88) / drawn.length, 14);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate((w - drawn[0].length * cell) / 2, (h - drawn.length * cell) / 2);
    const el: StitchCanvasElement = {
      id: "",
      type: "stitch",
      ...placeRows(drawn, [0, 0]),
      rotation: 0,
      zIndex: 0,
      color: THREAD.merah,
      accent: THREAD.kuning,
      label: "",
    };
    drawStitch(ctx, el, cell * STITCH_CELLS, "sulam");
    ctx.restore();
  }, [key]);
  return <canvas ref={ref} width={520} height={200} role="img" aria-label={`Contoh huruf ${name}`} className="mx-auto mt-2 block w-full max-w-90 bg-[#f6f1e4]" />;
}

function FontPicker({ id, value, text, onPick }: { id: string; value: StitchFontId; text: string; onPick: (font: StitchFontId) => void }) {
  return (
    <>
      <select id={id} value={value} onChange={(e) => onPick(e.target.value as StitchFontId)} className="isian">
        {STITCH_FONT_IDS.map((font) => (
          <option key={font} value={font}>
            {STITCH_FONTS[font].name}, {STITCH_FONTS[font].look}
          </option>
        ))}
      </select>
      <WordPreview text={text} font={value} />
      <p className="mt-1.5 text-sm text-tinta-2">
        {STITCH_FONTS[value].note} Tingginya {STITCH_FONTS[value].height} kotak.
      </p>
    </>
  );
}

interface MotifPanelProps {
  color: string;
  accent: string;
  onMotif: (motif: StitchMotif) => void;
  onWord: (text: string, font: StitchFontId, rows: string[]) => void;
  onClose: () => void;
}

/** Pilihan motif bawaan dan tulisan yang diubah jadi silang. */
export function MotifPanel({ color, accent, onMotif, onWord, onClose }: MotifPanelProps) {
  const id = useId();
  const [text, setText] = useState("");
  const [font, setFont] = useState<StitchFontId>("kotak");
  const [group, setGroup] = useState<MotifGroup>("hewan");
  const rows = wordRows(text, font);
  const tooWide = rows.length > 0 && !fits(rows);
  return (
    <div className="absolute inset-x-3 bottom-32 z-10 max-h-[62%] space-y-4 overflow-y-auto bg-kertas-terang p-3 shadow-angkat lg:inset-x-auto lg:top-3 lg:bottom-auto lg:left-3 lg:max-h-[calc(100%-9rem)] lg:w-72">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Pilih motif</h2>
        <button type="button" onClick={onClose} aria-label="Tutup motif" className="grid size-9 place-items-center">
          <X className="size-4" />
        </button>
      </div>
      <div role="group" aria-label="Kelompok motif" className="flex flex-wrap gap-1.5">
        {(Object.keys(MOTIF_GROUPS) as MotifGroup[]).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={group === g}
            onClick={() => setGroup(g)}
            className="tombol tombol-garis min-h-9 px-2.5 text-sm aria-pressed:border-tinta aria-pressed:bg-tinta aria-pressed:text-kertas-terang"
          >
            {MOTIF_GROUPS[g]}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-4 gap-1">
        {STITCH_MOTIFS.filter((m) => m.group === group).map((m) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => onMotif(m)}
              className="w-full rounded-[3px] p-1.5 text-center text-xs hover:bg-kertas-redup"
            >
              <MotifThumb rows={m.rows} color={color} accent={accent} />
              <span className="mt-1 block leading-tight">{m.name}</span>
              <span className="block text-tinta-2">{crossesOf(m)} silang</span>
            </button>
          </li>
        ))}
      </ul>
      <form
        className="space-y-2 border-t border-garis pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (rows.length && !tooWide) onWord(text, font, rows);
        }}
      >
        <label htmlFor={`${id}-kata`} className="label">
          Sulam tulisan
        </label>
        <textarea id={`${id}-kata`} rows={2} value={text} maxLength={48} placeholder="Nama atau satu kata" onChange={(e) => setText(e.target.value)} className="isian resize-none" />
        <label htmlFor={`${id}-huruf`} className="sr-only">
          Huruf sulam
        </label>
        <FontPicker id={`${id}-huruf`} value={font} text={text} onPick={setFont} />
        {tooWide && (
          <p role="alert" className="text-sm text-merah">
            Tidak muat di satu kartu. Pecah jadi dua baris, pendekkan, atau pilih huruf Kecil.
          </p>
        )}
        <button type="submit" disabled={!rows.length || tooWide} className="tombol tombol-garis w-full">
          Tambah tulisan
        </button>
      </form>
    </div>
  );
}

/** Pengaturan satu sulaman yang dipilih. */
export function StitchFields({
  el,
  onChange,
}: {
  el: StitchCanvasElement;
  onChange: (patch: Partial<CanvasElement>, key?: string) => void;
}) {
  const id = useId();
  /** Ketikan yang belum bisa jadi silang; selain itu isian mengikuti sulamannya. */
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? el.text ?? "";
  const problem = draft === null ? "" : draft.trim() ? "Tidak muat di kartu. Pecah jadi dua baris, pendekkan, atau pilih huruf Kecil." : "Tulis minimal satu huruf.";
  const { crosses } = stitchStats([el]);

  const write = (value: string, font: StitchFontId) => {
    const next = rewrite(el, value, font);
    setDraft(next ? null : value);
    if (next) onChange({ ...next, text: value, font, label: value }, "tulisan");
  };
  const turn = (rows: string[]) => onChange({ ...placeRows(rows, originOf(el)) });

  return (
    <>
      {el.text !== undefined && (
        <div className="space-y-2">
          <label htmlFor={`${id}-teks`} className="label">
            Tulisan
          </label>
          <textarea id={`${id}-teks`} rows={2} value={text} maxLength={48} onChange={(e) => write(e.target.value, el.font ?? "kotak")} className="isian resize-none" />
          <label htmlFor={`${id}-huruf`} className="label">
            Huruf sulam
          </label>
          <FontPicker id={`${id}-huruf`} value={el.font ?? "kotak"} text={text} onPick={(font) => write(text, font)} />
          {problem && (
            <p role="alert" className="text-sm text-merah">
              {problem}
            </p>
          )}
        </div>
      )}
      <Swatches label="Warna benang" value={el.color} onPick={(color) => onChange({ color }, "warna")} />
      {el.rows.some((row) => row.includes("o")) && (
        <Swatches label="Warna benang kedua" value={el.accent} onPick={(accent) => onChange({ accent }, "aksen")} />
      )}
      {el.text === undefined && (
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={() => turn(mirrorRows(el.rows))} className="tombol tombol-garis min-h-10 px-1.5 text-sm">
            Balik kiri-kanan
          </button>
          <button type="button" onClick={() => turn(flipRows(el.rows))} className="tombol tombol-garis min-h-10 px-1.5 text-sm">
            Balik atas-bawah
          </button>
        </div>
      )}
      <p className="text-sm text-tinta-2">
        {crosses} silang. Pakai alat Jarum untuk menambah atau membuang kotaknya satu per satu.
      </p>
    </>
  );
}

/** Hitungan seluruh kartu, untuk belanja benang. */
export function StitchSummary({ elements }: { elements: CanvasElement[] }) {
  const { crosses, holes, meters } = stitchStats(elements);
  if (!crosses) return null;
  return (
    <div>
      <p className="label">Yang harus disulam</p>
      <p className="text-sm text-tinta-2">
        {crosses} silang, {holes} lubang, kira-kira {String(meters).replace(".", ",")} m benang tiga helai.
      </p>
    </div>
  );
}
