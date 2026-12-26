import type { CatalogPage } from "@/types/zine";
import { catalogPageSource } from "./catalog";
import { context2d, createCanvas } from "./images";
import { NO_BLEED } from "./page";

/**
 * Sampul kecil untuk rak. Ilustrasinya vektor yang berat digambar, jadi tiap
 * sampul digambar sekali saat browser senggang, lalu disalin setiap kali
 * bukunya berpindah bilik.
 */
const WIDTH = 380;
const LIMIT = 80;

type Show = (thumb: HTMLCanvasElement) => void;

interface Order {
  page: CatalogPage;
  aspect: number;
  /** Penerima gambar; `true` bila sampulnya sedang menghadap depan. */
  takers: Map<Show, boolean>;
}

const ready = new Map<CatalogPage, HTMLCanvasElement>();
const orders = new Map<CatalogPage, Order>();
let busy = false;

const idle = (timeout: number) =>
  new Promise<void>((resolve) => {
    if ("requestIdleCallback" in window) requestIdleCallback(() => resolve(), { timeout });
    else setTimeout(resolve, 16);
  });

const facing = (order: Order) => [...order.takers.values()].some(Boolean);

/** Sampul yang sedang terlihat didahulukan dari yang baru tampak punggungnya. */
function nextOrder(): Order | undefined {
  const waiting = [...orders.values()];
  return waiting.find(facing) ?? waiting[0];
}

async function draw(order: Order) {
  const source = catalogPageSource(order.page);
  await source.prepare();
  await idle(facing(order) ? 120 : 400);
  const canvas = createCanvas(WIDTH, Math.round(WIDTH / order.aspect));
  source.draw(context2d(canvas), canvas.width, canvas.height, NO_BLEED);
  ready.set(order.page, canvas);
  const [oldest] = ready.keys();
  if (ready.size > LIMIT) ready.delete(oldest);
  return canvas;
}

/** Satu per satu, supaya geraknya tidak tersendat. */
async function work() {
  if (busy) return;
  busy = true;
  await Promise.resolve();
  for (let order = nextOrder(); order; order = nextOrder()) {
    // Gambar yang gagal dimuat dibiarkan polos sewarna kertas sampulnya.
    const thumb = await draw(order).catch(() => null);
    // Pesanannya bisa sudah dibatalkan lalu dipesan lagi selama digambar.
    const takers = orders.get(order.page)?.takers;
    orders.delete(order.page);
    if (thumb) takers?.forEach((_, show) => show(thumb));
  }
  busy = false;
}

/** Memesan sampul. Mengembalikan pembatalnya, untuk bilik yang sudah terlewat. */
export function orderThumb(page: CatalogPage, aspect: number, urgent: boolean, show: Show): () => void {
  const done = ready.get(page);
  if (done) {
    show(done);
    return () => undefined;
  }
  const order = orders.get(page) ?? { page, aspect, takers: new Map() };
  order.takers.set(show, urgent);
  orders.set(page, order);
  void work();
  return () => {
    order.takers.delete(show);
    if (!order.takers.size && orders.get(page) === order) orders.delete(page);
  };
}
