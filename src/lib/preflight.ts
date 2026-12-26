import type { ZinePage, ZineProject } from "@/types/zine";
import { pageSizeAt, posterSizeMm } from "@/lib/imposition";
import { HEXAGON } from "@/lib/flexagon";
import { edgeInsets, isFolderTotal } from "@/lib/folder";
import { pageHole, pageInsets } from "@/lib/page-shape";
import { insidePolygon } from "@/lib/tunnel";
import type { Pt } from "@/lib/twist";
import { getImage } from "@/lib/render/images";
import { holidaysComplete } from "@/lib/calendar";
import { calendarLayout } from "@/lib/render/calendar";
import { elementHeight } from "@/lib/render/page";
import { UNITS_PER_PAGE } from "@/lib/render/text";
import { STITCH_CELLS, STITCH_EDGE, STITCH_PITCH_MM, originOf } from "@/lib/stitch";
import { hasPosterPage } from "@/lib/templates";

export interface Finding {
  pageIndex: number;
  message: string;
}

/** Jarak aman dari tepi: printer dan pisau potong tidak pernah pas. */
export const SAFE_MM = 5;
const MIN_POINT = 6;
const MIN_DPI = 150;

function checkPage(
  page: ZinePage,
  index: number,
  size: { w: number; h: number },
  /** Jalur tepi yang digunting (Folder Tab) atau tertutup jilid, pecahan lebar dan tinggi halaman. */
  insets = { left: 0, right: 0, top: 0, bottom: 0 },
  /** Garis luar halaman dan lubangnya bila tidak persegi, persen halaman. */
  shape: { outline?: Pt[]; hole?: Pt[] | null } = {}
): Finding[] {
  const findings: Finding[] = [];
  const add = (message: string) => {
    if (!findings.some((f) => f.message === message)) findings.push({ pageIndex: index, message });
  };

  if (page.elements.length === 0) add("masih kosong");

  const slack = 0.5;
  for (const el of page.elements) {
    if (el.type === "calendar") {
      const [w, h] = [(el.width / 100) * size.w, (el.height / 100) * size.h];
      const point = calendarLayout(el, w, h).px * (72 / 25.4);
      if (point < MIN_POINT) {
        add(`angka tanggalnya ${point.toFixed(1).replace(".", ",")} pt, sulit dibaca setelah dicetak`);
      }
      const [left, top] = [(el.x / 100) * size.w, (el.y / 100) * size.h];
      if (
        Math.abs(el.rotation) < 1 &&
        (left < SAFE_MM - slack ||
          top < insets.top * size.h + SAFE_MM - slack ||
          left + w > size.w - SAFE_MM + slack ||
          top + h > (1 - insets.bottom) * size.h - SAFE_MM + slack)
      ) {
        add("kotak tanggalnya terlalu dekat ke tepi, bisa terpotong atau tertutup jilid");
      }
    }
    if (el.type === "stitch" && !el.guide) {
      const [c, r] = originOf(el);
      const room = Math.min(c, r, STITCH_CELLS - c - el.rows[0].length, STITCH_CELLS - r - el.rows.length);
      if (room < STITCH_EDGE) {
        add(`lubangnya kurang dari ${STITCH_EDGE * STITCH_PITCH_MM} mm dari tepi, kertasnya gampang sobek saat benang ditarik`);
      }
    }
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
        const box = [left, right].flatMap((x) =>
          [top, (top + top + height) / 2, top + height].map((y): Pt => [(x / size.w) * 100, (y / size.h) * 100])
        );
        const middle: Pt = [el.x + el.width / 2, ((top + height / 2) / size.h) * 100];
        const { outline, hole } = shape;
        if (outline && el.align !== "center" && box.some((p) => !insidePolygon(outline, p))) {
          add("teksnya kena sudut segi enam, bisa terpotong");
        }
        if (hole && insidePolygon(hole, middle)) add("ada teks di dalam lubang, ikut terbuang saat dipotong");
        if (top + height > size.h) {
          add("teksnya keluar dari halaman");
        } else if (
          left < insets.left * size.w + SAFE_MM - slack ||
          top < insets.top * size.h + SAFE_MM - slack ||
          right > (1 - insets.right) * size.w - SAFE_MM + slack ||
          top + height > (1 - insets.bottom) * size.h - SAFE_MM + slack
        ) {
          add(`teksnya kurang dari ${SAFE_MM} mm dari tepi${insets.top || insets.bottom ? " atau jilid" : ""}, bisa terpotong`);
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
  const total = project.pages.length;
  const folder = templateId === "folder-tabs" && isFolderTotal(total);
  const findings = project.pages.flatMap((page, i) =>
    checkPage(
      page,
      i,
      pageSizeAt(templateId, paperSize, includeBleedMarks, i, total),
      { left: 0, right: 0, ...(folder ? edgeInsets(i, total) : {}), ...pageInsets(templateId, i) },
      templateId === "flexagon" ? { outline: HEXAGON } : { hole: pageHole(templateId, i) }
    )
  );
  // Diingatkan sekali, bukan dua belas kali.
  const early = project.pages.findIndex((page) =>
    page.elements.some((el) => el.type === "calendar" && !holidaysComplete(el.year))
  );
  if (early >= 0) {
    findings.push({
      pageIndex: early,
      message:
        "tanggal merah yang berpindah (Lebaran, Nyepi, cuti bersama) belum ada untuk tahun kalender ini. Tandai sendiri atau tunggu pengumuman resminya",
    });
  }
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
