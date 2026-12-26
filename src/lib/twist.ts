/**
 * Lipat Kincir: satu lembar persegi yang dilipat memuntir (square twist 4×4).
 *
 * Semua koordinat di sini dalam satuan grid: lembar = 4 × 4, titik nol di
 * kiri atas sisi depan, y ke bawah. Sisi depan lembar adalah "bentang dalam"
 * yang terlihat saat zine dibuka penuh.
 *
 * Hasil lipatannya (seperempat luas lembar, 2 × 2):
 * - Wajik tengah diam, empat trapesium terlipat lembah ke atasnya, lalu empat
 *   strip 2 × 1 menyelip seperti baling-baling kincir.
 * - Dari depan tampak 4 segitiga strip (sisi depan kertas) dan 4 segitiga
 *   trapesium (sisi belakang kertas) yang membentuk wajik.
 * - Dari belakang tampak wajik tengah dan 4 ujung sudut lembar (sisi belakang).
 *
 * Tabel potongan di bawah diturunkan dari pantulan di tiap garis lipat dan
 * diuji ulang secara independen di tests/kincir.test.ts.
 */

export type Pt = [number, number];
export type Crease = "lembah" | "gunung";
export type Rotation = 0 | 90 | 180 | 270;

/** 12 garis lipat. Lembah menekuk ke arah yang melihat sisi depan. */
export const TWIST_CREASES: Array<{ from: Pt; to: Pt; crease: Crease }> = [
  // Wajik tengah
  { from: [2, 1], to: [3, 2], crease: "lembah" },
  { from: [3, 2], to: [2, 3], crease: "lembah" },
  { from: [2, 3], to: [1, 2], crease: "lembah" },
  { from: [1, 2], to: [2, 1], crease: "lembah" },
  // Garis pendek dari sudut wajik ke tepi
  { from: [2, 0], to: [2, 1], crease: "gunung" },
  { from: [4, 2], to: [3, 2], crease: "gunung" },
  { from: [2, 4], to: [2, 3], crease: "gunung" },
  { from: [0, 2], to: [1, 2], crease: "gunung" },
  // Garis panjang, sejajar tepi
  { from: [0, 1], to: [2, 1], crease: "lembah" },
  { from: [3, 0], to: [3, 2], crease: "lembah" },
  { from: [4, 3], to: [2, 3], crease: "lembah" },
  { from: [1, 4], to: [1, 2], crease: "lembah" },
];

export interface TwistFace {
  id: string;
  /** Sudut searah jarum jam di layar, dimulai dari kiri atas. */
  corners: [Pt, Pt, Pt, Pt];
  /** Panel tempat ia berengsel; wajik tidak punya, ia diam. */
  parent: string | null;
  /** Garis engsel dengan induknya. Semuanya lipatan lembah. */
  hinge: [Pt, Pt] | null;
}

/** Sembilan bidang kertas yang dibatasi garis lipat. */
export const TWIST_FACES: TwistFace[] = [
  { id: "wajik", corners: [[2, 1], [3, 2], [2, 3], [1, 2]], parent: null, hinge: null },
  { id: "trapesium-atas", corners: [[2, 0], [3, 0], [3, 2], [2, 1]], parent: "wajik", hinge: [[2, 1], [3, 2]] },
  { id: "trapesium-kanan", corners: [[3, 2], [4, 2], [4, 3], [2, 3]], parent: "wajik", hinge: [[3, 2], [2, 3]] },
  { id: "trapesium-bawah", corners: [[1, 2], [2, 3], [2, 4], [1, 4]], parent: "wajik", hinge: [[2, 3], [1, 2]] },
  { id: "trapesium-kiri", corners: [[0, 1], [2, 1], [1, 2], [0, 2]], parent: "wajik", hinge: [[1, 2], [2, 1]] },
  { id: "strip-kiri-atas", corners: [[0, 0], [2, 0], [2, 1], [0, 1]], parent: "trapesium-kiri", hinge: [[0, 1], [2, 1]] },
  { id: "strip-kanan-atas", corners: [[3, 0], [4, 0], [4, 2], [3, 2]], parent: "trapesium-atas", hinge: [[3, 0], [3, 2]] },
  { id: "strip-kanan-bawah", corners: [[2, 3], [4, 3], [4, 4], [2, 4]], parent: "trapesium-kanan", hinge: [[4, 3], [2, 3]] },
  { id: "strip-kiri-bawah", corners: [[0, 2], [1, 2], [1, 4], [0, 4]], parent: "trapesium-bawah", hinge: [[1, 4], [1, 2]] },
];

export interface TwistPiece {
  /** 1 = sampul depan, 2 = sampul belakang. */
  page: 1 | 2;
  face: "depan" | "belakang";
  /** Kiri atas kotak halaman 2 × 2 di sisi lembar itu. */
  at: Pt;
  /** Putaran searah jarum jam yang dikenakan pada isi halaman. */
  rotation: Rotation;
  /** Bagian yang benar-benar terlihat saat tertutup. */
  clip: Pt[];
}

/**
 * Letak potongan sampul. Koordinat sisi belakang sudah dicerminkan seperti
 * saat lembar dibalik di sisi pendek: x belakang = 4 − x depan.
 */
export const TWIST_PIECES: TwistPiece[] = [
  // Sampul depan, empat segitiga luar: ujung strip, sisi depan kertas.
  { page: 1, face: "depan", at: [0, 0], rotation: 90, clip: [[1, 0], [2, 0], [2, 1]] },
  { page: 1, face: "depan", at: [2, 0], rotation: 90, clip: [[4, 1], [4, 2], [3, 2]] },
  { page: 1, face: "depan", at: [2, 2], rotation: 90, clip: [[3, 4], [2, 4], [2, 3]] },
  { page: 1, face: "depan", at: [0, 2], rotation: 90, clip: [[0, 3], [0, 2], [1, 2]] },
  // Sampul depan, empat segitiga dalam: punggung trapesium, sisi belakang.
  { page: 1, face: "belakang", at: [2, 0], rotation: 270, clip: [[2, 1], [3, 1], [3, 2]] },
  { page: 1, face: "belakang", at: [0, 0], rotation: 90, clip: [[1, 1], [2, 1], [1, 2]] },
  { page: 1, face: "belakang", at: [0, 2], rotation: 270, clip: [[1, 2], [2, 3], [1, 3]] },
  { page: 1, face: "belakang", at: [2, 2], rotation: 90, clip: [[3, 2], [3, 3], [2, 3]] },
  // Sampul belakang: wajik tengah dan empat ujung sudut lembar.
  { page: 2, face: "belakang", at: [1, 1], rotation: 0, clip: [[2, 1], [3, 2], [2, 3], [1, 2]] },
  { page: 2, face: "belakang", at: [0, 0], rotation: 270, clip: [[0, 0], [1, 0], [0, 1]] },
  { page: 2, face: "belakang", at: [0, 2], rotation: 270, clip: [[0, 3], [1, 4], [0, 4]] },
  { page: 2, face: "belakang", at: [2, 2], rotation: 270, clip: [[4, 3], [4, 4], [3, 4]] },
  { page: 2, face: "belakang", at: [2, 0], rotation: 270, clip: [[3, 0], [4, 0], [4, 1]] },
];

/** Garis bantu di kanvas editor, dalam persen halaman (0..100). */
export interface EditorGuide {
  points: Pt[];
  closed?: boolean;
  /** terbuang: bagian halaman yang dipotong habis (Folder Tab). */
  style: "lembah" | "gunung" | "sambungan" | "tertutup" | "terbuang";
}

const pct = (p: Pt): Pt => [p[0] * 25, p[1] * 25];

/**
 * Sampul depan dan belakang memperlihatkan sambungan lipatan; bentang dalam
 * memperlihatkan pola lipat dan bagian yang nanti tertimpa potongan sampul.
 */
export function twistGuides(target: "sampul-depan" | "sampul-belakang" | "bentang"): EditorGuide[] {
  const diamond: Pt[] = [[50, 0], [100, 50], [50, 100], [0, 50]];
  if (target === "sampul-depan") {
    return [
      { points: diamond, closed: true, style: "sambungan" },
      { points: [[50, 0], [50, 100]], style: "sambungan" },
      { points: [[0, 50], [100, 50]], style: "sambungan" },
    ];
  }
  if (target === "sampul-belakang") {
    return [{ points: diamond, closed: true, style: "sambungan" }];
  }
  return [
    ...TWIST_PIECES.filter((p) => p.face === "depan").map(
      (p): EditorGuide => ({ points: p.clip.map(pct), closed: true, style: "tertutup" })
    ),
    ...TWIST_CREASES.map(
      (c): EditorGuide => ({ points: [pct(c.from), pct(c.to)], style: c.crease })
    ),
  ];
}
