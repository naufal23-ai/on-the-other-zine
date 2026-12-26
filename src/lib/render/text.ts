import type { EditorFontId, TextCanvasElement } from "@/types/zine";
import { EDITOR_FONTS, canvasFont } from "./fonts";
import { context2d, createCanvas } from "./images";

/** Ukuran huruf editor memakai satuan 1/300 lebar halaman. */
export const UNITS_PER_PAGE = 300;

let measuring: CanvasRenderingContext2D | null = null;
export function measureContext(): CanvasRenderingContext2D {
  measuring ??= context2d(createCanvas(8, 8));
  return measuring;
}

export function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width <= maxWidth) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = word;
      // Kata yang lebih lebar dari kotaknya dipotong per huruf.
      while (ctx.measureText(line).width > maxWidth && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) {
          cut--;
        }
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    lines.push(line);
  }
  return lines;
}

export interface TextLayout {
  lines: string[];
  px: number;
  lineHeight: number;
  height: number;
  pad: number;
}

export function layoutText(el: TextCanvasElement, pageW: number): TextLayout {
  const ctx = measureContext();
  const px = (el.fontSize / UNITS_PER_PAGE) * pageW;
  const pad = el.bgColor ? px * 0.32 : 0;
  ctx.font = canvasFont(el.font, el.weight, px);
  const width = Math.max(px, (el.width / 100) * pageW - pad * 2);
  const lines = wrapText(ctx, el.text, width);
  const lineHeight = px * EDITOR_FONTS[el.font].leading;
  return { lines, px, lineHeight, pad, height: lines.length * lineHeight + pad * 2 };
}

/** Menggambar blok teks dengan kotak yang titik nolnya di kiri atas. */
export function drawTextElement(
  ctx: CanvasRenderingContext2D,
  el: TextCanvasElement,
  boxW: number,
  pageW: number
) {
  const { lines, px, lineHeight, pad, height } = layoutText(el, pageW);
  if (el.bgColor) {
    ctx.fillStyle = el.bgColor;
    ctx.fillRect(0, 0, boxW, height);
  }
  ctx.font = canvasFont(el.font, el.weight, px);
  ctx.fillStyle = el.color;
  ctx.textAlign = el.align;
  ctx.textBaseline = "alphabetic";
  const x =
    el.align === "left" ? pad : el.align === "right" ? boxW - pad : boxW / 2;
  const baseline = pad + (lineHeight - px) / 2 + px * 0.8;
  lines.forEach((line, i) => ctx.fillText(line, x, baseline + i * lineHeight));
}

/** Teks yang mengecil sendiri sampai muat. Mengembalikan tinggi terpakai. */
export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  box: { x: number; y: number; w: number; h: number },
  opts: {
    font: EditorFontId;
    weight?: "normal" | "bold";
    max: number;
    min: number;
    color: string;
    align?: "left" | "center";
    valign?: "top" | "bottom" | "middle";
  }
): number {
  const weight = opts.weight ?? "normal";
  const leading = EDITOR_FONTS[opts.font].leading;
  let px = opts.max;
  let lines: string[] = [];
  for (;;) {
    ctx.font = canvasFont(opts.font, weight, px);
    lines = wrapText(ctx, text, box.w);
    const widest = Math.max(
      ...text.split(/\s+/).map((word) => ctx.measureText(word).width)
    );
    if ((lines.length * px * leading <= box.h && widest <= box.w) || px <= opts.min) {
      break;
    }
    px = Math.max(opts.min, px * 0.95);
  }
  const used = lines.length * px * leading;
  const top =
    opts.valign === "bottom"
      ? box.y + box.h - used
      : opts.valign === "middle"
        ? box.y + (box.h - used) / 2
        : box.y;
  ctx.fillStyle = opts.color;
  ctx.textAlign = opts.align ?? "left";
  ctx.textBaseline = "alphabetic";
  const x = opts.align === "center" ? box.x + box.w / 2 : box.x;
  lines.forEach((line, i) =>
    ctx.fillText(line, x, top + (px * leading - px) / 2 + px * 0.8 + i * px * leading)
  );
  return used;
}
