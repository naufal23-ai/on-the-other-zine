import type { CatalogPage, ZinePage, ZineProject } from "@/types/zine";
import { pageSizeAt, posterSizeMm } from "@/lib/imposition";
import { context2d, createCanvas } from "@/lib/render/images";
import { NO_BLEED, zinePageSource } from "@/lib/render/page";
import { TUNNEL_LAYERS, tunnelHole } from "@/lib/tunnel";
import { hasPosterPage } from "@/lib/templates";

/**
 * Zine Terowongan: lapis di belakang digambar menembus lubang bingkainya, makin
 * jauh makin kecil, supaya sampul di rak tampak seperti saat diintip.
 */
async function drawTunnel(canvas: HTMLCanvasElement, pages: ZinePage[]) {
  const { width: w, height: h } = canvas;
  const ctx = context2d(canvas);
  for (let i = pages.length - 1; i >= 0; i--) {
    const source = zinePageSource(pages[i]);
    await source.prepare();
    const layer = createCanvas(w, h);
    const pen = context2d(layer);
    source.draw(pen, w, h, NO_BLEED);
    const hole = tunnelHole(i);
    if (hole) {
      pen.globalCompositeOperation = "destination-out";
      pen.beginPath();
      hole.forEach(([x, y], k) =>
        k === 0 ? pen.moveTo((x / 100) * w, (y / 100) * h) : pen.lineTo((x / 100) * w, (y / 100) * h)
      );
      pen.fill();
    }
    const scale = 1 - i * 0.035;
    ctx.save();
    ctx.shadowColor = "rgba(22,21,19,0.45)";
    ctx.shadowBlur = i === pages.length - 1 ? 0 : w * 0.012;
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);
    ctx.drawImage(layer, -w / 2, -h / 2);
    ctx.restore();
  }
}

async function snapshot(
  page: ZinePage,
  aspect: number,
  width: number,
  tunnel?: ZinePage[]
): Promise<CatalogPage> {
  const source = zinePageSource(page);
  await source.prepare();
  const canvas = createCanvas(width, width / aspect);
  if (tunnel) await drawTunnel(canvas, tunnel);
  else source.draw(context2d(canvas), canvas.width, canvas.height, NO_BLEED);
  return {
    id: page.id,
    label: page.label,
    imageUrl: canvas.toDataURL("image/jpeg", 0.9),
    aspect,
    bgColor: page.backgroundColor,
    inkColor: "#161513",
    accentColor: "#ff4f9a",
  };
}

/** Halaman Zine Maker difoto jadi gambar untuk dipasang di rak. */
export async function snapshotProject(project: ZineProject): Promise<CatalogPage[]> {
  const { templateId, paperSize, includeBleedMarks } = project;
  const pages: CatalogPage[] = [];
  for (const [i, page] of project.pages.entries()) {
    const size = pageSizeAt(templateId, paperSize, includeBleedMarks, i, project.pages.length);
    const wide = size.w / size.h > 1.5;
    const tunnel =
      templateId === "tunnel-book" && i === 0 && project.pages.length === TUNNEL_LAYERS ? project.pages : undefined;
    pages.push(await snapshot(page, size.w / size.h, wide ? 1600 : 1100, tunnel));
  }
  if (hasPosterPage(templateId)) {
    const poster = posterSizeMm(paperSize, includeBleedMarks, templateId);
    pages.push(await snapshot(project.posterBack, poster.w / poster.h, 1600));
  }
  return pages;
}
