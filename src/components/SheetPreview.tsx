"use client";

import { useEffect, useMemo, useRef } from "react";
import { impose, type SheetSide } from "@/lib/imposition";
import { applyColorPass, context2d } from "@/lib/render/images";
import { zinePageSource } from "@/lib/render/page";
import { drawNotes, drawSide } from "@/lib/render/sheet";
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
    const sources = new Map(
      [...new Set(side.cells.map((cell) => cell.page))].map((key) => [
        key,
        zinePageSource(key === "poster" ? posterBack : pages[key - 1]),
      ])
    );
    Promise.all([...sources.values()].map((s) => s.prepare())).then(() => {
      const canvas = ref.current;
      if (!alive || !canvas) return;
      const k = PX_PER_MM * Math.min(1, 420 / g.paperW);
      canvas.width = Math.round(g.paperW * k);
      canvas.height = Math.round(g.paperH * k);
      const ctx = context2d(canvas);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      drawSide(ctx, side, (page) => sources.get(page), g, k);
      applyColorPass(
        canvas,
        colorMode === "bw-photocopy" ? "bw" : colorMode === "riso-2color" ? "riso" : "full-color"
      );

      const stroke = (x1: number, y1: number, x2: number, y2: number, width: number, dash: number[], color: string, phase = 0) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * k;
        ctx.setLineDash(dash.map((d) => d * k));
        ctx.lineDashOffset = phase * k;
        ctx.beginPath();
        ctx.moveTo(x1 * k, y1 * k);
        ctx.lineTo(x2 * k, y2 * k);
        ctx.stroke();
        ctx.setLineDash([]);
      };
      if (!(side.face === "belakang" && side.cells[0]?.page === "poster")) {
        for (const line of side.lines) {
          if (!includeFoldLines && !line.plain) continue;
          if (line.kind === "lipat") {
            const dash = line.crease === "gunung" ? [3, 1.2, 0.6, 1.2] : [1.8, 1.8];
            stroke(line.x1, line.y1, line.x2, line.y2, 0.35, dash, "rgba(22,21,19,0.6)");
          } else {
            if (line.plain) stroke(line.x1, line.y1, line.x2, line.y2, 1.1, [], "#ffffff");
            stroke(line.x1, line.y1, line.x2, line.y2, 0.7, [4, 2], "#161513", line.run);
            // Garis gunting dari tepi kertas (kincir, tulip) memotong sisa kertas, tanpa ikon.
            if (line.y1 === line.y2 && line.x1 > 0 && !line.plain) {
              drawScissors(ctx, (line.x1 - 9) * k, (line.y1 - 4) * k, 8 * k, "#161513");
            }
          }
        }
      }
      drawNotes(ctx, side, k);
      for (const { x, y, r, optional } of side.holes ?? []) {
        if (optional && !includeFoldLines) continue;
        for (const [width, color] of [[0.9, "#ffffff"], [0.35, "#161513"]] as const) {
          stroke(x - r * 0.45, y, x + r * 0.45, y, width, [], color);
          stroke(x, y - r * 0.45, x, y + r * 0.45, width, [], color);
          ctx.beginPath();
          ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      if (g.hasMarks) {
        const [from, to] = [g.bleed, g.bleed + 5];
        const [l, r] = side.trimEdges ?? [g.trimX, g.trimX + g.trimW];
        const [t, b] = [g.trimY, g.trimY + g.trimH];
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
      aria-label={`Susunan cetak ${side.group ? `${side.group}, ` : ""}lembar ${side.sheet} sisi ${side.face}: halaman ${[...new Set(side.cells.map((c) => c.page))].join(", ")}`}
      className={`block w-full bg-white ${className}`}
      style={{ aspectRatio: g.paperW / g.paperH }}
    />
  );
}
