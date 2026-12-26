import type { CanvasElement, ZinePage } from "@/types/zine";
import type { Edges } from "@/lib/imposition";
import { drawCalendar } from "./calendar";
import { ensureFonts } from "./fonts";
import { filteredImage, getImage, loadImages } from "./images";
import { drawSticker } from "./stickers";
import { drawStitch, type StitchLook } from "./stitch";
import { drawTextElement, layoutText } from "./text";

/**
 * Menggambar satu halaman. Titik nol kanvas ada di sudut kiri atas halaman
 * jadi; `bleed` memberi tahu berapa piksel warna harus lewat dari garis potong.
 */
export type PageDrawer = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bleed: Edges
) => void;

export interface PageSource {
  draw: PageDrawer;
  prepare: () => Promise<void>;
  /** Warna latar halaman, untuk mengisi sisa kertas. */
  background?: string;
  /** Halaman yang sama dengan sulaman digambar lain, misalnya kartu yang belum disulam. */
  variant?: (look: StitchLook) => PageSource;
}

export const NO_BLEED: Edges = { top: 0, right: 0, bottom: 0, left: 0 };

/** Tinggi elemen dalam piksel. Teks mengikuti isinya, sisanya sesuai kotak. */
export function elementHeight(
  el: CanvasElement,
  pageW: number,
  pageH: number
): number {
  return el.type === "text"
    ? layoutText(el, pageW).height
    : (el.height / 100) * pageH;
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  el: CanvasElement,
  pageW: number,
  pageH: number,
  look: StitchLook = "sulam"
) {
  const x = (el.x / 100) * pageW;
  const y = (el.y / 100) * pageH;
  const w = (el.width / 100) * pageW;
  const h = elementHeight(el, pageW, pageH);

  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((el.rotation * Math.PI) / 180);
  ctx.translate(-w / 2, -h / 2);

  switch (el.type) {
    case "text":
      drawTextElement(ctx, el, w, pageW);
      break;
    case "image": {
      const img = getImage(el.src);
      ctx.globalAlpha = el.opacity;
      if (img) {
        ctx.drawImage(filteredImage(el.src, img, el.filter, w, h, pageW), 0, 0, w, h);
      } else {
        ctx.fillStyle = "rgba(22,21,19,0.12)";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalAlpha = 1;
      if (el.withTape) {
        const tw = Math.min(w * 0.42, pageW * 0.3);
        const th = tw * 0.24;
        ctx.translate(w / 2, 0);
        ctx.rotate(-0.05);
        ctx.translate(-tw / 2, -th / 2);
        drawSticker(ctx, { sticker: "washi-tape", color: "#ffd02e" }, tw, th);
      }
      break;
    }
    case "sticker":
      drawSticker(ctx, el, w, h);
      break;
    case "calendar":
      drawCalendar(ctx, el, w, h);
      break;
    case "stitch":
      drawStitch(ctx, el, pageW, el.guide ? "pola" : look);
      break;
    case "doodle": {
      ctx.strokeStyle = el.color;
      ctx.lineWidth = (el.strokeWidth / 300) * pageW;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      // Titik coretan disimpan relatif terhadap kotaknya (0..100).
      const pts = el.points.map((p) => [(p.x / 100) * w, (p.y / 100) * h]);
      pts.forEach(([px, py], i) => {
        if (i === 0) {
          ctx.moveTo(px, py);
          if (pts.length === 1) ctx.lineTo(px + 0.01, py);
          return;
        }
        const next = pts[i + 1];
        if (next) {
          ctx.quadraticCurveTo(px, py, (px + next[0]) / 2, (py + next[1]) / 2);
        } else {
          ctx.lineTo(px, py);
        }
      });
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export function drawZinePage(
  ctx: CanvasRenderingContext2D,
  page: ZinePage,
  w: number,
  h: number,
  bleed: Edges = NO_BLEED,
  hiddenId?: string,
  look: StitchLook = "sulam"
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-bleed.left, -bleed.top, w + bleed.left + bleed.right, h + bleed.top + bleed.bottom);
  ctx.clip();
  ctx.fillStyle = page.backgroundColor;
  ctx.fillRect(-bleed.left, -bleed.top, w + bleed.left + bleed.right, h + bleed.top + bleed.bottom);
  const ordered = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);
  for (const el of ordered) {
    if (el.id !== hiddenId) drawElement(ctx, el, w, h, look);
  }
  ctx.restore();
}

export function pageImages(page: ZinePage): string[] {
  return page.elements.flatMap((el) => (el.type === "image" ? [el.src] : []));
}

export async function preparePage(page: ZinePage): Promise<void> {
  await Promise.all([ensureFonts(), loadImages(pageImages(page))]);
}

/** Satu parameter saja, supaya aman dipakai langsung di `pages.map`. */
export function zinePageSource(page: ZinePage): PageSource {
  return sourceWith(page, "sulam");
}

function sourceWith(page: ZinePage, look: StitchLook): PageSource {
  return {
    draw: (ctx, w, h, bleed) => drawZinePage(ctx, page, w, h, bleed, undefined, look),
    prepare: () => preparePage(page),
    background: page.backgroundColor,
    variant: (other) => sourceWith(page, other),
  };
}
