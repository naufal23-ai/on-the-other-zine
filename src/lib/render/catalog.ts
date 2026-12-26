import type { CatalogItem, CatalogPage } from "@/types/zine";
import { ensureFonts } from "./fonts";
import { getImage, loadImages } from "./images";
import type { PageDrawer, PageSource } from "./page";
import { fitText } from "./text";

function drawCover(
  ctx: CanvasRenderingContext2D,
  src: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: "cover" | "contain" = "cover"
) {
  const img = getImage(src);
  if (!img) return;
  const iw = img.naturalWidth || 300;
  const ih = img.naturalHeight || 424;
  const scale =
    fit === "cover" ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(
    img,
    x + (w - iw * scale) / 2,
    y + (h - ih * scale) / 2,
    iw * scale,
    ih * scale
  );
  ctx.restore();
}

/** Halaman karya di arsip dan lapak. */
export function drawCatalogPage(
  ctx: CanvasRenderingContext2D,
  page: CatalogPage,
  w: number,
  h: number,
  bleed = { top: 0, right: 0, bottom: 0, left: 0 }
) {
  const u = w / 300;
  const m = 20 * u;
  const { inkColor: ink, accentColor: accent } = page;

  ctx.save();
  ctx.beginPath();
  const full = {
    x: -bleed.left,
    y: -bleed.top,
    w: w + bleed.left + bleed.right,
    h: h + bleed.top + bleed.bottom,
  };
  ctx.rect(full.x, full.y, full.w, full.h);
  ctx.clip();
  ctx.fillStyle = page.bgColor;
  ctx.fillRect(full.x, full.y, full.w, full.h);

  if (page.imageUrl) {
    drawCover(ctx, page.imageUrl, 0, 0, w, h, "contain");
    ctx.restore();
    return;
  }

  const heading = page.heading ?? "";
  const body = page.body ?? "";
  const caption = page.caption ?? "";
  const small = (text: string, x: number, y: number, color = ink) => {
    fitText(ctx, text, { x, y, w: w - m * 2, h: 12 * u }, {
      font: "mesintik",
      weight: "bold",
      max: 8.6 * u,
      min: 5 * u,
      color,
    });
  };

  switch (page.layout) {
    case "cover": {
      if (page.art) drawCover(ctx, page.art, full.x, full.y, full.w, full.h);
      const used = fitText(
        ctx,
        heading,
        { x: m, y: m * 0.8, w: w - m * 2, h: h * 0.235 },
        { font: "potong", weight: "bold", max: 58 * u, min: 18 * u, color: ink }
      );
      if (caption) small(caption, m, m * 0.8 + used + 6 * u);
      break;
    }
    case "poster":
    case "object": {
      if (page.art) {
        drawCover(ctx, page.art, full.x, full.y, full.w, full.h, page.layout === "object" ? "contain" : "cover");
      }
      if (heading) {
        fitText(
          ctx,
          heading,
          { x: m, y: m * 0.8, w: w - m * 2, h: h * 0.22 },
          { font: "potong", weight: "bold", max: 64 * u, min: 20 * u, color: ink }
        );
      }
      break;
    }
    case "collage": {
      ctx.fillStyle = accent;
      ctx.fillRect(full.x, h * 0.6, full.w, full.h);
      if (page.art) drawCover(ctx, page.art, m, h * 0.4, w - m * 2, h * 0.32);
      fitText(
        ctx,
        heading,
        { x: m, y: m, w: w - m * 2, h: h * 0.33 },
        { font: "potong", weight: "bold", max: 52 * u, min: 18 * u, color: ink }
      );
      fitText(
        ctx,
        body,
        { x: m, y: h * (page.art ? 0.75 : 0.64), w: w - m * 2, h: h * (page.art ? 0.2 : 0.31) },
        { font: "buku", weight: "bold", max: 16 * u, min: 9 * u, color: page.bgColor }
      );
      break;
    }
    case "poem": {
      fitText(
        ctx,
        heading,
        { x: m, y: m, w: w - m * 2, h: h * 0.17 },
        { font: "potong", weight: "bold", max: 28 * u, min: 14 * u, color: accent }
      );
      fitText(
        ctx,
        body,
        { x: m, y: h * 0.24, w: w - m * 2, h: h * 0.62 },
        { font: "mesintik", max: 15.5 * u, min: 9 * u, color: ink }
      );
      if (caption) small(caption, m, h - m * 1.1, accent);
      break;
    }
    case "back": {
      ctx.fillStyle = accent;
      ctx.fillRect(full.x, h * 0.78, full.w, full.h);
      fitText(
        ctx,
        heading,
        { x: m, y: h * 0.16, w: w - m * 2, h: h * 0.24 },
        { font: "potong", weight: "bold", max: 30 * u, min: 14 * u, color: ink }
      );
      fitText(
        ctx,
        body,
        { x: m, y: h * 0.44, w: w - m * 2, h: h * 0.28 },
        { font: "buku", max: 13.5 * u, min: 8 * u, color: ink }
      );
      if (caption) small(caption, m, h * 0.87, page.bgColor);
      break;
    }
    default: {
      const bodyTop = page.art ? 0.66 : 0.34;
      if (page.art) drawCover(ctx, page.art, full.x, h * 0.28, full.w, h * 0.34);
      fitText(
        ctx,
        heading,
        { x: m, y: m, w: w - m * 2, h: h * 0.2 },
        { font: "potong", weight: "bold", max: 34 * u, min: 15 * u, color: accent }
      );
      fitText(
        ctx,
        body,
        { x: m, y: h * bodyTop, w: w - m * 2, h: h * (0.92 - bodyTop) },
        { font: "buku", max: 15 * u, min: 8.5 * u, color: ink }
      );
      if (caption && !page.art) small(caption, m, h - m * 1.1, ink);
    }
  }
  ctx.restore();
}

export function catalogPageSource(page: CatalogPage): PageSource {
  const draw: PageDrawer = (ctx, w, h, bleed) =>
    drawCatalogPage(ctx, page, w, h, bleed);
  const sources = [page.imageUrl, page.art].filter((s): s is string => !!s);
  return {
    draw,
    prepare: async () => {
      await Promise.all([ensureFonts(), loadImages(sources)]);
    },
    background: page.bgColor,
  };
}

/** Halaman yang boleh dibaca pengunjung: karya berbayar hanya pratinjaunya. */
export function readablePages(item: CatalogItem): CatalogPage[] {
  return item.kind === "archive-zine"
    ? item.pages
    : item.pages.slice(0, item.previewPageLimit);
}

/** Teks halaman untuk pembaca layar, kalau halamannya bukan gambar. */
export function pageSpeech(page: CatalogPage): string {
  const text = [page.heading, page.body, page.caption].filter(Boolean).join(". ");
  return text ? `${page.label}. ${text}` : page.label;
}
