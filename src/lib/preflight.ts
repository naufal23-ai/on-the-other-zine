import type { ZinePage, ZineProject } from "@/types/zine";
import { pageSizeAt, posterSizeMm } from "@/lib/imposition";
import { getImage } from "@/lib/render/images";
import { elementHeight } from "@/lib/render/page";
import { UNITS_PER_PAGE } from "@/lib/render/text";
import { hasPosterPage } from "@/lib/templates";

export interface Finding {
  pageIndex: number;
  message: string;
}

/** Jarak aman dari tepi: printer dan pisau potong tidak pernah pas. */
export const SAFE_MM = 5;
const MIN_POINT = 6;
const MIN_DPI = 150;

function checkPage(page: ZinePage, index: number, size: { w: number; h: number }): Finding[] {
  const findings: Finding[] = [];
  const add = (message: string) => {
    if (!findings.some((f) => f.message === message)) findings.push({ pageIndex: index, message });
  };

  if (page.elements.length === 0) add("masih kosong");

  for (const el of page.elements) {
    if (el.type === "text") {
      const point = (el.fontSize / UNITS_PER_PAGE) * size.w * (72 / 25.4);
      if (point < MIN_POINT) {
        add(`ada teks ${point.toFixed(1).replace(".", ",")} pt, sulit dibaca setelah dicetak`);
      }
      if (Math.abs(el.rotation) < 1) {
        // Tinggi teks dihitung di kanvas 1000 px lalu dikembalikan ke milimeter.
        const px = 1000;
        const height = (elementHeight(el, px, (px * size.h) / size.w) / px) * size.w;
        const left = (el.x / 100) * size.w;
        const top = (el.y / 100) * size.h;
        const right = left + (el.width / 100) * size.w;
        const slack = 0.5;
        if (top + height > size.h) {
          add("teksnya keluar dari halaman");
        } else if (
          left < SAFE_MM - slack ||
          top < SAFE_MM - slack ||
          right > size.w - SAFE_MM + slack ||
          top + height > size.h - SAFE_MM + slack
        ) {
          add(`teksnya kurang dari ${SAFE_MM} mm dari tepi, bisa terpotong`);
        }
      }
    }
    if (el.type === "image" && !el.src.endsWith(".svg")) {
      const img = getImage(el.src);
      if (!img) continue;
      const wMm = (el.width / 100) * size.w;
      const hMm = (el.height / 100) * size.h;
      const dpi = 25.4 / Math.max(wMm / img.naturalWidth, hMm / img.naturalHeight);
      if (dpi < MIN_DPI) add(`fotonya hanya ${Math.round(dpi)} dpi, akan tampak pecah`);
    }
  }
  return findings;
}

export function checkProject(project: ZineProject): Finding[] {
  const { templateId, paperSize, includeBleedMarks } = project;
  const findings = project.pages.flatMap((page, i) =>
    checkPage(page, i, pageSizeAt(templateId, paperSize, includeBleedMarks, i, project.pages.length))
  );
  if (hasPosterPage(templateId)) {
    findings.push(
      ...checkPage(
        project.posterBack,
        project.pages.length,
        posterSizeMm(paperSize, includeBleedMarks, templateId)
      )
    );
  }
  return findings;
}
