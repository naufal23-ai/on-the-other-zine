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
import { TULIP_CREASES, TULIP_PIECES } from "./tulip.ts";
import { TWIST_CREASES, TWIST_PIECES, type Pt } from "./twist.ts";

/** Searah jarum jam. 45 dan 315 hanya untuk sel yang dipotong (Lipat Tulip). */
export type Rotation = 0 | 45 | 90 | 180 | 270 | 315;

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
  /** Hanya warna latar halamannya, untuk sisa kertas yang tidak terpakai. */
  backgroundOnly?: boolean;
}

export interface SheetLine {
  kind: "lipat" | "gunting";
  /** Arah tekuk dilihat dari sisi depan, bila penting. */
  crease?: "lembah" | "gunung";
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
  /** Nama kelompok lembar bila zine terdiri dari beberapa bagian (Folder Tab). */
  group?: string;
  /** Tepi potong kiri dan kanan bila lebih sempit dari area potong lembar. */
  trimEdges?: [number, number];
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

/** Kolom dan baris halaman per sisi lembar. */
const GRID: Record<
  Exclude<ZineTemplateId, "square-twist" | "tulip-fold" | "folder-tabs">,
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
 * (butuh total halaman untuk tahu mana yang lebar).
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
  return pageSizeMm(template, paper, withMarks);
}

/**
 * Poligon potongan setelah dilebarkan: tepi yang jatuh di garis potong lembar
 * diberi bleed, tepi di dalam lembar ditumpuk tipis supaya tidak ada garis
 * putih di sambungan.
 */
export function clipPolygon(poly: Pt[], g: SheetGeometry, seam = 0.25): Pt[] {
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
    const push = onEdge(p, q) ? g.bleed : seam;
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
  const cut = (pts: Pt[]): SheetLine[] =>
    pts.slice(1).map((p, i) => ({ kind: "gunting", x1: pts[i][0], y1: pts[i][1], x2: p[0], y2: p[1] }));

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

export function impose(
  template: ZineTemplateId,
  paper: PaperSizeId,
  withMarks: boolean,
  pageCount = 8
): Imposition {
  const sheet = sheetGeometry(paper, withMarks);
  const geometry =
    template === "square-twist"
      ? squareGeometry(sheet)
      : template === "tulip-fold"
        ? stripGeometry(sheet)
        : sheet;
  const sides =
    template === "mini-8"
      ? imposeMini8(geometry)
      : template === "poster-fold"
        ? imposePosterFold(geometry)
        : template === "square-twist"
          ? imposeTwist(geometry)
          : template === "tulip-fold"
            ? imposeTulip(geometry)
            : template === "folder-tabs"
              ? imposeFolder(geometry, pageCount)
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
