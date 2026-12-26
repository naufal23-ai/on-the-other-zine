/**
 * Geometri Lipat Miura-Ori 3 pita: satu lembar terbuka yang ditutup menjadi
 * persegi panjang W × h (sepertiga tinggi lembar).
 *
 * Satuan: h = 1, y ke bawah, (0,0) kiri-atas, (W, 3h) kanan-bawah.
 * Lebar lembar W = √3 pada proporsi video (W/h ≈ 1,732).
 *
 * Dua simpul interior P1 dan P2 adalah simpul Miura derajat-4 yang kaku:
 * - P1 di (x1, h): lipatan mendatar kiri (lembah), kanan (gunung), dan dua
 *   diagonal ke TR dan R2 (lembah).
 * - P2 di (x2, 2h): lipatan mendatar kiri-kanan (lembah di kiri, gunung di
 *   kanan), dan diagonal ke L1 dan BL (gunung).
 *
 * Kawasaki (sudut sektor berselang-seling berjumlah 180°) dan Maekawa
 * (|gunung − lembah| = 2) diuji di tests/miura.test.ts.
 */
import type { Pt } from "./twist.ts";

export type Fold = "lembah" | "gunung";

export interface MiuraCrease {
  from: Pt;
  to: Pt;
  crease: Fold;
}

export interface MiuraGeometry {
  /** Lebar lembar dalam satuan h. */
  w: number;
  /** Tinggi sepertiga lembar (= 1 satuan h). */
  h: number;
  /** x koordinat P1 (di y = h). */
  x1: number;
  /** x koordinat P2 (di y = 2h). */
  x2: number;
  /** Titik simpul interior dan tepi, sudah sesuai lembar. */
  points: { TL: Pt; TR: Pt; L1: Pt; P1: Pt; R1: Pt; L2: Pt; P2: Pt; R2: Pt; BL: Pt; BR: Pt };
  creases: MiuraCrease[];
}

/**
 * Bangun geometri untuk lebar lembar `w` (dengan h = 1).
 * Syarat penutupan tepat di persegi W × h:
 *   x2 = (W² − h²) / (2W),  x1 = W − x2 = (W² + h²) / (2W).
 */
export function miuraGeometry(w: number = Math.sqrt(3)): MiuraGeometry {
  if (!(w > 1)) throw new RangeError("Lebar lembar Miura harus lebih besar dari h.");
  const h = 1;
  const x2 = (w * w - h * h) / (2 * w);
  const x1 = w - x2;
  const points = {
    TL: [0, 0] as Pt,
    TR: [w, 0] as Pt,
    L1: [0, h] as Pt,
    P1: [x1, h] as Pt,
    R1: [w, h] as Pt,
    L2: [0, 2 * h] as Pt,
    P2: [x2, 2 * h] as Pt,
    R2: [w, 2 * h] as Pt,
    BL: [0, 3 * h] as Pt,
    BR: [w, 3 * h] as Pt,
  };
  const p = points;
  const creases: MiuraCrease[] = [
    // Garis mendatar y = h: kiri lembah, kanan gunung.
    { from: p.L1, to: p.P1, crease: "lembah" },
    { from: p.P1, to: p.R1, crease: "gunung" },
    // Garis mendatar y = 2h: kiri lembah, kanan gunung.
    { from: p.L2, to: p.P2, crease: "lembah" },
    { from: p.P2, to: p.R2, crease: "gunung" },
    // Diagonal dari P1.
    { from: p.P1, to: p.TR, crease: "lembah" },
    { from: p.P1, to: p.R2, crease: "lembah" },
    // Diagonal dari P2.
    { from: p.L1, to: p.P2, crease: "gunung" },
    { from: p.P2, to: p.BL, crease: "gunung" },
  ];
  return { w, h, x1, x2, points, creases };
}

/** Sudut (derajat) setiap lipatan di sekitar titik `at`, diurutkan CCW. */
export function creaseAngles(at: Pt, creases: MiuraCrease[]): Array<{ angle: number; crease: Fold }> {
  const out: Array<{ angle: number; crease: Fold }> = [];
  for (const c of creases) {
    const other = (c.from[0] === at[0] && c.from[1] === at[1]) ? c.to : (c.to[0] === at[0] && c.to[1] === at[1]) ? c.from : null;
    if (!other) continue;
    const a = (Math.atan2(other[1] - at[1], other[0] - at[0]) * 180) / Math.PI;
    out.push({ angle: (a + 360) % 360, crease: c.crease });
  }
  return out.sort((x, y) => x.angle - y.angle);
}

/**
 * Sudut lipat horizontal θH dari sudut diagonal θD, untuk simpul Miura
 * dengan sudut sektor γ antara diagonal dan garis mendatar:
 *   tan(θH / 2) = cos(γ) · tan(θD / 2)
 * Sudut dalam radian. Diverifikasi tertutup pada rotasi 3D di tes.
 */
export function horizontalFromDiagonal(thetaD: number, gamma: number): number {
  return 2 * Math.atan(Math.cos(gamma) * Math.tan(thetaD / 2));
}
