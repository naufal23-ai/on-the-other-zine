/**
 * Kartu Sulam: kartu persegi 13,5 cm yang dilubangi menurut kisi 3 mm, lalu
 * disulam silang. Tidak ada lipatan. Lubangnya hanya di area motif.
 *
 * Halaman proyek: 1 kartu, 2 penutup belakang, 3 pola tusuk. Isi halaman 3
 * disalin sendiri dari halaman 1, jadi pola dan kartunya tidak mungkin beda.
 */
import type { CanvasElement, StitchCanvasElement, ZineProject } from "@/types/zine";
import { wordRows } from "./stitch-fonts.ts";

/** Jarak antar lubang. Lebih rapat dari ini, kertas di antaranya gampang sobek. */
export const STITCH_PITCH_MM = 3;
export const STITCH_CELLS = 45;
export const STITCH_CARD_MM = STITCH_PITCH_MM * STITCH_CELLS;
export const STITCH_BLEED_MM = 3;
export const STITCH_MARGIN_MM = 8;
/** Lubang terluar paling dekat tiga kotak (9 mm) dari tepi kartu. */
export const STITCH_EDGE = 3;
export const STITCH_PAGES = 3;
export const STITCH_LABELS = ["Kartu", "Penutup belakang", "Pola tusuk"];
/** Halaman pola, mulai 0. */
export const GUIDE_PAGE = 2;

export type Cell = [col: number, row: number];

export const isStitch = (el: CanvasElement): el is StitchCanvasElement => el.type === "stitch";

/** Dua kartu sebaris; di A3 dan A3+ dua baris. */
export function stitchLayout(paperW: number, paperH: number) {
  const size = STITCH_CARD_MM;
  const gap = STITCH_BLEED_MM * 2;
  const rows = paperH >= size * 2 + gap + STITCH_MARGIN_MM * 2 ? 2 : 1;
  const [w2, h2] = [size * 2 + gap, size * rows + gap * (rows - 1)];
  const [x, y] = [(paperW - w2) / 2, (paperH - h2) / 2];
  return {
    size,
    rows,
    x,
    y,
    w2,
    h2,
    spots: Array.from({ length: rows }, (_, r) => [0, 1].map((c) => ({ x: x + c * (size + gap), y: y + r * (size + gap) }))),
  };
}

const percent = (cells: number) => (cells / STITCH_CELLS) * 100;
const clamp = (v: number, max: number) => Math.min(Math.max(0, max), Math.max(0, v));

/** Kotak kiri atas elemen, dibulatkan ke kisi. */
export function originOf(el: Pick<StitchCanvasElement, "x" | "y" | "rows">): Cell {
  const cols = el.rows[0]?.length ?? 0;
  return [
    clamp(Math.round((el.x / 100) * STITCH_CELLS), STITCH_CELLS - cols),
    clamp(Math.round((el.y / 100) * STITCH_CELLS), STITCH_CELLS - el.rows.length),
  ];
}

/** Letak dan ukuran elemen (persen kartu) untuk baris kotak yang kiri atasnya di `origin`. */
export function placeRows(rows: string[], origin: Cell) {
  const cols = rows[0]?.length ?? 0;
  return {
    rows,
    x: percent(clamp(origin[0], STITCH_CELLS - cols)),
    y: percent(clamp(origin[1], STITCH_CELLS - rows.length)),
    width: percent(cols),
    height: percent(rows.length),
  };
}

/** Rapat ke tengah titik tertentu; bawaan tengah kartu. */
export function centerRows(rows: string[], middle: Cell = [STITCH_CELLS / 2, STITCH_CELLS / 2]) {
  return placeRows(rows, [Math.round(middle[0] - (rows[0]?.length ?? 0) / 2), Math.round(middle[1] - rows.length / 2)]);
}

/** Tempat paling kosong untuk sulaman baru; kalau sama kosongnya, yang paling dekat ke tengah. */
export function freeSpot(rows: string[], elements: CanvasElement[]) {
  const taken = new Set(elements.filter(isStitch).flatMap((el) => filledCells(el).map(({ at }) => at.join())));
  // Dua kotak di sekeliling sulaman lain dihindari juga, supaya tidak menempel.
  const near = new Set([...taken].flatMap((key) => {
    const [c, r] = key.split(",").map(Number);
    return [-2, -1, 0, 1, 2].flatMap((dc) => [-2, -1, 0, 1, 2].map((dr) => `${c + dc},${r + dr}`));
  }));
  const cols = rows[0].length;
  const [spanC, spanR] = [STITCH_CELLS - STITCH_EDGE * 2 - cols, STITCH_CELLS - STITCH_EDGE * 2 - rows.length];
  // Yang tidak muat di dalam batas lubang ditaruh di tengah saja.
  if (spanC < 0 || spanR < 0) return centerRows(rows);
  const cells = rows.flatMap((row, r) => [...row].flatMap((ink, c) => (ink === "." ? [] : [[c, r] as Cell])));
  let best: { score: number; origin: Cell } | null = null;
  for (let r = 0; r <= spanR; r++) {
    for (let c = 0; c <= spanC; c++) {
      const hits = cells.reduce((sum, [dc, dr]) => {
        const key = `${STITCH_EDGE + c + dc},${STITCH_EDGE + r + dr}`;
        return sum + (taken.has(key) ? 10 : near.has(key) ? 1 : 0);
      }, 0);
      const score = hits * 100 + Math.hypot(c - spanC / 2, r - spanR / 2);
      if (!best || score < best.score) best = { score, origin: [STITCH_EDGE + c, STITCH_EDGE + r] };
    }
  }
  return placeRows(rows, best!.origin);
}

/** Tidak lebih lebar dan tinggi dari kartu. */
export const fits = (rows: string[]) => rows.length > 0 && rows.length <= STITCH_CELLS && rows[0].length <= STITCH_CELLS;

/** Semua kotak berisi dengan letaknya di kartu. */
export function filledCells(el: StitchCanvasElement): Array<{ at: Cell; second: boolean }> {
  const [c0, r0] = originOf(el);
  return el.rows.flatMap((row, r) =>
    [...row].flatMap((ink, c) => (ink === "." ? [] : [{ at: [c0 + c, r0 + r] as Cell, second: ink === "o" }]))
  );
}

export function hasCell(el: StitchCanvasElement, [c, r]: Cell): boolean {
  const [c0, r0] = originOf(el);
  return (el.rows[r - r0]?.[c - c0] ?? ".") !== ".";
}

/** Mengisi atau mengosongkan kotak; elemennya melebar dan menyusut sendiri. */
export function paintCells(el: StitchCanvasElement | null, cells: Cell[], ink: "#" | "o" | "."): ReturnType<typeof placeRows> | null {
  const map = new Map<string, string>();
  if (el) {
    const [c0, r0] = originOf(el);
    el.rows.forEach((row, r) => [...row].forEach((v, c) => v !== "." && map.set(`${c0 + c},${r0 + r}`, v)));
  }
  for (const [c, r] of cells) {
    if (c < 0 || r < 0 || c >= STITCH_CELLS || r >= STITCH_CELLS) continue;
    if (ink === ".") map.delete(`${c},${r}`);
    else map.set(`${c},${r}`, ink);
  }
  if (map.size === 0) return null;
  const at = [...map.keys()].map((k) => k.split(",").map(Number));
  const [left, right] = [Math.min(...at.map((p) => p[0])), Math.max(...at.map((p) => p[0]))];
  const [top, bottom] = [Math.min(...at.map((p) => p[1])), Math.max(...at.map((p) => p[1]))];
  const rows = Array.from({ length: bottom - top + 1 }, (_, r) =>
    Array.from({ length: right - left + 1 }, (_, c) => map.get(`${left + c},${top + r}`) ?? ".").join("")
  );
  return placeRows(rows, [left, top]);
}

export const mirrorRows = (rows: string[]) => rows.map((row) => [...row].reverse().join(""));
export const flipRows = (rows: string[]) => [...rows].reverse();

/** Mengganti tulisan atau hurufnya; titik tengahnya tetap. Null bila tidak muat atau kosong. */
export function rewrite(el: StitchCanvasElement, text: string, font = el.font ?? "kotak") {
  const rows = wordRows(text, font);
  if (!fits(rows)) return null;
  const [c, r] = originOf(el);
  return centerRows(rows, [c + el.rows[0].length / 2, r + el.rows.length / 2]);
}

/** Lubang unik semua sulaman; kotak bertetangga berbagi lubang. */
export function holesOf(elements: CanvasElement[]): Cell[] {
  const holes = new Set<string>();
  for (const el of elements.filter(isStitch)) {
    for (const { at: [c, r] } of filledCells(el)) {
      for (const [dc, dr] of [[0, 0], [1, 0], [0, 1], [1, 1]]) holes.add(`${c + dc},${r + dr}`);
    }
  }
  return [...holes].map((k) => k.split(",").map(Number) as Cell);
}

/**
 * Hitungan untuk belanja benang. Satu silang memakai dua garis miring di depan
 * dan kira-kira dua sisi kotak di belakang, ditambah seperlima untuk pangkal dan ujung.
 */
export function stitchStats(elements: CanvasElement[]) {
  const cells = new Set(elements.filter(isStitch).flatMap((el) => filledCells(el).map(({ at }) => at.join())));
  const perCross = (2 * Math.SQRT2 + 2) * STITCH_PITCH_MM;
  return {
    crosses: cells.size,
    holes: holesOf(elements).length,
    meters: Math.ceil(((cells.size * perCross * 1.2) / 1000) * 2) / 2,
  };
}

/** Pola tusuk mengikuti kartunya. Mengembalikan proyek yang sama bila tidak ada yang berubah. */
export function syncGuide(project: ZineProject): ZineProject {
  if (project.templateId !== "stitch-card" || project.pages.length !== STITCH_PAGES) return project;
  const [card, , guide] = project.pages;
  const copies = card.elements.filter(isStitch).map((el): StitchCanvasElement => ({ ...el, id: `pola-${el.id}`, zIndex: 0, guide: true }));
  const now = guide.elements.filter((el) => isStitch(el) && el.guide);
  if (JSON.stringify(copies) === JSON.stringify(now)) return project;
  const elements = [...copies, ...guide.elements.filter((el) => !(isStitch(el) && el.guide))];
  return { ...project, pages: project.pages.map((p, i) => (i === GUIDE_PAGE ? { ...p, elements } : p)) };
}
