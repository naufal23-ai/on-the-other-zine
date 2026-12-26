/**
 * Zine Tanpa Ujung: heksafleksagon tiga muka (triheksafleksagon).
 *
 * Selembar pita berisi 10 segitiga sama sisi dicetak satu sisi, dua baris: baris
 * depan, dan baris belakang yang tercermin di seberang garis lipat panjang.
 * Dilipat dua lalu dilem, pitanya jadi bolak-balik. Digulung tiga kali, jadilah
 * segi enam yang bisa dilentur dari dalam ke luar tanpa habis.
 *
 * Letak tiap potongan halaman tidak ditulis tangan: modul ini melipat dan
 * melenturkan pitanya, mencatat segitiga mana yang tampak di atas, lalu dari
 * situ menghitung letak dan putarannya di lembar cetak. Simulator 3D memakai
 * catatan yang sama.
 *
 * Satuan: sisi segitiga = 1. Titik pita V0..V11 berselang-seling di dua tepi;
 * daun ke-i adalah segitiga V(i), V(i+1), V(i+2).
 */
import type { EditorGuide, Pt } from "./twist.ts";

export type P3 = [number, number, number];

export const FLEX_PAGES = 3;
export const FLEX_LEAVES = 10;
/** Tinggi segitiga sama sisi. */
export const TRI_H = Math.sqrt(3) / 2;
/** Lebar dibagi tinggi halaman: segi enam yang sudutnya di kiri dan kanan. */
export const FLEX_ASPECT = 1 / TRI_H;
/** Pita rebah: panjang 5,5 sisi, dua baris segitiga. */
export const STRIP = { w: 5.5, h: 2 * TRI_H };
export const FLEX_BLEED_MM = 3;
/** Jarak lembar ke tepi kertas; printer kantor tidak mencetak sampai pinggir. */
export const FLEX_MARGIN_MM = 10;

type Side = "depan" | "belakang";
/** Peran titik saat segi enam terbuka: pusat, ujung sirip, atau lembah. */
type Role = "pusat" | "ujung" | "lembah";

export interface LeafState {
  /** Peran titik ke-0, 1, 2 daun ini. */
  roles: [Role, Role, Role];
  /** Arah rusuk sirip dari pusat, derajat berlawanan jarum jam. */
  tip: number;
  /** Rusuk lembahnya ada di tip + 60 × side. */
  side: 1 | -1;
  /** Sisi kertas yang menghadap atas. */
  up: Side;
  /** Tunggal, atau lapis bawah/atas dari tumpukan dua. */
  place: "tunggal" | "bawah" | "atas";
}

const deg = (v: number) => (v * Math.PI) / 180;
const norm = (v: number) => ((Math.round(v) % 360) + 360) % 360;
const other = (s: Side): Side => (s === "depan" ? "belakang" : "depan");

/** Titik pita di lembar, y ke bawah; garis lipat panjang ada di y = TRI_H. */
export function stripPoint(i: number, side: Side): Pt {
  const y = i % 2 === 0 ? TRI_H : 0;
  return [i / 2, side === "depan" ? y : 2 * TRI_H - y];
}

/**
 * Segi enam yang baru jadi, dilihat dari atas. Pusatnya V2 = V5 = V8 = V11.
 * Daun 0 dan 9 dilem berhadapan, jadi berlaku sebagai satu daun.
 */
const START: LeafState[] = (
  [
    [["lembah", "pusat"], 180, -1, "depan", "atas"],
    [["lembah", "pusat"], 60, 1, "depan", "tunggal"],
    [["pusat", "ujung"], 60, -1, "depan", "bawah"],
    [["ujung", "lembah"], 60, -1, "belakang", "atas"],
    [["lembah", "pusat"], -60, 1, "belakang", "tunggal"],
    [["pusat", "ujung"], -60, -1, "belakang", "bawah"],
    [["ujung", "lembah"], -60, -1, "depan", "atas"],
    [["lembah", "pusat"], 180, 1, "depan", "tunggal"],
    [["pusat", "ujung"], 180, -1, "depan", "bawah"],
    [["ujung", "lembah"], 180, -1, "belakang", "atas"],
  ] as Array<[[Role, Role], number, 1 | -1, Side, LeafState["place"]]>
).map(([[a, b], tip, side, up, place], i) => {
  const all: Role[] = ["pusat", "ujung", "lembah"];
  const c = all.find((r) => r !== a && r !== b) as Role;
  // Daun 0 bertemu pusat di titik ketiganya: V0 ujung, V1 lembah, V2 pusat.
  const roles = (i === 0 ? ["ujung", "lembah", "pusat"] : [a, b, c]) as LeafState["roles"];
  return { roles, tip: norm(tip), side, up, place };
});

/**
 * Sekali lentur. Tiga rusuk lembah ditekan sampai bertemu jadi pusat baru, dan
 * pusat lama merekah keluar jadi rusuk sirip berikutnya. Lapis bawah tiap
 * tumpukan pindah ke belahan sebelah sirip; yang lain membalik sisi atasnya.
 */
function flex(leaves: LeafState[]): LeafState[] {
  const next: Record<Role, Role> = { lembah: "pusat", pusat: "ujung", ujung: "lembah" };
  return leaves.map((leaf) => {
    const crossing = leaf.place === "bawah";
    const half = crossing ? -leaf.side : leaf.side;
    return {
      roles: leaf.roles.map((r) => next[r]) as LeafState["roles"],
      tip: norm(leaf.tip + 60 * half),
      side: -half as 1 | -1,
      up: crossing ? leaf.up : other(leaf.up),
      place: crossing ? "atas" : leaf.place === "tunggal" ? "bawah" : "tunggal",
    };
  });
}

/** Tiga keadaan segi enam; keadaan ke-k memperlihatkan halaman k + 1 di atas. */
export const FLEX_STATES: LeafState[][] = [START, flex(START), flex(flex(START))];
/** Keadaan setelah lentur ketiga: kembali ke halaman 1. */
export const FLEX_LOOP: LeafState[] = flex(FLEX_STATES[2]);

/** Daun yang sisi atasnya tampak. Dari pasangan yang dilem, yang tampak baliknya. */
export function isVisible(i: number, leaf: LeafState): boolean {
  if (leaf.place === "bawah") return false;
  return i === 0 || i === 9 ? leaf.up === "belakang" : true;
}

const azimuth = (leaf: LeafState, role: Role) =>
  role === "ujung" ? leaf.tip : norm(leaf.tip + 60 * leaf.side);

/**
 * Tiga kali lentur mengembalikan halaman 1, tetapi terputar. Sebesar ini
 * (derajat, berlawanan jarum jam) segi enamnya harus diputar tangan agar tegak.
 */
export const FLEX_TURN = (() => {
  const vertex = START[1].roles.indexOf("ujung");
  const gap = azimuth(START[1], "ujung") - azimuth(FLEX_LOOP[1], FLEX_LOOP[1].roles[vertex]);
  return ((gap + 540) % 360) - 180;
})();

export interface FlexPiece {
  page: number;
  leaf: number;
  side: Side;
  /** Pusat halaman di lembar, satuan sisi segitiga, dari kiri atas pita. */
  center: Pt;
  /** Putaran isi halaman, searah jarum jam. */
  rotation: number;
  clip: Pt[];
  /** Rusuk clip yang jatuh di garis gunting. */
  cutEdges: boolean[];
}

/** Rusuk antara dua titik pita terletak di garis gunting luar? */
function isCutEdge(a: number, b: number): boolean {
  const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
  if (hi - lo === 2) return lo % 2 === 1;
  return lo === 0 || lo === FLEX_LEAVES;
}

/** Kedelapan belas potongan halaman, dibaca dari segi enam yang sudah dilentur. */
export const FLEX_PIECES: FlexPiece[] = FLEX_STATES.flatMap((state, k) =>
  state.flatMap((leaf, i): FlexPiece[] => {
    if (!isVisible(i, leaf)) return [];
    const at = [0, 1, 2].map((v) => stripPoint(i + v, leaf.up));
    const c = leaf.roles.indexOf("pusat");
    const v = leaf.roles.indexOf("ujung");
    const onSheet = Math.atan2(at[v][1] - at[c][1], at[v][0] - at[c][0]);
    // Di halaman, sudut diukur berlawanan jarum jam; di lembar y ke bawah.
    const rotation = norm((onSheet * 180) / Math.PI + azimuth(leaf, "ujung"));
    return [
      {
        page: k + 1,
        leaf: i,
        side: leaf.up,
        center: at[c],
        rotation,
        clip: at,
        cutEdges: [isCutEdge(i, i + 1), isCutEdge(i + 1, i + 2), isCutEdge(i, i + 2)],
      },
    ];
  })
);

/** Garis luar pita setelah digunting. */
export const STRIP_OUTLINE: Pt[] = [
  stripPoint(1, "depan"),
  stripPoint(11, "depan"),
  stripPoint(10, "depan"),
  stripPoint(11, "belakang"),
  stripPoint(1, "belakang"),
  stripPoint(0, "depan"),
];

/** Letak dua pita di lembar, milimeter. */
export function flexLayout(paperW: number, paperH: number) {
  const gap = FLEX_BLEED_MM * 2;
  const unit = Math.min(
    (paperW - FLEX_MARGIN_MM * 2) / STRIP.w,
    (paperH - FLEX_MARGIN_MM * 2 - gap) / (STRIP.h * 2)
  );
  const w = STRIP.w * unit;
  const h = STRIP.h * unit;
  const x = (paperW - w) / 2;
  const y = (paperH - h * 2 - gap) / 2;
  return { unit, x, y, w, h: h * 2 + gap, strips: [y, y + h + gap] };
}

/** Segi enam di dalam kotak halamannya, persen. */
export const HEXAGON: Pt[] = [
  [25, 0],
  [75, 0],
  [100, 50],
  [75, 100],
  [25, 100],
  [0, 50],
];

/** Enam segitiga yang nanti terpisah saat dilentur. */
export function flexGuides(): EditorGuide[] {
  return [0, 1, 2].map((i) => ({ points: [HEXAGON[i], HEXAGON[i + 3]], style: "sambungan" }));
}

/* ------------------------------------------------------------------ gerak */

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const unitNormal = (a: P3, b: P3, c: P3): P3 => {
  const [u, v] = [sub(b, a), sub(c, a)];
  const n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const len = Math.hypot(...n) || 1;
  return [n[0] / len, n[1] / len, n[2] / len];
};

/**
 * Titik-titik pita saat digulung. Daun 1 dan 2 diam; `turns` sudut tekuk
 * (0..1 dari 180°) engsel sesudah daun 0, 2, 5, dan 8.
 */
export function stripPoints(turns: { lift: number; first: number; second: number; tab: number }): P3[] {
  const flat = (i: number): P3 => [i / 2 - 1, i % 2 === 0 ? 0 : TRI_H, 0];
  const p: P3[] = [flat(0), flat(1), flat(2), flat(3), flat(4)];
  // Engsel ke-2 dan ke-8 lembah dilihat dari sisi depan, yang ke-5 gunung.
  const bend: Record<number, number> = { 2: turns.first, 5: -turns.second, 8: turns.tab };
  const swing = (from: P3, a: P3, b: P3, front: P3, amount: number): P3 => {
    const mid = a.map((v, i) => (v + b[i]) / 2) as P3;
    const [c, s] = [Math.cos(Math.PI * amount), Math.sin(Math.PI * amount)];
    return mid.map((m, i) => m - (from[i] - m) * c + front[i] * TRI_H * s) as P3;
  };
  const front = (i: number): P3 => {
    const n = unitNormal(p[i], p[i + 1], p[i + 2]);
    const k = i % 2 === 0 ? -1 : 1;
    return [n[0] * k, n[1] * k, n[2] * k];
  };
  for (let i = 2; i < FLEX_LEAVES - 1; i++) {
    p[i + 3] = swing(p[i], p[i + 1], p[i + 2], front(i), bend[i] ?? 0);
  }
  p[0] = swing(p[3], p[1], p[2], front(1), turns.lift);
  return p;
}

/**
 * Sudut turun rusuk ujung bila rusuk lembah turun sebesar `b` radian. Kedua
 * rusuk segitiga selalu mengapit 60°, jadi cukup satu persamaan.
 */
export function tipAngle(b: number): number {
  const [x, y] = [Math.cos(b) / 2, Math.sin(b)];
  return Math.atan2(y, x) - Math.acos(Math.min(1, 0.5 / Math.hypot(x, y)));
}

/**
 * Tiga titik daun saat segi enam menguncup (`leaving`) atau merekah.
 * `fold` 0 = rata, 1 = tiga sirip rapat.
 */
export function flexPoints(leaf: LeafState, fold: number, leaving: boolean): [P3, P3, P3] {
  const deep = (fold * Math.PI) / 2;
  const slight = tipAngle(deep);
  const down = leaving ? -1 : 1;
  // Pusat naik turun supaya bentuknya tetap di tengah.
  const rise = (leaving ? 0.5 : -0.5) * Math.sin(deep);
  return leaf.roles.map((role): P3 => {
    if (role === "pusat") return [0, 0, rise];
    const steep = role === (leaving ? "lembah" : "ujung");
    const e = steep ? deep : slight;
    const a = deg(azimuth(leaf, role));
    return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), rise + down * Math.sin(e)];
  }) as [P3, P3, P3];
}

/** Arah atas sebuah daun, ikut miring bersama kertasnya. */
export function leafUp(leaf: LeafState, points: [P3, P3, P3]): P3 {
  const at = (r: Role) => points[leaf.roles.indexOf(r)];
  const n = unitNormal(at("pusat"), at("ujung"), at("lembah"));
  return [n[0] * leaf.side, n[1] * leaf.side, n[2] * leaf.side];
}

/**
 * Letak lapis dalam tumpukan, satuan tebal kertas. Saat menguncup sirip
 * menjepit muka bawah, saat merekah muka atas, jadi acuannya berpindah.
 */
export function leafLevel(leaf: LeafState, leaving: number): number {
  const [enter, leave] = { tunggal: [-1, 1], bawah: [-1, 0], atas: [0, 1] }[leaf.place];
  return enter + (leave - enter) * leaving;
}
