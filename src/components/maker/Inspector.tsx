"use client";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Trash2,
} from "lucide-react";
import { useId } from "react";
import { MONTHS, holidaysComplete, parseDays } from "@/lib/calendar";
import { StitchFields, StitchSummary } from "./StitchPanel";
import { EDITOR_FONTS } from "@/lib/render/fonts";
import { STICKERS } from "@/lib/render/stickers";
import type { CanvasElement, EditorFontId, ElementFilter, ZinePage } from "@/types/zine";

export const INKS = [
  ["#161513", "Hitam"],
  ["#fffdf6", "Putih kertas"],
  ["#f6f1e4", "Bookpaper"],
  ["#ff4f9a", "Merah muda"],
  ["#d93a22", "Merah"],
  ["#f08c2e", "Oranye"],
  ["#ffd02e", "Kuning"],
  ["#0f6b52", "Hijau"],
  ["#1d4fb8", "Biru"],
  ["#fbd9e4", "Merah muda pucat"],
] as const;

const FILTERS: Array<[ElementFilter, string]> = [
  ["none", "Asli"],
  ["halftone", "Raster titik"],
  ["risograph", "Riso"],
  ["monochrome", "Hitam putih"],
  ["warm-paper", "Kertas tua"],
];

export function Swatches({
  label,
  value,
  onPick,
}: {
  label: string;
  value: string;
  onPick: (color: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <p className="label" id={id}>
        {label}
      </p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-1.5">
        {INKS.map(([hex, name]) => (
          <button
            key={hex}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={value.toLowerCase() === hex}
            onClick={() => onPick(hex)}
            className="size-9 rounded-[3px] border border-garis-tegas aria-pressed:outline-3 aria-pressed:outline-offset-2 aria-pressed:outline-tinta"
            style={{ background: hex }}
          />
        ))}
        <label
          title="Warna lain"
          className="relative grid size-9 cursor-pointer place-items-center rounded-[3px] border border-garis-tegas bg-[conic-gradient(#d93a22,#ffd02e,#0f6b52,#1d4fb8,#ff4f9a,#d93a22)] has-focus-visible:outline-3 has-focus-visible:outline-riso"
        >
          <span className="sr-only">Warna lain</span>
          <input
            type="color"
            value={value}
            onChange={(e) => onPick(e.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label flex justify-between">
        {label}
        <span className="font-mono text-xs font-normal">
          {Math.round(value)}
          {unit}
        </span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="geser"
      />
    </div>
  );
}

const toggle =
  "tombol tombol-garis min-h-10 px-3 aria-pressed:bg-tinta aria-pressed:text-kertas-terang aria-pressed:border-tinta";

interface ElementProps {
  el: CanvasElement;
  onChange: (patch: Partial<CanvasElement>, key?: string) => void;
  onRestack: (direction: 1 | -1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

export function ElementInspector({ el, onChange, onRestack, onDuplicate, onRemove }: ElementProps) {
  const id = useId();
  return (
    <div className="space-y-5">
      {el.type === "text" && (
        <>
          <div>
            <label htmlFor={`${id}-isi`} className="label">
              Isi teks
            </label>
            <textarea
              id={`${id}-isi`}
              rows={4}
              value={el.text}
              onChange={(e) => onChange({ text: e.target.value }, "isi")}
              className="isian resize-y"
            />
          </div>
          <div>
            <p className="label" id={`${id}-huruf`}>
              Huruf
            </p>
            <div role="group" aria-labelledby={`${id}-huruf`} className="grid grid-cols-2 gap-1.5">
              {(Object.keys(EDITOR_FONTS) as EditorFontId[]).map((font) => (
                <button
                  key={font}
                  type="button"
                  aria-pressed={el.font === font}
                  onClick={() => onChange({ font })}
                  className={`${toggle} justify-start text-lg`}
                  style={{ fontFamily: `var(${EDITOR_FONTS[font].cssVar})`, fontWeight: font === "potong" ? 900 : 400 }}
                >
                  {EDITOR_FONTS[font].label}
                </button>
              ))}
            </div>
          </div>
          <Slider label="Ukuran" value={el.fontSize} min={8} max={200} onChange={(fontSize) => onChange({ fontSize }, "ukuran")} />
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["left", "Rata kiri", AlignLeft],
                ["center", "Rata tengah", AlignCenter],
                ["right", "Rata kanan", AlignRight],
              ] as const
            ).map(([align, label, Icon]) => (
              <button
                key={align}
                type="button"
                aria-label={label}
                title={label}
                aria-pressed={el.align === align}
                onClick={() => onChange({ align })}
                className={toggle}
              >
                <Icon className="size-4" />
              </button>
            ))}
            <button
              type="button"
              aria-pressed={el.weight === "bold"}
              onClick={() => onChange({ weight: el.weight === "bold" ? "normal" : "bold" })}
              className={toggle}
            >
              Tebal
            </button>
            <button
              type="button"
              aria-pressed={Boolean(el.bgColor)}
              onClick={() => onChange({ bgColor: el.bgColor ? undefined : "#ffd02e" })}
              className={toggle}
            >
              Alas
            </button>
          </div>
          <Swatches label="Warna huruf" value={el.color} onPick={(color) => onChange({ color }, "warna")} />
          {el.bgColor && (
            <Swatches label="Warna alas" value={el.bgColor} onPick={(bgColor) => onChange({ bgColor }, "alas")} />
          )}
        </>
      )}

      {el.type === "image" && (
        <>
          <div>
            <p className="label" id={`${id}-efek`}>
              Efek cetak
            </p>
            <div role="group" aria-labelledby={`${id}-efek`} className="grid grid-cols-2 gap-1.5">
              {FILTERS.map(([filter, label]) => (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={el.filter === filter}
                  onClick={() => onChange({ filter })}
                  className={toggle}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={Boolean(el.withTape)}
                onClick={() => onChange({ withTape: !el.withTape })}
                className={toggle}
              >
                Selotip
              </button>
            </div>
          </div>
          <Slider
            label="Kepekatan"
            value={el.opacity * 100}
            min={10}
            max={100}
            unit="%"
            onChange={(v) => onChange({ opacity: v / 100 }, "pekat")}
          />
        </>
      )}

      {el.type === "calendar" && (
        <>
          <div>
            <label htmlFor={`${id}-bulan`} className="label">
              Bulan
            </label>
            <select
              id={`${id}-bulan`}
              value={el.month}
              onChange={(e) => onChange({ month: Number(e.target.value) })}
              className="isian"
            >
              {MONTHS.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-lingkar`} className="label">
              Tanggal yang dilingkari
            </label>
            <input
              id={`${id}-lingkar`}
              // Diketik bebas, dibaca saat selesai: koma di tengah ketikan tidak boleh hilang.
              key={el.marked.join()}
              defaultValue={el.marked.join(", ")}
              inputMode="numeric"
              placeholder="Contoh: 3, 17"
              onBlur={(e) => onChange({ marked: parseDays(e.target.value) })}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              className="isian"
            />
            <p className="mt-1.5 text-sm text-tinta-2">Ulang tahun, tenggat, atau apa pun yang tidak boleh lewat.</p>
          </div>
          <div>
            <button
              type="button"
              aria-pressed={el.showNames}
              onClick={() => onChange({ showNames: !el.showNames })}
              className={toggle}
            >
              Nama tanggal merah
            </button>
            {!holidaysComplete(el.year) && (
              <p className="mt-1.5 text-sm text-tinta-2">
                Untuk {el.year} baru ada tanggal merah yang tetap. Idulfitri, Nyepi, dan lainnya lingkari sendiri setelah
                diumumkan.
              </p>
            )}
          </div>
          <Swatches label="Warna angka" value={el.color} onPick={(color) => onChange({ color }, "warna")} />
          <Swatches label="Warna tanggal merah" value={el.accent} onPick={(accent) => onChange({ accent }, "aksen")} />
        </>
      )}

      {el.type === "stitch" && <StitchFields key={el.id} el={el} onChange={onChange} />}

      {el.type === "sticker" && (
        <>
          {!["paper-clip", "coffee-ring", "scissor-guide"].includes(el.sticker) && (
            <div>
              <label htmlFor={`${id}-label`} className="label">
                Tulisan di stiker
              </label>
              <input
                id={`${id}-label`}
                value={el.label ?? ""}
                maxLength={28}
                onChange={(e) => onChange({ label: e.target.value }, "label")}
                className="isian"
              />
            </div>
          )}
          <Swatches label="Warna stiker" value={el.color} onPick={(color) => onChange({ color }, "warna")} />
        </>
      )}

      {el.type === "doodle" && (
        <>
          <Slider label="Tebal garis" value={el.strokeWidth} min={1} max={24} onChange={(strokeWidth) => onChange({ strokeWidth }, "tebal")} />
          <Swatches label="Warna garis" value={el.color} onPick={(color) => onChange({ color }, "warna")} />
        </>
      )}

      {/* Sulaman menempel di kisi lubang, jadi tidak bisa miring. */}
      {el.type !== "stitch" && (
        <Slider label="Putar" value={el.rotation} min={-180} max={180} unit="°" onChange={(rotation) => onChange({ rotation }, "putar")} />
      )}

      <div className="grid grid-cols-2 gap-1.5 border-t border-garis pt-5">
        <button type="button" onClick={() => onRestack(1)} className="tombol tombol-garis min-h-10 px-1.5 text-sm whitespace-nowrap">
          <ArrowUp className="size-4" /> Ke depan
        </button>
        <button type="button" onClick={() => onRestack(-1)} className="tombol tombol-garis min-h-10 px-1.5 text-sm whitespace-nowrap">
          <ArrowDown className="size-4" /> Ke belakang
        </button>
        <button type="button" onClick={onDuplicate} className="tombol tombol-garis min-h-10 px-1.5 text-sm whitespace-nowrap">
          <Copy className="size-4" /> Gandakan
        </button>
        <button type="button" onClick={onRemove} className="tombol tombol-garis min-h-10 px-1.5 text-sm whitespace-nowrap text-merah">
          <Trash2 className="size-4" /> Hapus
        </button>
      </div>
    </div>
  );
}

export function describeElement(el: CanvasElement): string {
  switch (el.type) {
    case "text":
      return el.text.replace(/\s+/g, " ").slice(0, 32) || "Teks kosong";
    case "image":
      return el.alt || "Foto";
    case "sticker":
      return STICKERS[el.sticker].label;
    case "doodle":
      return "Coretan";
    case "stitch":
      return el.text ? `Sulaman "${el.text.replace(/\s+/g, " ")}"` : `Sulaman ${el.label.toLowerCase()}`;
    case "calendar":
      return `Tanggal ${MONTHS[el.month - 1]} ${el.year}`;
  }
}

interface PageProps {
  page: ZinePage;
  isPoster: boolean;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onBackground: (color: string) => void;
  onMove: (direction: 1 | -1) => void;
  onClear: () => void;
  onSelect: (id: string) => void;
  /** Halaman yang disulam: alatnya Motif dan Jarum, bukan stiker dan coret. */
  stitchable?: boolean;
  /** Tahun kalender, diganti sekaligus di semua halaman. */
  year?: { value: number; options: number[]; onChange: (year: number) => void };
  pageCount?: {
    value: number;
    options: number[];
    onChange: (count: number) => void;
    /** Bawaan: jumlah halaman booklet staples. */
    label?: string;
    describe?: (count: number) => string;
    note?: string;
  };
}

export function PageInspector({
  page,
  isPoster,
  canMoveLeft,
  canMoveRight,
  onBackground,
  onMove,
  onClear,
  onSelect,
  stitchable,
  year,
  pageCount,
}: PageProps) {
  const id = useId();
  const stitches = page.elements.filter((el) => el.type === "stitch");
  // Titik di halaman pola disalin dari kartunya; mengubahnya di sini tidak ada gunanya.
  const copied = stitches.some((el) => el.guide);
  const layers = page.elements.filter((el) => !(el.type === "stitch" && el.guide)).sort((a, b) => b.zIndex - a.zIndex);
  return (
    <div className="space-y-5">
      <Swatches label="Warna halaman" value={page.backgroundColor} onPick={onBackground} />

      <div>
        <p className="label">Isi halaman</p>
        {layers.length === 0 ? (
          <p className="text-sm text-tinta-2">
            Kosong. Tambahkan {stitchable ? "motif, silang, teks, atau foto" : "teks, foto, stiker, atau coretan"} dari deretan alat.
          </p>
        ) : (
          <ul className="divide-y divide-garis border-y border-garis">
            {layers.map((el) => (
              <li key={el.id}>
                <button
                  type="button"
                  onClick={() => onSelect(el.id)}
                  className="block w-full truncate px-1 py-2 text-left text-sm hover:bg-kertas-redup"
                >
                  {describeElement(el)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {copied ? (
        <p className="text-sm text-tinta-2">
          Titik tusuknya disalin sendiri dari halaman Kartu. Ubah motifnya di sana, polanya langsung ikut.
        </p>
      ) : (
        <StitchSummary elements={stitches} />
      )}

      {year && (
        <div>
          <label htmlFor={`${id}-tahun`} className="label">
            Tahun kalender
          </label>
          <select
            id={`${id}-tahun`}
            value={year.value}
            onChange={(e) => year.onChange(Number(e.target.value))}
            className="isian"
          >
            {year.options.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <p className="mt-1.5 text-sm text-tinta-2">
            Berlaku untuk semua halaman, termasuk tulisan tahunnya.
            {!holidaysComplete(year.value) && " Tanggal merah yang berpindah belum ada untuk tahun ini."}
          </p>
        </div>
      )}

      {pageCount && (
        <div>
          <label htmlFor={`${id}-jumlah`} className="label">
            {pageCount.label ?? "Jumlah halaman"}
          </label>
          <select
            id={`${id}-jumlah`}
            value={pageCount.value}
            onChange={(e) => pageCount.onChange(Number(e.target.value))}
            className="isian"
          >
            {pageCount.options.map((n) => (
              <option key={n} value={n}>
                {pageCount.describe ? pageCount.describe(n) : `${n} halaman, ${n / 4} lembar`}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-sm text-tinta-2">
            {pageCount.note ??
              "Harus kelipatan empat supaya bisa distaples. Halaman ditambah atau dikurangi sebelum sampul belakang."}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5 border-t border-garis pt-5">
        {!isPoster && (
          <>
            <button type="button" disabled={!canMoveLeft} onClick={() => onMove(-1)} className="tombol tombol-garis min-h-10 px-1.5 text-sm whitespace-nowrap">
              <ArrowLeft className="size-4" /> Tukar kiri
            </button>
            <button type="button" disabled={!canMoveRight} onClick={() => onMove(1)} className="tombol tombol-garis min-h-10 px-1.5 text-sm whitespace-nowrap">
              Tukar kanan <ArrowRight className="size-4" />
            </button>
          </>
        )}
        <button
          type="button"
          disabled={page.elements.length === 0}
          onClick={onClear}
          className="tombol tombol-garis col-span-2 min-h-10 px-2 text-sm text-merah"
        >
          <Trash2 className="size-4" /> Kosongkan halaman
        </button>
      </div>
    </div>
  );
}
