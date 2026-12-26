/**
 * Lipat Tulip: satu lembar 2 : 1 yang dilipat tanpa potongan jadi persegi.
 *
 * Satuan grid: lembar = 4 × 2, y ke bawah. Kecuali disebut lain, koordinat
 * di sini dilihat dari SISI BELAKANG lembar cetak (sisi luar: sampul dan
 * kantong), yang sudah dicerminkan seperti saat lembar dibalik di sisi
 * pendek. Sisi depan cetak adalah bentang dalam, poster utuh 4 × 2.
 *
 * Bentuknya:
 * - Wajik tengah (2,0)-(3,1)-(2,2)-(1,1) diam dan menjadi sampul belakang.
 * - Di kiri dan kanannya ada simpul berderajat enam di (1,1) dan (3,1).
 *   Tiap simpul punya empat segitiga kantong dan satu segitiga ujung.
 * - Saat ditutup, kantong menyelip di bawah wajik, lalu kedua segitiga ujung
 *   bertemu tepat di tengah dan membentuk sampul depan dengan satu belahan.
 *
 * Lipatan ini kaku sempurna: tiap sisi bergerak dengan satu derajat
 * kebebasan, tanpa kertas melentur. Tabel di bawah diuji ulang dari pantulan
 * di tiap garis lipat di tests/tulip.test.ts.
 */
import type { Crease, EditorGuide, Pt } from "./twist.ts";

/** Putaran searah jarum jam yang dikenakan pada isi halaman. */
export type TulipRotation = 45 | 315;

/**
 * 12 garis lipat. Arah tekuk dilihat dari sisi depan cetak (bentang dalam):
 * lembah menekuk ke arah yang melihatnya. Polanya simetris kiri-kanan, jadi
 * koordinatnya sama dilihat dari sisi mana pun.
 */
export const TULIP_CREASES: Array<{ from: Pt; to: Pt; crease: Crease }> = [
  // Tepi wajik
  { from: [2, 0], to: [3, 1], crease: "lembah" },
  { from: [3, 1], to: [2, 2], crease: "lembah" },
  { from: [2, 2], to: [1, 1], crease: "lembah" },
  { from: [1, 1], to: [2, 0], crease: "lembah" },
  // Garis tegak pendek: membelah kantong jadi dua
  { from: [3, 0], to: [3, 1], crease: "gunung" },
  { from: [3, 1], to: [3, 2], crease: "gunung" },
  { from: [1, 0], to: [1, 1], crease: "gunung" },
  { from: [1, 1], to: [1, 2], crease: "gunung" },
  // Diagonal ke sudut lembar: batas segitiga ujung
  { from: [3, 1], to: [4, 0], crease: "lembah" },
  { from: [3, 1], to: [4, 2], crease: "lembah" },
  { from: [1, 1], to: [0, 0], crease: "lembah" },
  { from: [1, 1], to: [0, 2], crease: "lembah" },
];

export interface TulipFace {
  id: string;
  /** Sudut bidang, dilihat dari sisi belakang. */
  corners: Pt[];
  /** Bidang tempat ia berengsel; wajik tidak punya, ia diam. */
  parent: string | null;
  hinge: [Pt, Pt] | null;
  /** Lapisan saat tertutup: 0 wajik, 1 kantong luar, 2 kantong dalam, 3 sampul depan. */
  layer: 0 | 1 | 2 | 3;
}

function side(sign: 1 | -1, name: "kanan" | "kiri"): TulipFace[] {
  const cx = 2 + sign;
  const x = (dx: number) => cx + sign * dx;
  const p: Pt = [cx, 1];
  return [
    { id: `${name}-atas-luar`, corners: [[x(-1), 0], [x(0), 0], p], parent: "wajik", hinge: [[x(-1), 0], p], layer: 1 },
    { id: `${name}-atas-dalam`, corners: [[x(0), 0], [x(1), 0], p], parent: `${name}-atas-luar`, hinge: [[x(0), 0], p], layer: 2 },
    { id: `${name}-bawah-luar`, corners: [p, [x(0), 2], [x(-1), 2]], parent: "wajik", hinge: [p, [x(-1), 2]], layer: 1 },
    { id: `${name}-bawah-dalam`, corners: [p, [x(1), 2], [x(0), 2]], parent: `${name}-bawah-luar`, hinge: [p, [x(0), 2]], layer: 2 },
    { id: `ujung-${name}`, corners: [[x(1), 0], [x(1), 2], p], parent: `${name}-atas-dalam`, hinge: [[x(1), 0], p], layer: 3 },
  ];
}

/** Sebelas bidang kertas yang dibatasi garis lipat. */
export const TULIP_FACES: TulipFace[] = [
  { id: "wajik", corners: [[2, 0], [3, 1], [2, 2], [1, 1]], parent: null, hinge: null, layer: 0 },
  ...side(1, "kanan"),
  ...side(-1, "kiri"),
];

export interface TulipPiece {
  /** 1 = sampul depan, 2 = sampul belakang. */
  page: 1 | 2;
  /** Titik tengah kotak halaman (persegi bersisi √2) di sisi belakang. */
  center: Pt;
  rotation: TulipRotation;
  /** Bagian yang benar-benar dicetak. */
  clip: Pt[];
}

/**
 * Sampul depan dibelah dua: separuh kirinya dicetak di ujung kanan lembar,
 * separuh kanannya di ujung kiri. Halaman diputar 45° berlawanan jarum jam
 * supaya belahannya jatuh di diagonal sampul (kanan atas ke kiri bawah).
 * Sampul belakang diputar 45° searah jarum jam, sehingga tegak saat zine
 * dibalik seperti membalik halaman buku.
 */
export const TULIP_PIECES: TulipPiece[] = [
  { page: 1, center: [4, 1], rotation: 315, clip: [[3, 1], [4, 0], [4, 2]] },
  { page: 1, center: [0, 1], rotation: 315, clip: [[0, 0], [1, 1], [0, 2]] },
  { page: 2, center: [2, 1], rotation: 45, clip: [[2, 0], [3, 1], [2, 2], [1, 1]] },
];

const pct = ([x, y]: Pt): Pt => [x * 25, y * 50];

const flip = (crease: Crease): Crease => (crease === "lembah" ? "gunung" : "lembah");

/**
 * Garis bantu di kanvas editor (persen halaman). Bentang luar memperlihatkan
 * bagian yang tertimpa sampul dan arah tekuk dilihat dari sisinya sendiri.
 */
export function tulipGuides(
  target: "sampul-depan" | "sampul-belakang" | "bentang-luar" | "bentang-dalam"
): EditorGuide[] {
  if (target === "sampul-depan") {
    return [{ points: [[100, 0], [0, 100]], style: "sambungan" }];
  }
  if (target === "sampul-belakang") return [];
  const outer = target === "bentang-luar";
  return [
    ...(outer
      ? TULIP_PIECES.map((p): EditorGuide => ({ points: p.clip.map(pct), closed: true, style: "tertutup" }))
      : []),
    ...TULIP_CREASES.map(
      (c): EditorGuide => ({
        points: [pct(c.from), pct(c.to)],
        style: outer ? flip(c.crease) : c.crease,
      })
    ),
  ];
}
