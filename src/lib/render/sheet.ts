import {
  clipPolygon,
  type PlacedPage,
  type SheetGeometry,
  type SheetSide,
} from "@/lib/imposition";
import type { PageSource } from "./page";

/**
 * Satu sel imposisi digambar di kanvas yang titik nolnya kiri atas kertas,
 * `k` piksel per milimeter. Sel berpotongan (Lipat Kincir, Lipat Tulip)
 * dipotong ke poligonnya; sel biasa ke kotaknya ditambah bleed.
 */
export function drawCell(
  ctx: CanvasRenderingContext2D,
  cell: PlacedPage,
  source: PageSource,
  g: SheetGeometry,
  k: number
) {
  // Halaman miring 45° menyentuh tepi lembar hanya di sudutnya: latarnya
  // perlu dilebarkan lebih jauh supaya bleed di sudut itu tetap penuh. Tepi
  // potong di dalam lembar (Folder Tab) punya bleed sendiri walau tanpa tanda.
  const b = cell.bleed;
  const reach = Math.max(g.bleed, b.top, b.right, b.bottom, b.left);
  const spill = reach * k * (cell.rotation % 90 === 0 ? 1 : 2);
  ctx.save();
  ctx.beginPath();
  if (cell.clip) {
    clipPolygon(cell.clip, g, undefined, cell.clipBleed).forEach(([x, y], i) =>
      i === 0 ? ctx.moveTo(x * k, y * k) : ctx.lineTo(x * k, y * k)
    );
    ctx.closePath();
  } else {
    ctx.rect(
      (cell.x - b.left) * k,
      (cell.y - b.top) * k,
      (cell.w + b.left + b.right) * k,
      (cell.h + b.top + b.bottom) * k
    );
  }
  ctx.clip();
  ctx.translate((cell.x + cell.w / 2) * k, (cell.y + cell.h / 2) * k);
  ctx.rotate((cell.rotation * Math.PI) / 180);
  const sideways = cell.rotation === 90 || cell.rotation === 270;
  const w = (sideways ? cell.h : cell.w) * k;
  const h = (sideways ? cell.w : cell.h) * k;
  ctx.translate(-w / 2, -h / 2);
  if (cell.backgroundOnly) {
    ctx.fillStyle = source.background ?? "#ffffff";
    ctx.fillRect(-spill, -spill, w + spill * 2, h + spill * 2);
  } else {
    (cell.bare ? (source.variant?.("polos") ?? source) : source).draw(ctx, w, h, { top: spill, right: spill, bottom: spill, left: spill });
  }
  ctx.restore();
}

/** Semua sel satu sisi lembar, berurutan: yang belakangan menimpa. */
export function drawSide(
  ctx: CanvasRenderingContext2D,
  side: SheetSide,
  sourceFor: (page: PlacedPage["page"]) => PageSource | undefined,
  g: SheetGeometry,
  k: number
) {
  for (const cell of side.cells) {
    const source = sourceFor(cell.page);
    if (source) drawCell(ctx, cell, source, g, k);
  }
}

/** Tulisan di bidang lem, beralas putih supaya terbaca di warna apa pun. */
export function drawNotes(ctx: CanvasRenderingContext2D, side: SheetSide, k: number) {
  for (const note of side.notes ?? []) {
    ctx.save();
    ctx.translate(note.x * k, note.y * k);
    ctx.rotate(((note.rotation ?? 0) * Math.PI) / 180);
    ctx.font = `700 ${note.size * k}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const w = ctx.measureText(note.text).width + note.size * k;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-w / 2, -note.size * k * 0.75, w, note.size * k * 1.5);
    ctx.fillStyle = "#161513";
    ctx.fillText(note.text, 0, 0);
    ctx.restore();
  }
}

/** Sisi yang tidak bisa dicetak per kotak halaman: ada potongan, atau halamannya digambar lain. */
export function needsComposite(side: SheetSide): boolean {
  return side.cells.some((c) => c.clip || c.backgroundOnly || c.bare);
}
