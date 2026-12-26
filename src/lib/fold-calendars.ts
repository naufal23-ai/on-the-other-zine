/**
 * Gerak ketiga kalender untuk simulator 3D. Satuannya tinggi daun atau kartu;
 * sumbu y ke atas, z ke penonton.
 *
 * Arah ke bawah sebuah lembar ditulis sebagai satu sudut `phi`: 0 menggantung
 * lurus, π/2 mendatar ke arah penonton, π tegak ke atas, 2π sudah melewati
 * puncak dan menggantung di sisi belakang.
 */
import { MONTHS } from "./calendar.ts";
import { DESK_ASPECT, DESK_HOLES, DESK_LEAVES, DESK_STAND, LEAN, NET, NET_FOLDS, BASE, GLUE, PANEL, leafPages } from "./desk.ts";
import {
  DIORAMA_ASPECT,
  DIORAMA_CARDS,
  DIORAMA_STAND,
  STAND_NET,
  STAND_PARTS,
  STAND_WIDTH,
  dioramaHole,
} from "./diorama.ts";
import {
  BLANK,
  TILT,
  UPRIGHT,
  UPRIGHT_BEHIND,
  aim,
  mix,
  stage,
  type FoldModel,
  type FoldPanel,
  type FoldPose,
  type PanelFace,
  type ReaderStop,
  type Vec3,
} from "./fold.ts";
import { RING_ASPECT, RING_CARDS, RING_HOLES } from "./ring.ts";
import type { Pt } from "./twist.ts";

type Corners = FoldPose["corners"][number];

const direction = (phi: number): Vec3 => [0, -Math.cos(phi), Math.sin(phi)];
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const between = (a: Vec3, b: Vec3, k: number) => a.map((v, i) => mix(v, b[i], k)) as Vec3;

/** Lembar selebar `w` setinggi `h`, tepi atasnya berpusat di `at`. */
export function hang(at: Vec3, phi: number, w: number, h = 1): Corners {
  const low = add(at, direction(phi), h);
  const side = (p: Vec3, x: number): Vec3 => [p[0] + x, p[1], p[2]];
  return [side(at, -w / 2), side(at, w / 2), side(low, w / 2), side(low, -w / 2)];
}

/** Sebagian halaman, dari pecahan tinggi `from` sampai `to`. */
const slice = (from: number, to: number): PanelFace["uv"] => [
  [0, 1 - from],
  [1, 1 - from],
  [1, 1 - to],
  [0, 1 - to],
];

/** Titik-titik ruas yang disambung ujung ke ujung. */
function chain(start: Vec3, parts: Array<{ size: number; phi: number }>): Vec3[] {
  const points = [start];
  for (const { size, phi } of parts) points.push(add(points[points.length - 1], direction(phi), size));
  return points;
}

/** Jajaran kartu di meja sebelum dirakit: titik tengah tepi atas kartu ke-i. */
function tray(i: number, count: number, cols: number, w: number, h = 1): Vec3 {
  const rows = Math.ceil(count / cols);
  const row = Math.floor(i / cols);
  const inRow = row === rows - 1 ? count - cols * (rows - 1) : cols;
  return [
    ((i % cols) - (inRow - 1) / 2) * (w + 0.06),
    ((rows - 1) / 2 - row) * (h + 0.06) + h / 2,
    0,
  ];
}

/**
 * Kotak pandang: sebelum dirakit mengikuti lembarnya, sesudahnya diam. Tanpa
 * ini gambarnya membesar dan mengecil tiap ada kartu yang sedang dibalik.
 */
export function steadyFrame(corners: Corners[], box: Vec3[], settle: number): FoldPose["frame"] {
  const all = corners.flat();
  const bounds = (pick: (...v: number[]) => number) =>
    [0, 1, 2].map((k) => mix(pick(...all.map((p) => p[k])), pick(...box.map((p) => p[k])), settle)) as Vec3;
  const max = bounds(Math.max);
  const loose = cube(
    [0, 1, 2].map((k) => Math.min(...all.map((p) => p[k]))) as Vec3,
    [0, 1, 2].map((k) => Math.max(...all.map((p) => p[k]))) as Vec3
  );
  // Kotaknya miring; titik aslinya lebih pas daripada kotak lurus yang membungkusnya.
  return { min: bounds(Math.min), max, reach: max[2], points: loose.map((p, i) => between(p, box[i], settle)) };
}

/** Delapan sudut kotak. */
export const cube = (min: Vec3, max: Vec3): Vec3[] =>
  [min[0], max[0]].flatMap((x) => [min[1], max[1]].flatMap((y) => [min[2], max[2]].map((z): Vec3 => [x, y, z])));

const box = (x: number, low: number, high: number, z: number): Vec3[] => cube([-x, low, -z], [x, high, z]);

/* ---------------------------------------------------- Kalender Meja Spiral */

const DESK_SPIRAL = 22;
/** Cincin menembus lubang daun dan dudukan, 7 mm dari tepi daun setinggi 94 mm. */
const DESK_EYE = 0.0745;
const DESK_RING = 0.105;
/** Pusat cincin sedikit di atas puncak dudukan, supaya melewati lubang di kedua panelnya. */
const DESK_CENTER = Math.sqrt(DESK_RING ** 2 - (DESK_EYE * Math.sin(LEAN)) ** 2) - DESK_EYE * Math.cos(LEAN);

export const DESK_FLIP = { from: 0.46, each: 0.036 };

export function deskModel(aspect: number): FoldModel {
  const leaves = Array.from({ length: DESK_LEAVES }, (_, i): FoldPanel => {
    const [recto, verso] = leafPages(i);
    return {
      id: `daun-${i + 1}`,
      front: { page: recto, uv: UPRIGHT },
      back: { page: verso, uv: UPRIGHT_BEHIND },
    };
  });
  const cuts = [0, ...NET_FOLDS, 1];
  const stand = ["panel-depan", "panel-belakang", "alas", "tab"].map((id, k): FoldPanel => ({
    id,
    front: { page: DESK_STAND, uv: slice(cuts[k], cuts[k + 1]) },
    back: BLANK,
  }));
  return {
    template: "desk-calendar",
    aspect,
    panels: [...leaves, ...stand],
    stages: [
      { at: 0, label: "Potong" },
      { at: 0.25, label: "Dudukan", from: 0.05 },
      { at: 0.46, label: "Jilid", from: 0.26 },
      // Berhenti di Juli, tengah tahun; labelnya juga tidak menabrak yang terakhir di HP.
      { at: DESK_FLIP.from + 7 * DESK_FLIP.each, label: "Balik", from: 0.47 },
      { at: 1, label: "Seberang", from: 0.92 },
    ],
    duration: 17000,
    still: DESK_FLIP.from + DESK_FLIP.each,
    rings: { count: DESK_SPIRAL, tube: 0.07 },
  };
}

/**
 * Dudukan segitiga: fold 0 jaring terbuka dengan panel depan di bawah, 1
 * tertutup. `apex` titik tengah lipatan puncaknya.
 */
export function deskStand(apex: Vec3, fold: number, w = DESK_ASPECT): Corners[] {
  const turns = [LEAN, 2 * Math.PI - LEAN, 2.5 * Math.PI, 3 * Math.PI + LEAN];
  const flat = [0, Math.PI, Math.PI, Math.PI];
  const phi = turns.map((v, i) => mix(flat[i], v, fold));
  const points = [
    add(apex, direction(phi[0]), PANEL),
    ...chain(apex, [
      { size: PANEL, phi: phi[1] },
      { size: BASE, phi: phi[2] },
      { size: GLUE, phi: phi[3] },
    ]),
  ];
  // Halaman jaring ini dilihat terbalik supaya panel depannya tegak.
  return [0, 1, 2, 3].map((k): Corners => {
    const [a, b] = [points[k], points[k + 1]];
    return [
      [a[0] + w / 2, a[1], a[2]],
      [a[0] - w / 2, a[1], a[2]],
      [b[0] - w / 2, b[1], b[2]],
      [b[0] + w / 2, b[1], b[2]],
    ];
  });
}

/** Sudut gantung daun ke-i: di depan, lalu di belakang sesudah dibalik. */
export function deskLean(i: number, flipped: number): number {
  const front = LEAN + (DESK_LEAVES - i) * 0.004;
  const back = 2 * Math.PI - LEAN - (i + 1) * 0.004;
  return mix(front, back, flipped);
}

/** Daun ke-i pada spiral yang dudukannya berpuncak di `apex`. */
export function deskLeaf(i: number, apex: Vec3, flipped: number, w = DESK_ASPECT): Corners {
  const phi = deskLean(i, flipped);
  const center = add(apex, [0, DESK_CENTER, 0]);
  return hang(add(center, direction(phi), DESK_RING - DESK_EYE), phi, w);
}

/** Cincin spiral, atau dua ring bila `loose`. */
export function deskRings(apex: Vec3, loose = false): Vec3[] {
  const spread = loose
    ? DESK_HOLES.map((f) => f - 0.5)
    : Array.from({ length: DESK_SPIRAL }, (_, i) => ((i + 0.5) / DESK_SPIRAL - 0.5) * 0.94);
  return spread.map((x) => [apex[0] + x * DESK_ASPECT, apex[1] + DESK_CENTER, apex[2]]);
}
export const DESK_RING_RADIUS = DESK_RING;

export function poseDesk(t: number): FoldPose {
  const w = DESK_ASPECT;
  const fold = stage(t, 0.03, 0.2);
  // Dudukan menunggu di samping sampai daunnya terpasang, lalu bergeser ke tengah bersama-sama.
  const move = stage(t, 0.3, 0.44);
  const across = Math.PI * stage(t, 0.91, 0.995);
  const settle = stage(t, 0.36, 0.46);
  const turn = aim({ x: mix(TILT.x, 0.24, stage(t, 0.06, 0.34)), y: mix(TILT.y, 0.42, stage(t, 0.06, 0.34)) });
  const spin = ([x, y, z]: Vec3): Vec3 => [
    x * Math.cos(across) + z * Math.sin(across),
    y,
    -x * Math.sin(across) + z * Math.cos(across),
  ];
  const place = (c: Corners) => c.map((p) => turn(spin(p))) as Corners;

  const apex = between([4 * (w + 0.06) * 0.5 + w / 2 + 0.1, (NET / 2 - PANEL) * -1, 0], [0, 0, 0], move);
  const leaves = Array.from({ length: DESK_LEAVES }, (_, i) => {
    // Yang paling belakang datang duluan.
    const order = (DESK_LEAVES - 1 - i) * 0.0085;
    const gather = stage(t, 0.25 + order, 0.34 + order);
    const from = tray(i, DESK_LEAVES, 4, w);
    const home: Vec3 = [from[0] - w / 2 - 0.05, from[1], 0];
    const flipAt = DESK_FLIP.from + i * DESK_FLIP.each;
    const flipped = i < DESK_LEAVES - 1 ? stage(t, flipAt, flipAt + DESK_FLIP.each) : 0;
    const bound = deskLeaf(i, apex, flipped);
    if (gather >= 1) return bound;
    const lifted = Math.sin(Math.PI * gather) * 0.55;
    return hang(home, 0, w).map((p, k) => add(between(p, bound[k], gather), [0, 0, lifted])) as Corners;
  });

  const corners = [...leaves, ...deskStand(apex, fold)].map(place);
  const bind = stage(t, 0.42, 0.46);
  return {
    corners,
    spine: null,
    turnY: 0,
    turnZ: 0,
    frame: steadyFrame(corners, box(w / 2, -1.03, 0.22, 0.33).map(turn), settle),
    rings: {
      centers: deskRings(apex).map((p) => turn(spin(p))),
      axis: turn(spin([1, 0, 0])),
      radius: DESK_RING * bind,
    },
  };
}

/* -------------------------------------------------- Kalender Kartu Cincin */

const RING_EYE = RING_HOLES[0][1];
const RING_R = 0.074;
export const RING_FLIP = { from: 0.46, each: 0.045 };

export function ringModel(aspect: number): FoldModel {
  return {
    template: "ring-calendar",
    aspect,
    panels: Array.from({ length: RING_CARDS }, (_, i): FoldPanel => ({
      id: i === 0 ? "sampul" : `kartu-${i}`,
      front: { page: i + 1, uv: UPRIGHT },
      back: BLANK,
    })),
    stages: [
      { at: 0, label: "Potong" },
      { at: 0.27, label: "Susun", from: 0.04 },
      { at: 0.455, label: "Ring", from: 0.35 },
      { at: 1, label: "Putar tiap bulan", from: 0.47 },
    ],
    duration: 14000,
    still: RING_FLIP.from,
    rings: { count: RING_HOLES.length, tube: 0.07 },
  };
}

export function ringCard(i: number, flipped: number, w = RING_ASPECT): Corners {
  const front = 0.03 + (RING_CARDS - i) * 0.003;
  const back = 2 * Math.PI - 0.03 - (i + 1) * 0.003;
  const phi = mix(front, back, flipped);
  return hang(add([0, 0, 0], direction(phi), RING_R - RING_EYE), phi, w);
}
export const ringCenters = (): Vec3[] => RING_HOLES.map(([u]) => [(u - 0.5) * RING_ASPECT, 0, 0]);
export const RING_RADIUS = RING_R;

export function poseRing(t: number): FoldPose {
  const w = RING_ASPECT;
  const settle = stage(t, 0.18, 0.38);
  const turn = aim({ x: mix(TILT.x, 0.06, settle), y: mix(TILT.y, 0.42, settle) });
  const corners = Array.from({ length: RING_CARDS }, (_, i) => {
    const order = (RING_CARDS - 1 - i) * 0.008;
    const gather = stage(t, 0.05 + order, 0.17 + order);
    const flipAt = RING_FLIP.from + i * RING_FLIP.each;
    const flipped = i < RING_CARDS - 1 ? stage(t, flipAt, flipAt + RING_FLIP.each) : 0;
    const bound = ringCard(i, flipped);
    if (gather >= 1) return bound.map(turn) as Corners;
    const lifted = Math.sin(Math.PI * gather) * 0.4;
    return hang(tray(i, RING_CARDS, 7, w), 0, w).map((p, k) =>
      turn(add(between(p, bound[k], gather), [0, 0, lifted]))
    ) as Corners;
  });
  return {
    corners,
    spine: null,
    turnY: 0,
    turnZ: 0,
    // Sampulnya kalkir: kartu di baliknya membayang.
    opacity: corners.map((_, i) => (i === 0 ? 0.84 : 1)),
    frame: steadyFrame(corners, box(w / 2, -1.04, 0.34, 0.12).map(turn), settle),
    rings: { centers: ringCenters().map(turn), axis: turn([1, 0, 0]), radius: RING_R * stage(t, 0.35, 0.43) },
  };
}

/* ------------------------------------------------------- Kalender Diorama */

/** Jarak antar kartu di alur. */
const CARD_GAP = 0.0036;
export const DIORAMA_TURN = { from: 0.62, each: 0.0316 };

export function dioramaModel(aspect: number): FoldModel {
  let v = 0;
  return {
    template: "diorama-calendar",
    aspect,
    panels: [
      ...Array.from({ length: DIORAMA_CARDS }, (_, i): FoldPanel => ({
        id: `kartu-${i + 1}`,
        front: { page: i + 1, uv: UPRIGHT },
        back: BLANK,
        hole: dioramaHole(i)!.map(([x, y]): Pt => [x / 100, y / 100]),
      })),
      ...STAND_PARTS.map(({ id, size }): FoldPanel => {
        const from = v / STAND_NET;
        v += size;
        return { id, front: { page: DIORAMA_STAND, uv: slice(from, v / STAND_NET) }, back: BLANK };
      }),
    ],
    stages: [
      { at: 0, label: "Potong" },
      { at: 0.225, label: "Tekuk", from: 0.04 },
      { at: 0.44, label: "Susun", from: 0.24 },
      { at: 0.61, label: "Lihat", from: 0.53 },
      { at: 1, label: "Ganti bulan", from: 0.63 },
    ],
    duration: 18000,
    still: 0.61,
  };
}

/** Arah akhir tiap ruas dudukan; terbuka semuanya 0. */
const STAND_TURNS = [1.5, 1, 0.5, 0, 0.5, 1, 0.5, 0, -0.5].map((v) => v * Math.PI);

/** Balok beralur; `at` titik tengah dasar alurnya sesudah jadi. */
export function dioramaStand(at: Vec3, fold: number): Corners[] {
  const w = DIORAMA_ASPECT * STAND_WIDTH;
  const points = chain(
    [0, 0, 0],
    STAND_PARTS.map(({ size }, i) => ({ size, phi: STAND_TURNS[i] * fold }))
  );
  const floor = between(points[4], points[5], 0.5);
  const shift = add(at, floor, -1);
  return STAND_PARTS.map((_, k): Corners => {
    const [a, b] = [add(points[k], shift), add(points[k + 1], shift)];
    return [
      [a[0] - w / 2, a[1], a[2]],
      [a[0] + w / 2, a[1], a[2]],
      [b[0] + w / 2, b[1], b[2]],
      [b[0] - w / 2, b[1], b[2]],
    ];
  });
}

/** Kartu di urutan ke-`slot` dari depan, terangkat setinggi `lift` dari dasar alur. */
export function dioramaCard(slot: number, lift = 0, at: Vec3 = [0, 0, 0]): Corners {
  const z = ((DIORAMA_CARDS - 1) / 2 - slot) * CARD_GAP;
  return hang(add(at, [0, 1.002 + lift, z]), 0, DIORAMA_ASPECT);
}

export function poseDiorama(t: number): FoldPose {
  const w = DIORAMA_ASPECT;
  const fold = stage(t, 0.03, 0.2);
  const settle = stage(t, 0.42, 0.54);
  const peek = stage(t, 0.52, 0.61);
  const turn = aim({
    x: mix(mix(TILT.x, 0.3, stage(t, 0.04, 0.24)), 0.1, peek),
    y: mix(mix(TILT.y, 0.5, stage(t, 0.04, 0.24)), 0.24, peek),
  });

  const moved = Array.from({ length: DIORAMA_CARDS }, (_, i) => {
    const from = DIORAMA_TURN.from + i * DIORAMA_TURN.each;
    return i < DIORAMA_CARDS - 1 ? stage(t, from, from + DIORAMA_TURN.each) : 0;
  });
  // Pindah ke belakang hanya selagi kartunya sudah lepas dari alur.
  const behind = moved.map((m) => stage(m, 0.35, 0.65));
  const gone = behind.reduce((s, v) => s + v, 0);

  // Dudukan berdiri di tempatnya di ujung jajaran, lalu bergeser ke tengah bersama kartunya.
  const corner = tray(DIORAMA_CARDS, DIORAMA_CARDS + 1, 5, w);
  const at = between([corner[0] + 0.1, corner[1] - 0.6, 0], [0, 0, 0], stage(t, 0.34, 0.5));

  const cards = Array.from({ length: DIORAMA_CARDS }, (_, i) => {
    const order = (DIORAMA_CARDS - 1 - i) * 0.0165;
    const enter = stage(t, 0.24 + order, 0.315 + order);
    const slot = i - gone + DIORAMA_CARDS * behind[i];
    const lift = Math.sin(Math.PI * moved[i]) * 1.05;
    if (enter >= 1) return dioramaCard(slot, lift, at).map(turn) as Corners;
    // Naik dulu ke atas dudukan, baru turun ke alurnya.
    const home = hang(add(tray(i, DIORAMA_CARDS + 1, 5, w), [0, 0.5, 0]), 0, w);
    const above = dioramaCard(slot, 0.75, at);
    const k = stage(enter, 0, 0.62);
    const drop = stage(enter, 0.55, 1) * 0.75;
    return home.map((p, c) => {
      const q = between(p, above[c], k);
      return turn([q[0], q[1] - drop, q[2] + Math.sin(Math.PI * k) * 0.4]);
    }) as Corners;
  });

  const corners = [...cards, ...dioramaStand(at, fold).map((c) => c.map(turn) as Corners)];
  return {
    corners,
    spine: null,
    turnY: 0,
    turnZ: 0,
    frame: steadyFrame(corners, box(w / 2, -0.1, 1.28, 0.13).map(turn), settle),
  };
}

/* ------------------------------------------------------------ pembaca rak */

export function deskStops(): ReaderStop[] {
  const rest = (k: number) => DESK_FLIP.from + k * DESK_FLIP.each;
  return [
    { at: rest(0), pages: [0], label: "Sampul" },
    // Di depan tanggalnya, di sisi seberang gambar bulan yang sama.
    ...MONTHS.map((name, m) => ({ at: rest(m + 1), pages: [2 * m + 2, 2 * m + 1], label: name })),
    { at: 1, pages: [2 * MONTHS.length - 1], label: "Desember dari seberang meja" },
  ];
}

export function ringStops(): ReaderStop[] {
  return ["Sampul", ...MONTHS].map((label, i) => ({ at: Math.min(1, RING_FLIP.from + i * RING_FLIP.each), pages: [i], label }));
}

export function dioramaStops(): ReaderStop[] {
  return ["Sampul, semua lapis", ...MONTHS].map((label, i) => ({
    at: Math.min(1, DIORAMA_TURN.from + i * DIORAMA_TURN.each),
    pages: [i],
    label,
  }));
}
