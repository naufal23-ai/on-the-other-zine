/** Kartu Sulam: letak di lembar, kisi lubang, pola yang ikut kartunya, huruf, simulator. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createFoldModel, foldPose } from "../src/lib/fold.ts";
import { STITCH_BANDS, STITCH_COVER, STITCH_GUIDE } from "../src/lib/fold-stitch.ts";
import { impose } from "../src/lib/imposition.ts";
import { stitchDraft } from "../src/lib/starter-stitch.ts";
import {
  GUIDE_PAGE,
  STITCH_CARD_MM,
  STITCH_CELLS,
  STITCH_EDGE,
  STITCH_LABELS,
  STITCH_MARGIN_MM,
  STITCH_PAGES,
  filledCells,
  fits,
  freeSpot,
  holesOf,
  isStitch,
  originOf,
  paintCells,
  placeRows,
  rewrite,
  stitchStats,
  syncGuide,
} from "../src/lib/stitch.ts";
import { STITCH_FONTS, STITCH_FONT_IDS, wordRows } from "../src/lib/stitch-fonts.ts";
import { MOTIF_GROUPS, STITCH_MOTIFS, crossesOf } from "../src/lib/stitch-motifs.ts";
import { SIMPLE_MOTIFS } from "../src/lib/stitch-motifs-simple.ts";
import type { PaperSizeId, StitchCanvasElement, ZinePage, ZineProject } from "../src/types/zine.ts";

const sew = (rows: string[], at: [number, number], extra: Partial<StitchCanvasElement> = {}): StitchCanvasElement => ({
  id: "s",
  type: "stitch",
  ...placeRows(rows, at),
  rotation: 0,
  zIndex: 1,
  color: "#aa0000",
  accent: "#ddaa00",
  label: "uji",
  ...extra,
});
const page = (elements: ZinePage["elements"]): ZinePage => ({ id: "p", label: "", backgroundColor: "#ffffff", elements }) as ZinePage;
const project = (pages: ZinePage[]) => ({ templateId: "stitch-card", pages }) as ZineProject;

test("kartu, pola, dan penutup seukuran, di dalam margin, dan cukup dua lembar", () => {
  for (const paper of ["A4", "A3", "A3+"] as PaperSizeId[]) {
    const plan = impose("stitch-card", paper, true, STITCH_PAGES);
    assert.equal(plan.sides.length, 2);
    for (const side of plan.sides) {
      assert.equal(side.cells.length, paper === "A4" ? 2 : 4);
      side.cells.forEach((c, i) => {
        assert.deepEqual([c.w, c.h], [STITCH_CARD_MM, STITCH_CARD_MM]);
        assert.ok(c.x >= STITCH_MARGIN_MM && c.y >= STITCH_MARGIN_MM, `${paper}: margin kiri atas`);
        assert.ok(c.x + c.w <= plan.geometry.paperW - STITCH_MARGIN_MM && c.y + c.h <= plan.geometry.paperH - STITCH_MARGIN_MM, `${paper}: margin kanan bawah`);
        for (const other of side.cells.slice(i + 1)) {
          assert.ok(Math.abs(other.x - c.x) >= c.w + 6 - 1e-6 || Math.abs(other.y - c.y) >= c.h + 6 - 1e-6, "bleed bertumpuk");
        }
      });
    }
  }
});

test("hanya kartunya yang dicetak tanpa benang", () => {
  const cells = impose("stitch-card", "A4", true, STITCH_PAGES).sides.flatMap((s) => s.cells);
  assert.deepEqual(cells.map((c) => [c.page, Boolean(c.bare)]), [[1, true], [1, true], [GUIDE_PAGE + 1, false], [2, false]]);
});

test("pola tusuk mengikuti kartunya dan berhenti berubah sendiri", () => {
  const note = { id: "catatan", type: "text" } as unknown as ZinePage["elements"][number];
  const before = project([page([sew(["##"], [10, 10])]), page([]), page([note])]);
  const after = syncGuide(before);
  const copy = after.pages[GUIDE_PAGE].elements.find(isStitch)!;
  assert.ok(copy.guide);
  assert.deepEqual(holesOf([copy]), holesOf(before.pages[0].elements));
  assert.ok(after.pages[GUIDE_PAGE].elements.some((el) => el.id === "catatan"), "catatan pembuat hilang");
  assert.equal(syncGuide(after), after);
  const emptied = syncGuide({ ...after, pages: [page([]), ...after.pages.slice(1)] });
  assert.deepEqual(emptied.pages[GUIDE_PAGE].elements.map((el) => el.id), ["catatan"]);
});

test("kotak bertetangga berbagi lubang", () => {
  assert.equal(holesOf([sew(["#"], [5, 5])]).length, 4);
  assert.equal(holesOf([sew(["##"], [5, 5])]).length, 6);
  // Dua sulaman bertumpuk dihitung satu kali.
  const twice = [sew(["##"], [5, 5]), sew(["##"], [5, 5], { id: "t" })];
  assert.equal(stitchStats(twice).crosses, 2);
  assert.equal(stitchStats(twice).holes, 6);
});

test("mengisi dan membuang kotak melebar dan menyusut tanpa menggeser sisanya", () => {
  const start = sew(["##"], [10, 10]);
  const wide = { ...start, ...paintCells(start, [[13, 12]], "#")! };
  assert.deepEqual(wide.rows, ["##..", "....", "...#"]);
  assert.deepEqual(originOf(wide), [10, 10]);
  const cut = { ...wide, ...paintCells(wide, [[10, 10], [11, 10]], ".")! };
  assert.deepEqual([cut.rows, originOf(cut)], [["#"], [13, 12]]);
  assert.equal(paintCells(cut, [[13, 12]], "."), null);
  assert.equal(paintCells(null, [[-1, 0], [STITCH_CELLS, 0]], "#"), null);
});

test("letak sulaman bolak-balik lewat persen tanpa bergeser", () => {
  for (let c = 0; c <= STITCH_CELLS - 3; c++) assert.deepEqual(originOf(sew(["###"], [c, STITCH_CELLS - 1])), [c, STITCH_CELLS - 1]);
  assert.deepEqual(originOf(sew(["###"], [99, 99])), [STITCH_CELLS - 3, STITCH_CELLS - 1]);
});

test("tiap huruf sulam lengkap, sama tinggi, dan muat", () => {
  for (const font of STITCH_FONT_IDS) {
    for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") {
      const rows = wordRows(ch, font);
      assert.equal(rows.length, STITCH_FONTS[font].height, `${font} ${ch}`);
      assert.equal(new Set(rows.map((r) => r.length)).size, 1, `${font} ${ch}: baris tidak sama panjang`);
      assert.ok(rows.join("").includes("#"), `${font} ${ch} kosong`);
    }
    const shapes = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((ch) => wordRows(ch, font).join("/"));
    assert.equal(new Set(shapes).size, 26, `${font}: ada dua huruf yang bentuknya sama`);
    const small = "abcdefghijklmnopqrstuvwxyz";
    if (STITCH_FONTS[font].glyphs.a) {
      const shapes = [...small].map((ch) => wordRows(ch, font));
      assert.equal(new Set(shapes.map((rows) => rows.join("/"))).size, 26, `${font}: huruf kecilnya kembar`);
      assert.ok(shapes.every((rows) => rows.length === STITCH_FONTS[font].height));
    } else assert.deepEqual(wordRows("ibu", font), wordRows("IBU", font));
    for (const [ch, rows] of Object.entries(STITCH_FONTS[font].glyphs)) {
      assert.equal(rows.length, STITCH_FONTS[font].height, `${font} ${ch}`);
      assert.match(rows.join(""), /^[#o.]+$/, `${font} ${ch}`);
      assert.equal(new Set(rows.map((r) => r.length)).size, 1, `${font} ${ch}: baris tidak sama panjang`);
    }
  }
  assert.equal(wordRows("   ", "kotak").length, 0);
});

test("huruf kecil yang bersambung selalu bersentuhan dengan tetangganya", () => {
  const small = [..."abcdefghijklmnopqrstuvwxyz"];
  for (const font of STITCH_FONT_IDS.filter((id) => STITCH_FONTS[id].joined)) {
    const { glyphs } = STITCH_FONTS[font];
    for (const a of small) {
      for (const b of small) {
        const touch = glyphs[a].some((row, r) => row.endsWith("#") && [-1, 0, 1].some((d) => glyphs[b][r + d]?.startsWith("#")));
        assert.ok(touch, `${font}: ${a} dan ${b} terputus`);
        assert.equal(wordRows(a + b, font)[0].length, glyphs[a][0].length + glyphs[b][0].length);
      }
    }
  }
});

test("nama tiap font muat ditulis dengan hurufnya sendiri, paling banyak dua baris", () => {
  for (const font of STITCH_FONT_IDS) {
    const { name } = STITCH_FONTS[font];
    // Yang lebar memang untuk beberapa huruf saja.
    const few = { beloved: 3, florian: 3, prangko: 4 }[font as string];
    const text = few ? name.slice(0, few) : name.length > 6 ? `${name.slice(0, 5)}\n${name.slice(5)}` : name;
    const rows = wordRows(text, font);
    assert.ok(fits(rows) && rows[0].length <= STITCH_CELLS - STITCH_EDGE * 2, `${font}: ${rows[0]?.length} kotak`);
  }
});

test("tulisan yang diganti tetap di tengah yang sama, yang kepanjangan ditolak", () => {
  const el = sew(wordRows("IBU", "kecil"), [15, 20], { text: "IBU", font: "kecil" });
  const next = { ...el, ...rewrite(el, "BUDI")! };
  const middle = (e: StitchCanvasElement) => originOf(e)[0] + e.rows[0].length / 2;
  assert.ok(Math.abs(middle(next) - middle(el)) <= 0.5);
  assert.equal(rewrite(el, "KEPANJANGAN SEKALI INI"), null);
  assert.equal(rewrite(el, " "), null);
});

test("motif bawaan rapi, dan sulaman baru mencari tempat kosong", () => {
  for (const m of STITCH_MOTIFS) {
    assert.ok(fits(m.rows), m.id);
    assert.equal(new Set(m.rows.map((r) => r.length)).size, 1, `${m.id}: baris tidak sama panjang`);
    assert.match(m.rows.join(""), /^[#o.]+$/);
  }
  const block = sew(Array(20).fill("#".repeat(39)), [3, 3]);
  const spot = sew(["###", "###"], [0, 0]);
  const placed = { ...spot, ...freeSpot(spot.rows, [block]) };
  const taken = new Set(filledCells(block).map(({ at }) => at.join()));
  assert.ok(filledCells(placed).every(({ at }) => !taken.has(at.join())), "menimpa sulaman lain");
  assert.ok(filledCells(placed).every(({ at: [c, r] }) => !taken.has(`${c},${r - 1}`)), "menempel ke sulaman lain");
});

test("motif simpel memang simpel, muat di batas lubang, dan tidak kembar", () => {
  for (const m of SIMPLE_MOTIFS) {
    // Bingkai mengelilingi seluruh kartu, jadi sedikit lebih banyak.
    assert.ok(crossesOf(m) <= (m.id === "bingkai" ? 80 : 60), `${m.id}: ${crossesOf(m)} silang`);
    assert.ok(Math.max(m.rows.length, m.rows[0].length) <= STITCH_CELLS - STITCH_EDGE * 2, m.id);
    const used = m.rows.map((row) => /[#o]/.test(row));
    assert.ok(used[0] && used[used.length - 1], `${m.id}: baris kosong di tepi`);
  }
  assert.equal(new Set(STITCH_MOTIFS.map((m) => m.id)).size, STITCH_MOTIFS.length);
  assert.equal(new Set(STITCH_MOTIFS.map((m) => m.rows.join("/"))).size, STITCH_MOTIFS.length);
  for (const group of Object.keys(MOTIF_GROUPS)) assert.ok(STITCH_MOTIFS.some((m) => m.group === group), group);
});

test("contohnya lengkap dan lubangnya cukup jauh dari tepi", () => {
  const { pages } = stitchDraft();
  assert.equal(pages.length, STITCH_PAGES);
  assert.equal(STITCH_LABELS.length, STITCH_PAGES);
  for (const [c, r] of holesOf(pages[0].elements)) {
    assert.ok(Math.min(c, r) >= STITCH_EDGE && Math.max(c, r) <= STITCH_CELLS - STITCH_EDGE, `lubang ${c},${r} terlalu ke tepi`);
  }
});

test("simulator: panel kaku, tersulam semua, lalu berakhir menghadap depan", () => {
  const model = createFoldModel("stitch-card", 1, STITCH_PAGES);
  for (let i = 0; i <= 200; i++) {
    const pose = foldPose(model, i / 200);
    assert.equal(pose.corners.length, model.panels.length);
    pose.corners.forEach((quad, k) => {
      const len = (a: number, b: number) => Math.hypot(...quad[a].map((v, d) => v - quad[b][d]));
      const tall = k >= 2 && k < STITCH_COVER ? 1 / STITCH_BANDS : 1;
      for (const [a, b, want] of [[0, 1, 1], [1, 2, tall], [2, 3, 1], [3, 0, tall]]) assert.ok(Math.abs(len(a, b) - want) < 1e-6, `t=${i / 200} panel ${k}`);
    });
    for (const o of pose.opacity ?? []) assert.ok(o >= 0 && o <= 1, `t=${i / 200}: opacity ${o}`);
  }
  const end = foldPose(model, 1);
  assert.ok(end.opacity!.slice(2, STITCH_COVER).every((o) => o === 1));
  assert.equal(end.opacity![STITCH_GUIDE], 0);
  assert.ok(end.corners[0][1][0] > end.corners[0][0][0], "kartunya terbalik di akhir");
});
