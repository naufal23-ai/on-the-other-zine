import { STITCH_CELLS, filledCells } from "@/lib/stitch";
import type { StitchCanvasElement } from "@/types/zine";

/**
 * Cara sulaman digambar: benangnya, lubangnya saja, titik pola tusuk, atau
 * tidak sama sekali (kartu yang dicetak memang masih polos).
 */
export type StitchLook = "sulam" | "lubang" | "pola" | "polos";

/** Warna digelapkan atau diterangkan, untuk tepi dan kilau benang. */
function shade(hex: string, by: number): string {
  const v = parseInt(hex.slice(1, 7), 16);
  const mix = [v >> 16, (v >> 8) & 255, v & 255].map((c) => Math.round(by < 0 ? c * (1 + by) : c + (255 - c) * by));
  return `rgb(${mix.join(" ")})`;
}

/** Titik nol kanvas di kiri atas elemen; `pageW` lebar kartu dalam piksel. */
export function drawStitch(ctx: CanvasRenderingContext2D, el: StitchCanvasElement, pageW: number, look: StitchLook) {
  if (look === "polos") return;
  const s = pageW / STITCH_CELLS;
  const [c0, r0] = filledOrigin(el);
  const cells = filledCells(el).map(({ at: [c, r], second }) => ({ x: (c - c0) * s, y: (r - r0) * s, second }));

  const seen = new Set<string>();
  const holes = cells.flatMap(({ x, y }) =>
    [[x, y], [x + s, y], [x, y + s], [x + s, y + s]].filter(([hx, hy]) => {
      const key = `${Math.round(hx * 8)},${Math.round(hy * 8)}`;
      return seen.has(key) ? false : seen.add(key);
    })
  );
  const punch = (radius: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y] of holes) {
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    }
    ctx.fill();
  };

  if (look === "pola") {
    // Benang utama abu-abu muda, benang kedua diarsir silang tipis: tetap beda di fotokopian.
    ctx.fillStyle = "#e4e2dc";
    for (const { x, y, second } of cells) if (!second) ctx.fillRect(x, y, s, s);
    ctx.strokeStyle = "#8f8b82";
    ctx.lineWidth = Math.max(0.4, s * 0.05);
    ctx.beginPath();
    for (const { x, y, second } of cells) {
      ctx.rect(x, y, s, s);
      if (!second) continue;
      ctx.moveTo(x, y);
      ctx.lineTo(x + s, y + s);
      ctx.moveTo(x + s, y);
      ctx.lineTo(x, y + s);
    }
    ctx.stroke();
    punch(s * 0.14, "#161513");
    return;
  }

  punch(s * (look === "lubang" ? 0.14 : 0.1), look === "lubang" ? "rgb(22 21 19 / 0.8)" : "rgb(22 21 19 / 0.45)");
  if (look === "lubang") return;

  ctx.lineCap = "round";
  const inset = s * 0.13;
  const leg = (falling: boolean, second: boolean) => {
    const color = second ? el.accent : el.color;
    // Tiga goresan: bayangan tepi, benangnya, lalu kilaunya.
    for (const [width, tone, shift] of [[0.36, shade(color, -0.38), 0], [0.28, color, 0], [0.07, shade(color, 0.32), -0.05]] as const) {
      ctx.strokeStyle = tone;
      ctx.lineWidth = s * width;
      ctx.beginPath();
      for (const cell of cells) {
        if (cell.second !== second) continue;
        const [x, y] = [cell.x + shift * s, cell.y + shift * s];
        if (falling) {
          ctx.moveTo(x + inset, y + inset);
          ctx.lineTo(x + s - inset, y + s - inset);
        } else {
          ctx.moveTo(x + inset, y + s - inset);
          ctx.lineTo(x + s - inset, y + inset);
        }
      }
      ctx.stroke();
    }
  };
  for (const second of [false, true]) {
    leg(false, second);
    leg(true, second);
  }
}

function filledOrigin(el: StitchCanvasElement): [number, number] {
  return [(el.x / 100) * STITCH_CELLS, (el.y / 100) * STITCH_CELLS];
}
