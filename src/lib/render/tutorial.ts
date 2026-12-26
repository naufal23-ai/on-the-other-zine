import { sheetTextures, type TextureKey, type Vec3 } from "@/lib/fold";
import { impose, pageSizeAt } from "@/lib/imposition";
import type { Figure, Mark, Quad } from "@/lib/tutorial";
import type { ZineTemplateId } from "@/types/zine";
import { applyColorPass, context2d, createCanvas } from "./images";
import { NO_BLEED, type PageSource } from "./page";
import { drawNotes, drawSide } from "./sheet";

/** Piksel per milimeter gambar langkah di kertas A4. */
export const FIGURE_DENSITY = 9;
const INK = "#161513";
const PAPER = "#f7f2e6";
const GLUE = "#ff8fc0";
const MARKS: Record<Mark, { color: string; dash: number[]; width: number }> = {
  lembah: { color: "#1b4bb8", dash: [6, 4], width: 2.2 },
  gunung: { color: "#d93a22", dash: [9, 3, 2, 3], width: 2.2 },
  tekan: { color: "#e0201b", dash: [], width: 4.5 },
  arah: { color: "#e0201b", dash: [], width: 3.2 },
  potong: { color: INK, dash: [], width: 3 },
};

type Skin = HTMLCanvasElement | string;
export type Skins = Map<TextureKey, Skin>;

/** Halaman (atau lembar cetaknya) yang ditempel di gambar tutorial. */
export async function tutorialSkins(template: ZineTemplateId, pages: PageSource[]): Promise<Skins> {
  await Promise.all(pages.map((p) => p.prepare()));
  const skins: Skins = new Map();
  const { geometry: g, sides } = impose(template, "A4", false, pages.length);
  if (sheetTextures(template).length) {
    const k = 1800 / g.trimW;
    const canvas = createCanvas(1800, g.trimH * k);
    const ctx = context2d(canvas);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(-g.trimX * k, -g.trimY * k);
    drawSide(ctx, sides[0], (page) => (page === "poster" ? undefined : pages[page - 1]), g, k);
    drawNotes(ctx, sides[0], k);
    skins.set("lembar-depan", canvas);
    return skins;
  }
  skins.set("punggung-luar", pages[0].background ?? "#ffffff");
  skins.set("punggung-dalam", "#ffffff");
  if (template === "stitch-card") {
    for (const [key, look] of [["kartu-polos", "polos"], ["kartu-lubang", "lubang"]] as const) {
      const canvas = createCanvas(900, 900);
      pages[0].variant?.(look).draw(context2d(canvas), 900, 900, NO_BLEED);
      skins.set(key, canvas);
    }
  }
  pages.forEach((page, i) => {
    const { w, h } = pageSizeAt(template, "A4", false, i, pages.length);
    // Kalender dan komik punya banyak halaman; gambarnya dikecilkan supaya hemat memori.
    const width = pages.length > 28 ? 400 : pages.length > 12 ? 620 : 900;
    const canvas = createCanvas(width, (width * h) / w);
    page.draw(context2d(canvas), canvas.width, canvas.height, NO_BLEED);
    skins.set(i + 1, canvas);
    skins.set(`dinding-${i + 1}`, page.background ?? "#ffffff");
  });
  return skins;
}

type Dot = [number, number];

/** Satu gambar langkah, `w` × `h` piksel, berlatar putih. */
export function drawFigure(figure: Figure, skins: Skins, w: number, h: number, grey: boolean): HTMLCanvasElement {
  // Piksel bulat, supaya tepinya tidak setengah terisi lalu jadi garis abu-abu.
  [w, h] = [Math.round(w), Math.round(h)];
  const { view, camera } = figure;
  const [cx, sx, cy, sy] = [Math.cos(view.x), Math.sin(view.x), Math.cos(view.y), Math.sin(view.y)];
  const project = ([x, y, z]: Vec3): Vec3 => {
    const [x1, z1] = [x * cy + z * sy, -x * sy + z * cy];
    const [y2, z2] = [y * cx - z1 * sx, y * sx + z1 * cx];
    const near = camera ? camera / (camera - z2) : 1;
    return [x1 * near, y2 * near, z2];
  };

  const seen = [
    ...figure.quads.flatMap((q) => (q.outline ? [q.corners[0], q.corners[1], q.corners[3]] : q.corners)),
    ...(figure.lines ?? []).flatMap((l) => l.points),
    ...(figure.labels ?? []).map((l) => l.at),
  ].map(project);
  const [xs, ys] = [seen.map((p) => p[0]), seen.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = Math.min(w, h) * 0.07;
  const scale = Math.min((w - pad * 2) / Math.max(x1 - x0, 0.1), (h - pad * 2) / Math.max(y1 - y0, 0.1));
  const screen = (p: Vec3): Dot => {
    const [x, y] = project(p);
    return [w / 2 + (x - (x0 + x1) / 2) * scale, h / 2 - (y - (y0 + y1) / 2) * scale];
  };
  // Tebal garis dan nomor sama di semua gambar, berapa pun tingginya.
  const unit = FIGURE_DENSITY / 6;

  const canvas = createCanvas(w, h);
  const ctx = context2d(canvas);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  const depth = (q: Quad) =>
    [q.corners[0], q.corners[1], q.corners[3]].reduce((s, p) => s + project(p)[2], 0);
  const quads = figure.ordered ? figure.quads : [...figure.quads].sort((a, b) => depth(a) - depth(b));
  for (const quad of quads) drawQuad(ctx, quad, screen, skins, unit, figure.ordered ?? false);
  if (figure.ordered) {
    for (const { badge } of quads) if (badge) drawBadge(ctx, badge, screen, unit);
  }

  for (const line of figure.lines ?? []) drawLine(ctx, line.points.map(screen), line.mark, unit);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { at, text } of figure.labels ?? []) {
    const [x, y] = screen(at);
    ctx.font = `600 ${15 * unit}px sans-serif`;
    ctx.fillStyle = INK;
    ctx.fillText(text, x, y);
  }
  if (grey) applyColorPass(canvas, "bw");
  return canvas;
}

function drawQuad(
  ctx: CanvasRenderingContext2D,
  quad: Quad,
  screen: (p: Vec3) => Dot,
  skins: Skins,
  unit: number,
  late: boolean
) {
  const [a, b, c, d] = quad.corners.map(screen);
  const at = ([s, r]: [number, number]): Dot => {
    const top = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
    const low = [d[0] + (c[0] - d[0]) * s, d[1] + (c[1] - d[1]) * s];
    return [top[0] + (low[0] - top[0]) * r, top[1] + (low[1] - top[1]) * r];
  };
  const turn = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
  if (Math.abs(turn) < 0.5) return;
  const facing = turn > 0;
  const trace = (points: Dot[]) => {
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
  };
  const rim = (quad.outline ?? [[0, 0], [1, 0], [1, 1], [0, 1]]).map((p) => at(p as [number, number]));
  const hole = quad.hole?.map((p) => at(p as [number, number]));
  // Lapis yang belum dilubangi: lubangnya tampil sebagai bidang yang dibuang.
  const uncut = quad.tint === "buang";

  ctx.save();
  ctx.beginPath();
  trace(rim);
  if (hole && !uncut) trace(hole);
  ctx.save();
  ctx.clip("evenodd");
  const face = facing ? quad.front : quad.back;
  const skin = face.page === null ? PAPER : (skins.get(face.page) ?? PAPER);
  if (typeof skin === "string") {
    ctx.fillStyle = skin;
    ctx.fill("evenodd");
  } else {
    // Tiga sudut sudah menentukan letak gambarnya di jajar genjang.
    const [p, q, , s] = face.uv.map(([u, v]): Dot => [u * skin.width, (1 - v) * skin.height]);
    const det = (q[0] - p[0]) * (s[1] - p[1]) - (s[0] - p[0]) * (q[1] - p[1]);
    const solve = (k: 0 | 1) => {
      const [e, f] = [b[k] - a[k], d[k] - a[k]];
      const m = (e * (s[1] - p[1]) - f * (q[1] - p[1])) / det;
      const n = (f * (q[0] - p[0]) - e * (s[0] - p[0])) / det;
      return [m, n, a[k] - m * p[0] - n * p[1]];
    };
    const [mx, nx, ox] = solve(0);
    const [my, ny, oy] = solve(1);
    ctx.save();
    ctx.transform(mx, my, nx, ny, ox, oy);
    ctx.drawImage(skin, 0, 0);
    ctx.restore();
  }
  // Bidang lem ada di sisi kertas yang polos, atau di tulisan LEM.
  if (quad.tint === "lem" && (!facing || quad.id.endsWith("depan"))) {
    ctx.fillStyle = GLUE;
    ctx.globalAlpha = facing ? 0.75 : 1;
    ctx.fill("evenodd");
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (hole && uncut) {
    ctx.beginPath();
    trace(hole);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#c9c4b8";
    ctx.lineWidth = 1.5 * unit;
    const [xs, ys] = [hole.map((p) => p[0]), hole.map((p) => p[1])];
    const reach = Math.max(...ys) - Math.min(...ys);
    for (let x = Math.min(...xs) - reach; x < Math.max(...xs); x += 9 * unit) {
      ctx.beginPath();
      ctx.moveTo(x, Math.max(...ys));
      ctx.lineTo(x + reach, Math.min(...ys));
      ctx.stroke();
    }
    ctx.restore();
    ctx.setLineDash([5 * unit, 3 * unit]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8 * unit;
    ctx.beginPath();
    trace(hole);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1 * unit;
  ctx.lineJoin = "round";
  ctx.beginPath();
  trace(rim);
  if (hole && !uncut) trace(hole);
  ctx.stroke();
  ctx.restore();

  // Di susunan bertumpuk nomornya digambar paling akhir, supaya tidak tertutup.
  if (quad.badge && facing && !late) drawBadge(ctx, quad.badge, screen, unit);
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  { text, at }: NonNullable<Quad["badge"]>,
  screen: (p: Vec3) => Dot,
  unit: number
) {
  const [x, y] = screen(at);
  ctx.beginPath();
  ctx.arc(x, y, 11 * unit, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.6 * unit;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${14 * unit}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + unit);
}

function drawLine(ctx: CanvasRenderingContext2D, points: Dot[], mark: Mark, unit: number) {
  const { color, dash, width } = MARKS[mark];
  const path = () => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  };
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (mark !== "potong") {
    path();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = (width + 3) * unit;
    ctx.stroke();
  }
  path();
  ctx.setLineDash(dash.map((d) => d * unit));
  ctx.strokeStyle = color;
  ctx.lineWidth = width * unit;
  ctx.stroke();
  ctx.setLineDash([]);
  if (mark === "arah") {
    const tip = points[points.length - 1];
    const before = points[Math.max(0, points.length - 3)];
    const angle = Math.atan2(tip[1] - before[1], tip[0] - before[0]);
    const size = 15 * unit;
    ctx.beginPath();
    ctx.moveTo(tip[0] + Math.cos(angle) * size * 0.6, tip[1] + Math.sin(angle) * size * 0.6);
    for (const side of [-1, 1]) {
      ctx.lineTo(tip[0] - Math.cos(angle + side * 0.6) * size, tip[1] - Math.sin(angle + side * 0.6) * size);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5 * unit;
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}
