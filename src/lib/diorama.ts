/**
 * Kalender Diorama: 13 kartu berjendela yang berdiri berlapis di satu dudukan
 * beralur. Tiap kartu menambah satu lapis siluet, jadi separuh atasnya
 * membentuk satu pemandangan tembus pandang; separuh bawahnya tanggalan.
 *
 * Halaman 1 sampul (paling depan), 2 sampai 13 Januari sampai Desember (paling
 * belakang), 14 jaring-jaring dudukan. Dudukannya balok kertas dengan alur di
 * atasnya, pengganti balok kayu.
 *
 * Bentuk jendela hanya ditentukan di sini. Editor, garis gunting, pra-cetak,
 * simulator, dan gambar contohnya (scripts/gambar-kalender.ts) membaca bentuk
 * yang sama.
 */
import { MONTHS } from "./calendar.ts";
import type { EditorGuide, Pt } from "./twist.ts";

export const DIORAMA_CARDS = 13;
export const DIORAMA_STAND = DIORAMA_CARDS + 1;
export const DIORAMA_PAGES = DIORAMA_STAND;
/** Lebar dibagi tinggi kartu. */
export const DIORAMA_ASPECT = 0.85;
export const DIORAMA_MARGIN_MM = 8;
export const DIORAMA_BLEED_MM = 3;

/** Jendela, persen halaman: kiri, atas, kanan, bawah. */
export const WINDOW = { left: 6, top: 5, right: 94, bottom: 54 };

export const DIORAMA_LABELS: string[] = ["Sampul", ...MONTHS, "Dudukan"];

/**
 * Jaring dudukan dari atas ke bawah, pecahan tinggi kartu. Dinding depan ada di
 * bawah supaya tulisannya terbaca tegak. `turn`: arah tekuk garis di bawah
 * ruas itu, dilihat dari sisi tercetak.
 */
export const STAND_PARTS = [
  { id: "alas", size: 0.25, turn: "gunung" },
  { id: "dinding-belakang", size: 0.17, turn: "gunung" },
  { id: "atas-belakang", size: 0.1, turn: "gunung" },
  { id: "alur-belakang", size: 0.08, turn: "lembah" },
  { id: "dasar-alur", size: 0.05, turn: "lembah" },
  { id: "alur-depan", size: 0.08, turn: "gunung" },
  { id: "atas-depan", size: 0.1, turn: "gunung" },
  { id: "dinding-depan", size: 0.17, turn: "gunung" },
  { id: "tab", size: 0.075, turn: null },
] as const;
export const STAND_NET = STAND_PARTS.reduce((s, p) => s + p.size, 0);
/** Lebar balok dibagi lebar kartu: kedua sudut bawah kartu menjulur keluar. */
export const STAND_WIDTH = 0.82;
/** Bagian bawah kartu yang masuk ke alur, pecahan tinggi kartu. */
export const SLOT_DEPTH = 0.08;

/** Garis lipat jaring, pecahan tinggi jaring. */
export const STAND_FOLDS: Array<{ at: number; crease: "gunung" | "lembah" }> = STAND_PARTS.flatMap((part, i) =>
  part.turn
    ? [{ at: STAND_PARTS.slice(0, i + 1).reduce((s, p) => s + p.size, 0) / STAND_NET, crease: part.turn }]
    : []
);

/** Dua kartu per lembar. Jaring dudukan memakai tempat kartu ke-14. */
export function dioramaLayout(paperW: number, paperH: number) {
  const gap = DIORAMA_BLEED_MM * 2;
  const h = Math.min(
    (paperH - DIORAMA_MARGIN_MM * 2) / STAND_NET,
    (paperW - DIORAMA_MARGIN_MM * 2 - gap) / 2 / DIORAMA_ASPECT
  );
  const w = h * DIORAMA_ASPECT;
  const w2 = w * 2 + gap;
  const x = (paperW - w2) / 2;
  const net = { w: w * STAND_WIDTH, h: h * STAND_NET };
  return { w, h, x, w2, y: (paperH - h) / 2, cols: [x, x + w + gap], net, netY: (paperH - net.h) / 2 };
}

/* ------------------------------------------------------------- siluet laut */

/** Tinggi siluet di titik x (persen), dari tepi jendela. */
type Profile = (x: number) => number;

const dome =
  (cx: number, rx: number, height: number): Profile =>
  (x) => {
    const u = (x - cx) / rx;
    // Tepinya berombak kecil seperti karang otak.
    return Math.abs(u) >= 1 ? 0 : height * Math.sqrt(1 - u * u) * (0.92 + 0.08 * Math.abs(Math.cos(u * rx * 0.62)));
  };
/** Karang bertingkat: menara tumpul dengan lengkung kecil di sisinya. */
const tower =
  (cx: number, half: number, height: number): Profile =>
  (x) => {
    const u = Math.abs(x - cx) / half;
    if (u >= 1) return 0;
    const step = u < 0.38 ? 1 : u < 0.7 ? 0.68 : 0.36;
    const inside = u < 0.38 ? u / 0.38 : u < 0.7 ? (u - 0.38) / 0.32 : (u - 0.7) / 0.3;
    return height * (step - 0.1 * inside * inside);
  };
/** Rumpun lamun: ujung-ujung daun yang tidak sama tinggi. */
const grass =
  (from: number, to: number, blades: number, height: number): Profile =>
  (x) => {
    if (x <= from || x >= to) return 0;
    const u = ((x - from) / (to - from)) * blades;
    const i = Math.floor(u);
    const tall = 0.62 + 0.38 * Math.abs(Math.sin(i * 2.4 + 1));
    return height * tall * (1 - 0.62 * Math.abs((u - i) * 2 - 1));
  };
const waves =
  (base: number, swing: number, width: number, shift = 0): Profile =>
  (x) =>
    base + swing * Math.sin(((x + shift) / width) * Math.PI * 2);
const any =
  (...parts: Profile[]): Profile =>
  (x) =>
    Math.max(...parts.map((p) => p(x)));

/** Lambung perahu yang menggantung dari tepi atas. */
const hull =
  (from: number, to: number, depth: number): Profile =>
  (x) => {
    if (x <= from || x >= to) return 0;
    const u = (x - from) / (to - from);
    return depth * Math.min(1, 5 * u, 5 * (1 - u)) * (0.86 + 0.14 * Math.sin(u * Math.PI));
  };

/** Dasar laut (dari bawah) dan yang menggantung (dari atas), kartu demi kartu dari depan. */
const LAYERS: Array<{ floor: Profile; ceiling?: Profile }> = [
  // Sampul: lamun di kiri, pasir rendah.
  { floor: any(waves(2.4, 0.7, 40), grass(7, 40, 9, 10)) },
  // Januari: lamun di kanan.
  { floor: any(waves(3.2, 0.8, 36, 9), grass(52, 93, 11, 12)) },
  // Februari: karang otak di kiri.
  { floor: any(waves(4, 0.8, 44, 4), dome(18, 12, 13), dome(35, 9, 9)) },
  // Maret: karang otak di kanan.
  { floor: any(waves(4.8, 0.9, 38, 20), dome(80, 13, 15), dome(62, 9, 10)) },
  // April: menara karang rendah di kiri.
  { floor: any(waves(6, 1, 50, 12), tower(17, 11, 25), dome(41, 9, 13)) },
  // Mei: gundukan lebar di tengah.
  { floor: any(waves(7, 1, 42, 30), dome(52, 17, 19), dome(75, 9, 15)) },
  // Juni: karang kipas di kanan.
  { floor: any(waves(8, 1.1, 46, 8), dome(85, 14, 29), tower(58, 9, 21), dome(30, 9, 14)) },
  // Juli: menara tinggi menempel di bingkai kiri.
  { floor: any(waves(9.5, 1.1, 40, 26), tower(9, 17, 41), dome(37, 10, 21)) },
  // Agustus: menara tinggi menempel di bingkai kanan.
  { floor: any(waves(11, 1.2, 48, 3), tower(91, 17, 43), dome(65, 10, 24), dome(25, 9, 19)) },
  // September: perahu nelayan di permukaan, karang di tengah.
  { floor: any(waves(12.5, 1.2, 44, 18), tower(47, 11, 31), dome(72, 9, 23)), ceiling: hull(42, 74, 12) },
  // Oktober: tebing kiri.
  { floor: any(waves(14, 1.3, 52, 31), dome(14, 24, 40), dome(73, 12, 29)) },
  // November: puncak karang di tengah.
  { floor: any(waves(16, 1.3, 46, 13), tower(37, 13, 40), dome(60, 11, 33)) },
  // Desember: tebing kanan, paling jauh.
  { floor: any(waves(18, 1.4, 54, 22), dome(86, 27, 45), dome(22, 13, 32)) },
];

const RADIUS = 2.4;
/** Sudut jendela dibulatkan, supaya cutter bisa berbelok dan kertasnya tidak sobek. */
const round: Profile = (x) => {
  const edge = Math.min(x - WINDOW.left, WINDOW.right - x);
  if (edge >= RADIUS) return 0;
  const k = RADIUS - Math.max(0, edge);
  return (RADIUS - Math.sqrt(RADIUS * RADIUS - k * k)) * DIORAMA_ASPECT;
};

/** Tinggi siluet dasar laut kartu ke-index di x, persen halaman dari tepi bawah jendela. */
export function seabed(index: number, x: number): number {
  return Math.max(LAYERS[index].floor(x), round(x));
}
export function overhang(index: number, x: number): number {
  return Math.max(LAYERS[index].ceiling?.(x) ?? 0, round(x));
}

const STEPS = 110;
const HOLES: Pt[][] = LAYERS.map((_, index) => {
  const xs = Array.from({ length: STEPS + 1 }, (_, i) => WINDOW.left + ((WINDOW.right - WINDOW.left) * i) / STEPS);
  return tidy([
    ...xs.map((x): Pt => [x, WINDOW.top + overhang(index, x)]),
    ...[...xs].reverse().map((x): Pt => [x, WINDOW.bottom - seabed(index, x)]),
  ]);
});

/** Titik yang segaris dengan tetangganya dibuang, supaya garis guntingnya ringkas. */
function tidy(points: Pt[]): Pt[] {
  const kept: Pt[] = [];
  points.forEach((p, i) => {
    const a = kept[kept.length - 1];
    const b = points[(i + 1) % points.length];
    if (a) {
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const len = Math.hypot(dx, dy) || 1;
      if (Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / len < 0.04 && len < 20) return;
    }
    kept.push(p);
  });
  return kept;
}

/** Lubang halaman ke-index (mulai 0); jaring dudukan tidak berlubang. */
export function dioramaHole(index: number): Pt[] | null {
  return HOLES[index] ?? null;
}

export function dioramaGuides(index: number): EditorGuide[] {
  if (index + 1 === DIORAMA_STAND) {
    return STAND_FOLDS.map(({ at, crease }) => ({ points: [[0, at * 100], [100, at * 100]], style: crease }));
  }
  const hole = dioramaHole(index);
  const y = (1 - SLOT_DEPTH) * 100;
  return [
    ...(hole ? [{ points: hole, closed: true, style: "sambungan" as const }] : []),
    { points: [[0, y], [100, y], [100, 100], [0, 100]], closed: true, style: "tertutup" },
  ];
}
