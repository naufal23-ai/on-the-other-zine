"use client";

import { useEffect, useMemo, useRef } from "react";
import { impose, type SheetSide } from "@/lib/imposition";
import { applyColorPass, context2d } from "@/lib/render/images";
import { NO_BLEED, zinePageSource } from "@/lib/render/page";
import { drawScissors } from "@/lib/render/stickers";
import type { ZineProject } from "@/types/zine";

const PX_PER_MM = 3.2;

/** Satu sisi lembar cetak, persis seperti yang akan ada di PDF. */
export function SheetPreview({
  project,
  sideIndex = 0,
  className = "",
}: {
  project: ZineProject;
  sideIndex?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { templateId, paperSize, includeBleedMarks, includeFoldLines, colorMode, pages, posterBack } =
    project;
  const plan = useMemo(
    () => impose(templateId, paperSize, includeBleedMarks, pages.length),
    [templateId, paperSize, includeBleedMarks, pages.length]
  );
  const side: SheetSide = plan.sides[Math.min(sideIndex, plan.sides.length - 1)];
  const g = plan.geometry;

  useEffect(() => {
    let alive = true;
    const sources = side.cells.map((cell) =>
      zinePageSource(cell.page === "poster" ? posterBack : pages[cell.page - 1])
    );
    Promise.all(sources.map((s) => s.prepare())).then(() => {
      const canvas = ref.current;
      if (!alive || !canvas) return;
      const k = PX_PER_MM * Math.min(1, 420 / g.paperW);
      canvas.width = Math.round(g.paperW * k);
      canvas.height = Math.round(g.paperH * k);
      const ctx = context2d(canvas);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      side.cells.forEach((cell, i) => {
        const b = cell.bleed;
        ctx.save();
        ctx.beginPath();
        ctx.rect((cell.x - b.left) * k, (cell.y - b.top) * k, (cell.w + b.left + b.right) * k, (cell.h + b.top + b.bottom) * k);
        ctx.clip();
        ctx.translate((cell.x + cell.w / 2) * k, (cell.y + cell.h / 2) * k);
        ctx.rotate((cell.rotation * Math.PI) / 180);
        const w = (cell.rotation === 90 ? cell.h : cell.w) * k;
        const h = (cell.rotation === 90 ? cell.w : cell.h) * k;
        ctx.translate(-w / 2, -h / 2);
        const spill = g.bleed * k;
        sources[i].draw(ctx, w, h, g.bleed ? { top: spill, right: spill, bottom: spill, left: spill } : NO_BLEED);
        ctx.restore();
      });
      applyColorPass(
        canvas,
        colorMode === "bw-photocopy" ? "bw" : colorMode === "riso-2color" ? "riso" : "full-color"
      );

      const stroke = (x1: number, y1: number, x2: number, y2: number, width: number, dash: number[], color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * k;
        ctx.setLineDash(dash.map((d) => d * k));
        ctx.beginPath();
        ctx.moveTo(x1 * k, y1 * k);
        ctx.lineTo(x2 * k, y2 * k);
        ctx.stroke();
        ctx.setLineDash([]);
      };
      if (includeFoldLines && side.cells[0].page !== "poster") {
        for (const line of side.lines) {
          if (line.kind === "lipat") {
            stroke(line.x1, line.y1, line.x2, line.y2, 0.35, [1.8, 1.8], "rgba(22,21,19,0.6)");
          } else {
            stroke(line.x1, line.y1, line.x2, line.y2, 0.7, [4, 2], "#161513");
            drawScissors(ctx, (line.x1 - 9) * k, (line.y1 - 4) * k, 8 * k, "#161513");
          }
        }
      }
      if (g.hasMarks) {
        const [from, to] = [g.bleed, g.bleed + 5];
        const [l, t, r, b] = [g.trimX, g.trimY, g.trimX + g.trimW, g.trimY + g.trimH];
        for (const x of [l, r]) {
          stroke(x, t - to, x, t - from, 0.3, [], "#161513");
          stroke(x, b + from, x, b + to, 0.3, [], "#161513");
        }
        for (const y of [t, b]) {
          stroke(l - to, y, l - from, y, 0.3, [], "#161513");
          stroke(r + from, y, r + to, y, 0.3, [], "#161513");
        }
      }
    });
    return () => {
      alive = false;
    };
  }, [plan, side, g, pages, posterBack, colorMode, includeFoldLines]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`Susunan cetak lembar ${side.sheet} sisi ${side.face}: halaman ${side.cells.map((c) => c.page).join(", ")}`}
      className={`block w-full bg-white ${className}`}
      style={{ aspectRatio: g.paperW / g.paperH }}
    />
  );
}
