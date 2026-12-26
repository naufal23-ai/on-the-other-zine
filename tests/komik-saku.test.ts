import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { restingLeaves } from "../src/lib/fold-pocket.ts";
import { createFoldModel, foldPose, type Vec3 } from "../src/lib/fold.ts";
import { impose, pageSizeMm, sheetGeometry } from "../src/lib/imposition.ts";
import {
  POCKET_ASPECT,
  POCKET_PAGE_COUNTS,
  foldCount,
  foldPages,
  isPocketTotal,
  pocketLabel,
  resizePocketPages,
  spineMm,
} from "../src/lib/pocket.ts";
import { createProject } from "../src/lib/starter.ts";
import { canSwapPages, describeJob, pageLabel } from "../src/lib/templates.ts";

const PAPERS = ["A4", "A3", "A3+"] as const;
const near = (a: number, b: number, by = 1e-6) => Math.abs(a - b) <= by;
const gap = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

test("tiap halaman dicetak sekali dan baliknya halaman yang benar", () => {
  for (const total of POCKET_PAGE_COUNTS) {
    for (const paper of PAPERS) {
      const { sides, sheetCount } = impose("pocket-comic", paper, false, total);
      const { paperW } = sheetGeometry(paper, false);
      const printed = sides.flatMap((s) => s.cells.filter((c) => !c.backgroundOnly).map((c) => c.page as number));
      assert.deepEqual([...printed].sort((a, b) => a - b), Array.from({ length: total }, (_, i) => i + 1));
      assert.equal(sheetCount, 1 + Math.ceil(foldCount(total) / (paper === "A4" ? 1 : 2)));
      for (const front of sides.filter((s) => s.face === "depan")) {
        const back = sides.find((s) => s.sheet === front.sheet && s.face === "belakang")!;
        for (const cell of front.cells.filter((c) => !c.backgroundOnly)) {
          const page = cell.page as number;
          // Halaman ganjil dibalik jadi halaman berikutnya, genap jadi sebelumnya.
          const other = back.cells.find((c) => near(c.x, paperW - cell.x - cell.w, 1e-6))!;
          assert.equal(other.page, page % 2 ? page + 1 : page - 1, `${paper} ${total} halaman ${page}`);
        }
      }
    }
  }
});

test("semua muat di area cetak dan ukuran jadinya 10 × 18,5 cm", () => {
  for (const paper of PAPERS) {
    const { w, h } = pageSizeMm("pocket-comic", paper, false);
    assert.ok(near(w / h, POCKET_ASPECT) && w > 99 && w <= 100, `${paper} ${w}`);
    const { paperW, paperH } = sheetGeometry(paper, false);
    for (const total of POCKET_PAGE_COUNTS) {
      for (const { cells } of impose("pocket-comic", paper, false, total).sides) {
        for (const c of cells) {
          assert.ok(c.x - c.bleed.left >= 4.9 && c.x + c.w + c.bleed.right <= paperW - 4.9, paper);
          assert.ok(c.y - c.bleed.top >= 4.9 && c.y + c.h + c.bleed.bottom <= paperH - 4.9, paper);
        }
      }
    }
  }
});

test("punggung sampul selebar tumpukannya, dan garis goresnya di sisi dalam", () => {
  assert.equal(spineMm(36), 2.5);
  assert.ok(spineMm(52) > spineMm(20));
  const [outside, inside] = impose("pocket-comic", "A4", false, 36).sides;
  assert.equal(outside.lines.filter((l) => l.kind === "lipat").length, 0);
  const folds = inside.lines.filter((l) => l.kind === "lipat");
  assert.equal(folds.length, 2);
  assert.ok(near(Math.abs(folds[0].x1 - folds[1].x1), spineMm(36)));
  const strip = outside.cells.find((c) => c.backgroundOnly)!;
  assert.equal(strip.page, 1);
  assert.ok(near(strip.w, spineMm(36)));
});

test("lipatan ditumpuk: tiap lembar memuat empat halaman berurutan", () => {
  assert.deepEqual(foldPages(0), [3, 4, 5, 6]);
  assert.deepEqual(foldPages(7), [31, 32, 33, 34]);
  assert.ok(isPocketTotal(36) && !isPocketTotal(34) && !isPocketTotal(4));
  assert.throws(() => impose("pocket-comic", "A4", false, 30));
});

test("lembarnya kaku selama bergerak dan bukunya terbuka di bentang yang menyambung", () => {
  for (const total of [20, 36, 52]) {
    const model = createFoldModel("pocket-comic", POCKET_ASPECT, total);
    let before: Vec3[][] | null = null;
    for (let i = 0; i <= 400; i++) {
      const { corners } = foldPose(model, i / 400);
      corners.forEach(([a, b, c, d], p) => {
        if (p !== 1) assert.ok(near(gap(a, b), 1, 1e-6) && near(gap(b, c), 1 / POCKET_ASPECT, 1e-6), model.panels[p].id);
        assert.ok(near(gap(a, d), 1 / POCKET_ASPECT, 1e-6));
      });
      // Tidak ada yang melompat di antara dua saat yang berdekatan.
      if (before) corners.forEach((c, p) => assert.ok(Math.max(...c.map((v, k) => gap(v, before![p][k]))) < 0.75, `${model.panels[p].id} di ${i / 400}`));
      before = corners;
    }
    const rest = restingLeaves(foldCount(total));
    const leaf = (i: number) => model.panels[3 + i];
    assert.equal(rest % 2, 1);
    assert.equal((leaf(rest).front.page as number) - (leaf(rest - 1).front.page as number), 1);
  }
});

test("jumlah halaman berubah tanpa menyentuh sampul", () => {
  const pages = Array.from({ length: 36 }, (_, i) => `h${i + 1}`);
  const thin = resizePocketPages(pages, 20, () => "baru");
  assert.equal(thin.length, 20);
  assert.deepEqual([thin[0], thin[1], thin[18], thin[19]], ["h1", "h2", "h35", "h36"]);
  const thick = resizePocketPages(thin, 44, () => "baru");
  assert.equal(thick.length, 44);
  assert.equal(thick.filter((p) => p === "baru").length, 24);
  assert.deepEqual(thick.slice(-2), ["h35", "h36"]);
});

test("nama halaman, tukar halaman, dan contoh isinya", () => {
  assert.equal(pageLabel("pocket-comic", 0, 36), "Sampul depan");
  assert.equal(pocketLabel(2, 36), "Isi 1");
  assert.equal(pocketLabel(33, 36), "Isi 32");
  assert.equal(pageLabel("pocket-comic", 34, 36), "Balik sampul belakang");
  assert.ok(!canSwapPages("pocket-comic", 1, 2, 36) && canSwapPages("pocket-comic", 2, 3, 36) && !canSwapPages("pocket-comic", 33, 34, 36));

  const { pages } = createProject("pocket-comic");
  assert.equal(pages.length, 36);
  const images = pages.flatMap((p) => p.elements).flatMap((e) => (e.type === "image" ? [e.src] : []));
  assert.equal(images.length, 16);
  for (const src of images) assert.ok(existsSync(`public${src}`), src);
  // Tiap cerita: judul di halaman kiri, panelnya di halaman kanan bentang yang sama.
  for (let i = 0; i < 15; i++) {
    const words = pages[3 + i * 2].elements.flatMap((e) => (e.type === "text" ? [e.text] : []));
    assert.ok(words.includes(`${i + 1}/15`));
    assert.ok(pages[4 + i * 2].elements.some((e) => e.type === "image" && e.src === `/art/komik-${i + 1}.svg`));
    // Kiri selalu halaman genap bernomor "Isi", jadi berhadapan dengan panelnya.
    assert.equal(pageLabel("pocket-comic", 3 + i * 2, 36), `Isi ${2 + i * 2}`);
  }
  assert.equal(describeJob({ templateId: "pocket-comic", paperSize: "A4", withMarks: false, pageCount: 36 }).finished, "100 × 185 mm");
});
