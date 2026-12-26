/**
 * Imposisi: susunan halaman di lembar cetak.
 *
 * Ini satu-satunya sumber kebenaran untuk PDF cetak, diagram lembar, dan
 * simulator lipat 3D. Semua ukuran dalam milimeter, titik nol di kiri atas,
 * lembar selalu lanskap.
 */
import type { PaperSizeId, ZineTemplateId } from "@/types/zine";
import {
  FOLDER_SECTIONS,
  FORE_BLEED_MM,
  folderLayout,
  isFolderTotal,
  isWidePage,
  notchOutline,
  sectionPageCount,
  tabOutline,
} from "./folder.ts";
import {
  DESK_BLEED_MM,
  DESK_HOLES,
  DESK_HOLE_MM,
  DESK_LEAVES,
  DESK_STAND,
  DESK_STICKERS,
  GLUE,
  HOLE_RADIUS_MM,
  NET,
  NET_FOLDS,
  PANEL,
  deskLayout,
  leafPages,
} from "./desk.ts";
import {
  DIORAMA_BLEED_MM,
  DIORAMA_STAND,
  STAND_FOLDS,
  STAND_NET,
  STAND_PARTS,
  dioramaHole,
  dioramaLayout,
} from "./diorama.ts";
import { FLEX_BLEED_MM, FLEX_PIECES, STRIP_OUTLINE, TRI_H, flexLayout } from "./flexagon.ts";
import { POCKET_BLEED_MM, foldCount, foldPages, isPocketTotal, pocketLayout, spineMm } from "./pocket.ts";
import { GUIDE_PAGE, STITCH_BLEED_MM, stitchLayout } from "./stitch.ts";
import { RING_BLEED_MM, RING_HOLES, RING_SHEETS, ringLayout } from "./ring.ts";
import { TUNNEL_BLEED_MM, TUNNEL_LAYERS, tunnelHole, tunnelLayout } from "./tunnel.ts";
import { TULIP_CREASES, TULIP_PIECES } from "./tulip.ts";
import { TWIST_CREASES, TWIST_PIECES, type Pt } from "./twist.ts";

/**
 * Searah jarum jam. Yang bukan kelipatan 90 hanya untuk sel yang dipotong
 * (Lipat Tulip 45°, Zine Tanpa Ujung 60°).
 */
export type Rotation = 0 | 45 | 60 | 90 | 120 | 180 | 240 | 270 | 300 | 315;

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
  /**
   * Hanya bagian ini yang dicetak (poligon cembung, mm lembar). Halaman tetap
   * diletakkan utuh di kotaknya, lalu dipotong ke bentuk ini.
   */
  clip?: Pt[];
  /** Bleed tiap rusuk `clip` (mm), bila garis guntingnya di dalam lembar. */
  clipBleed?: number[];
  /** Hanya warna latar halamannya, untuk sisa kertas yang tidak terpakai. */
  backgroundOnly?: boolean;
  /** Sulamannya tidak dicetak: kartunya memang masih polos saat keluar dari printer. */
  bare?: boolean;
}

export interface SheetLine {
  kind: "lipat" | "gunting";
  /** Arah tekuk dilihat dari sisi depan, bila penting. */
  crease?: "lembah" | "gunung";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Garis gunting tanpa ikon, supaya bentuk yang rumit tidak penuh gunting. */
  plain?: boolean;
  /** Garis lipat yang harus digores tepat, dicetak lebih gelap. */
  firm?: boolean;
  /** Panjang garis gunting yang sudah dilalui, supaya putus-putusnya menyambung di lengkungan. */
  run?: number;
}

/** Tulisan kecil di bagian yang nanti dilem, jadi tidak pernah terlihat. */
export interface SheetNote {
  text: string;
  x: number;
  y: number;
  /** Tinggi huruf, mm. */
  size: number;
  rotation?: number;
}

/** Tanda lubang untuk pembolong kertas: lingkaran dengan silang di tengahnya. */
export interface SheetHole {
  x: number;
  y: number;
  r: number;
  /** Hanya tercetak bila garis bantunya dinyalakan (dijilid spiral, tanda ini tidak perlu). */
  optional?: boolean;
}

export interface SheetSide {
  sheet: number;
  face: "depan" | "belakang";
  cells: PlacedPage[];
  lines: SheetLine[];
  /** Nama kelompok lembar bila zine terdiri dari beberapa bagian (Folder Tab). */
  group?: string;
  /** Tepi potong kiri dan kanan bila lebih sempit dari area potong lembar. */
  trimEdges?: [number, number];
  notes?: SheetNote[];
  holes?: SheetHole[];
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

/**
 * Lipat Kincir butuh persegi: sisi pendek lembar, di tengah. Sisa kertas di
 * kiri dan kanannya dibuang.
 */
function squareGeometry(g: SheetGeometry): SheetGeometry {
  const side = g.trimH;
  return { ...g, trimX: g.trimX + (g.trimW - side) / 2, trimW: side };
}

/**
 * Lipat Tulip butuh lembar 2 : 1: selebar lembar, di tengah. Sisa kertas di
 * atas dan bawahnya dibuang.
 */
function stripGeometry(g: SheetGeometry): SheetGeometry {
  const height = g.trimW / 2;
  return { ...g, trimY: g.trimY + (g.trimH - height) / 2, trimH: height };
}

/**
 * Zine Tanpa Ujung dan Zine Terowongan digunting mengikuti bentuknya sendiri,
 * dengan jarak tetap ke tepi kertas. Tanda potong sudut tidak berguna di sini,
 * jadi ukuran dan hasilnya sama dengan atau tanpa tanda.
 */
function flexGeometry(g: SheetGeometry): SheetGeometry {
  const { x, y, w, h } = flexLayout(g.paperW, g.paperH);
  return { ...g, trimX: x, trimY: y, trimW: w, trimH: h, bleed: FLEX_BLEED_MM, hasMarks: false };
}

function tunnelGeometry(g: SheetGeometry): SheetGeometry {
  const { x, y, w2, h2 } = tunnelLayout(g.paperW, g.paperH);
  return { ...g, trimX: x, trimY: y, trimW: w2, trimH: h2, bleed: TUNNEL_BLEED_MM, hasMarks: false };
}

/** Kalender: kartu dan daunnya digunting satu per satu, jadi jarak dan bleed-nya juga tetap. */
function deskGeometry(g: SheetGeometry): SheetGeometry {
  const { x, y, w2, h2 } = deskLayout(g.paperW, g.paperH);
  return { ...g, trimX: x, trimY: y, trimW: w2, trimH: h2, bleed: DESK_BLEED_MM, hasMarks: false };
}

function ringGeometry(g: SheetGeometry): SheetGeometry {
  const { x, y, w2, h2 } = ringLayout(g.paperW, g.paperH);
  return { ...g, trimX: x, trimY: y, trimW: w2, trimH: h2, bleed: RING_BLEED_MM, hasMarks: false };
}

/** Jaring dudukannya sedikit lebih tinggi dari kartu, jadi area cetaknya mengikuti jaring itu. */
function dioramaGeometry(g: SheetGeometry): SheetGeometry {
  const { x, w2, net, netY } = dioramaLayout(g.paperW, g.paperH);
  return { ...g, trimX: x, trimY: netY, trimW: w2, trimH: net.h, bleed: DIORAMA_BLEED_MM, hasMarks: false };
}

/** Komik Saku: tiap lembar terlipat digunting sendiri, jadi jarak dan bleed-nya juga tetap. */
function pocketGeometry(g: SheetGeometry): SheetGeometry {
  const { x, y, w2, h2 } = pocketLayout(g.paperW, g.paperH);
  return { ...g, trimX: x, trimY: y, trimW: w2, trimH: h2, bleed: POCKET_BLEED_MM, hasMarks: false };
}

/** Kartu Sulam: kartu dan polanya harus sama besar persis, jadi ukurannya tidak ikut kertas. */
function stitchGeometry(g: SheetGeometry): SheetGeometry {
  const { x, y, w2, h2 } = stitchLayout(g.paperW, g.paperH);
  return { ...g, trimX: x, trimY: y, trimW: w2, trimH: h2, bleed: STITCH_BLEED_MM, hasMarks: false };
}

/** Kolom dan baris halaman per sisi lembar. */
const GRID: Record<
  Exclude<
    ZineTemplateId,
    | "square-twist"
    | "tulip-fold"
    | "folder-tabs"
    | "flexagon"
    | "tunnel-book"
    | "desk-calendar"
    | "ring-calendar"
    | "diorama-calendar"
    | "pocket-comic"
    | "stitch-card"
  >,
  { cols: number; rows: number }
> = {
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
  if (template === "square-twist") return { w: g.trimH / 2, h: g.trimH / 2 };
  // Sampul tulip: persegi bersisi √2 satuan grid, satuan = seperempat lebar.
  if (template === "tulip-fold") {
    const side = (g.trimW * Math.SQRT2) / 4;
    return { w: side, h: side };
  }
  // Folder tab: halaman isi booklet. Halaman bertab dan halaman folder lebih lebar.
  if (template === "folder-tabs") {
    const layout = folderLayout(g.trimW, g.trimH);
    return { w: layout.page, h: layout.height };
  }
  if (template === "flexagon") {
    const { unit } = flexLayout(g.paperW, g.paperH);
    return { w: 2 * unit, h: 2 * TRI_H * unit };
  }
  if (template === "tunnel-book") {
    const { w, h } = tunnelLayout(g.paperW, g.paperH);
    return { w, h };
  }
  if (template === "desk-calendar" || template === "ring-calendar" || template === "diorama-calendar") {
    const layout = { "desk-calendar": deskLayout, "ring-calendar": ringLayout, "diorama-calendar": dioramaLayout }[template];
    const { w, h } = layout(g.paperW, g.paperH);
    return { w, h };
  }
  if (template === "pocket-comic") {
    const { w, h } = pocketLayout(g.paperW, g.paperH);
    return { w, h };
  }
  if (template === "stitch-card") {
    const { size } = stitchLayout(g.paperW, g.paperH);
    return { w: size, h: size };
  }
  const { cols, rows } = GRID[template];
  return { w: g.trimW / cols, h: g.trimH / rows };
}

/** Ukuran halaman besar selembar penuh (poster, atau bentang dalam kincir/tulip). */
export function posterSizeMm(
  paper: PaperSizeId,
  withMarks: boolean,
  template: ZineTemplateId = "poster-fold"
): { w: number; h: number } {
  const g = sheetGeometry(paper, withMarks);
  if (template === "square-twist") return { w: g.trimH, h: g.trimH };
  if (template === "tulip-fold") return { w: g.trimW, h: g.trimW / 2 };
  return { w: g.trimH, h: g.trimW };
}

/**
 * Ukuran halaman bernomor ke-index (mulai 0). Hampir selalu sama untuk semua
 * halaman; halaman 3 Lipat Tulip adalah bentang luar selembar penuh, dan
 * halaman folder serta lembar sampul booklet Folder Tab selebar panel folder
 * (butuh total halaman untuk tahu mana yang lebar). Dudukan kedua kalender
 * meja adalah satu jaring-jaring utuh.
 */
export function pageSizeAt(
  template: ZineTemplateId,
  paper: PaperSizeId,
  withMarks: boolean,
  index: number,
  total?: number
): { w: number; h: number } {
  if (template === "tulip-fold" && index === 2) return posterSizeMm(paper, withMarks, template);
  if (template === "folder-tabs" && total !== undefined && isWidePage(index, total)) {
    const g = sheetGeometry(paper, withMarks);
    const layout = folderLayout(g.trimW, g.trimH);
    return { w: layout.panel, h: layout.height };
  }
  if (template === "desk-calendar" && index + 1 === DESK_STAND) {
    const g = sheetGeometry(paper, withMarks);
    const { net } = deskLayout(g.paperW, g.paperH);
    return { w: net.h, h: net.w };
  }
  if (template === "diorama-calendar" && index + 1 === DIORAMA_STAND) {
    const g = sheetGeometry(paper, withMarks);
    return dioramaLayout(g.paperW, g.paperH).net;
  }
  return pageSizeMm(template, paper, withMarks);
}

/**
 * Poligon potongan setelah dilebarkan: tepi yang jatuh di garis potong lembar
 * diberi bleed, tepi di dalam lembar ditumpuk tipis supaya tidak ada garis
 * putih di sambungan.
 */
export function clipPolygon(poly: Pt[], g: SheetGeometry, seam = 0.25, bleeds?: number[]): Pt[] {
  const eps = 1e-6;
  const [l, t, r, b] = [g.trimX, g.trimY, g.trimX + g.trimW, g.trimY + g.trimH];
  const onEdge = (p: Pt, q: Pt) =>
    (Math.abs(p[0] - l) < eps && Math.abs(q[0] - l) < eps) ||
    (Math.abs(p[0] - r) < eps && Math.abs(q[0] - r) < eps) ||
    (Math.abs(p[1] - t) < eps && Math.abs(q[1] - t) < eps) ||
    (Math.abs(p[1] - b) < eps && Math.abs(q[1] - b) < eps);
  const n = poly.length;
  const twiceArea = poly.reduce((s, [x, y], i) => {
    const [nx, ny] = poly[(i + 1) % n];
    return s + x * ny - nx * y;
  }, 0);
  const sign = Math.sign(twiceArea) || 1;
  // Tiap tepi digeser keluar sejajar dirinya.
  const lines = poly.map((p, i) => {
    const q = poly[(i + 1) % n];
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const len = Math.hypot(dx, dy) || 1;
    const push = Math.max(bleeds?.[i] ?? 0, onEdge(p, q) ? g.bleed : seam);
    const [nx, ny] = [(sign * dy) / len, (-sign * dx) / len];
    return { p: [p[0] + nx * push, p[1] + ny * push] as Pt, d: [dx, dy] as Pt };
  });
  return lines.map((cur, i) => {
    const prev = lines[(i - 1 + n) % n];
    const cross = prev.d[0] * cur.d[1] - prev.d[1] * cur.d[0];
    if (Math.abs(cross) < eps) return cur.p;
    const k = ((cur.p[0] - prev.p[0]) * cur.d[1] - (cur.p[1] - prev.p[1]) * cur.d[0]) / cross;
    return [prev.p[0] + prev.d[0] * k, prev.p[1] + prev.d[1] * k];
  });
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

/**
 * Lipat Kincir: persegi 4 × 4 satuan, dicetak bolak-balik.
 *
 *   depan     bentang dalam utuh, lalu 4 segitiga sampul depan di atasnya
 *   belakang  warna latar sampul belakang, wajik + 4 ujung sudut (sampul
 *             belakang), dan 4 segitiga di sekeliling wajik (sampul depan)
 *
 * Halaman 1 = sampul depan, 2 = sampul belakang, "poster" = bentang dalam.
 */
function imposeTwist(g: SheetGeometry): SheetSide[] {
  const u = g.trimW / 4;
  const at = ([x, y]: Pt): Pt => [g.trimX + x * u, g.trimY + y * u];
  const all = { top: g.bleed, right: g.bleed, bottom: g.bleed, left: g.bleed };
  const whole = (page: PlacedPage["page"], backgroundOnly = false): PlacedPage => ({
    page,
    x: g.trimX,
    y: g.trimY,
    w: g.trimW,
    h: g.trimH,
    rotation: 0,
    bleed: all,
    ...(backgroundOnly ? { backgroundOnly } : {}),
  });
  const pieces = (face: "depan" | "belakang") =>
    TWIST_PIECES.filter((p) => p.face === face).map((p): PlacedPage => {
      const [x, y] = at(p.at);
      return {
        page: p.page,
        x,
        y,
        w: 2 * u,
        h: 2 * u,
        rotation: p.rotation,
        bleed: {
          top: p.at[1] === 0 ? g.bleed : 0,
          right: p.at[0] === 2 ? g.bleed : 0,
          bottom: p.at[1] === 2 ? g.bleed : 0,
          left: p.at[0] === 0 ? g.bleed : 0,
        },
        clip: p.clip.map(at),
      };
    });

  const creases: SheetLine[] = TWIST_CREASES.map((c) => {
    const [x1, y1] = at(c.from);
    const [x2, y2] = at(c.to);
    return { kind: "lipat", crease: c.crease, x1, y1, x2, y2 };
  });
  // Tanpa tanda potong, garis gunting menandai persegi di lembar lanskap.
  const cuts: SheetLine[] = g.hasMarks
    ? []
    : [g.trimX, g.trimX + g.trimW].map((x) => ({
        kind: "gunting" as const,
        x1: x,
        y1: 0,
        x2: x,
        y2: g.paperH,
      }));

  return [
    { sheet: 1, face: "depan", cells: [whole("poster"), ...pieces("depan")], lines: [...creases, ...cuts] },
    { sheet: 1, face: "belakang", cells: [whole(2, true), ...pieces("belakang")], lines: [] },
  ];
}

/**
 * Lipat Tulip: lembar 4 × 2 satuan, dicetak bolak-balik, tanpa potongan.
 *
 *   depan     bentang dalam utuh
 *   belakang  bentang luar utuh (halaman 3), lalu wajik sampul belakang di
 *             tengah dan dua belahan sampul depan di kedua ujung
 *
 * Sampul berupa persegi yang diputar 45°, jadi kotak halamannya menjorok
 * keluar lembar; potongannya yang menjaga hanya bagian yang benar dicetak.
 */
function imposeTulip(g: SheetGeometry): SheetSide[] {
  const u = g.trimW / 4;
  const at = ([x, y]: Pt): Pt => [g.trimX + x * u, g.trimY + y * u];
  const all = { top: g.bleed, right: g.bleed, bottom: g.bleed, left: g.bleed };
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  const side = Math.SQRT2 * u;
  const covers = TULIP_PIECES.map((p): PlacedPage => {
    const [cx, cy] = at(p.center);
    return {
      page: p.page,
      x: cx - side / 2,
      y: cy - side / 2,
      w: side,
      h: side,
      rotation: p.rotation,
      bleed: none,
      clip: p.clip.map(at),
    };
  });
  const whole = (page: PlacedPage["page"]): PlacedPage => ({
    page,
    x: g.trimX,
    y: g.trimY,
    w: g.trimW,
    h: g.trimH,
    rotation: 0,
    bleed: all,
  });
  const creases: SheetLine[] = TULIP_CREASES.map((c) => {
    const [x1, y1] = at(c.from);
    const [x2, y2] = at(c.to);
    return { kind: "lipat", crease: c.crease, x1, y1, x2, y2 };
  });
  // Tanpa tanda potong, garis gunting menandai lembar 2 : 1 di kertasnya.
  const cuts: SheetLine[] = g.hasMarks
    ? []
    : [g.trimY, g.trimY + g.trimH].map((y) => ({
        kind: "gunting" as const,
        x1: 0,
        y1: y,
        x2: g.paperW,
        y2: y,
      }));

  return [
    { sheet: 1, face: "depan", cells: [whole("poster")], lines: [...creases, ...cuts] },
    { sheet: 1, face: "belakang", cells: [whole(3), ...covers], lines: [] },
  ];
}

/**
 * Folder Tab: lembar 1 adalah folder, lalu tiap booklet berurutan.
 *
 *   folder depan     sampul belakang | punggung | sampul depan (dicoak)
 *   folder belakang  dalam depan     | punggung | dalam belakang
 *   booklet          seperti booklet staples, dilipat di tengah lembar. Lembar
 *                    terluar memuat sampul booklet yang melebar jadi tab.
 *
 * Tepi depan booklet jatuh di dalam lembar, jadi dipotong dengan garis
 * gunting tersendiri; bleed-nya selalu ada karena di luarnya sisa kertas.
 */
function imposeFolder(g: SheetGeometry, total: number): SheetSide[] {
  if (!isFolderTotal(total)) {
    throw new Error(`Folder tab butuh 4 + 5 × (kelipatan 4) halaman, bukan ${total}.`);
  }
  const L = folderLayout(g.trimW, g.trimH);
  const S = sectionPageCount(total);
  const [t, b] = [g.trimY, g.trimY + g.trimH];
  const l = g.trimX;
  const at = (v: number) => t + v * g.trimH;
  const cell = (
    page: number,
    x: number,
    w: number,
    bleed: Partial<Edges> = {},
    backgroundOnly = false
  ): PlacedPage => ({
    page,
    x,
    y: t,
    w,
    h: g.trimH,
    rotation: 0,
    bleed: { top: g.bleed, bottom: g.bleed, left: 0, right: 0, ...bleed },
    ...(backgroundOnly ? { backgroundOnly } : {}),
  });
  const fold = (x: number): SheetLine => ({ kind: "lipat", x1: x, y1: t, x2: x, y2: b });
  const cut = (pts: Pt[]): SheetLine[] => {
    let run = 0;
    return pts.slice(1).flatMap((p, i): SheetLine[] => {
      const [x1, y1] = pts[i];
      const [x2, y2] = p;
      // Ruas yang menempel di tepi atas atau bawah kertas sudah terpotong.
      if (y1 === y2 && (y1 === t || y1 === b)) return [];
      const line: SheetLine = { kind: "gunting", x1, y1, x2, y2, run };
      run += Math.hypot(x2 - x1, y2 - y1);
      return [line];
    });
  };

  // Folder: terpusat di tengah lembar, selebar dua badan booklet + punggung.
  // Sisa kertas di kiri-kanan memberi bleed tepi depan dan dipotong di garis gunting.
  const xc = l + g.trimW / 2;
  const spineL = xc - L.spine / 2;
  const spineR = xc + L.spine / 2;
  const folderL = spineL - L.page;
  const folderR = spineR + L.page;
  const notch = notchOutline().map(([u, v]): Pt => [folderR - u * L.notch, at(v)]);
  const sides: SheetSide[] = [
    {
      sheet: 1,
      face: "depan",
      group: "Folder",
      trimEdges: [folderL, folderR],
      cells: [
        cell(total, folderL, L.page, { left: FORE_BLEED_MM }),
        cell(1, spineL, L.spine, {}, true),
        cell(1, spineR, L.page, { right: FORE_BLEED_MM }),
      ],
      lines: [
        fold(spineL),
        fold(spineR),
        ...cut([[folderL, t], [folderL, b]]),
        ...cut([[folderR, t], ...notch, [folderR, b]]),
      ],
    },
    {
      sheet: 1,
      face: "belakang",
      group: "Folder",
      trimEdges: [folderL, folderR],
      cells: [
        cell(2, folderL, L.page, { left: FORE_BLEED_MM }),
        cell(2, spineL, L.spine, {}, true),
        cell(total - 1, spineR, L.page, { right: FORE_BLEED_MM }),
      ],
      lines: [fold(spineL), fold(spineR)],
    },
  ];

  // Booklet: lipat di tengah lembar, tepi depan di kiri dan kanan lipatan.
  const [edgeL, edgeR] = [xc - L.page, xc + L.page];
  let sheet = 2;
  for (let s = 0; s < FOLDER_SECTIONS; s++) {
    const base = 2 + s * S;
    const group = `Booklet (${s})`;
    const tab = tabOutline(s).map(([u, v]): Pt => [edgeR + u * L.tab, at(v)]);
    for (let i = 0; i < S / 4; i++) {
      const outer = i === 0;
      const extra = outer ? L.tab : 0;
      const right: Pt[] = outer
        ? [
            ...(s === 0 ? [] : ([[edgeR, t]] as Pt[])),
            ...tab,
            ...(s === FOLDER_SECTIONS - 1 ? [] : ([[edgeR, b]] as Pt[])),
          ]
        : [[edgeR, t], [edgeR, b]];
      sides.push(
        {
          sheet,
          face: "depan",
          group,
          trimEdges: [edgeL, edgeR],
          cells: [
            cell(base + S - 2 * i, edgeL, L.page, { left: FORE_BLEED_MM }),
            cell(base + 1 + 2 * i, xc, L.page + extra, { right: FORE_BLEED_MM }),
          ],
          lines: [fold(xc), ...cut([[edgeL, t], [edgeL, b]]), ...cut(right)],
        },
        {
          sheet,
          face: "belakang",
          group,
          trimEdges: [edgeL, edgeR],
          cells: [
            cell(base + 2 + 2 * i, xc - L.page - extra, L.page + extra, { left: FORE_BLEED_MM }),
            cell(base + S - 1 - 2 * i, xc, L.page, { right: FORE_BLEED_MM }),
          ],
          lines: [fold(xc)],
        }
      );
      sheet += 1;
    }
  }
  return sides;
}

const NO_EDGES: Edges = { top: 0, right: 0, bottom: 0, left: 0 };

/** Bentuk tertutup jadi garis gunting yang putus-putusnya menyambung. */
function cutLoop(points: Pt[], offset = 0): SheetLine[] {
  let run = offset;
  return points.map(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length];
    const line: SheetLine = { kind: "gunting", x1, y1, x2, y2, run, plain: true };
    run += Math.hypot(x2 - x1, y2 - y1);
    return line;
  });
}

/**
 * Zine Tanpa Ujung: dua pita kembar per lembar, dicetak satu sisi. Tiap pita
 * dua baris segitiga; baris bawah jadi baliknya setelah dilipat memanjang.
 */
function imposeFlexagon(g: SheetGeometry): SheetSide[] {
  const { unit, x, strips } = flexLayout(g.paperW, g.paperH);
  const cells: PlacedPage[] = [];
  const lines: SheetLine[] = [];
  const notes: SheetNote[] = [];
  for (const top of strips) {
    const at = ([px, py]: Pt): Pt => [x + px * unit, top + py * unit];
    for (const piece of FLEX_PIECES) {
      const [cx, cy] = at(piece.center);
      const [w, h] = [2 * unit, 2 * TRI_H * unit];
      cells.push({
        page: piece.page,
        x: cx - w / 2,
        y: cy - h / 2,
        w,
        h,
        rotation: piece.rotation as Rotation,
        bleed: NO_EDGES,
        clip: piece.clip.map(at),
        clipBleed: piece.cutEdges.map((cut) => (cut ? FLEX_BLEED_MM : 0)),
      });
    }
    const fold = (a: Pt, b: Pt, crease?: SheetLine["crease"]): SheetLine => {
      const [[x1, y1], [x2, y2]] = [at(a), at(b)];
      return { kind: "lipat", crease, x1, y1, x2, y2 };
    };
    lines.push(fold([0, TRI_H], [5, TRI_H], "gunung"));
    // Engsel sesudah daun ke-i, di kedua baris sekaligus.
    for (let i = 1; i < 10; i++) {
      const [odd, even] = i % 2 === 1 ? [i, i + 1] : [i + 1, i];
      for (const y of [0, 2 * TRI_H]) lines.push(fold([even / 2, TRI_H], [odd / 2, y]));
    }
    lines.push(...cutLoop(STRIP_OUTLINE.map(at)));
    // Dua segitiga yang saling dilem: daun pertama dan terakhir di baris depan.
    for (const px of [0.5, 5]) {
      const [nx, ny] = at([px, TRI_H * (px === 0.5 ? 0.66 : 0.36)]);
      notes.push({ text: "LEM", x: nx, y: ny, size: unit * 0.1 });
    }
  }
  return [{ sheet: 1, face: "depan", cells, lines, notes }];
}

/** Zine Terowongan: tiga lembar satu sisi, dua lapis per lembar. */
function imposeTunnel(g: SheetGeometry): SheetSide[] {
  const { h, w, wall, tab, x, rows, pageX } = tunnelLayout(g.paperW, g.paperH);
  const b = TUNNEL_BLEED_MM;
  const all = { top: b, right: b, bottom: b, left: b };
  return Array.from({ length: TUNNEL_LAYERS / 2 }, (_, s): SheetSide => {
    const cells: PlacedPage[] = [];
    const lines: SheetLine[] = [];
    const notes: SheetNote[] = [];
    rows.forEach((y, r) => {
      const index = s * 2 + r;
      const winged = index > 0;
      const [left, width] = winged ? [x, g.trimW] : [pageX, w];
      const box = { page: index + 1, y, h, rotation: 0 as const };
      if (winged) cells.push({ ...box, x: left, w: width, bleed: all, backgroundOnly: true });
      cells.push({ ...box, x: pageX, w, bleed: winged ? { ...all, left: 0, right: 0 } : all });

      if (winged) {
        for (const [edge, out] of [[pageX, -1], [pageX + w, 1]]) {
          for (const [step, crease] of [[0, "lembah"], [wall / 2, "gunung"], [wall, "lembah"]] as const) {
            const at = edge + out * step;
            lines.push({ kind: "lipat", crease, firm: true, x1: at, y1: y, x2: at, y2: y + h });
          }
          notes.push({
            text: "LEM DI BALIKNYA",
            x: edge + out * (wall + tab / 2),
            y: y + h / 2,
            size: tab * 0.32,
            rotation: out < 0 ? 270 : 90,
          });
        }
      }
      lines.push(
        ...cutLoop([
          [left, y],
          [left + width, y],
          [left + width, y + h],
          [left, y + h],
        ])
      );
      const hole = tunnelHole(index);
      if (hole) {
        lines.push(...cutLoop(hole.map(([px, py]): Pt => [pageX + (px / 100) * w, y + (py / 100) * h])));
      }
    });
    return { sheet: s + 1, face: "depan", cells, lines, notes };
  });
}

const rectangle = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/**
 * Kalender Meja Spiral: empat lembar bolak-balik berisi 2 × 2 daun, lalu satu
 * lembar dudukan. Dibalik di sisi pendek, kolom kiri dan kanan bertukar; kedua
 * sisi daun sama-sama tegak karena tepi spiralnya sama-sama di atas.
 */
function imposeDesk(g: SheetGeometry): SheetSide[] {
  const { w, h, cols, rows, net } = deskLayout(g.paperW, g.paperH);
  const b = DESK_BLEED_MM;
  const bleed = { top: b, right: b, bottom: b, left: b };
  const holeAt = (x: number, y: number) => ({ x, y, r: HOLE_RADIUS_MM, optional: true });
  const sides: SheetSide[] = [];
  for (let s = 0; s < 4; s++) {
    const front: SheetSide = { sheet: s + 1, face: "depan", group: "Daun", cells: [], lines: [], holes: [] };
    const back: SheetSide = { sheet: s + 1, face: "belakang", group: "Daun", cells: [], lines: [] };
    for (let slot = 0; slot < 4; slot++) {
      const leaf = s * 4 + slot;
      const [col, row] = [slot % 2, Math.floor(slot / 2)];
      const place = (page: number, c: number): PlacedPage => ({ page, x: cols[c], y: rows[row], w, h, rotation: 0, bleed });
      const bound = leaf < DESK_LEAVES;
      const [recto, verso] = leafPages(leaf);
      // Tempat yang tersisa sesudah daun ke-13 diisi stiker penanda.
      front.cells.push(place(bound ? recto : DESK_STICKERS, col));
      if (bound) back.cells.push(place(verso, 1 - col));
      front.lines.push(...cutLoop(rectangle(cols[col], rows[row], w, h)));
      // Cukup di sampul: daun lain dilubangi dengan sampul sebagai mal.
      if (leaf === 0) {
        front.holes!.push(...DESK_HOLES.map((f) => holeAt(cols[col] + f * w, rows[row] + DESK_HOLE_MM)));
      }
    }
    sides.push(front, back);
  }

  // Jaring dudukan direbahkan: atas halamannya di kiri lembar.
  const across = (v: number) => net.x + v * net.w;
  const fold = (v: number): SheetLine => ({
    kind: "lipat",
    crease: "gunung",
    firm: true,
    x1: across(v),
    y1: net.y,
    x2: across(v),
    y2: net.y + net.h,
  });
  const apex = across(PANEL / NET);
  sides.push(
    {
      sheet: 5,
      face: "depan",
      group: "Dudukan",
      cells: [{ page: DESK_STAND, x: net.x, y: net.y, w: net.w, h: net.h, rotation: 270, bleed }],
      lines: [...NET_FOLDS.map(fold), ...cutLoop(rectangle(net.x, net.y, net.w, net.h))],
      notes: [
        { text: "LEM", x: across(1 - GLUE / 2 / NET), y: net.y + net.h / 2, size: h * 0.035, rotation: 270 },
      ],
      holes: DESK_HOLES.flatMap((f) => [-1, 1].map((side) => holeAt(apex + side * DESK_HOLE_MM, net.y + f * net.h))),
    },
    // Sisi kosong, supaya seluruh berkas tetap bisa dicetak bolak-balik sekaligus.
    { sheet: 5, face: "belakang", group: "Dudukan", cells: [], lines: [] }
  );
  return sides;
}

/** Kalender Kartu Cincin: empat lembar bulan, lalu selembar sampul untuk kalkir. */
function imposeRing(g: SheetGeometry): SheetSide[] {
  const { w, h, y, cols } = ringLayout(g.paperW, g.paperH);
  const b = RING_BLEED_MM;
  const bleed = { top: b, right: b, bottom: b, left: b };
  return RING_SHEETS.map((pages, s): SheetSide => ({
    sheet: s + 1,
    face: "depan",
    group: pages[0] === 1 ? "Sampul" : "Bulan",
    cells: pages.map((page, c) => ({ page, x: cols[c], y, w, h, rotation: 0, bleed })),
    lines: cols.flatMap((x) => cutLoop(rectangle(x, y, w, h))),
    holes: cols.flatMap((x) => RING_HOLES.map(([u, v]) => ({ x: x + u * w, y: y + v * h, r: HOLE_RADIUS_MM }))),
  }));
}

/** Kalender Diorama: dua kartu berjendela per lembar; tempat terakhir untuk jaring dudukan. */
function imposeDiorama(g: SheetGeometry): SheetSide[] {
  const { w, h, y, cols, net, netY } = dioramaLayout(g.paperW, g.paperH);
  const b = DIORAMA_BLEED_MM;
  const bleed = { top: b, right: b, bottom: b, left: b };
  return Array.from({ length: DIORAMA_STAND / 2 }, (_, s): SheetSide => {
    const side: SheetSide = { sheet: s + 1, face: "depan", cells: [], lines: [], notes: [] };
    cols.forEach((x, c) => {
      const page = s * 2 + c + 1;
      const hole = dioramaHole(page - 1);
      if (hole) {
        side.cells.push({ page, x, y, w, h, rotation: 0, bleed });
        side.lines.push(...cutLoop(rectangle(x, y, w, h)));
        side.lines.push(...cutLoop(hole.map(([px, py]): Pt => [x + (px / 100) * w, y + (py / 100) * h])));
        return;
      }
      const left = x + (w - net.w) / 2;
      side.cells.push({ page, x: left, y: netY, w: net.w, h: net.h, rotation: 0, bleed });
      for (const { at, crease } of STAND_FOLDS) {
        const v = netY + at * net.h;
        side.lines.push({ kind: "lipat", crease, firm: true, x1: left, y1: v, x2: left + net.w, y2: v });
      }
      side.lines.push(...cutLoop(rectangle(left, netY, net.w, net.h)));
      const tab = STAND_PARTS[STAND_PARTS.length - 1].size;
      side.notes!.push({ text: "LEM", x: left + net.w / 2, y: netY + net.h * (1 - tab / STAND_NET / 2), size: h * 0.025 });
    });
    return side;
  });
}

/**
 * Komik Saku: lembar 1 sampul dengan punggung datar, sisanya isi. Garis lipat
 * hanya di sisi yang nanti menempel di punggung, jadi tidak terlihat di buku.
 */
function imposePocket(g: SheetGeometry, total: number): SheetSide[] {
  if (!isPocketTotal(total)) throw new Error(`Komik saku butuh kelipatan 4 halaman, bukan ${total}.`);
  const { w, h, y, across, cols } = pocketLayout(g.paperW, g.paperH);
  const b = POCKET_BLEED_MM;
  const left: Edges = { top: b, right: 0, bottom: b, left: b };
  const right: Edges = { top: b, right: b, bottom: b, left: 0 };
  const pair = (x: number, a: number, c: number, space = 0): PlacedPage[] => [
    { page: a, x, y, w, h, rotation: 0, bleed: left },
    { page: c, x: x + w + space, y, w, h, rotation: 0, bleed: right },
  ];
  const crease = (x: number, kind: "gunung" | "lembah"): SheetLine => ({
    kind: "lipat",
    crease: kind,
    x1: x,
    y1: y,
    x2: x,
    y2: y + h,
  });

  const spine = spineMm(total);
  const start = (g.paperW - w * 2 - spine) / 2;
  const sides: SheetSide[] = [
    {
      sheet: 1,
      face: "depan",
      group: "Sampul",
      cells: [
        // Warna sampul depan menyambung ke punggung, dilebihkan sedikit di bawah kedua sampul supaya sambungannya rapat.
        { page: 1, x: start + w, y, w: spine, h, rotation: 0, bleed: { top: b, right: 0.5, bottom: b, left: 0.5 }, backgroundOnly: true },
        ...pair(start, total, 1, spine),
      ],
      lines: cutLoop(rectangle(start, y, w * 2 + spine, h)),
    },
    {
      sheet: 1,
      face: "belakang",
      group: "Sampul",
      // Punggung bagian dalam dibiarkan polos: di situ lemnya.
      cells: pair(start, 2, total - 1, spine),
      lines: [crease(start + w, "lembah"), crease(start + w + spine, "lembah")],
    },
  ];
  const folds = foldCount(total);
  for (let s = 0; s * across < folds; s++) {
    const front: SheetSide = { sheet: s + 2, face: "depan", group: "Isi", cells: [], lines: [] };
    const back: SheetSide = { sheet: s + 2, face: "belakang", group: "Isi", cells: [], lines: [] };
    for (let c = 0; c < across && s * across + c < folds; c++) {
      const [p1, p2, p3, p4] = foldPages(s * across + c);
      front.cells.push(...pair(cols[c], p4, p1));
      front.lines.push(crease(cols[c] + w, "gunung"), ...cutLoop(rectangle(cols[c], y, w * 2, h)));
      back.cells.push(...pair(cols[across - 1 - c], p2, p3));
    }
    sides.push(front, back);
  }
  return sides;
}

/** Kartu Sulam: lembar tebal berisi kartu kembar, lembar tipis berisi pola tusuk dan penutup belakang. */
function imposeStitch(g: SheetGeometry): SheetSide[] {
  const { size, spots } = stitchLayout(g.paperW, g.paperH);
  const b = STITCH_BLEED_MM;
  const bleed = { top: b, right: b, bottom: b, left: b };
  const sheet = (n: number, group: string, pages: number[]): SheetSide => ({
    sheet: n,
    face: "depan",
    group,
    cells: spots.flatMap((row) =>
      row.map(({ x, y }, c) => ({ page: pages[c], x, y, w: size, h: size, rotation: 0 as const, bleed, ...(pages[c] === 1 ? { bare: true } : {}) }))
    ),
    lines: spots.flat().flatMap(({ x, y }) => cutLoop(rectangle(x, y, size, size))),
  });
  return [sheet(1, "Kartu", [1, 1]), sheet(2, "Pola dan penutup", [GUIDE_PAGE + 1, 2])];
}

/** Template yang bentuknya menentukan sendiri area potongnya di lembar. */
const OWN_GEOMETRY: Partial<Record<ZineTemplateId, (g: SheetGeometry) => SheetGeometry>> = {
  "square-twist": squareGeometry,
  "tulip-fold": stripGeometry,
  flexagon: flexGeometry,
  "tunnel-book": tunnelGeometry,
  "desk-calendar": deskGeometry,
  "ring-calendar": ringGeometry,
  "diorama-calendar": dioramaGeometry,
  "pocket-comic": pocketGeometry,
  "stitch-card": stitchGeometry,
};

const IMPOSERS: Record<ZineTemplateId, (g: SheetGeometry, pageCount: number) => SheetSide[]> = {
  "mini-8": imposeMini8,
  "saddle-stitch": imposeBooklet,
  "poster-fold": imposePosterFold,
  "square-twist": imposeTwist,
  "tulip-fold": imposeTulip,
  "folder-tabs": imposeFolder,
  flexagon: imposeFlexagon,
  "tunnel-book": imposeTunnel,
  "desk-calendar": imposeDesk,
  "ring-calendar": imposeRing,
  "diorama-calendar": imposeDiorama,
  "pocket-comic": imposePocket,
  "stitch-card": imposeStitch,
};

export function impose(
  template: ZineTemplateId,
  paper: PaperSizeId,
  withMarks: boolean,
  pageCount = 8
): Imposition {
  const sheet = sheetGeometry(paper, withMarks);
  const geometry = OWN_GEOMETRY[template]?.(sheet) ?? sheet;
  const sides = IMPOSERS[template](geometry, pageCount);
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

/** Nama sisi lembar untuk tukang cetak, dengan kelompoknya bila ada. */
export function sideName(side: SheetSide): string {
  const name = `lembar ${side.sheet}, ${side.face}`;
  return side.group ? `${side.group}: ${name}` : name.replace(/^l/, "L");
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
  if (cell.rotation === 270) {
    return { top: left, right: top, bottom: right, left: bottom };
  }
  return cell.bleed;
}
