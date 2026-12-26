import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FLEX_LEAVES,
  FLEX_LOOP,
  FLEX_PIECES,
  FLEX_STATES,
  HEXAGON,
  STRIP_OUTLINE,
  TRI_H,
  flexLayout,
  flexPoints,
  isVisible,
  stripPoints,
  tipAngle,
  type P3,
} from "../src/lib/flexagon.ts";
import { createFoldModel, foldPose, readerStops } from "../src/lib/fold.ts";
import { impose, pageSizeMm, sheetGeometry } from "../src/lib/imposition.ts";
import { createProject } from "../src/lib/starter.ts";
import { ZINE_TEMPLATES, describeJob, fixedPageCount } from "../src/lib/templates.ts";

const gap = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
const PAPERS = ["A4", "A3", "A3+"] as const;
const ALL = [...FLEX_STATES, FLEX_LOOP];

test("tiap halaman tersusun dari enam segitiga yang menutup segi enam tepat sekali", () => {
  for (const page of [1, 2, 3]) {
    const sectors = FLEX_PIECES.filter((p) => p.page === page).map((p) => {
      const [x, y] = [0, 1].map((k) => p.clip.reduce((s, c) => s + c[k], 0) / 3 - p.center[k]);
      // Batalkan putaran di lembar untuk melihat letaknya di halaman.
      const a = (Math.atan2(y, x) * 180) / Math.PI - p.rotation;
      return Math.round((((a % 360) + 360) % 360) / 30);
    });
    assert.deepEqual(sectors.sort((a, b) => a - b), [1, 3, 5, 7, 9, 11]);
  }
});

test("delapan belas potongan memakai semua sisi daun kecuali dua bidang lem", () => {
  const used = new Set(FLEX_PIECES.map((p) => `${p.leaf}-${p.side}`));
  assert.equal(used.size, 18);
  assert.ok(!used.has("0-depan") && !used.has("9-depan"));
});

test("pita yang digulung tepat menjadi segi enam pertama", () => {
  const rolled = stripPoints({ lift: 0, first: 1, second: 1, tab: 1 });
  FLEX_STATES[0].forEach((leaf, i) =>
    flexPoints(leaf, 0, true).forEach((p, k) => assert.ok(gap(p, rolled[i + k]) < 1e-9))
  );
});

test("saat dilentur kertasnya tidak sobek dan tidak melar", () => {
  for (const state of ALL) {
    for (const leaving of [true, false]) {
      for (let fold = 0; fold <= 1.0001; fold += 0.1) {
        const leaves = state.map((leaf) => flexPoints(leaf, Math.min(1, fold), leaving));
        for (const [a, b, c] of leaves) {
          for (const side of [gap(a, b), gap(b, c), gap(a, c)]) assert.ok(Math.abs(side - 1) < 1e-9);
        }
        for (let i = 0; i < FLEX_LEAVES - 1; i++) {
          assert.ok(gap(leaves[i][1], leaves[i + 1][0]) < 1e-9);
          assert.ok(gap(leaves[i][2], leaves[i + 1][1]) < 1e-9);
        }
        // Daun pertama dan terakhir dilem, jadi selalu berimpit.
        leaves[0].forEach((p: P3, k) => assert.ok(gap(p, leaves[9][k]) < 1e-9));
      }
    }
  }
});

test("tiga sirip rapat adalah titik temu dua segi enam", () => {
  for (let k = 0; k < 3; k++) {
    ALL[k].forEach((leaf, i) => {
      const after = flexPoints(ALL[k + 1][i], 1, false);
      flexPoints(leaf, 1, true).forEach((p, v) => assert.ok(gap(p, after[v]) < 1e-9));
    });
  }
  assert.ok(Math.abs(tipAngle(Math.PI / 2) - Math.PI / 6) < 1e-9);
});

test("tiga kali lentur kembali memperlihatkan halaman pertama", () => {
  const visible = (state: (typeof ALL)[number]) =>
    state.flatMap((leaf, i) => (isVisible(i, leaf) ? [`${i}-${leaf.up}`] : [])).sort();
  assert.deepEqual(visible(FLEX_LOOP), visible(FLEX_STATES[0]));
  // Halaman 2 tidak tampak di sisi mana pun sebelum dilentur.
  const back = FLEX_STATES[0].map((leaf, i) => `${i}-${leaf.up === "depan" ? "belakang" : "depan"}`);
  const hidden = FLEX_PIECES.filter((p) => p.page === 2).map((p) => `${p.leaf}-${p.side}`);
  const outside = back.filter((_, i) => FLEX_STATES[0][i].place !== "atas");
  assert.ok(hidden.every((side) => !visible(FLEX_STATES[0]).includes(side) && !outside.includes(side)));
});

test("lembar cetak: dua pita kembar, satu sisi, muat di area cetak", () => {
  for (const paper of PAPERS) {
    const { paperW, paperH } = sheetGeometry(paper, false);
    const { sides, geometry } = impose("flexagon", paper, false, 3);
    assert.equal(sides.length, 1);
    assert.equal(sides[0].cells.length, 36);
    assert.equal(sides[0].notes?.length, 4);
    for (const { x1, y1, x2, y2 } of sides[0].lines) {
      for (const x of [x1, x2]) assert.ok(x >= 9.99 && x <= paperW - 9.99);
      for (const y of [y1, y2]) assert.ok(y >= 9.99 && y <= paperH - 9.99);
    }
    const { unit, strips, h } = flexLayout(paperW, paperH);
    assert.ok(Math.abs(strips[1] - strips[0] - 2 * TRI_H * unit - 6) < 1e-9);
    assert.ok(Math.abs(geometry.trimH - h) < 1e-9);
    assert.deepEqual(impose("flexagon", paper, true, 3), impose("flexagon", paper, false, 3));
  }
});

test("rusuk gunting punya bleed, rusuk lipat tidak", () => {
  const onOutline = (p: number[], q: number[]) =>
    STRIP_OUTLINE.some((a, i) => {
      const b = STRIP_OUTLINE[(i + 1) % STRIP_OUTLINE.length];
      // Titik ada di ruas a–b bila jaraknya ke kedua ujung pas sepanjang ruasnya.
      const on = (c: number[]) => Math.abs(gap(a, c) + gap(c, b) - gap(a, b)) < 1e-9;
      return on(p) && on(q);
    });
  for (const { clip, cutEdges } of FLEX_PIECES) {
    clip.forEach((p, i) => assert.equal(cutEdges[i], onOutline(p, clip[(i + 1) % 3])));
  }
});

test("simulator: panel selalu berhingga, dan daun bersambung dari pita sampai lentur", () => {
  const model = createFoldModel("flexagon", 2 / (2 * TRI_H), 3);
  assert.equal(model.panels.length, 20);
  let previous: number[][] | null = null;
  for (let t = 0; t <= 1.00001; t += 0.0025) {
    const { corners } = foldPose(model, Math.min(1, t), 0);
    const now = corners.flat();
    assert.ok(now.flat().every(Number.isFinite));
    // Ujung pita (3,5 sisi) yang mengayun setengah lingkaran paling cepat 0,46 per langkah.
    if (previous) assert.ok(now.every((p, i) => gap(p, previous![i]) < 0.5), `melompat di t = ${t.toFixed(3)}`);
    previous = now;
  }
});

test("di akhir putaran, halaman 1 tampil persis seperti di awal", () => {
  const model = createFoldModel("flexagon", 1.1547, 3);
  const { stops, loopAt } = readerStops("flexagon")!;
  const first = foldPose(model, stops[0].at, 0).corners;
  const last = foldPose(model, loopAt!, 0).corners;
  FLEX_STATES[0].forEach((leaf, i) => {
    if (!isVisible(i, leaf)) return;
    const panel = leaf.up === "depan" ? i : i + FLEX_LEAVES;
    first[panel].forEach((p, k) => assert.ok(gap(p, last[panel][k]) < 1e-9, `daun ${i}`));
  });
});

test("pembaca rak berputar tanpa ujung", () => {
  const reader = readerStops("flexagon");
  assert.deepEqual(reader?.stops.map((s) => s.pages), [[0], [1], [2]]);
  const model = createFoldModel("flexagon", 1.1547, 3);
  const at = (t: number) => foldPose(model, t).frame;
  assert.deepEqual(at(reader!.loopAt!), at(reader!.stops[0].at));
});

test("spesifikasi dan contoh bawaan", () => {
  assert.equal(fixedPageCount("flexagon"), 3);
  assert.equal(ZINE_TEMPLATES.flexagon.isDuplex, false);
  const project = createProject("flexagon");
  assert.equal(project.pages.length, 3);
  const info = describeJob({ templateId: "flexagon", paperSize: "A4", withMarks: false, pageCount: 3 });
  assert.equal(info.paper, "1 lembar A4, jadi 2 zine");
  assert.equal(info.sides, "Satu sisi saja");
  const { w, h } = pageSizeMm("flexagon", "A4", false);
  assert.ok(Math.abs(w - 100.7) < 0.1 && Math.abs(h - 87.2) < 0.1);
  assert.equal(HEXAGON.length, 6);
});
