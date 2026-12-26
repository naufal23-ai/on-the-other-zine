/**
 * Kalender Meja Spiral: 13 daun mendatar yang dijilid di tepi panjang atas dan
 * digantung di dudukan segitiga.
 *
 * Kuncinya ada di urutan halaman. Daun dibalik melewati spiral ke sisi belakang
 * dudukan, jadi gambar suatu bulan dicetak di BALIK daun sebelumnya. Yang duduk
 * di depan melihat tanggal Januari, yang duduk di seberang melihat gambarnya.
 *
 *   daun 1    depan: sampul            balik: gambar Januari
 *   daun 2    depan: tanggal Januari   balik: gambar Februari
 *   ...
 *   daun 13   depan: tanggal Desember  balik: penutup
 *
 * Halaman 27 jaring-jaring dudukan, halaman 28 stiker penanda.
 */
import { MONTHS } from "./calendar.ts";
import type { EditorGuide } from "./twist.ts";

export const DESK_LEAVES = 13;
export const DESK_STAND = DESK_LEAVES * 2 + 1;
export const DESK_STICKERS = DESK_STAND + 1;
export const DESK_PAGES = DESK_STICKERS;

/** Lebar dibagi tinggi daun. */
export const DESK_ASPECT = 1.45;
export const DESK_MARGIN_MM = 8;
export const DESK_BLEED_MM = 3;

/** Bagian dudukan, pecahan tinggi daun. Panelnya 5% lebih tinggi: bibirnya mengintip di bawah daun. */
export const PANEL = 1.05;
export const BASE = 0.6;
export const GLUE = 0.15;
export const NET = PANEL * 2 + BASE + GLUE;
/** Sudut tiap panel dari garis tegak (radian). */
export const LEAN = Math.asin(BASE / 2 / PANEL);

/** Lubang untuk cincin, bila tidak dijilid spiral: pecahan lebar, lalu mm dari tepi atas. */
export const DESK_HOLES = [0.2, 0.8];
export const DESK_HOLE_MM = 7;
export const HOLE_RADIUS_MM = 2.5;
/** Jalur spiral di tepi atas, pecahan tinggi daun, di luar jarak aman biasa. */
export const DESK_BINDING = 0.07;

export const DESK_LABELS: string[] = [
  "Sampul depan",
  ...MONTHS.flatMap((name) => [`Gambar ${name}`, `Tanggal ${name}`]),
  "Penutup",
  "Dudukan",
  "Stiker penanda",
];

/** Halaman depan dan balik daun ke-i (mulai 0). */
export const leafPages = (i: number): [number, number] => [2 * i + 1, 2 * i + 2];

/** Ukuran di lembar, milimeter: 2 × 2 daun, atau satu jaring dudukan direbahkan. */
export function deskLayout(paperW: number, paperH: number) {
  const gap = DESK_BLEED_MM * 2;
  const h = Math.min(
    (paperH - DESK_MARGIN_MM * 2 - gap) / 2,
    (paperW - DESK_MARGIN_MM * 2 - gap) / 2 / DESK_ASPECT,
    (paperW - DESK_MARGIN_MM * 2) / NET
  );
  const w = h * DESK_ASPECT;
  const x = (paperW - w * 2 - gap) / 2;
  const y = (paperH - h * 2 - gap) / 2;
  return {
    w,
    h,
    x,
    y,
    w2: w * 2 + gap,
    h2: h * 2 + gap,
    cols: [x, x + w + gap],
    rows: [y, y + h + gap],
    /** Jaring dudukan rebah: panjangnya sejajar sisi panjang kertas. */
    net: { x: (paperW - h * NET) / 2, y: (paperH - w) / 2, w: h * NET, h: w },
  };
}

/** Garis lipat jaring dudukan dari atas ke bawah, pecahan tinggi jaring. */
export const NET_FOLDS = [PANEL, PANEL * 2, PANEL * 2 + BASE].map((v) => v / NET);

export function deskGuides(index: number): EditorGuide[] {
  if (index + 1 === DESK_STAND) {
    return NET_FOLDS.map((v) => ({ points: [[0, v * 100], [100, v * 100]], style: "gunung" as const }));
  }
  if (index + 1 === DESK_STICKERS) return [];
  const y = DESK_BINDING * 100;
  return [{ points: [[0, 0], [100, 0], [100, y], [0, y]], closed: true, style: "tertutup" }];
}
