import type { PDFFont, PDFPage, RGB } from "pdf-lib";
import type {
  PaperSizeId,
  PaperStockId,
  PrintColorMode,
  ZineProject,
  ZineTemplateId,
} from "@/types/zine";
import {
  bleedInPageSpace,
  impose,
  sideName,
  type Imposition,
  type PlacedPage,
  type SheetSide,
} from "@/lib/imposition";
import { isCalendar } from "@/lib/calendar";
import { pageHole } from "@/lib/page-shape";
import { dataUrlBytes, printedRange } from "@/lib/pdf-file";
import { applyColorPass, context2d, createCanvas, type ColorPass } from "@/lib/render/images";
import { zinePageSource, type PageSource } from "@/lib/render/page";
import { drawSide, needsComposite } from "@/lib/render/sheet";
import { FIGURE_DENSITY, drawFigure, tutorialSkins } from "@/lib/render/tutorial";
import { tutorialFor, type Tutorial } from "@/lib/tutorial";
import { ZINE_TEMPLATES, cutsOwnShape, describeJob, hasPosterPage, paperLabel } from "@/lib/templates";

const PT = 72 / 25.4;
const DPI = 300;
/** Batas luas kanvas Safari iOS. */
const MAX_PIXELS = 16_000_000;

export interface PrintJob {
  title: string;
  author: string;
  templateId: ZineTemplateId;
  paperSize: PaperSizeId;
  paperStock: PaperStockId;
  colorMode: PrintColorMode;
  withMarks: boolean;
  withFoldLines: boolean;
  withCard: boolean;
  /** Tutorial bergambar di akhir, untuk template yang punya. */
  withTutorial: boolean;
  pages: PageSource[];
  poster?: PageSource;
}

export function jobFromProject(project: ZineProject): PrintJob {
  return {
    title: project.title,
    author: project.authorName,
    templateId: project.templateId,
    paperSize: project.paperSize,
    paperStock: project.paperStock,
    colorMode: project.colorMode,
    withMarks: project.includeBleedMarks,
    withFoldLines: project.includeFoldLines,
    withCard: project.includeOperatorSheet,
    withTutorial: project.includeTutorial ?? true,
    pages: project.pages.map(zinePageSource),
    poster: hasPosterPage(project.templateId)
      ? zinePageSource(project.posterBack)
      : undefined,
  };
}

const PASSES: Record<PrintColorMode, Array<{ pass: ColorPass; plate?: string }>> = {
  "full-color": [{ pass: "full-color" }],
  "bw-photocopy": [{ pass: "bw" }],
  "riso-2color": [
    { pass: "plate-pink", plate: "Fluorescent Pink" },
    { pass: "plate-blue", plate: "Blue" },
  ],
};

/** Satu halaman jadi gambar yang sudah searah lembar cetak, bleed termasuk. */
function rasterizeCell(
  cell: PlacedPage,
  source: PageSource,
  pass: ColorPass
): HTMLCanvasElement {
  const wMm = cell.w + cell.bleed.left + cell.bleed.right;
  const hMm = cell.h + cell.bleed.top + cell.bleed.bottom;
  const wanted = DPI / 25.4;
  const scale = Math.min(wanted, Math.sqrt(MAX_PIXELS / (wMm * hMm)));

  const canvas = createCanvas(wMm * scale, hMm * scale);
  const ctx = context2d(canvas);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / wMm, canvas.height / hMm);
  ctx.translate(cell.bleed.left + cell.w / 2, cell.bleed.top + cell.h / 2);
  ctx.rotate((cell.rotation * Math.PI) / 180);

  const sideways = cell.rotation === 90 || cell.rotation === 270;
  const pageW = (sideways ? cell.h : cell.w) * scale;
  const pageH = (sideways ? cell.w : cell.h) * scale;
  const bleed = bleedInPageSpace(cell);
  ctx.scale(1 / scale, 1 / scale);
  ctx.translate(-pageW / 2, -pageH / 2);
  source.draw(ctx, pageW, pageH, {
    top: bleed.top * scale,
    right: bleed.right * scale,
    bottom: bleed.bottom * scale,
    left: bleed.left * scale,
  });
  applyColorPass(canvas, pass);
  return canvas;
}

/**
 * Satu sisi lembar utuh jadi satu gambar: area potong plus bleed. Dipakai bila
 * halaman dipotong-potong ke beberapa bentuk (Lipat Kincir, Lipat Tulip).
 */
function rasterizeSide(
  plan: Imposition,
  side: SheetSide,
  job: PrintJob,
  pass: ColorPass
): { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number } {
  const g = plan.geometry;
  const [x, y] = [g.trimX - g.bleed, g.trimY - g.bleed];
  const [w, h] = [g.trimW + g.bleed * 2, g.trimH + g.bleed * 2];
  const scale = Math.min(DPI / 25.4, Math.sqrt(MAX_PIXELS / (w * h)));
  const canvas = createCanvas(w * scale, h * scale);
  const ctx = context2d(canvas);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / (w * scale), canvas.height / (h * scale));
  ctx.translate(-x * scale, -y * scale);
  drawSide(
    ctx,
    side,
    (page) => (page === "poster" ? job.poster : job.pages[page - 1]),
    g,
    scale
  );
  applyColorPass(canvas, pass);
  return { canvas, x, y, w, h };
}

function toJpeg(canvas: HTMLCanvasElement): Uint8Array {
  const bytes = dataUrlBytes(canvas.toDataURL("image/jpeg", 0.93));
  if (!bytes) throw new Error("Memori perangkat tidak cukup untuk ukuran kertas ini.");
  return bytes;
}

type Fonts = { regular: PDFFont; bold: PDFFont };

/** Pena berukuran milimeter dengan titik nol di kiri atas, seperti penggaris. */
class Pen {
  constructor(
    private page: PDFPage,
    private fonts: Fonts,
    private rgb: (r: number, g: number, b: number) => RGB,
    private degrees: typeof import("pdf-lib").degrees
  ) {}

  private y(mm: number) {
    return this.page.getHeight() - mm * PT;
  }

  private grey(level: number) {
    return this.rgb(level, level, level);
  }

  /** Font bawaan PDF tidak punya emoji atau aksara lain; yang asing dibuang. */
  private clean(text: string, font: PDFFont): string {
    return [...text]
      .filter((ch) => {
        try {
          font.encodeText(ch);
          return true;
        } catch {
          return false;
        }
      })
      .join("");
  }

  text(
    value: string,
    x: number,
    y: number,
    size: number,
    opts: { bold?: boolean; grey?: number; maxW?: number; fitW?: number; leading?: number } = {}
  ): number {
    const font = opts.bold ? this.fonts.bold : this.fonts.regular;
    if (opts.fitW) {
      // Satu baris yang mengecil sampai muat, supaya tidak menimpa sebelahnya.
      const width = font.widthOfTextAtSize(this.clean(value, font), size * PT);
      size *= Math.min(1, (opts.fitW * PT) / width);
    }
    const pt = size * PT;
    const leading = (opts.leading ?? 1.35) * size;
    const lines: string[] = [];
    let line = "";
    for (const word of this.clean(value, font).split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (opts.maxW && line && font.widthOfTextAtSize(next, pt) > opts.maxW * PT) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
    lines.forEach((l, i) =>
      this.page.drawText(l, {
        x: x * PT,
        y: this.y(y + size * 0.78 + i * leading),
        size: pt,
        font,
        color: this.grey(opts.grey ?? 0.08),
      })
    );
    return y + lines.length * leading;
  }

  centered(value: string, cx: number, cy: number, size: number, rotation = 0) {
    const pt = size * PT;
    const half = this.fonts.bold.widthOfTextAtSize(value, pt) / 2;
    const rise = pt * 0.36;
    // pdf-lib memutar berlawanan jarum jam dari titik awal garis dasar.
    const angle = (-rotation * Math.PI) / 180;
    const dx = -half * Math.cos(angle) + rise * Math.sin(angle);
    const dy = -half * Math.sin(angle) - rise * Math.cos(angle);
    this.page.drawText(value, {
      x: cx * PT + dx,
      y: this.y(cy) + dy,
      size: pt,
      font: this.fonts.bold,
      rotate: this.degrees(-rotation),
      color: this.grey(0.08),
    });
  }

  /** Tulisan tegak lurus halaman di atas alas putih. */
  tag(value: string, cx: number, cy: number, size: number, rotation = 0) {
    const w = this.fonts.bold.widthOfTextAtSize(value, size * PT) / PT + size;
    const h = size * 1.5;
    const [bw, bh] = rotation % 180 === 0 ? [w, h] : [h, w];
    this.rect(cx - bw / 2, cy - bh / 2, bw, bh, { fill: 1 });
    this.centered(value, cx, cy, size, rotation);
  }

  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    opts: { width?: number; dash?: number[]; phase?: number; grey?: number } = {}
  ) {
    this.page.drawLine({
      start: { x: x1 * PT, y: this.y(y1) },
      end: { x: x2 * PT, y: this.y(y2) },
      thickness: (opts.width ?? 0.1) * PT,
      color: this.grey(opts.grey ?? 0),
      dashArray: opts.dash?.map((d) => d * PT),
      dashPhase: (opts.phase ?? 0) * PT,
    });
  }

  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    opts: { fill?: number; stroke?: number; width?: number } = {}
  ) {
    this.page.drawRectangle({
      x: x * PT,
      y: this.y(y + h),
      width: w * PT,
      height: h * PT,
      color: opts.fill === undefined ? undefined : this.grey(opts.fill),
      borderColor: opts.stroke === undefined ? undefined : this.grey(opts.stroke),
      borderWidth: opts.stroke === undefined ? 0 : (opts.width ?? 0.2) * PT,
    });
  }

  circle(cx: number, cy: number, r: number, width: number, grey = 0) {
    this.page.drawCircle({
      x: cx * PT,
      y: this.y(cy),
      size: r * PT,
      borderWidth: width * PT,
      borderColor: this.grey(grey),
    });
  }

  image(img: Parameters<PDFPage["drawImage"]>[0], x: number, y: number, w: number, h: number) {
    this.page.drawImage(img, {
      x: x * PT,
      y: this.y(y + h),
      width: w * PT,
      height: h * PT,
    });
  }

  scissors(x: number, y: number, size: number) {
    const s = size / 10;
    for (const d of [-1, 1]) {
      this.circle(x + 1.6 * s, y + d * 2 * s, 1.3 * s, 0.35 * s);
      this.line(x + 2.8 * s, y + d * 1.4 * s, x + 10 * s, y - d * 1.6 * s, {
        width: 0.5 * s,
      });
    }
  }
}

function drawMarks(pen: Pen, plan: Imposition, side: SheetSide) {
  const g = plan.geometry;
  if (!g.hasMarks) return;
  const from = g.bleed;
  const to = g.bleed + 5;
  // Booklet Folder Tab lebih sempit dari area potong lembar.
  const [l, r] = side.trimEdges ?? [g.trimX, g.trimX + g.trimW];
  const [t, b] = [g.trimY, g.trimY + g.trimH];
  for (const x of [l, r]) {
    pen.line(x, t - to, x, t - from);
    pen.line(x, b + from, x, b + to);
  }
  for (const y of [t, b]) {
    pen.line(l - to, y, l - from, y);
    pen.line(r + from, y, r + to, y);
  }
  for (const line of side.lines) {
    const dash = [0.9, 0.7];
    // Hanya garis yang membelah lembar dari tepi ke tepi yang diberi tanda.
    if (line.x1 === line.x2 && line.y1 === t && line.y2 === b) {
      pen.line(line.x1, t - to, line.x1, t - from, { dash });
      pen.line(line.x1, b + from, line.x1, b + to, { dash });
    } else if (line.kind === "lipat" && line.y1 === line.y2) {
      if (line.x1 === l) pen.line(l - to, line.y1, l - from, line.y1, { dash });
      if (line.x2 === r) pen.line(r + from, line.y1, r + to, line.y1, { dash });
    }
  }
}

/** Lembah putus-putus, gunung titik-strip, seperti diagram origami. */
const creaseDash = (line: SheetSide["lines"][number], scale: number) =>
  (line.crease === "gunung" ? [2.6, 1, 0.5, 1] : [1.6, 1.6]).map((d) => d * scale);

function drawGuides(pen: Pen, side: SheetSide, withFoldLines: boolean) {
  // Tulisan di bidang lem dan garis bentuk zine wajib ada: tanpa itu tidak bisa dirakit.
  for (const note of side.notes ?? []) pen.tag(note.text, note.x, note.y, note.size, note.rotation);
  for (const { x, y, r, optional } of side.holes ?? []) {
    if (optional && !withFoldLines) continue;
    // Alas putih dulu, supaya tandanya terbaca di warna apa pun.
    for (const [width, grey] of [[0.6, 1], [0.2, 0]]) {
      pen.circle(x, y, r, width, grey);
      pen.line(x - r * 0.45, y, x + r * 0.45, y, { width, grey });
      pen.line(x, y - r * 0.45, x, y + r * 0.45, { width, grey });
    }
  }
  if (side.face === "belakang" && side.cells[0]?.page === "poster") return;
  for (const line of side.lines) {
    if (!withFoldLines && !line.plain) continue;
    if (line.kind === "lipat") {
      pen.line(line.x1, line.y1, line.x2, line.y2, {
        width: line.firm ? 0.25 : 0.12,
        dash: creaseDash(line, 1),
        grey: line.firm ? 0.15 : 0.55,
      });
    } else {
      // Alas putih, supaya garisnya terbaca di atas gambar yang gelap.
      if (line.plain) pen.line(line.x1, line.y1, line.x2, line.y2, { width: 0.6, grey: 1 });
      pen.line(line.x1, line.y1, line.x2, line.y2, { width: 0.3, dash: [3, 1.6], phase: line.run });
      // Garis yang mulai dari tepi kertas tidak punya ruang untuk ikon.
      if (line.y1 === line.y2 && line.x1 > 0 && !line.plain) pen.scissors(line.x1 - 7, line.y1, 6);
    }
  }
}

/** Titik di dalam poligon cembung (tepi dihitung di dalam). */
function containsPoint(poly: Array<[number, number]>, [x, y]: [number, number]): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (Math.abs(cross) < 1e-9) continue;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}

function drawDiagram(pen: Pen, plan: Imposition, side: SheetSide, x: number, y: number, w: number) {
  const k = w / plan.geometry.paperW;
  const g = plan.geometry;
  const at = (mmX: number, mmY: number) => [x + mmX * k, y + mmY * k] as const;
  pen.rect(x, y, w, g.paperH * k, { stroke: 0, width: 0.35, fill: 1 });
  if (g.hasMarks) {
    const [tx, ty] = at(g.trimX, g.trimY);
    pen.rect(tx, ty, g.trimW * k, g.trimH * k, { stroke: 0.5, width: 0.15 });
  }
  const posterName = (ZINE_TEMPLATES[plan.template].poster?.short ?? "Poster").toUpperCase();
  // Batas tiap potongan, supaya tukang cetak melihat bentuknya.
  for (const cell of side.cells) {
    if (!cell.clip) continue;
    cell.clip.forEach(([px, py], i) => {
      const [qx, qy] = cell.clip![(i + 1) % cell.clip!.length];
      const [x1, y1] = at(px, py);
      const [x2, y2] = at(qx, qy);
      pen.line(x1, y1, x2, y2, { width: 0.15, grey: 0.6 });
    });
  }
  for (const cell of side.cells) {
    if (cell.backgroundOnly) continue;
    // Potongan diberi nomor di titik beratnya, cukup kecil supaya muat.
    let [mx, my] = cell.clip
      ? cell.clip.reduce(([sx, sy], [px, py]) => [sx + px / cell.clip!.length, sy + py / cell.clip!.length], [0, 0])
      : [cell.x + cell.w / 2, cell.y + cell.h / 2];
    let factor = cell.clip ? 0.14 : cell.page === "poster" ? 0.2 : 0.34;
    // Halaman selembar penuh yang tengahnya tertimpa potongan (Lipat Tulip):
    // nomornya pindah ke bagian kiri atas yang masih terlihat.
    if (!cell.clip && side.cells.some((c) => c.clip && containsPoint(c.clip, [mx, my]))) {
      [mx, my] = [cell.x + cell.w / 4, cell.y + cell.h / 6];
      factor = 0.12;
    }
    // Kartu berjendela: nomornya di bagian tanggal, bukan tercoret garis jendela.
    if (plan.template === "diorama-calendar" && typeof cell.page === "number" && pageHole(plan.template, cell.page - 1)) {
      my = cell.y + cell.h * 0.78;
      factor = 0.26;
    }
    const [cx, cy] = at(mx, my);
    const label = cell.page === "poster" ? posterName : String(cell.page);
    const size = Math.min(cell.w, cell.h) * k * factor;
    pen.centered(label, cx, cy, size, cell.rotation);
  }
  for (const hole of side.holes ?? []) pen.circle(...at(hole.x, hole.y), Math.max(0.5, hole.r * k), 0.2);
  for (const line of side.lines) {
    const [x1, y1] = at(line.x1, line.y1);
    const [x2, y2] = at(line.x2, line.y2);
    if (line.kind === "lipat") {
      pen.line(x1, y1, x2, y2, { width: 0.2, dash: creaseDash(line, 0.75), grey: 0.35 });
    } else {
      pen.line(x1, y1, x2, y2, { width: line.plain ? 0.4 : 0.7 });
      if (line.y1 === line.y2 && line.x1 > 0 && !line.plain) pen.scissors(x1 - 6, y1, 6);
    }
  }
}

function drawCard(pen: Pen, job: PrintJob, plan: Imposition, lastPage: number, tutorial: boolean) {
  const { paperW, paperH } = plan.geometry;
  const k = paperH / 210;
  const template = ZINE_TEMPLATES[job.templateId];
  const info = describeJob({
    templateId: job.templateId,
    paperSize: job.paperSize,
    withMarks: job.withMarks,
    pageCount: job.pages.length,
  });
  const m = 14 * k;
  const colB = paperW * 0.56;

  pen.rect(0, 0, paperW, 30 * k, { fill: 0.92 });
  pen.text("KARTU INSTRUKSI TUKANG CETAK", m, 9 * k, 8 * k, { bold: true });
  pen.text(
    tutorial
      ? `Halaman 1, 2, dan ${lastPage + 1} sampai akhir cuma petunjuk, tidak ikut diperbanyak.`
      : "Halaman 1 dan 2 cuma petunjuk, tidak ikut diperbanyak.",
    m,
    20 * k,
    4 * k
  );

  let y = 38 * k;
  y = pen.text(job.title || "Zine tanpa judul", m, y, 7 * k, {
    bold: true,
    maxW: colB - m * 2,
    leading: 1.15,
  });
  if (job.author) y = pen.text(`oleh ${job.author}`, m, y, 4 * k, { grey: 0.3 });
  y += 4 * k;

  const isRiso = job.colorMode === "riso-2color";
  const finishing = [
    plan.geometry.hasMarks ? "Potong di tanda sudut" : "",
    template.needsCut ? (template.cutNote ?? "gunting garis tengah") : "",
    template.bindNote ?? "",
    cutsOwnShape(job.templateId) ? "cara merakit di halaman 2" : "lipat (lihat halaman 2)",
  ].filter(Boolean);
  const rows: Array<[string, string]> = [
    ["Yang dicetak", printedRange(lastPage - 2, true).label.replace("h", "H")],
    ["Kertas", `${paperLabel(job.paperSize)}, lanskap`],
    ["Sisi", isRiso ? `${info.sides} (per plat, lihat bawah)` : info.sides],
    ["Skala", "100% / Actual Size. Jangan Fit to Page"],
    [
      "Warna",
      isRiso
        ? "2 plat: Fluorescent Pink dan Blue"
        : job.colorMode === "bw-photocopy"
          ? "Hitam-putih"
          : "Warna penuh",
    ],
    ["Jenis kertas", job.paperStock],
    template.copies
      ? ["Hasilnya", `1 lembar jadi ${template.copies} zine`]
      : [template.category === "zine" ? "Untuk 1 zine" : "Untuk 1 set", `${info.sheetCount} lembar`],
    ["Penyelesaian", finishing.join(", ").replace(/^./, (c) => c.toUpperCase())],
    ["Ukuran jadi", info.poster ? `${info.finished}, dibuka ${info.poster}` : info.finished],
  ];
  const labelW = 32 * k;
  for (const [label, value] of rows) {
    pen.line(m, y, colB - m, y, { width: 0.12, grey: 0.7 });
    pen.text(label, m, y + 2.2 * k, 3.8 * k, { grey: 0.35 });
    const end = pen.text(value, m + labelW, y + 2 * k, 4.3 * k, {
      bold: true,
      maxW: colB - m * 2 - labelW,
      leading: 1.25,
    });
    y = Math.max(end, y + 7.4 * k) + 1.8 * k;
  }

  // Kolom kanan: contoh susunan lembar dan catatan.
  const colW = paperW - colB - m;
  let ry = 38 * k;
  const shown = plan.sides.slice(0, 2);
  const diagramW = shown.length === 1 ? colW : (colW - 5 * k) / 2;
  const diagramH = (diagramW * paperH) / paperW;
  shown.forEach((side, i) => {
    const x = colB + i * (diagramW + 5 * k);
    drawDiagram(pen, plan, side, x, ry, diagramW);
    pen.text(sideName(side), x, ry + diagramH + 2 * k, 3.6 * k, {
      grey: 0.3,
      fitW: diagramW,
    });
  });
  ry += diagramH + 11 * k;

  pen.text("Perhatikan", colB, ry, 5 * k, { bold: true });
  ry += 8 * k;
  const notes = [
    template.id === "stitch-card"
      ? `Cetak satu contoh dulu, ukur kartunya (${info.finished}), baru perbanyak.`
      : `Cetak satu contoh dulu, ${isCalendar(template.id) ? "rakit" : "lipat"}, cek urutan halamannya, baru perbanyak.`,
    ...template.printerNotes,
    ...(isRiso
      ? ["Tiap sisi punya dua halaman berurutan: yang pertama plat Fluorescent Pink, yang kedua plat Blue."]
      : []),
  ];
  for (const note of notes) {
    pen.rect(colB, ry + 0.4 * k, 3 * k, 3 * k, { stroke: 0, width: 0.25 });
    ry = pen.text(note, colB + 6 * k, ry, 3.9 * k, { maxW: colW - 6 * k }) + 2 * k;
  }

  // Penggaris 50 mm: ukuran sebenarnya, tidak ikut diskalakan.
  const ruleY = paperH - 14 * k;
  pen.line(m, ruleY, m + 50, ruleY, { width: 0.3 });
  for (let i = 0; i <= 50; i += 5) {
    pen.line(m + i, ruleY, m + i, ruleY - (i % 10 === 0 ? 3 : 1.8), { width: 0.2 });
  }
  pen.text(
    "Garis ini harus 50 mm. Kalau tidak pas, skala cetaknya belum 100%.",
    m + 56,
    ruleY - 3 * k,
    3.6 * k,
    { grey: 0.2 }
  );
}

function drawFoldGuide(pen: Pen, job: PrintJob, plan: Imposition, tutorialAt: number | null) {
  const { paperW, paperH } = plan.geometry;
  const k = paperH / 210;
  const m = 14 * k;
  const template = ZINE_TEMPLATES[job.templateId];
  pen.text(`${cutsOwnShape(job.templateId) ? "CARA MERAKIT" : "CARA MELIPAT"}: ${template.name.toUpperCase()}`, m, 12 * k, 8 * k, { bold: true });

  let y = 28 * k;
  const stepW = paperW * 0.42;
  template.foldingSteps.forEach((step, i) => {
    pen.text(String(i + 1), m, y - 1 * k, 9 * k, { bold: true });
    y = pen.text(step, m + 11 * k, y, 5 * k, { maxW: stepW - 11 * k }) + 7 * k;
  });
  if (tutorialAt !== null) {
    pen.text(`Ini ringkasannya. Tutorial bergambar langkah demi langkah mulai di halaman ${tutorialAt}.`, m, y, 4.4 * k, {
      bold: true,
      maxW: stepW,
    });
  }

  const areaX = m + stepW + 12 * k;
  const areaW = paperW - areaX - m;
  const areaH = paperH - 28 * k - m;
  const count = plan.sides.length;
  const label = 7 * k;
  const gap = 5 * k;
  let best = { cols: 1, w: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const rowsNeeded = Math.ceil(count / cols);
    const byWidth = (areaW - gap * (cols - 1)) / cols;
    const byHeight = ((areaH / rowsNeeded - label) * paperW) / paperH;
    const w = Math.min(byWidth, byHeight);
    if (w > best.w) best = { cols, w };
  }
  const h = (best.w * paperH) / paperW;
  plan.sides.forEach((side, i) => {
    const x = areaX + (i % best.cols) * (best.w + gap);
    const dy = 28 * k + Math.floor(i / best.cols) * (h + label);
    drawDiagram(pen, plan, side, x, dy, best.w);
    pen.text(sideName(side), x, dy + h + 1.4 * k, 3.4 * k, { grey: 0.3, fitW: best.w });
  });
}

const STEPS_PER_PAGE = 6;

/** Berapa halaman yang dipakai tutorial; daftar "kalau macet" ikut di halaman terakhir. */
function tutorialPages(tutorial: Tutorial): number {
  const rest = tutorial.steps.length % STEPS_PER_PAGE;
  // Daftar itu butuh satu baris kosong.
  return Math.ceil(tutorial.steps.length / STEPS_PER_PAGE) + (rest === 0 || rest > 3 ? 1 : 0);
}

/** Tutorial bergambar, enam langkah per halaman. */
async function drawTutorial(
  addSheet: () => { page: PDFPage; pen: Pen },
  embed: (canvas: HTMLCanvasElement) => Promise<Parameters<PDFPage["drawImage"]>[0]>,
  job: PrintJob,
  plan: Imposition,
  tutorial: Tutorial
) {
  const { paperW, paperH } = plan.geometry;
  const k = paperH / 210;
  const m = 12 * k;
  const gap = 7 * k;
  const cols = 3;
  const cellW = (paperW - m * 2 - gap * (cols - 1)) / cols;
  const top = 31 * k;
  const cellH = (paperH - top - 9 * k) / 2;
  const imageH = 43 * k;
  const skins = await tutorialSkins(job.templateId, job.pages);
  const count = tutorialPages(tutorial);
  const hasGlue = tutorial.steps.some((s) => s.figures.some((f) => f.quads.some((q) => q.tint === "lem")));
  const name = ZINE_TEMPLATES[job.templateId].name.toUpperCase();

  for (let p = 0; p < count; p++) {
    const { pen } = addSheet();
    pen.text(`TUTORIAL: ${name}`, m, 9 * k, 7 * k, { bold: true });
    pen.text(`${p + 1} dari ${count}`, paperW - m - 16 * k, 10 * k, 4 * k, { grey: 0.35 });
    pen.text(
      p === 0
        ? `Siapkan: ${tutorial.tools}. ${tutorial.note}`
        : `${hasGlue ? "Bidang merah muda dilem. " : ""}Panah merah menunjukkan arah gerak.`,
      m,
      17.6 * k,
      3.9 * k,
      { maxW: paperW - m * 2, grey: 0.2 }
    );
    const steps = tutorial.steps.slice(p * STEPS_PER_PAGE, (p + 1) * STEPS_PER_PAGE);
    for (const [i, step] of steps.entries()) {
      const x = m + (i % cols) * (cellW + gap);
      const y = top + Math.floor(i / cols) * cellH;
      pen.line(x, y - 1.5 * k, x + cellW, y - 1.5 * k, { width: 0.25 });
      pen.text(String(p * STEPS_PER_PAGE + i + 1), x, y, 7.5 * k, { bold: true });
      pen.text(step.title, x + 11 * k, y + 1.6 * k, 4.7 * k, { bold: true, fitW: cellW - 11 * k });
      const split = 2 * k;
      // Gambar yang memanjang disusun ke bawah supaya tidak mengecil.
      const parts = step.figures.length;
      const w = step.column ? cellW : (cellW - split * (parts - 1)) / parts;
      const h = step.column ? (imageH - split * (parts - 1)) / parts : imageH;
      for (const [f, figure] of step.figures.entries()) {
        const density = FIGURE_DENSITY / k;
        const canvas = drawFigure(figure, skins, w * density, h * density, job.colorMode === "bw-photocopy");
        const img = await embed(canvas);
        canvas.width = canvas.height = 0;
        const [dx, dy] = step.column ? [0, f * (h + split)] : [f * (w + split), 0];
        pen.image(img, x + dx, y + 10 * k + dy, w, h);
      }
      pen.text(step.text, x, y + 11 * k + imageH, 3.35 * k, { maxW: cellW, leading: 1.3 });
    }
    if (p === count - 1) {
      let y = top + (steps.length === 0 ? 0 : cellH);
      pen.line(m, y - 1.5 * k, paperW - m, y - 1.5 * k, { width: 0.25 });
      y = pen.text("Kalau macet", m, y + 1 * k, 6 * k, { bold: true }) + 2 * k;
      for (const [problem, fix] of tutorial.trouble) {
        const end = pen.text(problem, m, y, 4 * k, { bold: true, maxW: paperW * 0.3 });
        y = Math.max(end, pen.text(fix, m + paperW * 0.33, y, 4 * k, { maxW: paperW * 0.67 - m * 2 })) + 3 * k;
      }
    }
    // Beri browser waktu bernapas di antara halaman.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  skins.forEach((skin) => {
    if (typeof skin !== "string") skin.width = skin.height = 0;
  });
}

export async function buildPrintPdf(
  job: PrintJob,
  onProgress?: (done: number, total: number) => void
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, PrintScaling, Duplex, degrees, rgb } =
    await import("pdf-lib");

  const plan = impose(job.templateId, job.paperSize, job.withMarks, job.pages.length);
  const g = plan.geometry;
  const template = ZINE_TEMPLATES[job.templateId];
  const passes = PASSES[job.colorMode];
  const cardPages = job.withCard ? 2 : 0;
  const lastPage = cardPages + plan.sides.length * passes.length;

  const tutorial = job.withTutorial ? tutorialFor(job.templateId) : null;

  await Promise.all([...job.pages, ...(job.poster ? [job.poster] : [])].map((p) => p.prepare()));

  const doc = await PDFDocument.create();
  doc.setTitle(job.title || "Zine tanpa judul");
  if (job.author) doc.setAuthor(job.author);
  doc.setCreator("On The Other Zine");
  doc.setLanguage("id");
  const fonts: Fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  const addSheet = () => {
    const page = doc.addPage([g.paperW * PT, g.paperH * PT]);
    return { page, pen: new Pen(page, fonts, rgb, degrees) };
  };

  if (job.withCard) {
    drawCard(addSheet().pen, job, plan, lastPage, tutorial !== null);
    drawFoldGuide(addSheet().pen, job, plan, tutorial ? lastPage + 1 : null);
  }

  const total = plan.sides.length * passes.length;
  let done = 0;
  for (const side of plan.sides) {
    for (const { pass, plate } of passes) {
      const { page, pen } = addSheet();
      if (needsComposite(side)) {
        const shot = rasterizeSide(plan, side, job, pass);
        const img = await doc.embedJpg(toJpeg(shot.canvas));
        shot.canvas.width = shot.canvas.height = 0;
        pen.image(img, shot.x, shot.y, shot.w, shot.h);
      }
      for (const cell of needsComposite(side) ? [] : side.cells) {
        const source = cell.page === "poster" ? job.poster : job.pages[cell.page - 1];
        if (!source) continue;
        const canvas = rasterizeCell(cell, source, pass);
        const img = await doc.embedJpg(toJpeg(canvas));
        canvas.width = canvas.height = 0;
        pen.image(
          img,
          cell.x - cell.bleed.left,
          cell.y - cell.bleed.top,
          cell.w + cell.bleed.left + cell.bleed.right,
          cell.h + cell.bleed.top + cell.bleed.bottom
        );
      }
      drawGuides(pen, side, job.withFoldLines);
      drawMarks(pen, plan, side);
      if (g.hasMarks) {
        const slug = [
          job.title,
          sideName(side),
          plate ? `Plat ${plate}` : "",
          "On The Other Zine",
        ];
        pen.text(slug.filter(Boolean).join("   "), g.trimX + 8, g.paperH - 5, 2.2, { grey: 0.3 });
        const flip = (yTop: number, h: number) => (g.paperH - yTop - h) * PT;
        page.setTrimBox(g.trimX * PT, flip(g.trimY, g.trimH), g.trimW * PT, g.trimH * PT);
        page.setBleedBox(
          (g.trimX - g.bleed) * PT,
          flip(g.trimY - g.bleed, g.trimH + g.bleed * 2),
          (g.trimW + g.bleed * 2) * PT,
          (g.trimH + g.bleed * 2) * PT
        );
      }
      done += 1;
      onProgress?.(done, total);
      // Beri browser waktu menggambar kemajuan.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  if (tutorial) {
    await drawTutorial(addSheet, (canvas) => doc.embedJpg(toJpeg(canvas)), job, plan, tutorial);
  }

  // Dialog cetak yang mendukung langsung terisi dengan benar.
  const prefs = doc.catalog.getOrCreateViewerPreferences();
  prefs.setPrintScaling(PrintScaling.None);
  prefs.setDuplex(
    template.isDuplex && job.colorMode !== "riso-2color"
      ? Duplex.DuplexFlipShortEdge
      : Duplex.Simplex
  );
  // Rentang halaman sengaja tidak diisi: ada pembaca PDF yang menghitungnya dari 0
  // dan ada yang dari 1, jadi lembar zinenya bisa terlewat tidak tercetak.

  return doc.save();
}

/** PDF biasa, satu halaman per lembar, untuk karya yang diunggah sebagai gambar. */
export async function buildReadingPdf(
  title: string,
  author: string,
  pages: PageSource[],
  size = { w: 148, h: 210 }
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor(author);
  for (const source of pages) {
    await source.prepare();
    const canvas = rasterizeCell(
      {
        page: 1,
        x: 0,
        y: 0,
        w: size.w,
        h: size.h,
        rotation: 0,
        bleed: { top: 0, right: 0, bottom: 0, left: 0 },
      },
      source,
      "full-color"
    );
    const img = await doc.embedJpg(toJpeg(canvas));
    const page = doc.addPage([size.w * PT, size.h * PT]);
    page.drawImage(img, { x: 0, y: 0, width: size.w * PT, height: size.h * PT });
  }
  return doc.save();
}

export function printFileName(job: Pick<PrintJob, "title" | "templateId" | "paperSize">) {
  const name =
    job.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "zine";
  return `${name}_${job.paperSize.replace("+", "plus")}_siap-cetak.pdf`;
}

/** Petunjuk mencetak, dibaca setelah PDF-nya terunduh. */
export function printHint(job: PrintJob): string {
  const sheets =
    impose(job.templateId, job.paperSize, job.withMarks, job.pages.length).sides.length *
    PASSES[job.colorMode].length;
  return `Yang jadi zine: ${printedRange(sheets, job.withCard).label}. Cetak di skala 100%.`;
}

let lastUrl = "";

/** Mengunduh, lalu mengembalikan alamatnya untuk tautan cadangan. Berlaku sampai unduhan berikutnya. */
export function downloadPdf(bytes: Uint8Array, fileName: string): string {
  URL.revokeObjectURL(lastUrl);
  const url = URL.createObjectURL(
    new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  lastUrl = url;
  return url;
}

