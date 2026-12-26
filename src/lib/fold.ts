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
import {
  deskModel,
  deskStops,
  dioramaModel,
  dioramaStops,
  poseDesk,
  poseDiorama,
  poseRing,
  ringModel,
  ringStops,
} from "./fold-calendars.ts";
import {
  FLEX_LEAVES,
  FLEX_LOOP,
  FLEX_STATES,
  FLEX_TURN,
  STRIP,
  TRI_H,
  flexPoints,
  leafLevel,
  leafUp,
  stripPoint,
  stripPoints,
  unitNormal,
} from "./flexagon.ts";
import { TAB, TUNNEL_ASPECT, TUNNEL_LAYERS, WALL, tunnelHole } from "./tunnel.ts";
import { pocketModel, posePocket } from "./fold-pocket.ts";
import { poseStitch, stitchModel } from "./fold-stitch.ts";
import { FOLDER_SECTIONS, TAB_DEPTH, isFolderTotal, pageOutline, sectionPageCount } from "./folder.ts";
import { impose } from "./imposition.ts";
import { TULIP_FACES, type TulipFace } from "./tulip.ts";
import { TWIST_FACES, type Pt } from "./twist.ts";

export type Vec3 = [number, number, number];
export type UV = [number, number];

/**
 * Tekstur yang bisa dipasang di panel: halaman bernomor, poster, atau satu
 * sisi lembar cetak utuh (Lipat Kincir dan Lipat Tulip, yang halamannya
 * terpotong-potong). Punggung Folder Tab hanya warna latar sampulnya.
 */
export type TextureKey =
  | number
  | "poster"
  | "lembar-depan"
  | "lembar-belakang"
  | "punggung-luar"
  | "punggung-dalam"
  | "kartu-polos"
  | "kartu-lubang"
  | `dinding-${number}`;

/** Miringnya lembar di layar (radian), sebelum diputar pengguna. */
export const TILT = { x: -0.42, y: 0.3 };

/** Sisi lembar cetak yang ditempel utuh di panel; kosong bila memakai halaman satuan. */
export function sheetTextures(template: ZineTemplateId): Array<"lembar-depan" | "lembar-belakang"> {
  if (template === "flexagon") return ["lembar-depan"];
  return template === "square-twist" || template === "tulip-fold"
    ? ["lembar-depan", "lembar-belakang"]
    : [];
}

export interface PanelFace {
  /** Halaman, sisi lembar, atau null untuk kertas kosong. */
  page: TextureKey | null;
  /** UV untuk sudut kiri-atas, kanan-atas, kanan-bawah, kiri-bawah. */
  uv: [UV, UV, UV, UV];
}

export interface FoldPanel {
  id: string;
  /** Sisi yang menghadap penonton saat lembar terbuka. */
  front: PanelFace;
  back: PanelFace;
  /**
   * Bentuk panel setelah digunting, pecahan 0..1 dari sudut kiri-atas `front`.
   * Kosong berarti panelnya utuh.
   */
  outline?: Pt[];
  /** Lubang di tengah panel, pecahan yang sama. */
  hole?: Pt[];
}

export interface FoldModel {
  template: ZineTemplateId;
  aspect: number;
  panels: FoldPanel[];
  /** `from`: kapan namanya mulai menyala, bila gerakannya dimulai jauh sebelum `at`. */
  stages: Array<{ at: number; label: string; from?: number }>;
  /** Lama animasi (milidetik) bila gerakannya lebih panjang dari lipatan biasa. */
  duration?: number;
  /** Posisi yang ditampilkan bagi pengguna yang meminta sedikit gerak. */
  still?: number;
  /** Spiral atau ring buku: jumlahnya, dan tebal kawatnya sebagai pecahan jari-jari. */
  rings?: { count: number; tube: number };
}

export interface FoldPose {
  /** Urutan sudut per panel: kiri-atas, kanan-atas, kanan-bawah, kiri-bawah. */
  corners: Array<[Vec3, Vec3, Vec3, Vec3]>;
  /** Titik punggung buku, untuk staples. Null bila belum/ tidak distaples. */
  spine: { x: number; z: number; opacity: number } | null;
  /** Putaran seluruh lembar (radian) di sumbu y lalu z. */
  turnY: number;
  turnZ: number;
  /** Kepekatan tiap panel bila ada yang memudar; kosong berarti semua 1. */
  opacity?: number[];
  /**
   * Ruang yang dipakai kamera, menggantikan kotak pembatas panel. Tanpa ini
   * gambar ikut membesar dan mengecil tiap ada halaman yang sedang berdiri.
   */
  frame?: {
    min: Vec3;
    max: Vec3;
    reach: number;
    /** Titik yang harus muat di layar, bila lebih pas daripada kotak min–max. */
    points?: Vec3[];
  };
  /** Letak kawat jilid; jari-jari 0 berarti belum dipasang. */
  rings?: { centers: Vec3[]; axis: Vec3; radius: number };
}

export const UPRIGHT: PanelFace["uv"] = [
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
export const UPRIGHT_BEHIND: PanelFace["uv"] = [
  [1, 1],
  [0, 1],
  [0, 0],
  [1, 0],
];

export const BLANK: PanelFace = { page: null, uv: UPRIGHT };
const LAYER = 0.006;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);
export const stage = (t: number, from: number, to: number) =>
  ease(clamp01((t - from) / (to - from)));

export function createFoldModel(
  template: ZineTemplateId,
  aspect: number,
  pageCount = 8
): FoldModel {
  if (template === "square-twist") return twistModel(aspect);
  if (template === "tulip-fold") return tulipModel(aspect);
  if (template === "folder-tabs") return folderModel(aspect, pageCount);
  if (template === "flexagon") return flexModel(aspect);
  if (template === "tunnel-book") return tunnelModel(aspect);
  if (template === "desk-calendar") return deskModel(aspect);
  if (template === "ring-calendar") return ringModel(aspect);
  if (template === "diorama-calendar") return dioramaModel(aspect);
  if (template === "pocket-comic") return pocketModel(aspect, pageCount);
  if (template === "stitch-card") return stitchModel(aspect);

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
  if (model.template === "square-twist") return poseTwist(t, layer);
  if (model.template === "tulip-fold") return poseTulip(t, layer);
  if (model.template === "folder-tabs") return poseFolder(t, h, layer);
  if (model.template === "flexagon") return poseFlexagon(t, layer);
  if (model.template === "tunnel-book") return poseTunnel(t, layer);
  if (model.template === "desk-calendar") return poseDesk(t);
  if (model.template === "ring-calendar") return poseRing(t);
  if (model.template === "diorama-calendar") return poseDiorama(t);
  if (model.template === "pocket-comic") return posePocket(model, t);
  if (model.template === "stitch-card") return poseStitch(t);
  return posePoster(t, h, layer);
}

/**
 * Folder Tab: tiga panel map (sampul depan bercoak, punggung datar, sampul
 * belakang), lalu lima booklet masing-masing dua daun: daun belakang/isi
 * (sempit) dan daun sampul yang melebar jadi tab.
 *
 * Urutan panel: sampul depan folder, punggung datar, sampul belakang folder,
 * lalu untuk booklet (0) sampai (4): daun belakang/isi, daun sampul bertab.
 */
function folderModel(aspect: number, total: number): FoldModel {
  if (!isFolderTotal(total)) {
    throw new Error(`Folder tab butuh 4 + 5 × (kelipatan 4) halaman, bukan ${total}.`);
  }
  const S = sectionPageCount(total);
  /** Selembar kertas: halaman yang menghadap penonton saat dibuka, dan baliknya. */
  const leaf = (id: string, front: number, back: number): FoldPanel => ({
    id,
    front: { page: front, uv: UPRIGHT },
    back: { page: back, uv: UPRIGHT_BEHIND },
    outline: pageOutline(front - 1, total)?.map(([x, y]): Pt => [x / 100, y / 100]),
  });
  const panels: FoldPanel[] = [
    leaf("folder-depan", 2, 1),
    {
      id: "folder-punggung",
      front: { page: "punggung-dalam", uv: UPRIGHT },
      back: { page: "punggung-luar", uv: UPRIGHT_BEHIND },
    },
    leaf("folder-belakang", total - 1, total),
  ];
  for (let s = 0; s < FOLDER_SECTIONS; s++) {
    const base = 2 + s * S;
    panels.push(
      leaf(`booklet-${s}-belakang`, base + S - 1, base + S),
      leaf(`booklet-${s}-sampul`, base + 1, base + 2)
    );
  }
  return {
    template: "folder-tabs",
    aspect,
    panels,
    stages: [
      { at: 0, label: "Map tertutup" },
      { at: 0.2, label: "Buka sampul", from: 0.03 },
      { at: 0.68, label: "Balik per tab", from: 0.23 },
      { at: 1, label: "Tutup lagi", from: 0.71 },
    ],
    duration: 9500,
    still: 0.2,
  };
}

/** Booklet (0) sampai (3) berbalik ke kiri; booklet (4) tetap di kanan. */
const TURNING = FOLDER_SECTIONS - 1;

/**
 * Animasi mengikuti video referensi: map tertutup dengan kelima tab di kanan,
 * sampul depan dibuka sampai daftar isinya terlihat, booklet dibalik satu per
 * satu sehingga tabnya pindah ke kiri, lalu semuanya ditutup kembali.
 *
 * Daun yang berbalik selalu berurutan dan sudutnya tidak pernah saling
 * mendahului, jadi kertasnya tidak pernah saling menembus.
 */
function poseFolder(t: number, h: number, layer: number): FoldPose {
  const slots = 2 * FOLDER_SECTIONS + 1;
  // Tebal tumpukan kira-kira sama dengan punggung aslinya: 6 mm untuk halaman 194 mm.
  const gap = layer * 0.47;
  const thickness = gap * slots;

  // 0 = di kanan (tertutup), 1 = sudah rebah di kiri.
  const cover = stage(t, 0.02, 0.18) * (1 - stage(t, 0.84, 0.99));
  const spineAngle = Math.PI / 2 + (Math.PI / 2) * cover;
  const spineAt = (u: number): Plan => [
    u * thickness * Math.cos(spineAngle),
    u * thickness * Math.sin(spineAngle),
  ];
  const hinge = spineAt(1);
  const coverAngle = Math.PI * cover;

  const corners: FoldPose["corners"] = [
    upright([hinge[0] + Math.cos(coverAngle), hinge[1] + Math.sin(coverAngle)], hinge, h),
    upright(hinge, [0, 0], h),
    upright([0, 0], [1, 0], h),
  ];

  /** Seberapa jauh satu daun sudah berbalik; `lag` menyusulkan daun kedua. */
  const turned = (section: number, second: boolean) => {
    if (section >= TURNING) return 0;
    const go = 0.22 + section * 0.1 + (second ? 0.02 : 0);
    const back = 0.7 + (TURNING - 1 - section) * 0.03 + (second ? 0 : 0.015);
    return stage(t, go, go + 0.13) * (1 - stage(t, back, back + 0.15));
  };

  const leafPose = (k: number, width: number, turn: number) => {
    const [sx, sz] = spineAt(k / slots);
    const right = k * gap;
    const left = (slots - k) * gap;
    const hx = sx;
    const hz = sz + cover * (right + (left - right) * turn);
    const angle = Math.PI * turn;
    return upright([hx, hz], [hx + width * Math.cos(angle), hz + width * Math.sin(angle)], h);
  };

  for (let s = 0; s < FOLDER_SECTIONS; s++) {
    // Booklet (4) menempel di sampul belakang, (0) paling dekat sampul depan.
    const k = 1 + 2 * (FOLDER_SECTIONS - 1 - s);
    corners.push(leafPose(k, 1, turned(s, true)), leafPose(k + 1, 1 + TAB_DEPTH, turned(s, false)));
  }

  const wide = 1 + TAB_DEPTH;
  return {
    corners,
    spine: null,
    turnY: 0,
    turnZ: 0,
    frame: {
      min: [-(wide + thickness) * cover, -h, 0],
      max: [wide, 0, thickness],
      reach: wide * cover,
    },
  };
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

/**
 * Lipat Kincir: sembilan bidang kertas ditambah dua "kartu" sampul yang
 * muncul di akhir. Satuan = satu kotak grid, lembar 4 × 4.
 */
function twistModel(aspect: number): FoldModel {
  const front = ([x, y]: Pt): UV => [x / 4, 1 - y / 4];
  // Sisi belakang dicetak tercermin (dibalik di sisi pendek).
  const back = ([x, y]: Pt): UV => [(4 - x) / 4, 1 - y / 4];
  const quad = (uv: UV[]) => uv as PanelFace["uv"];
  const panels: FoldPanel[] = TWIST_FACES.map((face) => ({
    id: face.id,
    front: { page: "lembar-depan", uv: quad(face.corners.map(front)) },
    back: { page: "lembar-belakang", uv: quad(face.corners.map(back)) },
  }));
  panels.push(
    { id: "sampul-depan", front: { page: 1, uv: UPRIGHT }, back: BLANK },
    { id: "sampul-belakang", front: BLANK, back: { page: 2, uv: UPRIGHT_BEHIND } }
  );
  return {
    template: "square-twist",
    aspect,
    panels,
    stages: [
      { at: 0, label: "Bentang terbuka" },
      { at: 0.32, label: "Tekuk wajik" },
      { at: 0.6, label: "Puntir ke tengah" },
      { at: 1, label: "Kincir tertutup" },
    ],
  };
}

/** Putar titik p mengelilingi garis lewat a searah k (satuan) sebesar angle. */
function rotateAbout(p: Vec3, a: Vec3, k: Vec3, angle: number): Vec3 {
  const v: Vec3 = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const dot = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  const cross: Vec3 = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
  return [0, 1, 2].map((i) => a[i] + v[i] * c + cross[i] * s + k[i] * dot * (1 - c)) as Vec3;
}

const flat = ([x, y]: Pt): Vec3 => [x - 2, 2 - y, 0];

/** Lipatan lembah: bidang terangkat ke arah penonton (z positif) di bingkai induknya. */
function valley(face: (typeof TWIST_FACES)[number], angle: number) {
  const [a, b] = face.hinge!.map(flat);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const k: Vec3 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len, 0];
  const mid = face.corners.map(flat).reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4, 0] as Vec3);
  const sign = rotateAbout(mid, a, k, 0.1)[2] > 0 ? 1 : -1;
  return (p: Vec3) => rotateAbout(p, a, k, sign * angle);
}

/**
 * Trapesium menekuk dulu ke atas wajik, lalu strip ikut menyelip. Kertas asli
 * melentur sedikit selama memuntir; di sini tiap bidang kaku dan engsel
 * pendek bergaris gunung boleh merenggang sebentar, lalu rapat lagi.
 */
function poseTwist(t: number, layer: number): FoldPose {
  const trap = Math.PI * stage(t, 0.06, 0.72);
  const strip = Math.PI * stage(t, 0.24, 0.86);
  const settle = stage(t, 0.66, 0.86);
  const cover = stage(t, 0.84, 0.9);
  const placed = new Map<string, (p: Vec3) => Vec3>([["wajik", (p) => p]]);
  const corners: FoldPose["corners"] = TWIST_FACES.map((face, i) => {
    if (face.parent) {
      const parent = placed.get(face.parent)!;
      const local = valley(face, face.parent === "wajik" ? trap : strip);
      placed.set(face.id, (p) => parent(local(p)));
    }
    // Tiap bidang dapat tebal lapisan sendiri supaya tidak berkedip saat rata.
    const order = face.parent === null ? 0 : face.parent === "wajik" ? 2.2 + 0.2 * i : 0.2 * i;
    const lift = order * layer * settle;
    const move = placed.get(face.id)!;
    return face.corners.map((c) => {
      const p = move(flat(c));
      return [p[0], p[1], p[2] + lift] as Vec3;
    }) as [Vec3, Vec3, Vec3, Vec3];
  });

  // Kartu sampul tepat di atas dan di bawah tumpukan, persegi 2 × 2 di tengah.
  const card = (z: number): [Vec3, Vec3, Vec3, Vec3] => [
    [-1, 1, z],
    [1, 1, z],
    [1, -1, z],
    [-1, -1, z],
  ];
  corners.push(card(layer * 3.5), card(-layer * 1.5));

  return {
    corners,
    spine: null,
    turnY: 0,
    turnZ: 0,
    opacity: [...TWIST_FACES.map(() => 1), cover, cover],
  };
}

/**
 * Lipat Tulip: sebelas bidang kaku, tanpa kartu tambahan; sampulnya memang
 * tercetak di lembar. Koordinat bidang dilihat dari sisi belakang lembar,
 * sedangkan penonton melihat sisi depan (bentang dalam) lebih dulu.
 */
const tulipScene = ([x, y, z]: Vec3): Vec3 => [2 - x, 1 - y, -z];

/** Sudut bidang searah jarum jam di layar; segitiga mengulang sudut terakhirnya. */
function tulipCorners(face: TulipFace): [Pt, Pt, Pt, Pt] {
  const scene = face.corners.map(([x, y]) => [2 - x, 1 - y]);
  const twiceArea = scene.reduce((s, [x, y], i) => {
    const [nx, ny] = scene[(i + 1) % scene.length];
    return s + x * ny - nx * y;
  }, 0);
  const cw = twiceArea < 0 ? face.corners : [...face.corners].reverse();
  return (cw.length === 3 ? [...cw, cw[2]] : cw) as [Pt, Pt, Pt, Pt];
}

function tulipModel(aspect: number): FoldModel {
  // Sisi depan dicetak tercermin terhadap koordinat sisi belakang.
  const front = ([x, y]: Pt): UV => [(4 - x) / 4, 1 - y / 2];
  const back = ([x, y]: Pt): UV => [x / 4, 1 - y / 2];
  const panels: FoldPanel[] = TULIP_FACES.map((face) => {
    const corners = tulipCorners(face);
    return {
      id: face.id,
      front: { page: "lembar-depan", uv: corners.map(front) as PanelFace["uv"] },
      back: { page: "lembar-belakang", uv: corners.map(back) as PanelFace["uv"] },
    };
  });
  return {
    template: "tulip-fold",
    aspect,
    panels,
    stages: [
      { at: 0, label: "Bentang dalam" },
      { at: 0.5, label: "Kelopak kanan" },
      { at: 0.86, label: "Kelopak kiri" },
      { at: 1, label: "Tulip tertutup" },
    ],
  };
}

/**
 * Posisi titik lembar (sisi belakang, z ke arah sisi belakang) saat sisi
 * kanan terlipat sebesar \`right\` dan sisi kiri \`left\` (0 datar, π rata).
 *
 * Tiap sisi adalah rantai bola empat batang di simpul (1,1) atau (3,1):
 * kantong luar berputar θ di tepi wajik, sementara segitiga ujung berputar
 * ψ di sumbu tegak lewat simpul, dengan tan(ψ/2) = tan(θ/2) / √2.
 */
export function tulipPoint([x, y]: Pt, right: number, left: number): Vec3 {
  if (x === 2) return [x, y, 0];
  const sign = x > 2 ? 1 : -1;
  const theta = sign > 0 ? right : left;
  const cx = 2 + sign;
  const dx = (x - cx) * sign;
  const dy = y - 1;
  const [c, s] = [Math.cos(theta), Math.sin(theta)];
  const psi = 2 * Math.atan2(Math.sin(theta / 2), Math.SQRT2 * Math.cos(theta / 2));
  // Selain wajik, titik sudutnya hanya simpul itu sendiri, ujung garis tegak
  // pendek (dx = 0), dan sudut lembar (dx = 1).
  const local: Vec3 =
    dx === 0
      ? dy === 0
        ? [0, 0, 0]
        : [(c - 1) / 2, (dy * (1 + c)) / 2, -s / Math.SQRT2]
      : [Math.cos(psi), dy, -Math.sin(psi)];
  return [cx + sign * local[0], 1 + local[1], local[2]];
}

/**
 * Kelopak kanan (dilihat penonton) menutup lebih dulu, lalu kelopak kiri,
 * lalu zine diputar 45° supaya sampul depannya tegak. Penonton melihat sisi
 * depan, jadi kanannya adalah sisi "kiri" di koordinat sisi belakang. Setelah
 * tiap sisi rata, lapisannya diberi tebal supaya tidak berkedip.
 */
function poseTulip(t: number, layer: number): FoldPose {
  const left = Math.PI * stage(t, 0.06, 0.5);
  const right = Math.PI * stage(t, 0.44, 0.86);
  const settle = { kiri: stage(t, 0.38, 0.5), kanan: stage(t, 0.78, 0.86) };
  const corners = TULIP_FACES.map((face) => {
    const lift = face.layer === 0 ? 0 : face.layer * layer * (face.id.includes("kanan") ? settle.kanan : settle.kiri);
    return tulipCorners(face).map((p) => {
      const [x, y, z] = tulipScene(tulipPoint(p, right, left));
      return [x, y, z + lift] as Vec3;
    }) as [Vec3, Vec3, Vec3, Vec3];
  });
  return {
    corners,
    spine: null,
    turnY: 0,
    turnZ: (-Math.PI / 4) * stage(t, 0.88, 1),
  };
}

/* -------------------------------------------------------- Zine Tanpa Ujung */

/** Saat segi enamnya rata dan satu halaman tampil utuh. */
const FLEX_REST = [0.46, 0.63, 0.8, 1];

/**
 * Sepuluh daun, masing-masing dua panel: baris depan pita, lalu baris
 * belakangnya yang menempel setelah pita dilipat memanjang. Gambarnya diambil
 * dari lembar cetak, jadi yang dilentur di layar persis yang tercetak.
 */
function flexModel(aspect: number): FoldModel {
  // Pita pertama saja; lembarnya memuat dua pita kembar.
  const strips = impose("flexagon", "A4", false, 3).geometry;
  const unit = strips.trimW / STRIP.w;
  const panel = (i: number, side: "depan" | "belakang"): FoldPanel => {
    const points = [0, 1, 2].map((k) => stripPoint(i + k, side));
    const at = triangleOrder(i, side).map((k): UV => {
      // Sedikit ke dalam, supaya warna segitiga sebelah tidak merembes di sambungan.
      const [x, y] = [0, 1].map((axis) => {
        const middle = (points[0][axis] + points[1][axis] + points[2][axis]) / 3;
        return middle + (points[k][axis] - middle) * 0.976;
      });
      return [x / STRIP.w, 1 - (y * unit) / strips.trimH];
    });
    return {
      id: `daun-${i}-${side}`,
      front: { page: "lembar-depan", uv: fourth(at[0], at[1], at[2]) },
      back: BLANK,
      outline: [[0, 0], [1, 0], [0, 1]],
    };
  };
  const leaves = Array.from({ length: FLEX_LEAVES }, (_, i) => i);
  return {
    template: "flexagon",
    aspect,
    panels: [...leaves.map((i) => panel(i, "depan")), ...leaves.map((i) => panel(i, "belakang"))],
    stages: [
      { at: 0, label: "Pita" },
      { at: 0.18, label: "Dilem", from: 0.04 },
      { at: FLEX_REST[0], label: "Hal. 1", from: 0.2 },
      { at: FLEX_REST[1], label: "Hal. 2", from: 0.54 },
      { at: FLEX_REST[2], label: "Hal. 3", from: 0.71 },
      { at: FLEX_REST[3], label: "Lagi", from: 0.88 },
    ],
    duration: 15000,
    still: FLEX_REST[0],
  };
}

/** Urutan titik daun supaya searah jarum jam dilihat dari sisi yang tercetak. */
const triangleOrder = (i: number, side: "depan" | "belakang") =>
  (i % 2 === 0) === (side === "depan") ? [0, 1, 2] : [0, 2, 1];

/** Sudut keempat jajar genjang, supaya segitiga bisa jadi panel biasa. */
function fourth<T extends UV | Vec3>(a: T, b: T, d: T): [T, T, T, T] {
  return [a, b, a.map((v, i) => b[i] + d[i] - v) as T, d];
}

export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Satu saat dalam pembuatan segi enam. Angka 0..1 kecuali `swing` (0..2). */
export interface FlexMoment {
  /** Baris belakang dilipat ke balik. */
  half: number;
  first?: number;
  second?: number;
  lift?: number;
  tab?: number;
  /** Naiknya lapis dalam tumpukan selama digulung. */
  rolled?: number;
  /** Lenturan ke-`step`: 1 = tiga sirip rapat, 2 = halaman berikutnya terbuka. */
  flex?: { step: number; swing: number };
}

/** Kedua puluh panel, urut baris depan lalu baris belakang, sebelum dimiringkan. */
export function flexPanels(moment: FlexMoment, layer: number): FoldPose["corners"] {
  const { half, first = 0, second = 0, lift = 0, tab = 0, rolled = first, flex } = moment;
  const strip = stripPoints({ lift, first, second, tab });
  const flexing = flex !== undefined;
  const { step, swing } = flex ?? { step: 0, swing: 0 };
  const leaving = swing <= 1;
  const fold = leaving ? swing : 2 - swing;
  const state = leaving ? FLEX_STATES[step] : [...FLEX_STATES, FLEX_LOOP][step + 1];

  const corners: FoldPose["corners"] = [];
  const back: FoldPose["corners"] = [];
  for (let i = 0; i < FLEX_LEAVES; i++) {
    const leaf = state[i];
    const points = flexing
      ? flexPoints(leaf, fold, leaving)
      : ([strip[i], strip[i + 1], strip[i + 2]] as [Vec3, Vec3, Vec3]);
    const up: Vec3 = flexing ? leafUp(leaf, points) : [0, 0, 1];
    const level = leafLevel(leaf, 0.5 + (leaving ? 0.5 : -0.5) * fold) * layer * (flexing ? 1 : rolled);
    const n = unitNormal(...points);
    const facing = i % 2 === 0 ? -1 : 1;
    // Dua daun yang dilem berhadapan saling merapat di antara baliknya.
    const glued = i === 0 || i === FLEX_LEAVES - 1 ? -0.3 : 0;
    const shifted = (face: number) =>
      points.map((p) =>
        p.map((v, k) => v + up[k] * level + n[k] * facing * layer * (face * 0.2 + glued * (flexing ? 1 : rolled)))
      ) as Vec3[];
    const front = shifted(1);
    const [a, b, c] = triangleOrder(i, "depan");
    corners.push(fourth(front[a], front[b], front[c]));

    // Baris belakang: tercermin di seberang garis lipat, lalu berputar ke balik.
    const rear = half < 1
      ? points.map(([x, y]): Vec3 => [x, -y * Math.cos(Math.PI * half), -y * Math.sin(Math.PI * half) - layer * 0.2 * half])
      : shifted(-1);
    const [d, e, f] = triangleOrder(i, "belakang");
    back.push(fourth(rear[d], rear[e], rear[f]));
  }
  return [...corners, ...back];
}

function poseFlexagon(t: number, layer: number): FoldPose {
  const flexing = t > FLEX_REST[0];
  const step = flexing ? Math.min(2, FLEX_REST.slice(1, 3).filter((at) => t > at).length) : 0;
  const swing = flexing ? 2 * stage(t, FLEX_REST[step] + 0.02, FLEX_REST[step + 1]) : 0;
  const flat = flexPanels(
    {
      half: stage(t, 0.03, 0.17),
      first: stage(t, 0.19, 0.28),
      second: stage(t, 0.28, 0.37),
      tab: stage(t, 0.41, 0.455),
      // Daun pertama diangkat sebentar supaya ujung pita bisa menyelip di bawahnya.
      lift: 0.45 * (stage(t, 0.24, 0.29) - stage(t, 0.38, 0.42)),
      rolled: stage(t, 0.19, 0.4),
      ...(flexing ? { flex: { step, swing } } : {}),
    },
    layer
  );

  // Bingkai pita mengecil pelan-pelan jadi bingkai segi enam yang diam.
  const settle = flexing ? 1 : stage(t, 0.18, 0.4);
  // Segi enamnya tegak menghadap pembaca, tidak miring seperti lembar cetak.
  const turn = aim({ x: mix(TILT.x, -0.5, settle), y: mix(TILT.y, 0.06, settle) });
  // Lenturan ketiga sambil diputar, supaya halaman 1 kembali tegak.
  const spin = step === 2 ? (FLEX_TURN * Math.PI * swing) / 360 : 0;
  const [cs, sn] = [Math.cos(spin), Math.sin(spin)];
  const panels = flat.map(
    (c) => c.map(([x, y, z]) => turn([x * cs - y * sn, x * sn + y * cs, z])) as FoldPose["corners"][number]
  );
  const all = panels.flatMap(([a, b, , d]) => [a, b, d]);
  // Ayunan ke arah kamera tidak ikut mengecilkan gambarnya sepenuhnya.
  const bounds = (pick: (...v: number[]) => number, hexagon: Vec3) =>
    [0, 1, 2].map((k) => mix(pick(...all.map((p) => p[k])) * (k === 2 ? 0.35 : 1), hexagon[k], settle)) as Vec3;
  return {
    corners: panels,
    spine: null,
    turnY: 0,
    turnZ: 0,
    frame: {
      min: bounds(Math.min, [-1.04, -TRI_H * 1.04, -0.3]),
      max: bounds(Math.max, [1.04, TRI_H * 1.04, 0.3]),
      reach: 0.3,
    },
  };
}

/* --------------------------------------------------------- Zine Terowongan */

/** Lapis 1 tanpa sayap; lapis lain: lembar tengah, lalu tiga ruas sayap kiri dan kanan. */
function tunnelModel(aspect: number): FoldModel {
  const plain = (id: string, page: TextureKey): FoldPanel => ({
    id,
    front: { page, uv: UPRIGHT },
    back: BLANK,
  });
  const panels = Array.from({ length: TUNNEL_LAYERS }, (_, i): FoldPanel[] => {
    const hole = tunnelHole(i)?.map(([x, y]): Pt => [x / 100, y / 100]);
    const wall: TextureKey = `dinding-${i + 1}`;
    return [
      { ...plain(`lapis-${i + 1}`, i + 1), hole },
      ...(i === 0
        ? []
        : ["kiri", "kanan"].flatMap((side) =>
            ["dinding-dalam", "dinding-luar", "tab"].map((part) => plain(`lapis-${i + 1}-${side}-${part}`, wall))
          )),
    ];
  }).flat();
  return {
    template: "tunnel-book",
    aspect,
    panels,
    stages: [
      { at: 0, label: "Lapis" },
      { at: 0.24, label: "Tekuk", from: 0.05 },
      { at: 0.5, label: "Lem", from: 0.26 },
      { at: 0.76, label: "Tarik", from: 0.54 },
      { at: 1, label: "Intip", from: 0.8 },
    ],
    duration: 13000,
    still: 0.76,
  };
}

/**
 * Putaran yang mengganti kemiringan bawaan kamera dengan `view`. Dengan
 * begitu di t = 0 lembarnya tetap rebah, dan di akhir lubangnya tepat di depan.
 */
export function aim(view: { x: number; y: number }): (p: Vec3) => Vec3 {
  const spinX = ([x, y, z]: Vec3, a: number): Vec3 => [
    x,
    y * Math.cos(a) - z * Math.sin(a),
    y * Math.sin(a) + z * Math.cos(a),
  ];
  const spinY = ([x, y, z]: Vec3, a: number): Vec3 => [
    x * Math.cos(a) + z * Math.sin(a),
    y,
    -x * Math.sin(a) + z * Math.cos(a),
  ];
  return (p) => spinY(spinX(spinY(p, view.y), view.x - TILT.x), -TILT.y);
}

/** Titik-titik sayap kanan dilihat dari atas: [jarak keluar, ke depan]. */
export function wing(fold: number, depth: number): Array<[number, number]> {
  const inward = Math.PI - Math.asin(Math.min(1, depth / WALL));
  const turns = [inward * fold, (Math.PI - inward) * fold, Math.PI * fold];
  const points: Array<[number, number]> = [[0, 0]];
  [WALL / 2, WALL / 2, TAB].forEach((length, i) => {
    const [x, z] = points[i];
    points.push([x + length * Math.cos(turns[i]), z + length * Math.sin(turns[i])]);
  });
  return points;
}

/** Satu lapis di `at`: lembar tengah, lalu tiga ruas sayap kiri dan tiga kanan. */
export function tunnelPanels(i: number, at: Vec3, fold: number, depth: number, layer: number): FoldPose["corners"] {
  const half = TUNNEL_ASPECT / 2;
  const corners: FoldPose["corners"] = [];
  const strip = (x1: number, z1: number, x2: number, z2: number) =>
    corners.push(
      ([[x1, 0.5, z1], [x2, 0.5, z2], [x2, -0.5, z2], [x1, -0.5, z1]] as Vec3[]).map(
        ([x, y, z]): Vec3 => [at[0] + x, at[1] + y, at[2] + z]
      ) as FoldPose["corners"][number]
    );
  strip(-half, 0, half, 0);
  if (i === 0) return corners;
  const points = wing(fold, depth);
  // Tab berhenti setipis kertas di balik lapis di depannya.
  points[2][1] -= layer * 0.5 * fold;
  points[3][1] -= layer * 0.5 * fold;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = side < 0 ? [points[k + 1], points[k]] : [points[k], points[k + 1]];
      strip(side * (half + a[0]), a[1], side * (half + b[0]), b[1]);
    }
  }
  return corners;
}

function poseTunnel(t: number, layer: number): FoldPose {
  const fold = stage(t, 0.04, 0.24);
  const pull = stage(t, 0.54, 0.76);
  const peek = stage(t, 0.8, 0.98);
  // Ruasnya setengah terbuka saat dirakit, lalu dirapatkan sebelum ditarik.
  const depth = mix(mix(WALL * 0.7, WALL * 0.12, stage(t, 0.42, 0.52)), WALL * 0.97, pull);
  const view = {
    x: mix(mix(TILT.x, 0.3, stage(t, 0.3, 0.6)), 0, peek),
    y: mix(mix(TILT.y, 0.5, stage(t, 0.3, 0.7)), 0, peek),
  };
  const turn = aim(view);
  const full = TUNNEL_ASPECT + 2 * (WALL + TAB);

  const corners: FoldPose["corners"] = [];
  for (let i = 0; i < TUNNEL_LAYERS; i++) {
    // Datang satu per satu dari jajaran 2 × 3, yang paling belakang duluan.
    const order = (TUNNEL_LAYERS - 1 - i) * 0.022;
    const gather = stage(t, 0.25 + order, 0.37 + order);
    const home: Vec3 = [
      (i % 2 === 0 ? -1 : 1) * (full / 2 + 0.06),
      (1 - Math.floor(i / 2)) * 1.12,
      0,
    ];
    const place: Vec3 = [0, 0, ((TUNNEL_LAYERS - 1) / 2 - i) * depth];
    const lifted = Math.sin(Math.PI * gather) * (TUNNEL_LAYERS - i) * 0.12;
    const at = home.map((v, k) => mix(v, place[k], gather) + (k === 2 ? lifted : 0)) as Vec3;
    corners.push(
      ...tunnelPanels(i, at, fold, depth, layer).map((c) => c.map(turn) as FoldPose["corners"][number])
    );
  }
  return { corners, spine: null, turnY: 0, turnZ: 0 };
}

/* ------------------------------------------------------------ pembaca rak */

export interface ReaderStop {
  /** Titik di gerak lipatan. */
  at: number;
  /** Halaman yang terlihat (indeks mulai 0). */
  pages: number[];
  label: string;
}

/**
 * Zine yang tidak dibuka seperti buku: pembaca rak menggerakkan lipatannya
 * dari satu perhentian ke perhentian berikutnya.
 */
export function readerStops(template: ZineTemplateId): { stops: ReaderStop[]; loopAt?: number } | null {
  if (template === "flexagon") {
    return {
      stops: [0, 1, 2].map((i) => ({ at: FLEX_REST[i], pages: [i], label: `Halaman ${i + 1} dari 3` })),
      loopAt: FLEX_REST[3],
    };
  }
  if (template === "tunnel-book") {
    const pages = Array.from({ length: TUNNEL_LAYERS }, (_, i) => i);
    return {
      stops: [
        { at: 0.53, pages: [0], label: "Tertutup" },
        { at: 0.77, pages, label: "Ditarik jadi enam lapis" },
        { at: 1, pages, label: "Diintip dari depan" },
      ],
    };
  }
  if (template === "desk-calendar") return { stops: deskStops() };
  if (template === "ring-calendar") return { stops: ringStops() };
  if (template === "diorama-calendar") return { stops: dioramaStops() };
  return null;
}
