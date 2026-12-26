/**
 * Komik Saku: buku ramping 10 × 18,5 cm. Isinya lembar yang dilipat dua satu
 * per satu lalu DITUMPUK, bukan disarangkan seperti booklet staples. Punggung
 * tumpukannya dilem ke sampul yang punya punggung datar.
 *
 * Karena tiap lipatan hanya memuat empat halaman berurutan, urutannya gampang
 * diperiksa, tidak ada halaman dalam yang menonjol, dan bukunya terbuka rata.
 *
 *   halaman proyek   1 sampul depan, 2 baliknya
 *                    3 sampai N+2 isi (N kelipatan 4)
 *                    N+3 balik sampul belakang, N+4 sampul belakang
 */
export const POCKET_PAGE_MM = { w: 100, h: 185 };
export const POCKET_ASPECT = POCKET_PAGE_MM.w / POCKET_PAGE_MM.h;
export const POCKET_MARGIN_MM = 8;
export const POCKET_BLEED_MM = 3;
/** Jarak tusukan di lipatan: lewat lubang inilah lemnya masuk. */
export const PIERCE_MM = 5;

/** Jumlah halaman termasuk empat halaman sampul. */
export const POCKET_PAGE_COUNTS = [20, 28, 36, 44, 52];

export const isPocketTotal = (total: number) => total >= 8 && total % 4 === 0;
/** Banyaknya lembar isi yang dilipat. */
export const foldCount = (total: number) => (total - 4) / 4;

/** Halaman proyek di lipatan ke-k (mulai 0), menurut urutan baca. */
export function foldPages(k: number): [number, number, number, number] {
  const first = 3 + k * 4;
  return [first, first + 1, first + 2, first + 3];
}

/**
 * Tebal punggung: satu lembar terlipat 80 sampai 90 gsm sekitar 0,3 mm.
 * Dibulatkan ke setengah milimeter supaya bisa digores dengan penggaris.
 */
export const spineMm = (total: number) => Math.max(1, Math.round(foldCount(total) * 0.3 * 2) / 2);

export function pocketLayout(paperW: number, paperH: number) {
  const gap = POCKET_BLEED_MM * 2;
  /** Lembar terlipat yang muat berdampingan: satu di A4, dua di A3 dan A3+. */
  const across = paperW >= POCKET_PAGE_MM.w * 4 ? 2 : 1;
  const w = Math.min(POCKET_PAGE_MM.w, (paperW - POCKET_MARGIN_MM * 2 - gap * (across - 1)) / (across * 2));
  const h = w / POCKET_ASPECT;
  const w2 = w * 2 * across + gap * (across - 1);
  const x = (paperW - w2) / 2;
  return { w, h, across, x, y: (paperH - h) / 2, w2, h2: h, cols: Array.from({ length: across }, (_, i) => x + i * (w * 2 + gap)) };
}

export function pocketLabel(index: number, total: number): string {
  if (index === 0) return "Sampul depan";
  if (index === 1) return "Balik sampul depan";
  if (index === total - 2) return "Balik sampul belakang";
  if (index === total - 1) return "Sampul belakang";
  return `Isi ${index - 1}`;
}

/** Menambah atau membuang isi per lembar; keempat halaman sampulnya tetap. */
export function resizePocketPages<T>(pages: T[], total: number, blank: () => T): T[] {
  const inner = pages.slice(2, -2);
  while (inner.length < total - 4) inner.push(blank());
  return [...pages.slice(0, 2), ...inner.slice(0, total - 4), ...pages.slice(-2)];
}
