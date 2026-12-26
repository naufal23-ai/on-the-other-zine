/**
 * Kalender Kartu Cincin: 13 kartu tegak 1 : 2 yang digantung di dua cincin.
 * Tidak ada lipatan dan tidak ada lem.
 *
 * Dua belas kartu bulan pas empat lembar. Sampulnya di lembar sendiri supaya
 * bisa dicetak di kalkir: kartu Januari membayang di baliknya. Lembar itu
 * memuat tiga sampul kembar, karena tinta di kalkir gampang tergores.
 */
import { MONTHS } from "./calendar.ts";
import type { EditorGuide, Pt } from "./twist.ts";

export const RING_CARDS = 13;
export const RING_PER_SHEET = 3;
/** Lebar dibagi tinggi kartu. */
export const RING_ASPECT = 0.49;
export const RING_MARGIN_MM = 8;
export const RING_BLEED_MM = 3;
/** Titik tengah kedua lubang, pecahan lebar dan tinggi kartu. */
export const RING_HOLES: Pt[] = [
  [0.33, 0.045],
  [0.67, 0.045],
];
/** Jalur cincin di tepi atas, pecahan tinggi kartu, di luar jarak aman biasa. */
export const RING_BINDING = 0.05;

export const RING_LABELS: string[] = ["Sampul", ...MONTHS];

/** Halaman (mulai 1) di tiap lembar: empat lembar bulan, lalu lembar sampul. */
export const RING_SHEETS: number[][] = [
  ...Array.from({ length: 4 }, (_, s) => Array.from({ length: RING_PER_SHEET }, (_, i) => 2 + s * RING_PER_SHEET + i)),
  Array.from({ length: RING_PER_SHEET }, () => 1),
];

export function ringLayout(paperW: number, paperH: number) {
  const gap = RING_BLEED_MM * 2;
  const n = RING_PER_SHEET;
  const h = Math.min(paperH - RING_MARGIN_MM * 2, (paperW - RING_MARGIN_MM * 2 - gap * (n - 1)) / n / RING_ASPECT);
  const w = h * RING_ASPECT;
  const w2 = w * n + gap * (n - 1);
  const x = (paperW - w2) / 2;
  return { w, h, x, y: (paperH - h) / 2, w2, h2: h, cols: Array.from({ length: n }, (_, i) => x + i * (w + gap)) };
}

export function ringGuides(): EditorGuide[] {
  // Lubang bundar di halaman 0,49 : 1, jadi lonjong dalam persen.
  const r = 1.4;
  return RING_HOLES.map(([cx, cy]) => ({
    points: Array.from({ length: 16 }, (_, i): Pt => {
      const a = (i / 16) * Math.PI * 2;
      return [cx * 100 + (r / RING_ASPECT) * Math.cos(a), cy * 100 + r * Math.sin(a)];
    }),
    closed: true,
    style: "sambungan" as const,
  }));
}
