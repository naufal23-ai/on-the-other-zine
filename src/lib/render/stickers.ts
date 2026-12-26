import type { StickerCanvasElement, StickerKind } from "@/types/zine";
import { canvasFont } from "./fonts";

export const STICKERS: Record<
  StickerKind,
  { label: string; color: string; text?: string; w: number; ratio: number }
> = {
  "washi-tape": { label: "Selotip", color: "#ffd02e", w: 46, ratio: 0.2 },
  "star-burst": { label: "Ledakan", color: "#ff4f9a", text: "BARU!", w: 38, ratio: 1 },
  "indie-stamp": { label: "Stempel", color: "#1d4fb8", text: "CETAK SENDIRI", w: 44, ratio: 0.46 },
  "edisi-terbatas": { label: "Segel", color: "#e2402b", text: "EDISI 1", w: 32, ratio: 1 },
  "price-tag": { label: "Label harga", color: "#0f6b52", text: "Rp10.000", w: 44, ratio: 0.42 },
  "paper-clip": { label: "Klip", color: "#6b7480", w: 11, ratio: 2.5 },
  "coffee-ring": { label: "Bekas kopi", color: "#8a5a34", w: 40, ratio: 1 },
  "scissor-guide": { label: "Garis gunting", color: "#161513", w: 72, ratio: 0.12 },
};

/** Warna teks yang terbaca di atas warna apa pun. */
export function inkOn(hex: string): string {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const l =
    0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return l > 140 ? "#161513" : "#fffdf6";
}

function centerLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxW: number,
  maxPx: number,
  color: string
) {
  const words = text.split(" ");
  const lines = words.length > 1 && maxPx * 2.2 < maxW * 1.4 ? splitTwo(words) : [text];
  let px = maxPx;
  ctx.font = canvasFont("potong", "bold", px);
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  if (widest > maxW) px *= maxW / widest;
  ctx.font = canvasFont("potong", "bold", px);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const top = cy - ((lines.length - 1) * px * 0.92) / 2;
  lines.forEach((line, i) => ctx.fillText(line, cx, top + i * px * 0.92 + px * 0.34));
}

function splitTwo(words: string[]): string[] {
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}

/** Menggambar stiker di kotak w x h dengan titik nol di kiri atas. */
export function drawSticker(
  ctx: CanvasRenderingContext2D,
  el: Pick<StickerCanvasElement, "sticker" | "color" | "label">,
  w: number,
  h: number
) {
  const { color } = el;
  const label = el.label?.trim();
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  switch (el.sticker) {
    case "washi-tape": {
      const teeth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      for (let i = 1; i <= teeth * 2; i++) {
        ctx.lineTo(w - (i % 2) * h * 0.1, (h * i) / (teeth * 2));
      }
      ctx.lineTo(0, h);
      for (let i = teeth * 2 - 1; i >= 0; i--) {
        ctx.lineTo((i % 2) * h * 0.1, (h * i) / (teeth * 2));
      }
      ctx.closePath();
      ctx.globalAlpha *= 0.86;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.clip();
      ctx.globalAlpha *= 0.3;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = h * 0.16;
      for (let x = -h; x < w + h; x += h * 0.55) {
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + h, 0);
        ctx.stroke();
      }
      ctx.globalAlpha /= 0.3 * 0.86;
      if (label) centerLabel(ctx, label, w / 2, h / 2, w * 0.82, h * 0.62, inkOn(color));
      break;
    }
    case "star-burst": {
      const points = 14;
      ctx.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 1 : 0.76 + ((i * 7) % 5) * 0.012;
        ctx.lineTo(w / 2 + (Math.cos(a) * r * w) / 2, h / 2 + (Math.sin(a) * r * h) / 2);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (label) centerLabel(ctx, label, w / 2, h / 2, w * 0.62, h * 0.27, inkOn(color));
      break;
    }
    case "indie-stamp": {
      const line = Math.max(1, h * 0.06);
      ctx.globalAlpha *= 0.9;
      ctx.strokeStyle = color;
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.roundRect(line, line, w - line * 2, h - line * 2, h * 0.12);
      ctx.stroke();
      ctx.lineWidth = line * 0.4;
      ctx.beginPath();
      ctx.roundRect(line * 2.6, line * 2.6, w - line * 5.2, h - line * 5.2, h * 0.07);
      ctx.stroke();
      if (label) centerLabel(ctx, label, w / 2, h / 2, w * 0.76, h * 0.36, color);
      break;
    }
    case "edisi-terbatas": {
      const r = Math.min(w, h) / 2;
      ctx.translate(w / 2, h / 2);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const rr = i % 2 ? r : r * 0.93;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = inkOn(color);
      ctx.lineWidth = r * 0.035;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      if (label) centerLabel(ctx, label, 0, 0, r * 1.25, r * 0.5, inkOn(color));
      break;
    }
    case "price-tag": {
      const notch = h * 0.42;
      ctx.beginPath();
      ctx.moveTo(notch, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(notch, h);
      ctx.lineTo(0, h * 0.68);
      ctx.lineTo(0, h * 0.32);
      ctx.closePath();
      ctx.moveTo(notch * 0.86 + h * 0.09, h / 2);
      ctx.arc(notch * 0.86, h / 2, h * 0.09, 0, Math.PI * 2, true);
      ctx.fillStyle = color;
      ctx.fill("evenodd");
      if (label) {
        centerLabel(ctx, label, (w + notch) / 2 + h * 0.04, h / 2, w - notch - h * 0.4, h * 0.46, inkOn(color));
      }
      break;
    }
    case "paper-clip": {
      const line = w * 0.13;
      const x = (f: number) => line / 2 + f * (w - line);
      const y = (f: number) => line / 2 + f * (h - line);
      const r = (w - line) / 2;
      ctx.strokeStyle = color;
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.moveTo(x(0.24), y(0.22));
      ctx.lineTo(x(0.24), y(1) - r * 0.76 - line * 0.8);
      ctx.arc(x(0.62), y(1) - r * 0.76 - line * 0.8, r * 0.76, Math.PI, 0, true);
      ctx.lineTo(x(1), y(0) + r);
      ctx.arc(x(0.5), y(0) + r, r, 0, Math.PI, true);
      ctx.lineTo(x(0), y(1) - r);
      ctx.stroke();
      break;
    }
    case "coffee-ring": {
      ctx.translate(w / 2, h / 2);
      ctx.scale(w / 100, h / 100);
      ctx.strokeStyle = color;
      const arcs = [
        [44, 3.4, 0.5, 0.2, 5.6],
        [42.4, 1.1, 0.42, 0, 6.28],
        [45.6, 0.9, 0.36, 2.2, 7.4],
        [40.6, 0.7, 0.24, 3.6, 5.4],
      ];
      for (const [r, lw, alpha, from, to] of arcs) {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.97, 0.3, from, to);
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.4;
      for (const [x, y, r] of [[36, 34, 1.8], [-41, 27, 1.2], [12, -47, 1]]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "scissor-guide": {
      const y = h / 2;
      ctx.strokeStyle = color;
      ctx.lineWidth = h * 0.1;
      ctx.setLineDash([h * 0.42, h * 0.34]);
      ctx.beginPath();
      ctx.moveTo(h * 1.7, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.setLineDash([]);
      drawScissors(ctx, 0, 0, h, color);
      break;
    }
  }
  ctx.restore();
}

/** Gunting menghadap ke kanan, tinggi `size`. */
export function drawScissors(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(5, 10 + s * 5.6, 3.6, 3, 0, 0, Math.PI * 2);
    ctx.moveTo(8, 10 + s * 3.8);
    ctx.lineTo(28, 10 - s * 4.6);
    ctx.stroke();
  }
  ctx.restore();
}
