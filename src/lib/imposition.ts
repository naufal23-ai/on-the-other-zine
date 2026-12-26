/**
 * Imposisi: susunan halaman di lembar cetak.
 *
 * Ini satu-satunya sumber kebenaran untuk PDF cetak, diagram lembar, dan
 * simulator lipat 3D. Semua ukuran dalam milimeter, titik nol di kiri atas,
 * lembar selalu lanskap.
 */
import type { PaperSizeId, ZineTemplateId } from "@/types/zine";

export type Rotation = 0 | 90 | 180;

export interface Edges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface SheetGeometry {
  paperW: number;
  paperH: number;
  trimX: number;
  trimY: number;
  trimW: number;
  trimH: number;
  bleed: number;
  hasMarks: boolean;
}

export interface PlacedPage {
  page: number | "poster";
  x: number;
  y: number;
  w: number;
  h: number;
  /** Putaran searah jarum jam yang dikenakan pada isi halaman. */
  rotation: Rotation;
  /** Sisi mana saja yang menyentuh tepi potong, dalam arah lembar. */
  bleed: Edges;
}

export interface SheetLine {
  kind: "lipat" | "gunting";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SheetSide {
  sheet: number;
  face: "depan" | "belakang";
  cells: PlacedPage[];
  lines: SheetLine[];
}

export interface Imposition {
  template: ZineTemplateId;
  geometry: SheetGeometry;
  sides: SheetSide[];
  sheetCount: number;
  pageW: number;
  pageH: number;
}

export const PAPER_MM: Record<PaperSizeId, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  A3: { w: 297, h: 420 },
  "A3+": { w: 329, h: 483 },
};

const BLEED_MM = 3;
/**
 * Ruang di luar garis potong pada A4/A3: 3 mm bleed, 5 mm tanda potong, 2 mm
 * napas. Printer kantor tidak mencetak sekitar 4 mm dari tepi kertas.
 */
const MARK_MARGIN_MM = 10;

export function sheetGeometry(
  paper: PaperSizeId,
  withMarks: boolean
): SheetGeometry {
  const paperW = PAPER_MM[paper].h;
  const paperH = PAPER_MM[paper].w;

  if (!withMarks) {
    return {
      paperW,
      paperH,
      trimX: 0,
      trimY: 0,
      trimW: paperW,
      trimH: paperH,
      bleed: 0,
      hasMarks: false,
    };
  }

  // A3+ dipotong menjadi A3 pas. A4 dan A3 mengecil sedikit supaya tanda
  // potong masih muat di kertas yang sama.
  const trimW = paper === "A3+" ? 420 : paperW - MARK_MARGIN_MM * 2;
  const trimH = paper === "A3+" ? 297 : paperH - MARK_MARGIN_MM * 2;

  return {
    paperW,
    paperH,
    trimX: (paperW - trimW) / 2,
    trimY: (paperH - trimH) / 2,
    trimW,
    trimH,
    bleed: BLEED_MM,
    hasMarks: true,
  };
}

/** Kolom dan baris halaman per sisi lembar. */
const GRID: Record<ZineTemplateId, { cols: number; rows: number }> = {
  "mini-8": { cols: 4, rows: 2 },
  "saddle-stitch": { cols: 2, rows: 1 },
  "poster-fold": { cols: 4, rows: 2 },
};

export function pageSizeMm(
  template: ZineTemplateId,
  paper: PaperSizeId,
  withMarks: boolean
): { w: number; h: number } {
  const g = sheetGeometry(paper, withMarks);
  const { cols, rows } = GRID[template];
  return { w: g.trimW / cols, h: g.trimH / rows };
}

export function posterSizeMm(
  paper: PaperSizeId,
  withMarks: boolean
): { w: number; h: number } {
  const g = sheetGeometry(paper, withMarks);
  return { w: g.trimH, h: g.trimW };
}

function placeGrid(
  g: SheetGeometry,
  rows: Array<{ pages: number[]; rotation: Rotation }>
): PlacedPage[] {
  const h = g.trimH / rows.length;
  return rows.flatMap((row, r) => {
    const w = g.trimW / row.pages.length;
    return row.pages.map((page, c) => ({
      page,
      x: g.trimX + c * w,
      y: g.trimY + r * h,
      w,
      h,
      rotation: row.rotation,
      bleed: {
        top: r === 0 ? g.bleed : 0,
        bottom: r === rows.length - 1 ? g.bleed : 0,
        left: c === 0 ? g.bleed : 0,
        right: c === row.pages.length - 1 ? g.bleed : 0,
      },
    }));
  });
}

function vertical(g: SheetGeometry, fraction: number): SheetLine {
  const x = g.trimX + g.trimW * fraction;
  return { kind: "lipat", x1: x, y1: g.trimY, x2: x, y2: g.trimY + g.trimH };
}

function horizontal(
  g: SheetGeometry,
  from: number,
  to: number,
  kind: SheetLine["kind"]
): SheetLine {
  const y = g.trimY + g.trimH / 2;
  return {
    kind,
    x1: g.trimX + g.trimW * from,
    y1: y,
    x2: g.trimX + g.trimW * to,
    y2: y,
  };
}

/**
 * Mini zine: baris atas terbalik, satu potongan di tengah lembar.
 *
 *   5 4 3 2   (terbalik)
 *   6 7 8 1
 */
function imposeMini8(g: SheetGeometry): SheetSide[] {
  return [
    {
      sheet: 1,
      face: "depan",
      cells: placeGrid(g, [
        { pages: [5, 4, 3, 2], rotation: 180 },
        { pages: [6, 7, 8, 1], rotation: 0 },
      ]),
      lines: [
        vertical(g, 0.25),
        vertical(g, 0.5),
        vertical(g, 0.75),
        horizontal(g, 0, 0.25, "lipat"),
        horizontal(g, 0.75, 1, "lipat"),
        horizontal(g, 0.25, 0.75, "gunting"),
      ],
    },
  ];
}

/**
 * Booklet staples: lembar pertama paling luar. Sisi belakang disusun untuk
 * dibalik di sisi pendek lembar lanskap.
 */
function imposeBooklet(g: SheetGeometry, pageCount: number): SheetSide[] {
  if (pageCount < 4 || pageCount % 4 !== 0) {
    throw new Error(
      `Booklet staples butuh kelipatan 4 halaman, bukan ${pageCount}.`
    );
  }
  const sides: SheetSide[] = [];
  for (let i = 0; i < pageCount / 4; i++) {
    const front = [pageCount - 2 * i, 1 + 2 * i];
    const back = [2 + 2 * i, pageCount - 1 - 2 * i];
    sides.push(
      {
        sheet: i + 1,
        face: "depan",
        cells: placeGrid(g, [{ pages: front, rotation: 0 }]),
        lines: [vertical(g, 0.5)],
      },
      {
        sheet: i + 1,
        face: "belakang",
        cells: placeGrid(g, [{ pages: back, rotation: 0 }]),
        lines: [vertical(g, 0.5)],
      }
    );
  }
  return sides;
}

/**
 * Poster lipat: dilipat memanjang (poster di dalam) lalu zig-zag. Tidak ada
 * potongan, jadi poster di sisi sebaliknya tetap utuh.
 *
 *   7 6 5 4   (terbalik)  -> panorama di balik strip
 *   1 2 3 8               -> sampul, spread, sampul belakang
 */
function imposePosterFold(g: SheetGeometry): SheetSide[] {
  const folds = [
    vertical(g, 0.25),
    vertical(g, 0.5),
    vertical(g, 0.75),
    horizontal(g, 0, 1, "lipat"),
  ];
  return [
    {
      sheet: 1,
      face: "depan",
      cells: placeGrid(g, [
        { pages: [7, 6, 5, 4], rotation: 180 },
        { pages: [1, 2, 3, 8], rotation: 0 },
      ]),
      lines: folds,
    },
    {
      sheet: 1,
      face: "belakang",
      cells: [
        {
          page: "poster",
          x: g.trimX,
          y: g.trimY,
          w: g.trimW,
          h: g.trimH,
          rotation: 90,
          bleed: {
            top: g.bleed,
            right: g.bleed,
            bottom: g.bleed,
            left: g.bleed,
          },
        },
      ],
      lines: folds,
    },
  ];
}

export function impose(
  template: ZineTemplateId,
  paper: PaperSizeId,
  withMarks: boolean,
  pageCount = 8
): Imposition {
  const geometry = sheetGeometry(paper, withMarks);
  const sides =
    template === "mini-8"
      ? imposeMini8(geometry)
      : template === "poster-fold"
        ? imposePosterFold(geometry)
        : imposeBooklet(geometry, pageCount);
  const size = pageSizeMm(template, paper, withMarks);
  return {
    template,
    geometry,
    sides,
    sheetCount: Math.max(...sides.map((s) => s.sheet)),
    pageW: size.w,
    pageH: size.h,
  };
}

/** Bleed dilihat dari arah isi halaman, setelah putarannya dibatalkan. */
export function bleedInPageSpace(cell: PlacedPage): Edges {
  const { top, right, bottom, left } = cell.bleed;
  if (cell.rotation === 180) {
    return { top: bottom, right: left, bottom: top, left: right };
  }
  if (cell.rotation === 90) {
    return { top: right, right: bottom, bottom: left, left: top };
  }
  return cell.bleed;
}
