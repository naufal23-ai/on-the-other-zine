/**
 * Membuat gambar contoh Komik Saku: public/art/komik-1..15.svg (dua atau tiga
 * panel tinta per halaman) dan komik-sampul.svg.
 *
 *   node scripts/gambar-komik.ts
 */
import { writeFileSync } from "node:fs";
import { POCKET_PAGE_MM } from "../src/lib/pocket.ts";

type Dot = [number, number];
const { w: W, h: H } = POCKET_PAGE_MM;
const INK = "#161513";
const WHITE = "#ffffff";
const n = (v: number) => String(Math.round(v * 100) / 100);

/** Pena bergetar halus: garisnya selalu sama untuk benih yang sama. */
function pen(seed: number, ink = INK, paper = WHITE) {
  let s = seed * 7919 + 13;
  const roll = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const shake = (v: number, by = 0.22) => v + (roll() - 0.5) * 2 * by;
  let clips = 0;

  /** Titik tambahan di sepanjang garis lurus supaya tidak kaku. */
  const walk = (points: Dot[], close: boolean): Dot[] => {
    const all = close ? [...points, points[0]] : points;
    const out: Dot[] = [];
    all.slice(1).forEach((b, i) => {
      const a = all[i];
      const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9));
      for (let k = 0; k < steps; k++) {
        const f = k / steps;
        out.push([shake(a[0] + (b[0] - a[0]) * f), shake(a[1] + (b[1] - a[1]) * f)]);
      }
    });
    if (!close) out.push(all[all.length - 1]);
    return out;
  };
  const straight = (points: Dot[], close: boolean) =>
    walk(points, close).map(([x, y], i) => `${i ? "L" : "M"}${n(x)} ${n(y)}`).join("") + (close ? "Z" : "");
  /** Lengkung mulus melewati semua titik. */
  const smooth = (points: Dot[], close: boolean) => {
    const p = points.map(([x, y]): Dot => [shake(x, 0.15), shake(y, 0.15)]);
    const at = (i: number) => (close ? p[(i + p.length) % p.length] : p[Math.min(p.length - 1, Math.max(0, i))]);
    let d = `M${n(p[0][0])} ${n(p[0][1])}`;
    for (let i = 0; i < (close ? p.length : p.length - 1); i++) {
      const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
    }
    return d + (close ? "Z" : "");
  };
  const path = (d: string, fill: string, w: number, color = ink) =>
    `<path d="${d}" fill="${fill}"${w ? ` stroke="${color}" stroke-width="${n(w)}" stroke-linejoin="round" stroke-linecap="round"` : ""}/>`;

  const round = (cx: number, cy: number, rx: number, ry: number, from = 0, to = 360): Dot[] => {
    const count = Math.max(6, Math.round(((to - from) / 360) * 14));
    return Array.from({ length: to - from >= 360 ? count : count + 1 }, (_, i): Dot => {
      const a = ((from + ((to - from) * i) / count) * Math.PI) / 180;
      return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
    });
  };
  const inside = (d: string, body: string) =>
    `<clipPath id="k${seed}-${++clips}"><path d="${d}"/></clipPath><g clip-path="url(#k${seed}-${clips})">${body}</g>`;

  const line = (points: Dot[], w = 0.9, color = ink) => path(straight(points, false), "none", w, color);
  const curve = (points: Dot[], w = 0.9, color = ink) => path(smooth(points, false), "none", w, color);
  const shape = (points: Dot[], fill = paper, w = 0.9) => path(straight(points, true), fill, w);
  const blob = (points: Dot[], fill = paper, w = 0.9) => path(smooth(points, true), fill, w);
  const oval = (cx: number, cy: number, rx: number, ry: number, fill = paper, w = 0.9) =>
    blob(round(cx, cy, rx, ry), fill, w);
  const box = (x: number, y: number, w: number, h: number, fill = paper, line = 0.9) =>
    shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, line);
  const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, w = 0.9, color = ink) =>
    curve(round(cx, cy, rx, ry, from, to), w, color);

  /** Arsir miring di dalam sebuah bidang. */
  const hatch = (area: Dot[], gap = 2.2, w = 0.45, slope = 1, color = ink) => {
    const [xs, ys] = [area.map((p) => p[0]), area.map((p) => p[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const tall = y1 - y0;
    let body = "";
    for (let x = x0 - tall; x < x1 + tall; x += gap * 1.3) {
      body += path(`M${n(shake(x))} ${n(slope > 0 ? y1 : y0)}L${n(shake(x + tall))} ${n(slope > 0 ? y0 : y1)}`, "none", w, color);
    }
    return inside(`M${area.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`, body);
  };
  /** Titik raster, makin besar ke bawah bila `grow`. */
  const dots = (area: Dot[], gap = 2.6, r = 0.55, grow = 0, color = ink) => {
    const [xs, ys] = [area.map((p) => p[0]), area.map((p) => p[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    let body = "";
    for (let y = y0, row = 0; y <= y1; y += gap * 0.87, row++) {
      const size = r + grow * ((y - y0) / Math.max(1, y1 - y0));
      if (size < 0.1) continue;
      for (let x = x0 + (row % 2 ? gap / 2 : 0); x <= x1; x += gap) {
        body += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(size)}" fill="${color}"/>`;
      }
    }
    return inside(`M${area.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`, body);
  };
  const area = (x: number, y: number, w: number, h: number): Dot[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  return { roll, shake, line, curve, shape, blob, oval, box, arc, hatch, dots, area, round, inside, path };
}
type Pen = ReturnType<typeof pen>;
type Scene = (k: Pen) => string;

/* ------------------------------------------------------------ tokoh dan benda */

type Mood = "biasa" | "senang" | "kesal" | "kaget" | "tidur";

/** Kepala tokoh yang sama di semua cerita: rambut bob hitam dan hidung bulat. */
function head(k: Pen, x: number, y: number, r: number, mood: Mood = "biasa", look = 0): string {
  const hair = k.blob([[x - r * 1.12, y + r * 0.75], [x - r * 1.2, y - r * 0.35], [x - r * 0.65, y - r * 1.12], [x + r * 0.2, y - r * 1.25], [x + r * 0.95, y - r * 0.85], [x + r * 1.18, y], [x + r * 1.08, y + r * 0.78], [x, y + r * 0.95]], INK, 0.8);
  const face = k.blob([[x - r * 0.78, y - r * 0.22], [x - r * 0.1, y - r * 0.42], [x + r * 0.76, y - r * 0.3], [x + r * 0.8, y + r * 0.45], [x + r * 0.32, y + r * 0.98], [x - r * 0.36, y + r * 0.96], [x - r * 0.8, y + r * 0.4]]);
  const eye = (side: number) => {
    const ex = x + r * (side * 0.36 + look * 0.16);
    const ey = y + r * 0.1;
    if (mood === "tidur" || mood === "senang") return k.arc(ex, ey, r * 0.14, r * 0.12, mood === "tidur" ? 0 : 180, mood === "tidur" ? 180 : 360, 0.8);
    const lid = mood === "kesal" ? k.line([[ex - side * r * 0.2, ey - r * 0.12], [ex + side * r * 0.2, ey - r * 0.32]], 0.9) : "";
    if (mood === "kaget") return k.oval(ex, ey, r * 0.17, r * 0.2, WHITE, 0.7) + k.oval(ex, ey, r * 0.05, r * 0.06, INK, 0.2);
    return k.oval(ex, ey, r * 0.08, r * 0.11, INK, 0.2) + lid;
  };
  const nose = k.arc(x + r * look * 0.2, y + r * 0.36, r * 0.13, r * 0.12, -40, 200, 0.75);
  const my = y + r * 0.68;
  const mouth =
    mood === "senang"
      ? k.arc(x, my - r * 0.08, r * 0.28, r * 0.2, 10, 170, 0.85)
      : mood === "kesal"
        ? k.arc(x, my + r * 0.12, r * 0.24, r * 0.16, 200, 340, 0.85)
        : mood === "kaget"
          ? k.oval(x, my + r * 0.02, r * 0.12, r * 0.15, INK, 0.3)
          : k.line([[x - r * 0.16, my], [x + r * 0.16, my]], 0.85);
  return hair + face + eye(-1) + eye(1) + nose + mouth;
}

/** Bahu dan badan di bawah kepala, sampai batas bawah panel. */
const torso = (k: Pen, x: number, top: number, wide: number, bottom: number, stripes = true) => {
  const outline: Dot[] = [[x - wide * 0.24, top], [x + wide * 0.24, top], [x + wide * 0.46, top + wide * 0.16], [x + wide * 0.54, bottom], [x - wide * 0.54, bottom], [x - wide * 0.46, top + wide * 0.16]];
  let body = k.shape(outline);
  if (stripes) for (let y = top + wide * 0.26; y < bottom; y += 4.4) body += k.line([[x - wide * 0.46, y], [x + wide * 0.46, y]], 1.3);
  return body;
};

const cloud = (k: Pen, x: number, y: number, s: number, fill = WHITE) =>
  k.blob([[x - 11 * s, y + 3 * s], [x - 10 * s, y - 2 * s], [x - 5 * s, y - 2.5 * s], [x - 2 * s, y - 6.5 * s], [x + 4 * s, y - 5 * s], [x + 6 * s, y - 1.5 * s], [x + 11 * s, y - 1 * s], [x + 11 * s, y + 3 * s]], fill);

const rain = (k: Pen, w: number, h: number, count: number, color = INK) =>
  Array.from({ length: count }, () => {
    const [x, y, l] = [k.roll() * (w + 8), k.roll() * h, 4 + k.roll() * 4];
    return k.path(`M${n(x)} ${n(y)}L${n(x - l * 0.3)} ${n(y + l)}`, "none", 0.55, color);
  }).join("");

const steam = (k: Pen, x: number, y: number, s = 1) =>
  [-4, 0, 4].map((d) => k.curve([[x + d * s, y], [x + (d + 1.6) * s, y - 4 * s], [x + (d - 1.4) * s, y - 8 * s], [x + (d + 1) * s, y - 12.5 * s]], 0.75)).join("");

/* ------------------------------------------------------------------- cerita */

const traffic = (count: string, near: number): Scene => (k) => {
  const [x, y] = [58, 9];
  const lamp = (row: number, lit: boolean) =>
    k.oval(x, y + 5.5 + row * 8.4, 3.1, 3.1, lit ? WHITE : INK, 0.8) + (lit ? k.arc(x, y + 5.5, 5.4, 5.4, 195, 345, 0.6) : k.oval(x, y + 5.5 + row * 8.4, 2.4, 2.4, "#6d6a64", 0));
  const road = k.shape([[-2, 38], [82, 38], [82, 52], [-2, 52]], WHITE, 0.9) + k.hatch(k.area(-2, 38.5, 84, 12), 2.6, 0.4);
  const rider =
    // Motor dari samping, makin jauh makin kecil.
    `<g transform="translate(${n(24 - near * 2)} ${n(45.5)}) scale(${n(0.86 + near * 0.1)})">` +
    k.oval(-12, -5, 5.2, 5.2) + k.oval(-12, -5, 1.6, 1.6, INK) + k.oval(13, -5, 5.2, 5.2) + k.oval(13, -5, 1.6, 1.6, INK) +
    k.blob([[-15, -11], [-4, -13], [3, -8], [9, -9], [9, -15], [12, -14], [13, -7], [4, -4], [-7, -5]], INK) +
    k.line([[9, -15], [6.5, -18.5]], 1.2) +
    k.blob([[-8, -12], [-8, -24], [-3, -27], [2, -23], [2, -12]]) + k.line([[-6, -20.5], [1, -20.5]], 1.2) + k.line([[-7, -16.5], [1.6, -16.5]], 1.2) +
    k.line([[0, -22], [4, -18.5], [7, -18.5]], 1.5) +
    k.blob([[-8, -29], [-7.5, -36], [-1.5, -38], [4, -34.5], [4.4, -29.5], [-2, -27.4]], INK) + k.blob([[-0.5, -34], [4.2, -33.4], [4.2, -30.2], [-0.2, -30]], WHITE, 0.7) +
    "</g>";
  return (
    k.dots(k.area(0, 0, 80, 22), 3, 0.62, -0.5) + road +
    k.line([[x, 34], [x, 46]], 2.2) + k.shape([[x - 5.4, y], [x + 5.4, y], [x + 5.4, y + 27], [x - 5.4, y + 27]], INK) + lamp(0, true) + lamp(1, false) + lamp(2, false) +
    k.box(66.5, 9.5, 11, 8.6) + digits(k, count, 72, 13.8, 5.4) + rider
  );
};

/** Angka tujuh ruas, supaya tidak perlu huruf di dalam gambar. */
function digits(k: Pen, text: string, cx: number, cy: number, h: number, color = INK): string {
  const segments: Record<string, string> = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg" };
  const w = h * 0.5;
  const step = w * 1.7;
  const wide = [...text].reduce((s, c) => s + (c === ":" ? w * 0.9 : step), 0);
  let x = cx - wide / 2 + (step - w) / 2;
  let out = "";
  const line = (a: Dot, b: Dot) => k.path(`M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`, "none", h * 0.15, color);
  for (const c of text) {
    if (c === ":") {
      out += [-0.2, 0.2].map((d) => `<circle cx="${n(x)}" cy="${n(cy + h * d)}" r="${n(h * 0.08)}" fill="${color}"/>`).join("");
      x += w * 0.9;
      continue;
    }
    const [t, m, b, l, r] = [cy - h / 2, cy, cy + h / 2, x, x + w];
    const parts: Record<string, [Dot, Dot]> = { a: [[l, t], [r, t]], b: [[r, t], [r, m]], c: [[r, m], [r, b]], d: [[l, b], [r, b]], e: [[l, m], [l, b]], f: [[l, t], [l, m]], g: [[l, m], [r, m]] };
    for (const part of segments[c]) out += line(...parts[part]);
    x += step;
  }
  return out;
}

const cone = (k: Pen, x: number, y: number, s: number) =>
  k.shape([[x - 6 * s, y], [x + 6 * s, y], [x, y + 20 * s]]) + k.hatch([[x - 6 * s, y], [x + 6 * s, y], [x, y + 20 * s]], 2.4 * s, 0.5) + k.hatch([[x - 6 * s, y], [x + 6 * s, y], [x, y + 20 * s]], 2.4 * s, 0.5, -1);
const scoop = (k: Pen, x: number, y: number, s: number) =>
  k.blob([[x - 8 * s, y], [x - 7.4 * s, y - 7 * s], [x, y - 12 * s], [x + 7.4 * s, y - 7 * s], [x + 8 * s, y], [x + 4.5 * s, y + 1.8 * s], [x + 1 * s, y], [x - 3.5 * s, y + 2.2 * s]]) + k.arc(x - 1 * s, y - 5 * s, 4.4 * s, 4.4 * s, 190, 260, 0.7);
const hand = (k: Pen, x: number, y: number, s = 1) =>
  k.shape([[x - 4.5 * s, y + 4 * s], [x + 5 * s, y + 4 * s], [x + 9 * s, y + 40 * s], [x - 5 * s, y + 40 * s]]) +
  k.blob([[x - 6 * s, y - 3 * s], [x + 2 * s, y - 5 * s], [x + 6.4 * s, y - 2 * s], [x + 6.4 * s, y + 5 * s], [x + 2 * s, y + 8 * s], [x - 5 * s, y + 6.5 * s]]) +
  [-1.4, 1.6, 4.4].map((d) => k.line([[x - 6 * s, y + d * s], [x - 0.4 * s, y + (d - 0.4) * s]], 0.7)).join("");

const cat = (k: Pen, x: number, y: number, s: number, asleep = false) => {
  const at = (dx: number, dy: number): Dot => [x + dx * s, y + dy * s];
  return (
    k.curve([at(19, -3), at(27, -4), at(29, -10), at(25, -14)], 3.6 * s) +
    k.blob([at(-20, 0), at(-21, -10), at(-10, -18), at(8, -18), at(20, -10), at(21, 0), at(0, 2)], INK) +
    k.shape([at(-22, -20), at(-20, -31), at(-14, -25), at(-7, -25), at(-2, -31), at(0, -20), at(-3, -11), at(-11, -8), at(-19, -11)], INK, 1.4) +
    [-15.5, -6].map((d) => asleep ? k.arc(x + d * s, y - 18 * s, 2.3 * s, 1.5 * s, 0, 180, 0.75, WHITE) : k.oval(x + d * s, y - 18.5 * s, 2 * s, 2.4 * s, WHITE, 0) + k.oval(x + d * s, y - 18.5 * s, 0.7 * s, 1.9 * s, INK, 0)).join("") +
    k.path(`M${at(-12, -15).map(n).join(" ")}L${at(-9.4, -15).map(n).join(" ")}L${at(-10.7, -13.4).map(n).join(" ")}Z`, WHITE, 0) +
    [-1, 1].map((d) => [0, 1].map((r) => k.path(`M${at(-10.7 + d * 4.5, -13.5 + r * 1.6).map(n).join(" ")}L${at(-10.7 + d * 14, -14.5 + r * 3.4).map(n).join(" ")}`, "none", 0.4, d > 0 && s ? WHITE : INK)).join("")).join("") +
    k.curve([at(-16, 0), at(-14, -3.4), at(-10, -3), at(-9, 0.4)], 0.7, WHITE) + k.curve([at(-6, 0.6), at(-4, -3), at(0, -2.8), at(1, 0.6)], 0.7, WHITE)
  );
};

const openBook = (k: Pen, y: number) =>
  k.shape([[5, y + 26], [75, y + 26], [77, y + 30], [3, y + 30]], INK) +
  [-1, 1].map((d) => {
    const at = (dx: number, dy: number): Dot => [40 + d * dx, y + dy];
    return k.blob([at(0, 4), at(12, 0), at(26, 1), at(32, 3), at(36, 26), at(22, 23), at(8, 24), at(0, 28)]) +
      Array.from({ length: 6 }, (_, i) => k.curve([at(5, 7.5 + i * 2.8), at(15, 5 + i * 2.9), at(28 + i * 0.5, 6.4 + i * 2.9)], 0.55)).join("");
  }).join("");

const shirt = (k: Pen, x: number, y: number, s: number, fill: string, wet = 0) =>
  k.shape([[x - 4 * s, y], [x + 4 * s, y], [x + 12 * s, y + 5 * s], [x + 9 * s, y + 11 * s], [x + 7 * s, y + 9.5 * s], [x + (7 + wet) * s, y + 26 * s], [x - (7 - wet) * s, y + 26 * s], [x - 7 * s, y + 9.5 * s], [x - 9 * s, y + 11 * s], [x - 12 * s, y + 5 * s]], fill) +
  k.line([[x - 3.4 * s, y - 2], [x - 3.4 * s, y + 2]], 1.6) + k.line([[x + 3.4 * s, y - 2], [x + 3.4 * s, y + 2]], 1.6);
const laundry = (k: Pen, wet: number) =>
  k.line([[4, 14], [4, 80]], 1.8) + k.line([[76, 14], [76, 80]], 1.8) + k.curve([[4, 18], [40, 23 + wet * 2], [76, 18]], 0.9) +
  shirt(k, 20, 21, 1, WHITE, wet) + k.dots([[13.5, 30], [26.5, 30], [27, 46], [13, 46]], 3.4, 0.7) +
  k.shape([[35, 23], [48, 23], [49 + wet, 50], [43.5, 50], [42, 33], [40, 50], [34 + wet, 50]], INK) +
  shirt(k, 61, 21, 0.92, WHITE, wet) + [30, 35, 40].map((y) => k.line([[55, y], [67.4, y]], 1.3)).join("");

const sock = (k: Pen, x: number, y: number, s: number, stripes = true) => {
  const at = (dx: number, dy: number): Dot => [x + dx * s, y + dy * s];
  const rim: Dot[] = [at(-5, 0), at(6, 0), at(6, 17), at(17, 25), at(17, 31), at(10, 33), at(-2, 27), at(-5, 19)];
  return k.blob(rim) + (stripes ? [5, 9.5, 14].map((d) => k.line([at(-4.6, d), at(5.6, d)], 1.8)).join("") : "") + k.hatch([at(9, 20), at(18, 26), at(17, 32), at(9, 33)], 1.8, 0.5) + k.line([at(-5, 2.4), at(6, 2.4)], 0.7);
};

const clock = (k: Pen, x: number, y: number, s: number, time: string, ringing: boolean) =>
  k.line([[x - 11 * s, y + 13 * s], [x - 14 * s, y + 18 * s]], 1.8) + k.line([[x + 11 * s, y + 13 * s], [x + 14 * s, y + 18 * s]], 1.8) +
  k.blob([[x - 17 * s, y - 9 * s], [x - 14 * s, y - 17 * s], [x - 5 * s, y - 17 * s]], INK) + k.blob([[x + 17 * s, y - 9 * s], [x + 14 * s, y - 17 * s], [x + 5 * s, y - 17 * s]], INK) +
  k.oval(x, y, 17.5 * s, 16.5 * s) + k.oval(x, y, 14.5 * s, 13.5 * s, WHITE, 0.6) + digits(k, time, x, y, 8.4 * s) +
  (ringing ? [[-1, 0], [1, 0]].map(([d]) => [0, 1, 2].map((i) => k.arc(x + d * 19 * s, y - 13 * s, (4 + i * 3) * s, (4 + i * 3) * s, d > 0 ? -60 : 180, d > 0 ? 20 : 240, 0.7)).join("")).join("") : "");

const bed = (k: Pen, y: number, face: boolean) =>
  k.line([[4, y + 6], [4, y + 36]], 2.4) + k.line([[76, y + 14], [76, y + 36]], 2.4) +
  k.blob([[7, y + 20], [7, y + 11], [16, y + 8], [27, y + 11], [28, y + 20]]) +
  (face ? head(k, 19, y + 11, 7, "tidur") : "") +
  k.blob([[21, y + 32], [20, y + 18], [28, y + 11], [40, y + 7], [52, y + 11], [62, y + 9], [73, y + 17], [75, y + 32]]) +
  k.dots([[24, y + 20], [73, y + 20], [74, y + 32], [22, y + 32]], 4.6, 0.95) + k.curve([[30, y + 18], [38, y + 15], [46, y + 18]], 0.7) +
  k.line([[4, y + 32], [76, y + 32]], 1.6);

const balloon = (k: Pen, x: number, y: number, s: number, string: Dot[]) =>
  k.curve(string, 0.6) + k.shape([[x - 1.6 * s, y + 14.6 * s], [x + 1.6 * s, y + 14.6 * s], [x, y + 12 * s]], INK, 0.6) +
  k.blob([[x, y - 13 * s], [x + 9 * s, y - 8.6 * s], [x + 10.4 * s, y + 1 * s], [x + 4.5 * s, y + 10 * s], [x, y + 12.6 * s], [x - 4.5 * s, y + 10 * s], [x - 10.4 * s, y + 1 * s], [x - 9 * s, y - 8.6 * s]], INK) +
  k.arc(x - 1 * s, y - 2 * s, 6.4 * s, 7 * s, 195, 255, 1.4 * s, WHITE);

const mosquito = (k: Pen, x: number, y: number, s: number, color: string) =>
  k.curve([[x - 4 * s, y + 2 * s], [x, y], [x + 3 * s, y - 0.6 * s]], 1.5 * s, color) + k.line([[x + 3 * s, y - 0.6 * s], [x + 6.4 * s, y + 1.6 * s]], 0.5 * s, color) +
  k.curve([[x, y], [x - 4 * s, y - 5 * s], [x - 1 * s, y - 6 * s], [x + 0.6 * s, y]], 0.55 * s, color) +
  [-2, 0, 2].map((d) => k.line([[x + d * 0.5 * s, y + 0.5 * s], [x + d * 1.5 * s, y + 3 * s], [x + (d * 1.5 - 1) * s, y + 6 * s]], 0.45 * s, color)).join("");

const lift = (k: Pen, open: number, floor: string) => {
  const inside = 25 * open;
  return (
    k.hatch(k.area(0, 0, 80, 49.4), 4.4, 0.3) + k.box(14, 9, 52, 42, WHITE, 1.2) + k.box(30, 1.8, 20, 6, INK) + digits(k, floor, 40, 4.8, 3.6, WHITE) +
    k.box(15, 10, 50, 42, WHITE, 0.6) + k.hatch(k.area(40 - inside, 10, inside * 2 + 0.1, 40), 3, 0.35, -1) +
    k.box(15, 10, 25 - inside, 42) + k.box(40 + inside, 10, 25 - inside, 42) +
    k.box(70, 24, 5.6, 11) + k.oval(72.8, 27.4, 1.5, 1.5, INK, 0.4) + k.oval(72.8, 31.8, 1.5, 1.5, WHITE, 0.6)
  );
};

const cup = (k: Pen, x: number, y: number, s: number) =>
  k.arc(x + 13 * s, y + 8 * s, 6 * s, 6 * s, -100, 100, 2.2) +
  k.shape([[x - 13 * s, y], [x + 13 * s, y], [x + 10.5 * s, y + 20 * s], [x - 10.5 * s, y + 20 * s]]) + k.oval(x, y, 13 * s, 3.6 * s) + k.oval(x, y + 0.7, 10.8 * s, 2.4 * s, INK, 0.5) +
  k.hatch([[x + 5 * s, y + 5 * s], [x + 12.4 * s, y + 4 * s], [x + 10.4 * s, y + 19.6 * s], [x + 4 * s, y + 19.6 * s]], 1.8, 0.45);
const laptop = (k: Pen, x: number, y: number, pages: number) =>
  k.shape([[x - 18, y - 24], [x + 18, y - 24], [x + 18, y], [x - 18, y]], INK) + k.box(x - 15.5, y - 21.6, 31, 19, WHITE, 0.5) + k.shape([[x - 22, y], [x + 22, y], [x + 24, y + 4], [x - 24, y + 4]]) +
  Array.from({ length: pages }, (_, i) => k.line([[x - 12, y - 18 + i * 2.7], [x - 12 + 12 + ((i * 7) % 11), y - 18 + i * 2.7]], 0.75)).join("");

const umbrella = (k: Pen, x: number, y: number, s: number) =>
  k.shape([[x - 0.9 * s, y - 24 * s], [x + 0.9 * s, y - 24 * s], [x + 4.6 * s, y - 14 * s], [x + 3.4 * s, y + 12 * s], [x, y + 17 * s], [x - 3.4 * s, y + 12 * s], [x - 4.6 * s, y - 14 * s]], INK) +
  k.line([[x - 1.6 * s, y - 13 * s], [x - 0.8 * s, y + 12 * s]], 0.6, WHITE) + k.line([[x + 1.8 * s, y - 13 * s], [x + 0.9 * s, y + 12 * s]], 0.6, WHITE) + k.line([[x - 4.4 * s, y - 4 * s], [x + 4.2 * s, y - 5 * s]], 1.4, WHITE) +
  k.curve([[x, y - 24 * s], [x, y - 33 * s], [x + 3 * s, y - 37 * s], [x + 6.4 * s, y - 34 * s], [x + 6 * s, y - 31 * s]], 2 * s);

const shoe = (k: Pen, x: number, y: number, s: number, laced: boolean) => {
  const at = (dx: number, dy: number): Dot => [x + dx * s, y + dy * s];
  return (
    k.blob([at(-22, 0), at(-23, -18), at(-20, -27), at(-6, -27), at(-3, -19), at(7, -13), at(20, -10), at(25, -4), at(24, 1)], INK) +
    k.shape([at(-23, 0), at(25, 0), at(25, 4.4), at(-23, 4.4)]) + k.arc(x + 20 * s, y, 7 * s, 8 * s, 195, 290, 0.8, WHITE) +
    k.oval(...at(-12, -10), 5 * s, 5 * s, WHITE, 0.5) +
    Array.from({ length: laced ? 4 : 2 }, (_, i) => k.line([at(-4 + i * 4.3, -20.5 + i * 2.7), at(1 + i * 4, -11 + i * 1.6)], 1.7 * s, WHITE)).join("")
  );
};

const table = (k: Pen, y: number, edge = 84) =>
  k.shape([[-2, y], [edge, y], [edge, y + 4], [-2, y + 4]]) + (edge < 80 ? k.shape([[edge - 9, y + 4], [edge - 4, y + 4], [edge - 5, y + 60], [edge - 8, y + 60]]) : "") + k.hatch(k.area(-2, y + 4, edge - 10, 3), 1.6, 0.45);
const glass = (k: Pen, x: number, y: number, s: number, color = INK, paper = WHITE) =>
  k.shape([[x - 7 * s, y - 24 * s], [x + 7 * s, y - 24 * s], [x + 5.6 * s, y], [x - 5.6 * s, y]], paper) +
  k.hatch([[x - 6.4 * s, y - 15 * s], [x + 6.4 * s, y - 15 * s], [x + 5.4 * s, y - 0.8 * s], [x - 5.4 * s, y - 0.8 * s]], 2, 0.5, 1, color) + k.line([[x - 6.3 * s, y - 15 * s], [x + 6.3 * s, y - 15 * s]], 0.7, color);

const phone = (k: Pen, x: number, y: number, s: number, dark: boolean) =>
  k.shape([[x - 15 * s, y - 27 * s], [x - 14 * s, y - 29.2 * s], [x - 12 * s, y - 30 * s], [x + 12 * s, y - 30 * s], [x + 14 * s, y - 29.2 * s], [x + 15 * s, y - 27 * s], [x + 15 * s, y + 27 * s], [x + 14 * s, y + 29.2 * s], [x + 12 * s, y + 30 * s], [x - 12 * s, y + 30 * s], [x - 14 * s, y + 29.2 * s], [x - 15 * s, y + 27 * s]], WHITE, 1.2) +
  k.box(x - 12.6 * s, y - 24 * s, 25.2 * s, 48 * s, dark ? INK : WHITE, 0.8) + k.line([[x - 3 * s, y - 27 * s], [x + 3 * s, y - 27 * s]], 1.1);

/* Dua panel masing-masing setinggi 76,5; tiga panel masing-masing 49,3. */
const STORIES: Scene[][] = [
  // 1. Lampu merah terus
  [traffic("45", 0), traffic("90", 1), traffic("99", 2)],
  // 2. Es krim jatuh
  [
    (k) => k.dots(k.area(0, 0, 80, 30), 3.4, 0.7, -0.6) + torso(k, 28, 55, 34, 80) + head(k, 28, 38, 14, "senang", 0.6) + hand(k, 59, 58, 0.9) + cone(k, 58.5, 38, 1.05) + scoop(k, 58.5, 38, 1.05) + hand(k, 59, 58, 0.55),
    (k) => {
      const ground = k.line([[0, 52], [80, 52]], 0.9) + k.hatch(k.area(0, 53, 80, 24), 4.6, 0.35);
      const splat = k.blob([[14, 62], [22, 55], [31, 57], [38, 53], [49, 56], [58, 55], [66, 61], [60, 67], [48, 66], [38, 70], [26, 67]]) + scoop(k, 38, 60, 1.25);
      const ants = [[8, 71], [15, 73.4], [22.6, 73], [70, 70], [74, 66]].map(([x, y]) => [0, 1.7, 3.6].map((d, i) => k.oval(x + d, y, i === 2 ? 1.2 : 0.9, 0.85, INK, 0.2)).join("") + k.line([[x + 1.2, y - 1.6], [x + 1.8, y + 1.7]], 0.35) + k.line([[x + 2.6, y - 1.6], [x + 2.2, y + 1.7]], 0.35)).join("");
      return ground + `<g transform="rotate(38 50 30)">${cone(k, 50, 12, 1.15)}</g>` + [[34, 40, 34, 47], [40, 36, 40, 45], [46, 41, 46, 47]].map(([a, b, c, d]) => k.line([[a, b], [c, d]], 0.7)).join("") + splat + ants;
    },
  ],
  // 3. Satu persen
  [
    (k) => k.hatch(k.area(0, 0, 80, 77), 5.4, 0.3, -1) + phone(k, 40, 38, 1.12, false) + k.box(30.5, 18, 17, 9, WHITE, 1) + k.box(48, 20.6, 2, 3.8, INK, 0.4) + k.box(32, 19.6, 1.6, 5.8, INK, 0.2) + digits(k, "1", 34, 40, 13) + k.line([[43, 46], [51, 34]], 1.7) + k.oval(43.8, 36, 2.1, 2.1, WHITE, 1.4) + k.oval(50.4, 44.4, 2.1, 2.1, WHITE, 1.4) + [54, 57.5].map((y) => k.line([[31, y], [49, y]], 0.8)).join(""),
    (k) => {
      const light = pen(77, WHITE, INK);
      return k.hatch(k.area(0, 0, 80, 77), 5.4, 0.3, -1) + phone(k, 40, 38, 1.12, true) +
        // Pantulan muka di layar mati: hanya garis putih.
        light.arc(40, 40, 8.6, 9.6, 0, 360, 0.7, WHITE) + light.curve([[31, 40], [33, 30], [41, 28], [48, 32], [49.4, 41]], 0.7, WHITE) + light.line([[34.6, 38.4], [38, 40]], 0.8, WHITE) + light.line([[45.6, 38.4], [42.2, 40]], 0.8, WHITE) + light.arc(40, 48, 2.8, 1.8, 200, 340, 0.8, WHITE) + light.line([[29, 60], [33, 55], [47, 55], [51, 60]], 0.7, WHITE) + light.line([[29.5, 20], [35, 14.5]], 0.6, WHITE) + light.line([[29.5, 24.5], [40, 14.5]], 0.6, WHITE);
    },
  ],
  // 4. Kucing di atas buku
  [
    (k) => k.dots(k.area(0, 0, 80, 49), 3.8, 0.45) + openBook(k, 12),
    (k) => k.dots(k.area(0, 0, 80, 49), 3.8, 0.45) + openBook(k, 12) + `<g transform="translate(42 0) scale(-1 1)">${cat(k, 38, 38, 1)}</g>`,
    (k) => k.dots(k.area(0, 0, 80, 49), 3.8, 0.45) + openBook(k, 12) + cat(k, 38, 38, 1, true),
  ],
  // 5. Jemuran
  [
    (k) => k.oval(66, 11, 6, 6, WHITE, 0.9) + Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return k.line([[66 + Math.cos(a) * 8, 11 + Math.sin(a) * 8], [66 + Math.cos(a) * 11, 11 + Math.sin(a) * 11]], 0.8); }).join("") + cloud(k, 20, 9, 0.6) + laundry(k, 0) + k.line([[0, 66], [80, 66]], 0.8) + Array.from({ length: 22 }, (_, i) => k.line([[3 + i * 3.6, 66], [2 + i * 3.6 + k.roll() * 3, 62.6]], 0.6)).join(""),
    (k) => k.hatch(k.area(0, 0, 80, 77), 3.4, 0.35) + cloud(k, 20, 9, 1.1, INK) + cloud(k, 58, 7, 1.3, INK) + laundry(k, 1.4) + rain(k, 80, 76, 95) + k.line([[0, 66], [80, 66]], 0.8) + [[20, 70], [46, 72], [66, 69]].map(([x, y]) => k.oval(x, y, 8, 1.8, WHITE, 0.7)).join(""),
  ],
  // 6. Kaus kaki sebelah
  [
    (k) => k.line([[0, 9], [80, 9]], 0.8) + [16, 49].map((x) => k.line([[x - 2, 5], [x - 2, 15]], 2)).join("") + sock(k, 15, 15, 1.5) + sock(k, 48, 15, 1.5),
    (k) => {
      const mouth = k.oval(40, 38, 27, 27, WHITE, 1.4) + k.oval(40, 38, 21, 21, INK, 1) + k.arc(40, 38, 24, 24, 0, 360, 0.5);
      return k.box(5, 3, 70, 80, WHITE, 1.1) + [14, 21].map((x) => k.oval(x, 8, 2, 2, WHITE, 0.8)).join("") + k.box(50, 5.6, 19, 4.6, INK, 0.4) + mouth + k.arc(40, 38, 15, 15, 20, 100, 0.8, WHITE) + sock(k, 33, 44, 0.95) + k.dots(k.area(6, 67, 68, 12), 3.2, 0.5);
    },
  ],
  // 7. Alarm
  [
    (k) => k.hatch(k.area(0, 0, 80, 50), 3.2, 0.4) + k.box(0, 41, 80, 12, WHITE, 0.9) + clock(k, 40, 23, 1, "05:30", true),
    (k) => k.hatch(k.area(0, 0, 80, 24), 4.6, 0.32) + bed(k, 12, true),
    (k) => k.box(0, 41, 80, 12, WHITE, 0.9) + clock(k, 40, 23, 1, "09:47", false) + Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return k.line([[40 + Math.cos(a) * 25, 21 + Math.sin(a) * 23], [40 + Math.cos(a) * 34, 21 + Math.sin(a) * 31]], 0.8); }).join(""),
  ],
  // 8. Balon
  [
    (k) => cloud(k, 62, 14, 0.8) + torso(k, 27, 58, 32, 80) + head(k, 27, 42, 13, "senang", 0.5) + balloon(k, 56, 24, 1.15, [[56, 40], [58, 48], [55, 56], [57, 64]]) + hand(k, 56, 64, 0.62),
    (k) => k.dots([[0, 0], [80, 0], [80, 77], [0, 77]], 4, 0.3, 0.6) + cloud(k, 24, 40, 1.2) + cloud(k, 62, 56, 0.9) + balloon(k, 55, 16, 0.5, [[55, 23], [56.6, 28], [54.4, 33], [56, 38]]) + k.shape([[0, 77], [0, 68], [10, 68], [10, 62], [19, 62], [19, 70], [33, 70], [33, 65], [40, 60], [47, 65], [47, 77]], INK) + k.oval(63, 71, 3, 3.2, INK) + k.blob([[58, 78], [59, 74.4], [67, 74.4], [68, 78]], INK) + k.line([[66, 75], [70, 66.5]], 1.4),
  ],
  // 9. Nyamuk
  [
    (k) => k.box(-1, -1, 82, 51, INK, 0) + mosquito(k, 40, 20, 1.5, WHITE) + k.curve([[4, 14], [12, 22], [20, 12], [25, 20], [30, 21]], 0.6, WHITE) + [0, 1].map((i) => k.oval(24 + i * 9, 38, 3, 3.6, WHITE, 0) + k.oval(24.8 + i * 9, 37, 1, 1.2, INK, 0)).join(""),
    (k) => k.line([[40, 0], [40, 8]], 1) + k.shape([[34, 12], [46, 12], [43, 7], [37, 7]], INK) + k.oval(40, 14.6, 3, 3) + [200, 235, 305, 340].map((d) => { const a = ((d + 180) * Math.PI) / 180; return k.line([[40 + Math.cos(a) * 6, 15 + Math.sin(a) * 6], [40 + Math.cos(a) * 11, 15 + Math.sin(a) * 11]], 0.8); }).join("") + torso(k, 24, 42, 26, 52) + head(k, 24, 31, 10.5, "kesal", 0.5) + k.box(60, 27, 16, 25, WHITE, 0.9) + k.line([[60, 34], [76, 34]], 0.7) + k.oval(68, 31, 0.9, 0.9, INK),
    (k) => k.box(-1, -1, 82, 51, INK, 0) + mosquito(k, 23, 17, 1.1, WHITE) + mosquito(k, 47, 13, 1.7, WHITE) + mosquito(k, 63, 29, 1, WHITE) + [0, 1].map((i) => k.oval(24 + i * 9, 38, 3, 3.6, WHITE, 0) + k.line([[21 + i * 9, 36.4], [27 + i * 9, 36.4]], 2.2, INK) + k.oval(24 + i * 9, 38.6, 1, 1.1, INK, 0)).join(""),
  ],
  // 10. Lift berhenti di semua lantai
  [
    (k) => lift(k, 0.05, "2"),
    (k) => lift(k, 0.8, "3") + torso(k, 34, 38, 20, 52) + head(k, 34, 30, 8, "biasa", 0.6),
    (k) => lift(k, 0.8, "4") + torso(k, 34, 38, 20, 52) + head(k, 34, 30, 8, "kesal", 0.6),
  ],
  // 11. Teh dingin
  [
    (k) => k.dots(k.area(0, 0, 80, 52), 4, 0.42) + table(k, 58) + laptop(k, 28, 54, 3) + cup(k, 61, 40, 0.86) + steam(k, 61, 34, 0.95),
    (k) => k.hatch(k.area(0, 0, 80, 58), 3.4, 0.38) + table(k, 58) + laptop(k, 28, 54, 7) + cup(k, 61, 40, 0.86) + k.oval(59, 40.4, 1.4, 0.8, WHITE, 0.4) + k.curve([[52, 40], [50, 35], [53, 32]], 0.4) + k.oval(54, 30.6, 1.3, 1, INK, 0.2) + k.line([[53, 29.4], [51.4, 27.4]], 0.6) + k.line([[54.8, 29.4], [56.4, 27.6]], 0.6),
  ],
  // 12. Payung ketinggalan
  [
    (k) => k.box(6, 6, 68, 24, WHITE, 1.2) + k.line([[40, 6], [40, 30]], 1) + k.inside("M7 7H39V29H7ZM41 7H73V29H41Z", rain(k, 80, 32, 34)) + [15, 46].map((x) => k.blob([[x - 11, 80], [x - 11.5, 42], [x - 8, 37], [x + 8, 37], [x + 11.5, 42], [x + 11, 80]]) + k.hatch([[x - 9, 46], [x + 9, 46], [x + 9, 77], [x - 9, 77]], 2.6, 0.45)).join("") + k.line([[2, 33.4], [78, 33.4]], 1.6) + umbrella(k, 67, 66, 0.86),
    (k) => k.hatch(k.area(0, 0, 80, 60), 5, 0.3) + k.shape([[46, 12], [84, 12], [84, 60], [46, 60]]) + k.box(50, 18, 30, 16, WHITE, 0.9) + k.shape([[51, 26], [84, 26], [84, 33], [51, 33]], INK, 0.3) + k.oval(58, 60, 6, 6, INK) + k.oval(58, 60, 2.2, 2.2, WHITE) + k.line([[46, 42], [84, 42]], 1.6) + rain(k, 80, 76, 110) + torso(k, 22, 54, 26, 80) + head(k, 22, 41, 11.5, "kaget", 0.7) + k.oval(24, 75, 20, 2, WHITE, 0.6),
  ],
  // 13. Gelas di tepi meja
  [
    (k) => k.dots(k.area(0, 0, 80, 30), 3.4, 0.6, -0.45) + table(k, 50, 56) + glass(k, 50.6, 50, 1.25) + k.arc(61, 45, 3, 5, -60, 60, 0.6) + k.arc(64, 45, 4, 7, -60, 60, 0.6),
    (k) => table(k, 14, 56) + k.line([[0, 62], [80, 62]], 0.9) + k.blob([[36, 67], [44, 63.6], [58, 65], [70, 63.4], [77, 67.4], [66, 71], [50, 70]], WHITE, 0.8) + k.hatch([[40, 66], [72, 65], [70, 70], [46, 70]], 2, 0.4) + k.shape([[48, 66], [49, 55], [53, 59], [56, 53], [60, 58], [61, 66]]) + [[38, 58, 3], [68, 57, 3.6], [73, 63, 2.6], [31, 65, 2.4], [64, 47, 2.4]].map(([x, y, s]) => k.shape([[x, y - s], [x + s, y + s * 0.5], [x - s * 0.7, y + s * 0.8]])).join("") + [[44, 50, 41, 42], [54, 48, 54, 38], [64, 51, 68, 42]].map(([a, b, c, d]) => k.line([[a, b], [c, d]], 0.9)).join(""),
  ],
  // 14. Tali sepatu putus
  [
    (k) => k.line([[0, 62], [80, 62]], 0.9) + k.shape([[17, -2], [33, -2], [33, 32], [17, 32]]) + k.hatch(k.area(17, 0, 16, 31), 2.2, 0.45) + shoe(k, 38, 57, 1.05, true) + k.curve([[36, 36], [44, 27], [52, 30], [42, 37], [37, 36]], 1.3) + k.curve([[36, 36], [30, 27], [40, 24], [41, 33]], 1.3),
    (k) => k.line([[0, 66], [80, 66]], 0.9) + k.shape([[13, -2], [27, -2], [27, 40], [13, 40]]) + k.hatch(k.area(13, 0, 14, 39), 2.2, 0.45) + shoe(k, 32, 61.5, 0.95, false) + k.curve([[33, 45], [40, 40], [38, 34], [44, 31]], 1.3) + `<g transform="rotate(-150 62 20)">${hand(k, 62, 20, 0.8)}</g>` + k.curve([[58, 25], [52, 30], [56, 36], [51, 40]], 1.3) + [[45, 24, 42, 18], [50, 21, 50, 14]].map(([a, b, c, d]) => k.line([[a, b], [c, d]], 0.9)).join(""),
  ],
  // 15. Lampu dimatikan
  [
    (k) => k.shape([[8, 6], [40, 6], [40, 80], [8, 80]], WHITE, 1.2) + k.dots(k.area(41, 0, 40, 77), 3.6, 0.5) + k.box(54, 32, 12, 17, WHITE, 1) + k.box(57.4, 36, 5.2, 9, WHITE, 0.8) + k.box(57.4, 36, 5.2, 4.4, INK, 0.4) + k.line([[14, 20], [34, 20]], 0.7) + k.oval(35.6, 46, 1.6, 1.6, INK) + k.shape([[84, 50], [70, 45], [66, 41.6], [64, 41.4], [64, 44], [68, 48], [68, 53], [84, 62]]) + k.shape([[8, 74], [40, 74], [40, 79], [8, 79]], WHITE, 0.6) + k.hatch(k.area(10, 26, 28, 44), 6, 0.3),
    (k) => k.box(-1, -1, 82, 79, INK, 0) + [0, 1].map((i) => k.oval(33 + i * 14, 54, 4.6, 5.6, WHITE, 0) + k.oval(33 + i * 14, 54, 1.3, 1.6, INK, 0)).join("") + k.path("M10 66H70", "none", 0.01, WHITE),
  ],
];

const PANEL = { x: 10, w: 80, top: 14, bottom: 172, gap: 5 };

STORIES.forEach((panels, i) => {
  const tall = (PANEL.bottom - PANEL.top - PANEL.gap * (panels.length - 1)) / panels.length;
  const body = panels
    .map((scene, p) => {
      const k = pen(i * 10 + p + 1);
      const y = PANEL.top + p * (tall + PANEL.gap);
      const frame = k.box(0, 0, PANEL.w, tall, "none", 1.3);
      return `<g transform="translate(${PANEL.x} ${n(y)})">${k.inside(`M0 0H${PANEL.w}V${n(tall)}H0Z`, scene(k))}${frame}</g>`;
    })
    .join("");
  save(`komik-${i + 1}`, body);
});

// Sampul: gelas di ujung meja, digambar dengan warna kertas di atas sampul berwarna.
const cream = pen(404, "#f6f1e4", "none");
save(
  "komik-sampul",
  cream.line([[-3, 128], [66, 128]], 1.5) + cream.line([[66, 128], [66, 134], [-3, 134]], 1.5) + cream.line([[52, 134], [54, 190]], 1.5) + cream.line([[59, 134], [59, 190]], 1.5) + cream.hatch(cream.area(-3, 135, 54, 5), 2, 0.6, 1, "#f6f1e4") +
    `<g transform="rotate(9 66 128)">` + cream.shape([[49, 76], [79, 76], [76, 127], [53, 127]], "none", 1.5) + cream.line([[50.4, 93], [78, 93]], 1.1) + cream.hatch([[50.6, 93], [77.8, 93], [75.8, 126], [53.2, 126]], 3.4, 0.8, 1, "#f6f1e4") + "</g>" +
    [[85, 88, 5, 9], [90, 88, 6, 13]].map(([x, y, rx, ry]) => cream.arc(x, y, rx, ry, -60, 60, 1.1)).join("") +
    [[84, 150, 84, 162], [90, 146, 90, 154], [78, 152, 78, 158]].map(([a, b, c, d]) => cream.line([[a, b], [c, d]], 1)).join("")
);

function save(name: string, body: string) {
  writeFileSync(`public/art/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 6}" height="${H * 6}">${body}</svg>\n`);
}
