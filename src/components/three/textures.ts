import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { NO_BLEED, type PageSource } from "@/lib/render/page";
import { impose } from "@/lib/imposition";
import type { TextureKey } from "@/lib/fold";
import type { ZineTemplateId } from "@/types/zine";
import { applyColorPass, context2d, createCanvas } from "@/lib/render/images";
import { drawNotes, drawSide } from "@/lib/render/sheet";

function toTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Satu halaman jadi tekstur. `cutaways` (persen halaman) dibuat bening:
 * bagian yang terbuang saat dipotong, seperti di sekitar tab Folder Tab.
 */
export async function pageTexture(
  source: PageSource,
  aspect: number,
  width: number,
  cutaways: Array<Array<[number, number]>> = []
) {
  await source.prepare();
  const canvas = createCanvas(width, width / aspect);
  const ctx = context2d(canvas);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  source.draw(ctx, canvas.width, canvas.height, NO_BLEED);
  if (cutaways.length) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000000";
    for (const shape of cutaways) {
      ctx.beginPath();
      shape.forEach(([x, y], i) => {
        const [px, py] = [(x / 100) * canvas.width, (y / 100) * canvas.height];
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  return toTexture(canvas);
}

/** Selembar warna polos, untuk punggung Folder Tab. */
export function solidTexture(color: string) {
  const canvas = createCanvas(4, 4);
  const ctx = context2d(canvas);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 4, 4);
  return toTexture(canvas);
}

/** Salinan hitam-putih satu lembar, disusun dari halaman yang sudah digambar. */
export function photocopyTexture(
  template: ZineTemplateId,
  pages: Map<TextureKey, Texture>,
  /** Dari proyeknya, bukan dihitung dari tekstur: sesaat setelah ganti template teksturnya masih yang lama. */
  pageCount: number
) {
  const plan = impose(template, "A4", false, pageCount);
  const { paperW, paperH } = plan.geometry;
  const canvas = createCanvas(512, (512 * paperH) / paperW);
  const ctx = context2d(canvas);
  const k = canvas.width / paperW;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Kincir dan Tulip: sisi depan lembar sudah tersusun, tinggal ditempel di area potongnya.
  const sheet = pages.get("lembar-depan")?.image as HTMLCanvasElement | undefined;
  if (sheet) {
    const g = plan.geometry;
    ctx.drawImage(sheet, g.trimX * k, g.trimY * k, g.trimW * k, g.trimH * k);
    applyColorPass(canvas, "bw");
    return toTexture(canvas);
  }
  for (const cell of plan.sides[0].cells) {
    // Punggung Folder Tab hanya warna latar, bukan halaman utuh.
    if (cell.backgroundOnly) continue;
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

/**
 * Satu sisi lembar cetak persis seperti di PDF, hanya area potongnya.
 * Dipakai Lipat Kincir dan Tulip, yang halamannya terpotong-potong.
 */
export async function sheetSideTexture(
  template: ZineTemplateId,
  sideIndex: number,
  pages: PageSource[],
  poster: PageSource | undefined,
  width: number
) {
  const plan = impose(template, "A4", false, pages.length);
  const side = plan.sides[sideIndex];
  const sourceFor = (page: number | "poster") => (page === "poster" ? poster : pages[page - 1]);
  await Promise.all(side.cells.map((c) => sourceFor(c.page)?.prepare()));
  const g = plan.geometry;
  const k = width / g.trimW;
  const canvas = createCanvas(width, (g.trimH * k) | 0);
  const ctx = context2d(canvas);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(-g.trimX * k, -g.trimY * k);
  drawSide(ctx, side, sourceFor, g, k);
  drawNotes(ctx, side, k);
  return toTexture(canvas);
}
