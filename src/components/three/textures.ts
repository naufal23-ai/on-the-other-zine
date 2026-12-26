import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { NO_BLEED, type PageSource } from "@/lib/render/page";
import { impose } from "@/lib/imposition";
import type { ZineTemplateId } from "@/types/zine";
import { applyColorPass, context2d, createCanvas } from "@/lib/render/images";

function toTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export async function pageTexture(source: PageSource, aspect: number, width: number) {
  await source.prepare();
  const canvas = createCanvas(width, width / aspect);
  const ctx = context2d(canvas);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  source.draw(ctx, canvas.width, canvas.height, NO_BLEED);
  return toTexture(canvas);
}

/** Salinan hitam-putih satu lembar, disusun dari halaman yang sudah digambar. */
export function photocopyTexture(template: ZineTemplateId, pages: Map<number | "poster", Texture>) {
  const numbered = [...pages.keys()].filter((k) => k !== "poster").length;
  const plan = impose(template, "A4", false, numbered);
  const { paperW, paperH } = plan.geometry;
  const canvas = createCanvas(512, (512 * paperH) / paperW);
  const ctx = context2d(canvas);
  const k = canvas.width / paperW;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const cell of plan.sides[0].cells) {
    const image = pages.get(cell.page)?.image as HTMLCanvasElement | undefined;
    if (!image) continue;
    ctx.save();
    ctx.translate((cell.x + cell.w / 2) * k, (cell.y + cell.h / 2) * k);
    ctx.rotate((cell.rotation * Math.PI) / 180);
    ctx.drawImage(image, (-cell.w / 2) * k, (-cell.h / 2) * k, cell.w * k, cell.h * k);
    ctx.restore();
  }
  applyColorPass(canvas, "bw");
  return toTexture(canvas);
}

/** Poster tegak direbahkan searah lembar cetak, sama seperti di PDF. */
export async function posterTexture(source: PageSource, sheetAspect: number, width: number) {
  await source.prepare();
  const canvas = createCanvas(width, width / sheetAspect);
  const ctx = context2d(canvas);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.translate(-canvas.height / 2, -canvas.width / 2);
  source.draw(ctx, canvas.height, canvas.width, NO_BLEED);
  return toTexture(canvas);
}
