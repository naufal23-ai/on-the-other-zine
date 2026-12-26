/**
 * Zine Terowongan (tunnel book): enam lapis yang ditarik jadi diorama.
 *
 * Halaman 1 bingkai intip, 2 sampai 5 lapis berlubang, 6 layar belakang utuh.
 * Semua dicetak satu sisi, dua lapis per lembar. Lapis 2 sampai 6 punya sayap di
 * kiri dan kanan: dinding yang ditekuk ke depan (jadi sisi tercetaknya di dalam
 * terowongan) dan tab lem yang menempel di balik lapis di depannya. Dinding
 * punya lipatan tengah ke dalam, supaya zinenya bisa rata lagi.
 *
 * Bentuk lubang hanya ditentukan di sini; editor, garis gunting, preflight, dan
 * simulator membaca bentuk yang sama.
 */
import type { EditorGuide, Pt } from "./twist.ts";

export const TUNNEL_LAYERS = 6;
/** Lebar dibagi tinggi halaman. */
export const TUNNEL_ASPECT = 2;
/** Dalam satu ruas dan lebar tab lem, pecahan tinggi halaman. */
export const WALL = 0.37;
export const TAB = 0.106;
export const TUNNEL_MARGIN_MM = 10;
export const TUNNEL_BLEED_MM = 3;
/** Pinggir lubang paling dekat ke tepi halaman (persen): tab lem tertutup di baliknya. */
export const HOLE_MARGIN = 8;

const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps: number): Pt[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });

/** Bendera segitiga menggantung di tepi atas lubang. */
const BUNTING: Pt[] = Array.from({ length: 8 }, (_, i): Pt[] => {
  const x = 9 + (i * 82) / 8;
  return [
    [x, 9],
    [x + 82 / 16, 18],
  ];
}).flat();

/**
 * Lubang tiap lapis, persen halaman, searah jarum jam mulai kiri atas. Tepi
 * bawahnya jadi siluet yang makin tinggi ke belakang, supaya semua lapis
 * terlihat bertumpuk dari depan.
 */
const HOLES: Pt[][] = [
  // 1. Bingkai: lengkung panggung. Bawahnya lebar untuk judul.
  [...arc(50, 44, 40, 34, 180, 360, 28), [90, 78], [10, 78]],
  // 2. Gerobak di kiri dan semak di kanan, di bawah untaian bendera.
  [
    ...BUNTING,
    [91, 9],
    [91, 62],
    ...arc(86, 66, 5, 7, 300, 180, 5),
    ...arc(76, 76, 6, 8, 310, 180, 6),
    [66, 82],
    [31, 82],
    [31, 54],
    [34, 54],
    [34, 46],
    [9, 46],
  ],
  // 3. Atap rumah berderet.
  [
    [8, 8],
    [92, 8],
    [92, 48],
    [84, 38],
    [76, 48],
    [76, 60],
    [68, 60],
    [61, 68],
    [46, 68],
    [39, 58],
    [32, 68],
    [25, 68],
    [25, 56],
    [16, 46],
    [8, 54],
  ],
  // 4. Menara dan gedung.
  [
    [8, 8],
    [92, 8],
    [92, 40],
    [87, 40],
    [87, 52],
    [71, 52],
    [71, 36],
    [62, 36],
    [62, 58],
    [48, 58],
    [48, 48],
    [40, 48],
    [40, 56],
    [32, 56],
    [32, 30],
    [29.5, 22],
    [27, 30],
    [27, 56],
    [18, 56],
    [18, 44],
    [8, 44],
  ],
  // 5. Dua puncak gunung.
  [
    [8, 8],
    [92, 8],
    [92, 40],
    [82, 34],
    [70, 46],
    [62, 41],
    [44, 24],
    [38, 28],
    [26, 40],
    [18, 37],
    [8, 45],
  ],
];

/** Lubang halaman ke-index (mulai 0); layar belakang tidak berlubang. */
export function tunnelHole(index: number): Pt[] | null {
  return HOLES[index] ?? null;
}

/** Halaman berlubang sebagai nilai `clip-path` CSS. */
export function holeClip(index: number): string | undefined {
  const hole = tunnelHole(index);
  return hole ? punchedClip(hole) : undefined;
}

/** Halaman utuh dikurangi satu lubang, sebagai nilai `clip-path`. */
export function punchedClip(hole: Pt[]): string {
  const path: Pt[] = [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0], ...hole, hole[0], [0, 0]];
  return `polygon(evenodd, ${path.map(([x, y]) => `${x.toFixed(3)}% ${y.toFixed(3)}%`).join(", ")})`;
}

/** Garis lubang, ditambah jalur tab lem yang tertutup di belakang. */
export function tunnelGuides(index: number): EditorGuide[] {
  const hole = tunnelHole(index);
  return hole ? [{ points: hole, closed: true, style: "sambungan" }] : [];
}

/** Titik di dalam poligon apa pun, termasuk yang cekung. */
export function insidePolygon(poly: Pt[], [x, y]: Pt): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/** Ukuran di lembar, milimeter: dua baris, sayap di kiri dan kanan halaman. */
export function tunnelLayout(paperW: number, paperH: number) {
  const gap = TUNNEL_BLEED_MM * 2;
  const full = TUNNEL_ASPECT + 2 * (WALL + TAB);
  const h = Math.min((paperW - TUNNEL_MARGIN_MM * 2) / full, (paperH - TUNNEL_MARGIN_MM * 2 - gap) / 2);
  const w = h * TUNNEL_ASPECT;
  const wall = h * WALL;
  const tab = h * TAB;
  const x = (paperW - h * full) / 2;
  const y = (paperH - h * 2 - gap) / 2;
  return { h, w, wall, tab, x, y, w2: h * full, h2: h * 2 + gap, rows: [y, y + h + gap], pageX: x + wall + tab };
}
