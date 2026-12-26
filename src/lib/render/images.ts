import type { ElementFilter } from "@/types/zine";

const loaded = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement>>();

export function getImage(src: string): HTMLImageElement | null {
  return loaded.get(src) ?? null;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  const done = loaded.get(src);
  if (done) return Promise.resolve(done);
  const waiting = pending.get(src);
  if (waiting) return waiting;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      loaded.set(src, img);
      pending.delete(src);
      resolve(img);
    };
    img.onerror = () => {
      pending.delete(src);
      reject(new Error("Gambar tidak bisa dibuka."));
    };
    img.src = src;
  });
  pending.set(src, promise);
  return promise;
}

/** Gagal memuat satu gambar tidak boleh menggagalkan seluruh halaman. */
export async function loadImages(sources: string[]): Promise<void> {
  await Promise.allSettled([...new Set(sources)].map(loadImage));
}

export function createCanvas(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return canvas;
}

export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser ini tidak bisa membuka kanvas gambar.");
  return ctx;
}

const filterCache = new Map<string, HTMLCanvasElement>();
const FILTER_CACHE_LIMIT = 36;

/** Potongan gambar gaya object-fit: cover, sudah difilter, siap ditempel. */
export function filteredImage(
  src: string,
  img: HTMLImageElement,
  filter: ElementFilter,
  w: number,
  h: number,
  pageW: number
): HTMLCanvasElement {
  const width = Math.max(1, Math.round(w));
  const height = Math.max(1, Math.round(h));
  const key = `${filter}|${width}x${height}|${Math.round(pageW)}|${src.length}|${src.slice(-96)}|${src.slice(0, 64)}`;
  const hit = filterCache.get(key);
  if (hit) {
    filterCache.delete(key);
    filterCache.set(key, hit);
    return hit;
  }

  const canvas = createCanvas(width, height);
  const ctx = context2d(canvas);
  const iw = img.naturalWidth || 300;
  const ih = img.naturalHeight || 424;
  const scale = Math.max(width / iw, height / ih);
  ctx.drawImage(
    img,
    (width - iw * scale) / 2,
    (height - ih * scale) / 2,
    iw * scale,
    ih * scale
  );
  if (filter !== "none") applyFilter(ctx, width, height, filter, pageW);

  filterCache.set(key, canvas);
  if (filterCache.size > FILTER_CACHE_LIMIT) {
    const oldest = filterCache.keys().next().value;
    if (oldest) filterCache.delete(oldest);
  }
  return canvas;
}

const luminance = (d: Uint8ClampedArray, i: number) =>
  (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;

function applyFilter(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  filter: ElementFilter,
  pageW: number
) {
  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;

  if (filter === "halftone") {
    drawHalftone(ctx, d, w, h, Math.max(2.4, pageW / 92));
    return;
  }

  for (let i = 0; i < d.length; i += 4) {
    if (filter === "monochrome") {
      const v = contrast(luminance(d, i), 1.3) * 255;
      d[i] = d[i + 1] = d[i + 2] = v;
    } else if (filter === "warm-paper") {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      const l = luminance(d, i) * 255;
      d[i] = r * 0.62 + l * 0.38 + 14;
      d[i + 1] = g * 0.62 + l * 0.36 + 5;
      d[i + 2] = b * 0.56 + l * 0.28;
    } else if (filter === "risograph") {
      // Gelap jadi biru, nada tengah jadi merah muda, dengan butiran tinta.
      const px = (i / 4) % w;
      const py = Math.floor(i / 4 / w);
      const grain = (hash(px, py) - 0.5) * 0.3;
      const l = contrast(luminance(d, i), 1.25);
      const blue = l + grain < 0.42 ? 0.94 : 0;
      const pink = Math.min(1, Math.max(0, (0.86 - l) * 1.35 + grain * 0.6));
      const [r, g, b] = mixInks(pink, blue);
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }
  }
  ctx.putImageData(image, 0, 0);
}

const contrast = (v: number, k: number) =>
  Math.min(1, Math.max(0, (v - 0.5) * k + 0.5));

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function drawHalftone(
  ctx: CanvasRenderingContext2D,
  d: Uint8ClampedArray,
  w: number,
  h: number,
  cell: number
) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#161513";
  ctx.beginPath();
  const angle = Math.PI / 4;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const reach = Math.ceil((w + h) / cell);
  for (let a = -reach; a <= reach; a++) {
    for (let b = -reach; b <= reach; b++) {
      const x = w / 2 + (a * cos - b * sin) * cell;
      const y = h / 2 + (a * sin + b * cos) * cell;
      if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
      const sx = Math.min(w - 1, Math.max(0, Math.round(x)));
      const sy = Math.min(h - 1, Math.max(0, Math.round(y)));
      const i = (sy * w + sx) * 4;
      const dark = 1 - contrast(luminance(d, i), 1.35);
      const r = Math.sqrt(dark) * cell * 0.72;
      if (r < cell * 0.08) continue;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

/** Tinta riso: Fluorescent Pink (255,72,176) dan Blue (0,120,191). */
function mixInks(pink: number, blue: number): [number, number, number] {
  return [
    255 * (1 - blue),
    255 * (1 - 0.72 * pink) * (1 - 0.53 * blue),
    255 * (1 - 0.31 * pink) * (1 - 0.25 * blue),
  ];
}

export type ColorPass = "full-color" | "bw" | "riso" | "plate-pink" | "plate-blue";

/** Mengubah satu halaman jadi sesuai mesin cetaknya. */
export function applyColorPass(canvas: HTMLCanvasElement, pass: ColorPass) {
  if (pass === "full-color") return;
  const ctx = context2d(canvas);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    if (pass === "bw") {
      d[i] = d[i + 1] = d[i + 2] = luminance(d, i) * 255;
      continue;
    }
    const blue = 1 - d[i] / 255;
    const pink = Math.min(
      1,
      Math.max(0, (1 - d[i + 1] / 255 - 0.53 * blue) / 0.72)
    );
    if (pass === "riso") {
      const [r, g, b] = mixInks(pink, blue);
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    } else {
      const ink = pass === "plate-pink" ? pink : blue;
      d[i] = d[i + 1] = d[i + 2] = 255 * (1 - ink);
    }
  }
  ctx.putImageData(image, 0, 0);
}
