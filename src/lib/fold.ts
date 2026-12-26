/**
 * Kinematika lipatan untuk simulator 3D.
 *
 * Setiap halaman menjadi satu panel persegi. `foldPose` menghitung posisi
 * keempat sudut panel untuk t = 0 (lembar terbuka) sampai t = 1 (jadi zine).
 * Nomor halaman diambil dari imposisi, jadi yang dilipat di layar sama dengan
 * yang keluar dari mesin cetak.
 *
 * Satuan: lebar panel = 1. y ke atas, z ke arah penonton.
 */
import type { ZineTemplateId } from "@/types/zine";
import { impose } from "./imposition.ts";

export type Vec3 = [number, number, number];
export type UV = [number, number];

export interface PanelFace {
  /** Nomor halaman, "poster", atau null untuk kertas kosong. */
  page: number | "poster" | null;
  /** UV untuk sudut kiri-atas, kanan-atas, kanan-bawah, kiri-bawah. */
  uv: [UV, UV, UV, UV];
}

export interface FoldPanel {
  id: string;
  /** Sisi yang menghadap penonton saat lembar terbuka. */
  front: PanelFace;
  back: PanelFace;
}

export interface FoldModel {
  template: ZineTemplateId;
  aspect: number;
  panels: FoldPanel[];
  stages: Array<{ at: number; label: string }>;
}

export interface FoldPose {
  /** Urutan sudut per panel: kiri-atas, kanan-atas, kanan-bawah, kiri-bawah. */
  corners: Array<[Vec3, Vec3, Vec3, Vec3]>;
  /** Titik punggung buku, untuk staples. Null bila belum/ tidak distaples. */
  spine: { x: number; z: number; opacity: number } | null;
  /** Putaran seluruh lembar (radian) di sumbu y lalu z. */
  turnY: number;
  turnZ: number;
}

const UPRIGHT: PanelFace["uv"] = [
  [0, 1],
  [1, 1],
  [1, 0],
  [0, 0],
];
const UPSIDE_DOWN: PanelFace["uv"] = [
  [1, 0],
  [0, 0],
  [0, 1],
  [1, 1],
];
/** Dilihat dari belakang, kiri dan kanan bertukar. */
const UPRIGHT_BEHIND: PanelFace["uv"] = [
  [1, 1],
  [0, 1],
  [0, 0],
  [1, 0],
];

const BLANK: PanelFace = { page: null, uv: UPRIGHT };
const LAYER = 0.006;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);
const stage = (t: number, from: number, to: number) =>
  ease(clamp01((t - from) / (to - from)));

export function createFoldModel(
  template: ZineTemplateId,
  aspect: number,
  pageCount = 8
): FoldModel {
  const { sides } = impose(template, "A4", false, pageCount);

  if (template === "saddle-stitch") {
    const panels: FoldPanel[] = [];
    for (let s = 0; s < sides.length; s += 2) {
      const [outerLeft, outerRight] = sides[s].cells;
      const [innerLeft, innerRight] = sides[s + 1].cells;
      // Lembar dilihat dari sisi dalam, jadi sisi luar tampak tercermin.
      panels.push(
        {
          id: `lembar-${s / 2 + 1}-kiri`,
          front: { page: innerLeft.page, uv: UPRIGHT },
          back: { page: outerRight.page, uv: UPRIGHT_BEHIND },
        },
        {
          id: `lembar-${s / 2 + 1}-kanan`,
          front: { page: innerRight.page, uv: UPRIGHT },
          back: { page: outerLeft.page, uv: UPRIGHT_BEHIND },
        }
      );
    }
    return {
      template,
      aspect,
      panels,
      stages: [
        { at: 0, label: "Lembar terpisah" },
        { at: 0.45, label: "Tumpuk" },
        { at: 0.6, label: "Staples" },
        { at: 1, label: "Lipat" },
      ],
    };
  }

  const panels = sides[0].cells.map((cell, i): FoldPanel => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    let back = BLANK;
    if (template === "poster-fold") {
      const u0 = (3 - col) / 4;
      const v1 = 1 - row / 2;
      const v0 = v1 - 0.5;
      back = {
        page: "poster",
        uv: [
          [u0 + 0.25, v1],
          [u0, v1],
          [u0, v0],
          [u0 + 0.25, v0],
        ],
      };
    }
    return {
      id: `panel-${row}-${col}`,
      front: {
        page: cell.page,
        uv: cell.rotation === 180 ? UPSIDE_DOWN : UPRIGHT,
      },
      back,
    };
  });

  return {
    template,
    aspect,
    panels,
    stages:
      template === "mini-8"
        ? [
            { at: 0, label: "Lembar cetak" },
            { at: 0.35, label: "Lipat panjang" },
            { at: 0.68, label: "Dorong jadi +" },
            { at: 1, label: "Zine 8 halaman" },
          ]
        : [
            { at: 0, label: "Poster" },
            { at: 0.25, label: "Balik lembar" },
            { at: 0.55, label: "Lipat panjang" },
            { at: 1, label: "Zig-zag" },
          ],
  };
}

type Plan = [number, number];

/** Panel tegak di antara dua titik denah, setinggi h, tepi atas di y = 0. */
function upright(a: Plan, b: Plan, h: number): [Vec3, Vec3, Vec3, Vec3] {
  return [
    [a[0], 0, a[1]],
    [b[0], 0, b[1]],
    [b[0], -h, b[1]],
    [a[0], -h, a[1]],
  ];
}

/** Panel yang isinya terbalik: tepi bawah panel datar menempel di lipatan. */
function flipped(a: Plan, b: Plan, h: number): [Vec3, Vec3, Vec3, Vec3] {
  return [
    [a[0], -h, a[1]],
    [b[0], -h, b[1]],
    [b[0], 0, b[1]],
    [a[0], 0, a[1]],
  ];
}

function pushAlongNormal(
  c: [Vec3, Vec3, Vec3, Vec3],
  distance: number
): [Vec3, Vec3, Vec3, Vec3] {
  const ax = c[3][0] - c[0][0];
  const ay = c[3][1] - c[0][1];
  const az = c[3][2] - c[0][2];
  const bx = c[1][0] - c[0][0];
  const by = c[1][1] - c[0][1];
  const bz = c[1][2] - c[0][2];
  const nx = ay * bz - az * by;
  const ny = az * bx - ax * bz;
  const nz = ax * by - ay * bx;
  const len = Math.hypot(nx, ny, nz) || 1;
  const k = distance / len;
  return c.map((p): Vec3 => [p[0] + nx * k, p[1] + ny * k, p[2] + nz * k]) as [
    Vec3,
    Vec3,
    Vec3,
    Vec3,
  ];
}

export function foldPose(
  model: FoldModel,
  t: number,
  layer: number = LAYER
): FoldPose {
  const h = 1 / model.aspect;
  if (model.template === "saddle-stitch") return poseBooklet(model, t, h, layer);
  if (model.template === "mini-8") return poseMini(t, h, layer);
  return posePoster(t, h, layer);
}

/** Baris atas berputar ke belakang mengelilingi garis tengah lembar. */
function foldTopRow(
  col: number,
  h: number,
  progress: number
): [Vec3, Vec3, Vec3, Vec3] {
  const angle = Math.PI * progress;
  const y = h * Math.cos(angle);
  const z = -h * Math.sin(angle);
  const x = col - 2;
  return [
    [x, y, z],
    [x + 1, y, z],
    [x + 1, 0, 0],
    [x, 0, 0],
  ];
}

function poseMini(t: number, h: number, layer: number): FoldPose {
  const foldLong = stage(t, 0, 0.35);
  const spread = stage(t, 0.35, 0.68);
  const close = stage(t, 0.68, 1);
  const corners: FoldPose["corners"] = [];

  if (spread === 0) {
    for (let c = 0; c < 4; c++) corners.push(foldTopRow(c, h, foldLong));
    for (let c = 0; c < 4; c++) corners.push(upright([c - 2, 0], [c - 1, 0], h));
  } else if (close === 0) {
    const a = (spread * Math.PI) / 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const strip = (depth: number): Plan[] => [
      [-cos - 1, 0],
      [-cos, 0],
      [0, depth],
      [cos, 0],
      [cos + 1, 0],
    ];
    const behind = strip(-sin);
    const front = strip(sin);
    for (let c = 0; c < 4; c++) corners.push(flipped(behind[c], behind[c + 1], h));
    for (let c = 0; c < 4; c++) corners.push(upright(front[c], front[c + 1], h));
  } else {
    // Empat lembar daun berputar mengelilingi punggung, seperti kipas menutup.
    // Sedikit celah disisakan supaya tampak sebagai buku, bukan kartu.
    const tip = (leaf: number): Plan => {
      const open = (-Math.PI / 2) * leaf;
      const shut = -0.075 * leaf;
      const angle = open + (shut - open) * close;
      return [Math.cos(angle), Math.sin(angle)];
    };
    const hinge: Plan = [0, 0];
    const [leaf12, leaf34, leaf56, leaf78] = [0, 1, 2, 3].map(tip);
    corners.push(
      flipped(leaf56, hinge, h),
      flipped(hinge, leaf34, h),
      flipped(leaf34, hinge, h),
      flipped(hinge, leaf12, h),
      upright(leaf56, hinge, h),
      upright(hinge, leaf78, h),
      upright(leaf78, hinge, h),
      upright(hinge, leaf12, h)
    );
  }

  return {
    corners: corners.map((c) => pushAlongNormal(c, layer / 2)),
    spine: null,
    turnY: 0,
    turnZ: 0,
  };
}

function posePoster(t: number, h: number, layer: number): FoldPose {
  const turn = stage(t, 0, 0.25);
  const foldLong = stage(t, 0.25, 0.55);
  const zigzag = stage(t, 0.55, 1);
  const corners: FoldPose["corners"] = [];

  if (zigzag === 0) {
    for (let c = 0; c < 4; c++) corners.push(foldTopRow(c, h, foldLong));
    for (let c = 0; c < 4; c++) corners.push(upright([c - 2, 0], [c - 1, 0], h));
  } else {
    // Panel genap diam, panel ganjil berayun ke belakang: lipatan akordeon.
    const swing = zigzag * Math.PI * 0.955;
    const points: Plan[] = [[-2, 0]];
    for (let c = 0; c < 4; c++) {
      const [x, z] = points[c];
      points.push(
        c % 2 === 0
          ? [x + 1, z]
          : [x + Math.cos(swing), z - Math.sin(swing)]
      );
    }
    for (let c = 0; c < 4; c++) corners.push(flipped(points[c], points[c + 1], h));
    for (let c = 0; c < 4; c++) corners.push(upright(points[c], points[c + 1], h));
  }

  return {
    corners: corners.map((c) => pushAlongNormal(c, layer / 2)),
    spine: null,
    turnY: Math.PI * (1 - turn),
    turnZ: (Math.PI / 2) * (1 - turn),
  };
}

function poseBooklet(
  model: FoldModel,
  t: number,
  h: number,
  layer: number
): FoldPose {
  const stack = stage(t, 0, 0.45);
  const staple = stage(t, 0.45, 0.6);
  const fold = stage(t, 0.6, 1);
  const sheets = model.panels.length / 2;
  const gap = (sheets <= 2 ? 1.1 : 0.55) * h;
  const corners: FoldPose["corners"] = [];

  for (let s = 0; s < sheets; s++) {
    const lift = ((sheets - 1) / 2 - s) * -gap * (1 - stack);
    // Sampul menutup ke arah penonton; lembar dalam tertinggal sedikit.
    const shut = 0.05 + (sheets - 1 - s) * 0.03;
    const angle = Math.PI + (shut - Math.PI) * fold;
    const left: Plan = [Math.cos(angle), Math.sin(angle)];
    // Lembar luar membungkus lembar dalam, jadi punggungnya punya tebal.
    const depth = layer * (s - sheets) * 1.5;
    const pair = [
      upright(left, [0, 0], h),
      upright([0, 0], [1, 0], h),
    ];
    for (const panel of pair) {
      const lifted = panel.map((p): Vec3 => [p[0], p[1] + lift, p[2]]) as [
        Vec3,
        Vec3,
        Vec3,
        Vec3,
      ];
      corners.push(pushAlongNormal(lifted, depth));
    }
  }

  return {
    corners,
    spine: staple > 0 ? { x: 0, z: 0, opacity: staple } : null,
    turnY: 0,
    turnZ: 0,
  };
}
