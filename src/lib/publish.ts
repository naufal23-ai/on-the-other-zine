import type { CatalogPage, ZinePage, ZineProject } from "@/types/zine";
import { pageSizeAt, posterSizeMm } from "@/lib/imposition";
import { context2d, createCanvas } from "@/lib/render/images";
import { NO_BLEED, zinePageSource } from "@/lib/render/page";
import { hasPosterPage } from "@/lib/templates";

async function snapshot(page: ZinePage, aspect: number, width: number): Promise<CatalogPage> {
  const source = zinePageSource(page);
  await source.prepare();
  const canvas = createCanvas(width, width / aspect);
  source.draw(context2d(canvas), canvas.width, canvas.height, NO_BLEED);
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
    pages.push(await snapshot(page, size.w / size.h, wide ? 1600 : 1100));
  }
  if (hasPosterPage(templateId)) {
    const poster = posterSizeMm(paperSize, includeBleedMarks, templateId);
    pages.push(await snapshot(project.posterBack, poster.w / poster.h, 1600));
  }
  return pages;
}
