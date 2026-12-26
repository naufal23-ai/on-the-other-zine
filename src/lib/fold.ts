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
import { FOLDER_SECTIONS, TAB_DEPTH, isFolderTotal, sectionPageCount } from "./folder.ts";
import { impose } from "./imposition.ts";
import { TULIP_FACES, type TulipFace } from "./tulip.ts";
import { TWIST_FACES, type Pt } from "./twist.ts";

export type Vec3 = [number, number, number];
export type UV = [number, number];

/**
 * Tekstur yang bisa dipasang di panel: halaman bernomor, poster, atau satu
 * sisi lembar cetak utuh (Lipat Kincir dan Lipat Tulip, yang halamannya
 * terpotong-potong).
 */
export type TextureKey = number | "poster" | "lembar-depan" | "lembar-belakang";

/** Lipatan yang panelnya ditempeli gambar sisi lembar cetak utuh. */
export function usesSheetTextures(template: ZineTemplateId): boolean {
  return template === "square-twist" || template === "tulip-fold";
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
  /** Kepekatan tiap panel bila ada yang memudar; kosong berarti semua 1. */
  opacity?: number[];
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
  if (template === "square-twist") return twistModel(aspect);
  if (template === "tulip-fold") return tulipModel(aspect);
  if (template === "folder-tabs") return folderModel(aspect, pageCount);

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
  return posePoster(t, h, layer);
}

const SPINE_UV_FRONT: PanelFace["uv"] = [
  [0.985, 0.99],
  [0.995, 0.99],
  [0.995, 0.01],
  [0.985, 0.01],
];
const SPINE_UV_BACK: PanelFace["uv"] = [
  [0.015, 0.99],
  [0.005, 0.99],
  [0.005, 0.01],
  [0.015, 0.01],
];

/**
 * Folder Tab: tiga panel map (sampul depan bercoak, punggung datar, sampul
 * belakang), lalu lima booklet masing-masing dua daun: daun belakang/isi
 * (sempit) dan daun sampul yang melebar jadi tab bertingkat penuh.
 *
 * Urutan panel: sampul depan folder, punggung datar, sampul belakang folder,
 * lalu untuk booklet (0) sampai (4): daun belakang/isi, daun sampul bertab.
 */
function folderModel(aspect: number, total: number): FoldModel {
  if (!isFolderTotal(total)) {
    throw new Error(`Folder tab butuh 4 + 5 × (kelipatan 4) halaman, bukan ${total}.`);
  }
  const S = sectionPageCount(total);
  const panels: FoldPanel[] = [
    {
      id: "folder-depan",
      front: { page: 2, uv: UPRIGHT },
      back: { page: 1, uv: UPRIGHT_BEHIND },
    },
    {
      id: "folder-punggung",
      front: { page: 2, uv: SPINE_UV_FRONT },
      back: { page: 1, uv: SPINE_UV_BACK },
    },
    {
      id: "folder-belakang",
      front: { page: total - 1, uv: UPRIGHT },
      back: { page: total, uv: UPRIGHT_BEHIND },
    },
  ];
  for (let s = 0; s < FOLDER_SECTIONS; s++) {
    const base = 2 + s * S;
    panels.push(
      {
        id: `booklet-${s}-belakang`,
        front: { page: base + 3, uv: UPRIGHT },
        back: { page: base + S, uv: UPRIGHT_BEHIND },
      },
      {
        id: `booklet-${s}-sampul`,
        front: { page: base + 1, uv: UPRIGHT },
        back: { page: base + 2, uv: UPRIGHT_BEHIND },
      }
    );
  }
  return {
    template: "folder-tabs",
    aspect,
    panels,
    stages: [
      { at: 0, label: "Booklet terbuka" },
      { at: 0.35, label: "Balik bertahap" },
      { at: 0.68, label: "Tutup map" },
      { at: 1, label: "Tab mengintip" },
    ],
  };
}

/**
 * Animasi mengikuti cara pakai map sebenarnya: mulai terbuka di bentang
 * booklet (3) dengan tab (0)–(3) di kiri dan tab (4) di kanan, lalu daun tiap
 * booklet berbalik ke kanan satu per satu sampai semua lima tab sejajar utuh
 * di kanan; terakhir punggung datar menekuk dan sampul depan bercoak menutup.
 */
function poseFolder(t: number, h: number, layer: number): FoldPose {
  const tabbed = 1 + TAB_DEPTH;
  const slots = 2 * FOLDER_SECTIONS + 1;
  const gap = layer * 0.75;
  const thickness = gap * slots;
  const close = stage(t, 0.7, 1);
  const spineAngle = Math.PI - (Math.PI / 2) * close;
  const spineAt = (u: number): Plan => [
    u * thickness * Math.cos(spineAngle),
    u * thickness * Math.sin(spineAngle),
  ];

  const hinge = spineAt(1);
  const coverAngle = Math.PI * (1 - close);
  const coverTip: Plan = [hinge[0] + Math.cos(coverAngle), hinge[1] + Math.sin(coverAngle)];

  const corners: FoldPose["corners"] = [
    upright(coverTip, hinge, h),
    upright(hinge, [0, 0], h),
    upright([0, 0], [1, 0], h),
  ];

  // Urutan balik dari kiri ke kanan: sampul (3), belakang (2), sampul (2), ..., sampul (0).
  const leafPose = (k: number, w: number, flipOrder: number | null) => {
    const turn =
      flipOrder === null
        ? 1
        : stage(t, 0.04 + flipOrder * 0.085, 0.16 + flipOrder * 0.085);
    const sp = spineAt(k / slots);
    const zRight = k * gap;
    const zLeft = (slots - k) * gap;
    const hx = sp[0];
    const hz = sp[1] + (1 - close) * (zLeft + (zRight - zLeft) * turn);
    const angle = Math.PI * (1 - turn);
    const tip: Plan = [hx + w * Math.cos(angle), hz + w * Math.sin(angle)];
    return upright([hx, hz], tip, h);
  };

  for (let s = 0; s < FOLDER_SECTIONS; s++) {
    const orderFromBack = FOLDER_SECTIONS - 1 - s;
    const kBack = 1 + 2 * orderFromBack;
    const kCover = kBack + 1;
    // Booklet (4) dan daun kanan booklet (3) sudah berada di kanan sejak t = 0.
    const backFlip = s >= FOLDER_SECTIONS - 2 ? null : (FOLDER_SECTIONS - 3 - s) * 2 + 1;
    const coverFlip = s === FOLDER_SECTIONS - 1 ? null : (FOLDER_SECTIONS - 2 - s) * 2;
    corners.push(leafPose(kBack, 1, backFlip), leafPose(kCover, tabbed, coverFlip));
  }
  return { corners, spine: null, turnY: 0, turnZ: 0 };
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
