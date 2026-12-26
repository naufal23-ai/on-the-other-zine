/** Simulator Kartu Sulam: potong, tempel pola, tusuk, sulam baris demi baris, tutup belakangnya. */
import { UPRIGHT, UPRIGHT_BEHIND, BLANK, aim, mix, stage, type FoldModel, type FoldPanel, type FoldPose, type Vec3 } from "./fold.ts";
import { cube, steadyFrame } from "./fold-calendars.ts";
import { GUIDE_PAGE } from "./stitch.ts";

type Corners = FoldPose["corners"][number];

/** Sulamannya muncul dalam jalur mendatar sebanyak ini. */
export const STITCH_BANDS = 15;
/** Urutan panel: kartu polos, lubang, jalur sulaman, penutup, pola. */
export const STITCH_COVER = 2 + STITCH_BANDS;
export const STITCH_GUIDE = STITCH_COVER + 1;

export function stitchModel(aspect: number): FoldModel {
  const band = (i: number): FoldPanel => {
    const [top, bottom] = [1 - i / STITCH_BANDS, 1 - (i + 1) / STITCH_BANDS];
    return { id: `sulam-${i + 1}`, front: { page: 1, uv: [[0, top], [1, top], [1, bottom], [0, bottom]] }, back: BLANK };
  };
  return {
    template: "stitch-card",
    aspect,
    panels: [
      { id: "kartu", front: { page: "kartu-polos", uv: UPRIGHT }, back: BLANK },
      { id: "lubang", front: { page: "kartu-lubang", uv: UPRIGHT }, back: BLANK },
      ...Array.from({ length: STITCH_BANDS }, (_, i) => band(i)),
      // Penutup menghadap ke belakang: bagian tercetaknya di balik kartu.
      { id: "penutup", front: BLANK, back: { page: 2, uv: UPRIGHT_BEHIND } },
      { id: "pola", front: { page: GUIDE_PAGE + 1, uv: UPRIGHT }, back: BLANK },
    ],
    stages: [
      { at: 0, label: "Potong" },
      { at: 0.22, label: "Pola", from: 0.03 },
      { at: 0.44, label: "Tusuk", from: 0.24 },
      { at: 0.78, label: "Sulam", from: 0.46 },
      { at: 1, label: "Tutup", from: 0.8 },
    ],
    duration: 12000,
    still: 0.78,
  };
}

/** Persegi bersisi 1 yang tengahnya di (x, y, z), atau sepotong mendatarnya. */
export function square([x, y, z]: Vec3, from = 0, to = 1): Corners {
  return [
    [x - 0.5, y + 0.5 - from, z],
    [x + 0.5, y + 0.5 - from, z],
    [x + 0.5, y + 0.5 - to, z],
    [x - 0.5, y + 0.5 - to, z],
  ];
}

const faceUp = ([a, b, c, d]: Corners): Corners => [b, a, d, c];

export function poseStitch(t: number): FoldPose {
  const gather = stage(t, 0.04, 0.2);
  const lift = stage(t, 0.34, 0.45);
  const cover = stage(t, 0.8, 0.9);
  const spin = Math.PI * (stage(t, 0.88, 0.94) + stage(t, 0.95, 1));

  const card: Vec3 = [mix(-1.1, 0, gather), 0, 0];
  // Pola diangkat sedikit supaya kartunya meluncur ke bawahnya, lalu rebah tepat di atasnya.
  const guide: Vec3 = [mix(0, 1.25, lift), 0, 0.02 + Math.sin(Math.PI * gather) * 0.25 + Math.sin(Math.PI * lift) * 0.4];
  const back: Vec3 = [t < 0.6 ? 1.1 : mix(1.2, 0, cover), 0, t < 0.6 ? 0 : -0.02 - (1 - cover) * 0.2];
  const at = (z: number): Vec3 => [card[0], card[1], card[2] + z];

  const flat = [
    square(at(0)),
    square(at(0.003)),
    ...Array.from({ length: STITCH_BANDS }, (_, i) => square(at(0.006), i / STITCH_BANDS, (i + 1) / STITCH_BANDS)),
    // Di meja penutupnya terlentang dulu, supaya sisi tercetaknya kelihatan.
    t < 0.6 ? faceUp(square(back)) : square(back),
    square(guide),
  ];
  const opacity = [
    1,
    stage(t, 0.26, 0.33) * (t < 0.79 ? 1 : 0),
    ...Array.from({ length: STITCH_BANDS }, (_, i) => {
      const start = 0.46 + (i / STITCH_BANDS) * 0.29;
      return stage(t, start, start + 0.03);
    }),
    1 - stage(t, 0.3, 0.36) + stage(t, 0.8, 0.84),
    1 - stage(t, 0.4, 0.46),
  ];

  const settle = stage(t, 0.36, 0.48);
  const view = aim({ x: mix(-0.42, -0.2, settle), y: mix(0.3, 0.2, settle) });
  const [cos, sin] = [Math.cos(spin), Math.sin(spin)];
  const corners = flat.map((c) => c.map(([x, y, z]) => view([x * cos + z * sin, y, -x * sin + z * cos])) as Corners);
  const box = cube([-0.56, -0.56, -0.05], [0.56, 0.56, 0.1]).map(view);
  return { corners, spine: null, turnY: 0, turnZ: 0, opacity, frame: steadyFrame(corners.filter((_, i) => opacity[i] > 0), box, settle) };
}
