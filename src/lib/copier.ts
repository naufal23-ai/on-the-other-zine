/** Naskah animasi mesin fotokopi. Semua dihitung dari `t`, jadi bisa digeser maju-mundur. */

export const COPY = {
  loaded: 0.11,
  lidDown: 0.17,
  scanFrom: 0.17,
  scanTo: 0.38,
  printFrom: 0.4,
  printed: 0.5,
  front: 0.62,
} as const;

/** `at` titik di penggaris, `from` saat tahapnya mulai terlihat di layar. */
export const COPIER_STAGES = [
  { at: 0, from: 0, label: "Taruh" },
  { at: 0.27, from: COPY.scanFrom, label: "Pindai" },
  { at: 0.5, from: COPY.printFrom, label: "Keluar" },
  { at: 0.74, from: COPY.front, label: "Lipat" },
  { at: 1, from: 0.98, label: "Jadi zine" },
];

const span = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const smooth = (x: number) => x * x * (3 - 2 * x);

const LID_OPEN = 1.02;
const LID_SCAN = 0.2;

export interface CopierState {
  status: "SIAP" | "PINDAI" | "CETAK" | "SELESAI";
  paper: "loading" | "hidden" | "printing" | "front";
  /** Kemajuan gerak kertas di tahap ini, 0 sampai 1. */
  move: number;
  /** Sudut buka tutup, radian. */
  lid: number;
  /** Letak lampu di kaca, 0 kiri sampai 1 kanan. */
  scan: number;
  light: number;
  scanning: boolean;
  printing: boolean;
  /** Seberapa jauh mesin mundur ke latar. */
  recede: number;
  /** Kemajuan lipatan yang diteruskan ke model lipat. */
  fold: number;
  /** Kemajuan keluarnya salinan ke-i. */
  copies: (i: number) => number;
}

export function copierAt(t: number): CopierState {
  const closing = smooth(span(t, COPY.loaded - 0.03, COPY.lidDown));
  const shut = smooth(span(t, COPY.scanTo, COPY.printFrom + 0.02));
  const scanning = t > COPY.scanFrom && t < COPY.scanTo;
  const printing = t > COPY.printFrom && t < 0.95;
  const paper =
    t < COPY.scanTo ? "loading" : t < COPY.printFrom ? "hidden" : t < COPY.printed ? "printing" : "front";
  return {
    status: t < COPY.scanFrom ? "SIAP" : t < COPY.scanTo ? "PINDAI" : t < 0.95 ? "CETAK" : "SELESAI",
    paper,
    move:
      paper === "loading"
        ? smooth(span(t, 0.015, COPY.loaded))
        : paper === "printing"
          ? span(t, COPY.printFrom, COPY.printed)
          : smooth(span(t, COPY.printed + 0.01, COPY.front)),
    lid: LID_OPEN + (LID_SCAN - LID_OPEN) * closing - LID_SCAN * shut,
    scan: span(t, COPY.scanFrom + 0.01, COPY.scanTo - 0.02),
    light: Math.min(span(t, COPY.scanFrom - 0.01, COPY.scanFrom + 0.015), 1 - span(t, COPY.scanTo - 0.02, COPY.scanTo)),
    scanning,
    printing,
    recede: smooth(span(t, COPY.printed + 0.02, COPY.front + 0.06)),
    fold: span(t, COPY.front, 1),
    copies: (i) => smooth(span(t, 0.56 + i * 0.075, 0.63 + i * 0.075)),
  };
}
