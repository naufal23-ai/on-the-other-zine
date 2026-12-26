/** Gerak Komik Saku untuk simulator 3D. Satuannya lebar halaman, seperti lipatan lain. */
import {
  UPRIGHT,
  UPRIGHT_BEHIND,
  aim,
  mix,
  stage,
  type FoldModel,
  type FoldPanel,
  type FoldPose,
  type Vec3,
} from "./fold.ts";
import { steadyFrame, cube } from "./fold-calendars.ts";
import { foldCount, foldPages, isPocketTotal } from "./pocket.ts";

type Corners = FoldPose["corners"][number];
type Plan = [number, number];

/** Jarak antar daun di tumpukan. Sedikit dilebihkan supaya tebalnya terbaca. */
const GAP = 0.0042;

export const upright = (a: Plan, b: Plan, h: number, y = 0): Corners => [
  [a[0], y, a[1]],
  [b[0], y, b[1]],
  [b[0], y - h, b[1]],
  [a[0], y - h, a[1]],
];

/** Selembar: halaman yang tampak saat daunnya rebah di kiri, dan baliknya. */
const leaf = (id: string, front: number, back: number): FoldPanel => ({
  id,
  front: { page: front, uv: UPRIGHT },
  back: { page: back, uv: UPRIGHT_BEHIND },
});

/** Urutan panel: sampul depan, punggung, sampul belakang, lalu dua daun per lipatan. */
export function pocketModel(aspect: number, total: number): FoldModel {
  if (!isPocketTotal(total)) throw new Error(`Komik saku butuh kelipatan 4 halaman, bukan ${total}.`);
  const folds = foldCount(total);
  return {
    template: "pocket-comic",
    aspect,
    panels: [
      leaf("sampul-depan", 2, 1),
      {
        id: "punggung",
        front: { page: "punggung-dalam", uv: UPRIGHT },
        back: { page: "punggung-luar", uv: UPRIGHT_BEHIND },
      },
      leaf("sampul-belakang", total - 1, total),
      ...Array.from({ length: folds }, (_, k) => {
        const [a, b, c, d] = foldPages(k);
        return [leaf(`lipatan-${k + 1}-kiri`, b, a), leaf(`lipatan-${k + 1}-kanan`, c, d)];
      }).flat(),
    ],
    stages: [
      { at: 0, label: "Lembar" },
      { at: 0.22, label: "Lipat", from: 0.03 },
      { at: 0.46, label: "Tumpuk", from: 0.24 },
      { at: 0.7, label: "Sampul", from: 0.5 },
      { at: 1, label: "Baca", from: 0.71 },
    ],
    duration: 13000,
    still: 0.7,
  };
}

export interface PocketMoment {
  /** 0 sampul tertutup, 1 terbuka rata ke kiri. */
  cover: number;
  /** Seberapa jauh daun ke-i sudah berbalik ke kiri. */
  turned: (leaf: number) => number;
  /** Geseran lipatan ke-k dari tempatnya di tumpukan. */
  away?: (fold: number) => Vec3;
  /** Geseran sampul. */
  coverAway?: Vec3;
}

/** Sudut semua panel pada satu saat; dipakai simulator dan gambar tutorial. */
export function pocketPanels(folds: number, h: number, moment: PocketMoment, gap = GAP): Corners[] {
  const { cover, turned, away = () => [0, 0, 0], coverAway = [0, 0, 0] } = moment;
  const leaves = folds * 2;
  const slots = leaves + 1;
  const thickness = gap * slots;
  // Punggung berdiri saat buku tertutup, dan rebah ke kiri saat sampulnya dibuka.
  const lean = Math.PI / 2 + (Math.PI / 2) * cover;
  const spineAt = (u: number): Plan => [u * thickness * Math.cos(lean), u * thickness * Math.sin(lean)];
  const hinge = spineAt(1);
  const swing = Math.PI * cover;
  const shift = (c: Corners, [x, y, z]: Vec3) => c.map((p) => [p[0] + x, p[1] + y, p[2] + z]) as Corners;

  const corners = [
    upright([hinge[0] + Math.cos(swing), hinge[1] + Math.sin(swing)], hinge, h),
    upright(hinge, [0, 0], h),
    upright([0, 0], [1, 0], h),
  ].map((c) => shift(c, coverAway));

  for (let i = 0; i < leaves; i++) {
    // Daun pertama paling jauh dari sampul belakang.
    const k = leaves - i;
    const turn = turned(i);
    const [sx, sz] = spineAt(k / slots);
    const [right, left] = [k * gap, (slots - k) * gap];
    const at: Plan = [sx, sz + cover * (right + (left - right) * turn)];
    const angle = Math.PI * turn;
    const tip: Plan = [at[0] + Math.cos(angle), at[1] + Math.sin(angle)];
    // Daun kiri tiap lipatan dibaca saat rebah di kiri, daun kanan saat di kanan.
    corners.push(shift(i % 2 === 0 ? upright(tip, at, h) : upright(at, tip, h), away(Math.floor(i / 2))));
  }
  return corners;
}

/** Jajaran lembar terbuka di meja: titik tengah lipatannya. Sampul di tempat pertama. */
function tray(i: number, count: number, h: number): Vec3 {
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  return [
    ((i % cols) - (cols - 1) / 2) * 2.14,
    ((rows - 1) / 2 - Math.floor(i / cols)) * (h + 0.14),
    0,
  ];
}

/** Buku terbuka di tengah sebuah lipatan, jadi dua halamannya menyambung. */
export const restingLeaves = (folds: number) => Math.max(1, Math.floor(folds / 2) * 2 - 1);

export function posePocket(model: FoldModel, t: number): FoldPose {
  const h = 1 / model.aspect;
  const folds = (model.panels.length - 3) / 2;
  const count = folds + 1;
  const rest = restingLeaves(folds);
  const step = 0.18 / rest;

  const closing = stage(t, 0.5, 0.67);
  const opening = stage(t, 0.71, 0.8);
  const cover = 1 - closing + opening;
  const gather = (k: number) => {
    const order = ((folds - 1 - k) / Math.max(1, folds - 1)) * 0.12;
    return stage(t, 0.24 + order, 0.34 + order);
  };
  const together = stage(t, 0.23, 0.34);
  const home = tray(0, count, h);

  const turned = (i: number) => {
    // Sebelum ditumpuk, daun kiri tiap lembar rebah terbuka lalu dilipat.
    if (t < 0.23) return i % 2 === 0 ? 1 - stage(t, 0.03 + (i / 2 / folds) * 0.09, 0.13 + (i / 2 / folds) * 0.09) : 0;
    // Satu per satu, tiap daun mulai sedikit sebelum yang sebelumnya rebah.
    const from = 0.79 + i * step;
    return i < rest ? stage(t, from, from + step + 0.03) : 0;
  };
  const corners = pocketPanels(folds, h, {
    cover,
    turned,
    coverAway: home.map((v) => v * (1 - together)) as Vec3,
    away: (k) => {
      const place = tray(k + 1, count, h);
      const g = gather(k);
      return [place[0] * (1 - g), place[1] * (1 - g), place[2] * (1 - g) + Math.sin(Math.PI * g) * 0.7];
    },
  });

  const settle = stage(t, 0.34, 0.48);
  const view = aim({ x: mix(-0.42, -0.34, settle), y: mix(0.3, 0.16, settle) });
  const placed = corners.map((c) => c.map((p) => view([p[0], p[1] + h / 2, p[2]])) as Corners);
  const box = cube([-1.04, -h / 2, 0], [1.02, h / 2, 0.1]).map(view);
  return { corners: placed, spine: null, turnY: 0, turnZ: 0, frame: steadyFrame(placed, box, settle) };
}
