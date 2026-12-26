import type { CatalogPage, ZinePage, ZineProject } from "@/types/zine";
import { pageSizeAt, posterSizeMm } from "@/lib/imposition";
import { context2d, createCanvas } from "@/lib/render/images";
import { NO_BLEED, zinePageSource } from "@/lib/render/page";
import { DIORAMA_CARDS } from "@/lib/diorama";
import { pageHole } from "@/lib/page-shape";
import { fixedPageCount, hasPosterPage } from "@/lib/templates";
import { GUIDE_PAGE } from "@/lib/stitch";

/**
 * Zine Terowongan dan Kalender Diorama: lapis di belakang digambar menembus
 * lubang di depannya, supaya sampul di rak tampak seperti benda jadinya. Di
 * terowongan yang jauh makin kecil; kartu diorama rapat, jadi ukurannya sama.
 */
async function drawLayers(canvas: HTMLCanvasElement, { templateId, pages }: ZineProject) {
  const { width: w, height: h } = canvas;
  const ctx = context2d(canvas);
  const shrink = templateId === "tunnel-book" ? 0.035 : 0;
  const last = (templateId === "tunnel-book" ? pages.length : DIORAMA_CARDS) - 1;
  for (let i = last; i >= 0; i--) {
    const source = zinePageSource(pages[i]);
    await source.prepare();
    const layer = createCanvas(w, h);
    const pen = context2d(layer);
    source.draw(pen, w, h, NO_BLEED);
    const hole = pageHole(templateId, i);
    // Yang paling belakang tidak dilubangi: foto JPEG tidak bening, lubangnya jadi hitam.
    if (hole && i !== last) {
      pen.globalCompositeOperation = "destination-out";
      pen.beginPath();
      hole.forEach(([x, y], k) =>
        k === 0 ? pen.moveTo((x / 100) * w, (y / 100) * h) : pen.lineTo((x / 100) * w, (y / 100) * h)
      );
      pen.fill();
    }
    const scale = 1 - i * shrink;
    ctx.save();
    ctx.shadowColor = "rgba(22,21,19,0.45)";
    ctx.shadowBlur = i === last ? 0 : w * 0.012;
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
  layered?: ZineProject
): Promise<CatalogPage> {
  const source = zinePageSource(page);
  await source.prepare();
  const canvas = createCanvas(width, width / aspect);
  if (layered) await drawLayers(canvas, layered);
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

/** Halaman yang dipasang. Pola tusuk Kartu Sulam tidak ikut: itu untuk pembuatnya. */
export const publishedPages = ({ templateId, pages }: ZineProject) =>
  templateId === "stitch-card" ? pages.slice(0, GUIDE_PAGE) : pages;

/** Halaman Zine Maker difoto jadi gambar untuk dipasang di rak. */
export async function snapshotProject(project: ZineProject): Promise<CatalogPage[]> {
  const { templateId, paperSize, includeBleedMarks } = project;
  const pages: CatalogPage[] = [];
  for (const [i, page] of publishedPages(project).entries()) {
    const size = pageSizeAt(templateId, paperSize, includeBleedMarks, i, project.pages.length);
    const wide = size.w / size.h > 1.5;
    const layered =
      i === 0 && pageHole(templateId, 0) && project.pages.length === fixedPageCount(templateId) ? project : undefined;
    pages.push(await snapshot(page, size.w / size.h, wide ? 1600 : 1100, layered));
  }
  if (hasPosterPage(templateId)) {
    const poster = posterSizeMm(paperSize, includeBleedMarks, templateId);
    pages.push(await snapshot(project.posterBack, poster.w / poster.h, 1600));
  }
  return pages;
}
