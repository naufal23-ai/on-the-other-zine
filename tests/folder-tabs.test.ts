import assert from "node:assert/strict";
import { test } from "node:test";
import { createFoldModel, foldPose } from "../src/lib/fold.ts";
import {
  FOLDER_SECTIONS,
  NOTCH_DEPTH,
  SPINE_MM,
  TAB_DEPTH,
  canSwapFolderPages,
  folderCutaways,
  folderGuides,
  folderLabel,
  folderLayout,
  folderSlot,
  folderTotal,
  isFolderTotal,
  isWidePage,
  notchSpan,
  resizeFolderPages,
  tabSpan,
} from "../src/lib/folder.ts";
import { impose, pageSizeAt, pageSizeMm, sheetGeometry, type SheetSide } from "../src/lib/imposition.ts";
import { createProject, normalizeProject } from "../src/lib/starter.ts";
import {
  TEMPLATE_LIST,
  ZINE_TEMPLATES,
  canSwapPages,
  describeJob,
  fixedPageCount,
  formatMm,
  pageLabel,
} from "../src/lib/templates.ts";

const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;
const PAPERS = ["A4", "A3", "A3+"] as const;

test("folder-tabs terdaftar: bolak-balik, digunting, tanpa poster, jumlah halaman bebas", () => {
  const spec = ZINE_TEMPLATES["folder-tabs"];
  assert.ok(TEMPLATE_LIST.some((t) => t.id === "folder-tabs"));
  assert.equal(spec.isDuplex, true);
  assert.equal(spec.needsCut, true);
  assert.equal(spec.poster, undefined);
  assert.equal(fixedPageCount("folder-tabs"), null);
});

test("jumlah halaman: 4 halaman folder + 5 booklet kelipatan 4", () => {
  assert.equal(folderTotal(4), 24);
  assert.equal(folderTotal(12), 64);
  for (const ok of [24, 44, 64]) assert.ok(isFolderTotal(ok), String(ok));
  for (const bad of [8, 9, 14, 19, 29]) assert.ok(!isFolderTotal(bad), String(bad));
});

test("urutan halaman dan labelnya", () => {
  const total = 24;
  assert.deepEqual(folderSlot(0, total), { kind: "folder", part: "sampul-depan" });
  assert.deepEqual(folderSlot(23, total), { kind: "folder", part: "sampul-belakang" });
  assert.deepEqual(folderSlot(2, total), { kind: "booklet", section: 0, page: 1, pages: 4 });
  assert.deepEqual(folderSlot(21, total), { kind: "booklet", section: 4, page: 4, pages: 4 });
  const labels = Array.from({ length: total }, (_, i) => folderLabel(i, total));
  assert.deepEqual(labels.slice(0, 7), [
    "Sampul depan folder",
    "Dalam sampul depan",
    "(0) Sampul",
    "(0) Halaman 2",
    "(0) Halaman 3",
    "(0) Sampul belakang",
    "(1) Sampul",
  ]);
  assert.equal(labels[22], "Dalam sampul belakang");
  assert.equal(pageLabel("folder-tabs", 6, total), "(1) Sampul");
  // Halaman lebar: hanya lembar sampul tiap booklet (2 halaman × 5 booklet).
  // Keempat halaman folder selebar badan booklet, sehingga seluruh tab menjorok di luar map.
  const wide = labels.filter((_, i) => isWidePage(i, total));
  assert.equal(wide.length, 2 * FOLDER_SECTIONS);
  assert.ok(!isWidePage(0, total) && !isWidePage(1, total));
  assert.ok(!isWidePage(total - 2, total) && !isWidePage(total - 1, total));
});

test("ukuran: map selebar badan booklet, tab menjorok 6,5%, muat di area potong", () => {
  for (const paper of PAPERS) {
    for (const marks of [false, true]) {
      const g = sheetGeometry(paper, marks);
      const L = folderLayout(g.trimW, g.trimH);
      assert.ok(near(2 * L.panel + L.spine, g.trimW));
      assert.ok(near(L.tab, L.page * TAB_DEPTH));
      assert.ok(near(L.notch, L.page * NOTCH_DEPTH));
      assert.equal(L.spine, SPINE_MM);
      assert.deepEqual(pageSizeMm("folder-tabs", paper, marks), { w: L.page, h: g.trimH });
      // Halaman folder selebar badan booklet (bukan termasuk tab).
      assert.deepEqual(pageSizeAt("folder-tabs", paper, marks, 0, 24), { w: L.page, h: g.trimH });
      assert.deepEqual(pageSizeAt("folder-tabs", paper, marks, 1, 24), { w: L.page, h: g.trimH });
      // Indeks 2 & 3 = sampul & balik sampul booklet (0): lebar booklet + tab.
      assert.deepEqual(pageSizeAt("folder-tabs", paper, marks, 2, 24), { w: L.panel, h: g.trimH });
      assert.deepEqual(pageSizeAt("folder-tabs", paper, marks, 3, 24), { w: L.panel, h: g.trimH });
      assert.deepEqual(pageSizeAt("folder-tabs", paper, marks, 4, 24), { w: L.page, h: g.trimH });
      assert.deepEqual(pageSizeAt("folder-tabs", paper, marks, 5, 24), { w: L.page, h: g.trimH });
    }
  }
  const L = folderLayout(420, 297);
  assert.equal(
    describeJob({ templateId: "folder-tabs", paperSize: "A3", withMarks: false, pageCount: 24 }).finished,
    formatMm({ w: L.page, h: 297 })
  );
});

/** Kotak tiap halaman bernomor di satu sisi (tanpa punggung yang hanya warna latar). */
const pagesOf = (side: SheetSide) => side.cells.filter((c) => !c.backgroundOnly);

test("imposisi: setiap halaman dicetak tepat sekali, folder di lembar 1", () => {
  for (const total of [24, 44, 64]) {
    const plan = impose("folder-tabs", "A3", false, total);
    const S = (total - 4) / 5;
    assert.equal(plan.sheetCount, 1 + FOLDER_SECTIONS * (S / 4));
    assert.equal(plan.sides.length, plan.sheetCount * 2);
    const printed = plan.sides.flatMap((s) => pagesOf(s).map((c) => c.page)).sort((a, b) => Number(a) - Number(b));
    assert.deepEqual(printed, Array.from({ length: total }, (_, i) => i + 1));
    assert.deepEqual(pagesOf(plan.sides[0]).map((c) => c.page), [total, 1]);
    assert.deepEqual(pagesOf(plan.sides[1]).map((c) => c.page), [2, total - 1]);
    assert.equal(plan.sides[0].group, "Folder");
    assert.equal(plan.sides[2].group, "Booklet (0)");
    assert.equal(plan.sides.at(-1)!.group, "Booklet (4)");
  }
  assert.throws(() => impose("folder-tabs", "A3", false, 8));
});

test("dibalik di sisi pendek, tiap halaman jatuh tepat di balik pasangannya", () => {
  for (const paper of PAPERS) {
    for (const marks of [false, true]) {
      const total = 44;
      const plan = impose("folder-tabs", paper, marks, total);
      const mid = plan.geometry.paperW;
      const verso = (p: number) => {
        if (p === 1) return 2;
        if (p === total) return total - 1;
        return p % 2 === 1 ? p + 1 : p - 1;
      };
      for (let i = 0; i < plan.sides.length; i += 2) {
        const [front, back] = [plan.sides[i], plan.sides[i + 1]];
        for (const cell of pagesOf(front)) {
          const other = pagesOf(back).find((c) => c.page === verso(cell.page as number));
          assert.ok(other, `hal ${cell.page} tanpa pasangan di ${paper}`);
          assert.ok(near(other.x, mid - (cell.x + cell.w), 1e-6), `hal ${cell.page} ≠ ${other.page}`);
          assert.ok(near(other.w, cell.w, 1e-6));
        }
      }
    }
  }
});

test("tab membagi penuh tinggi 0..1 tanpa tumpang tindih; coakan sampul depan sejajar tab tengah", () => {
  const total = 24;
  const plan = impose("folder-tabs", "A3", false, total);
  const g = plan.geometry;
  const L = folderLayout(g.trimW, g.trimH);
  const edgeR = g.trimX + g.trimW / 2 + L.page;
  assert.equal(tabSpan(0)[0], 0);
  assert.equal(tabSpan(FOLDER_SECTIONS - 1)[1], 1);
  for (let s = 0; s < FOLDER_SECTIONS; s++) {
    const front = plan.sides[2 + 2 * s];
    const cover = front.cells.find((c) => c.page === 3 + s * 4)!;
    assert.ok(near(cover.w, L.panel), "sampul booklet selebar badan + tab");
    const tip = front.lines.filter((l) => l.kind === "gunting" && near(l.x1, edgeR + L.tab) && near(l.x2, edgeR + L.tab));
    assert.equal(tip.length, 1);
    const [a, b] = tabSpan(s);
    assert.ok(tip[0].y1 > g.trimY + a * g.trimH && tip[0].y2 < g.trimY + b * g.trimH);
    if (s > 0) assert.ok(tabSpan(s - 1)[1] < a, "tab bertumpuk");
  }
  // Coakan sampul depan folder sejajar dengan tab (1)–(3) dan masuk sedalam L.notch.
  const [nTop, nBottom] = notchSpan();
  assert.ok(near(nTop, 0.2) && near(nBottom, 0.8));
  const folderR = g.trimX + g.trimW / 2 + L.spine / 2 + L.page;
  const notch = plan.sides[0].lines.filter((l) => l.kind === "gunting" && l.x1 > g.trimX + g.trimW / 2);
  assert.equal(notch.length, 5);
  assert.ok(near(Math.min(...notch.map((l) => Math.min(l.x1, l.x2))), folderR - L.notch));
});

test("semua yang dicetak muat di kertas, termasuk bleed tepi depan", () => {
  for (const paper of PAPERS) {
    for (const marks of [false, true]) {
      const plan = impose("folder-tabs", paper, marks, 64);
      const g = plan.geometry;
      for (const side of plan.sides) {
        for (const c of side.cells) {
          assert.ok(c.x - c.bleed.left > -1e-6, `${paper} ${side.sheet} kiri`);
          assert.ok(c.x + c.w + c.bleed.right < g.paperW + 1e-6, `${paper} ${side.sheet} kanan`);
          assert.ok(c.y - c.bleed.top > -1e-6 && c.y + c.h + c.bleed.bottom < g.paperH + 1e-6);
        }
        for (const l of side.lines) {
          for (const x of [l.x1, l.x2]) assert.ok(x > -1e-6 && x < g.paperW + 1e-6);
        }
      }
    }
  }
});

test("bagian terbuang: tab kanan di sampul, cerminannya di halaman 2, coakan miring di sampul depan map", () => {
  const total = 24;
  const area = (poly: Array<[number, number]>) =>
    Math.abs(poly.reduce((s, [x, y], i) => {
      const [nx, ny] = poly[(i + 1) % poly.length];
      return s + x * ny - nx * y;
    }, 0)) / 2;
  const cover = folderCutaways(2, total);
  const verso = folderCutaways(3, total);
  assert.equal(cover.length, 2);
  // Jalur tab dikurangi luas trapesium tab (0) = bagian terbuang.
  const strip = 100 - 100 / (1 + TAB_DEPTH);
  const [a, b] = tabSpan(0);
  // Tab (0): bahu atas miring 0,6% (tepi atas), bahu bawah miring 1,6%.
  const tabArea = strip * ((b - a) * 100 - ((0.006 + 0.016) / 2) * 100);
  assert.ok(near(cover.reduce((s, p) => s + area(p), 0), strip * 100 - tabArea, 1e-6));
  assert.ok(cover.flat().every(([x]) => x >= 100 - strip - 1e-9));
  assert.ok(verso.flat().every(([x]) => x <= strip + 1e-9));
  // Coakan sampul depan map: trapesium masuk sedalam NOTCH_DEPTH di rentang 20%–80%.
  const frontNotch = folderCutaways(0, total);
  const insideNotch = folderCutaways(1, total);
  assert.equal(frontNotch.length, 1);
  assert.equal(insideNotch.length, 1);
  assert.ok(frontNotch[0].every(([x]) => x >= 100 - NOTCH_DEPTH * 100 - 1e-9));
  assert.ok(insideNotch[0].every(([x]) => x <= NOTCH_DEPTH * 100 + 1e-9));
  assert.equal(folderCutaways(22, total).length, 0);
  assert.equal(folderCutaways(23, total).length, 0);
  assert.equal(folderCutaways(4, total).length, 0, "halaman isi tidak terpotong");
  assert.ok(folderGuides(2, total).some((g) => g.style === "sambungan"));
  assert.ok(folderGuides(0, total).every((g) => g.style === "terbuang"));
});

test("tukar halaman hanya antar halaman isi booklet", () => {
  const total = 24;
  assert.ok(canSwapFolderPages(4, 5, total));
  assert.ok(!canSwapFolderPages(3, 4, total), "halaman 2 booklet bertab");
  assert.ok(!canSwapFolderPages(0, 1, total), "halaman map tidak ditukar");
  assert.ok(!canSwapPages("folder-tabs", 0, 1, total));
  assert.ok(canSwapPages("folder-tabs", 4, 5, total));
  assert.ok(!canSwapPages("folder-tabs", 22, 23, total));
  assert.ok(canSwapPages("saddle-stitch", 0, 1, 8));
  assert.ok(!canSwapPages("tulip-fold", 1, 2, 3));
});

test("ubah halaman per booklet: halaman folder dan sampul belakang booklet tetap", () => {
  const pages = Array.from({ length: 24 }, (_, i) => `p${i}`);
  let n = 0;
  const grown = resizeFolderPages(pages, 8, () => `baru${n++}`);
  assert.equal(grown.length, 44);
  assert.deepEqual([grown[0], grown[1], grown[42], grown[43]], ["p0", "p1", "p22", "p23"]);
  assert.deepEqual(grown.slice(2, 10), ["p2", "p3", "p4", "baru0", "baru1", "baru2", "baru3", "p5"]);
  const back = resizeFolderPages(grown, 4, () => "x");
  assert.deepEqual(back, pages);
});

test("contoh: 24 halaman berlabel, garis potong menyala, label tab di jalur tab", () => {
  const project = createProject("folder-tabs");
  assert.equal(project.pages.length, 24);
  assert.equal(project.includeFoldLines, true);
  project.pages.forEach((p, i) => assert.equal(p.label, pageLabel("folder-tabs", i, 24)));
  const strip = 100 - 100 / (1 + TAB_DEPTH);
  for (let s = 0; s < FOLDER_SECTIONS; s++) {
    const cover = project.pages[2 + s * 4];
    const label = cover.elements.find((el) => el.type === "text" && el.rotation === 90);
    assert.ok(label, `(${s}) tanpa label tab`);
    const cx = label.x + label.width / 2;
    const cy = label.y + label.height / 2;
    assert.ok(cx > 100 - strip && cx < 100);
    const [a, b] = tabSpan(s);
    assert.ok(cy > a * 100 && cy < b * 100);
  }
});

test("proyek folder lama dengan jumlah halaman salah dilengkapi", () => {
  const old = { ...createProject("saddle-stitch"), templateId: "folder-tabs" as const };
  assert.equal(old.pages.length, 8);
  const fixed = normalizeProject(old);
  assert.equal(fixed.pages.length, 24);
  assert.equal(fixed.pages[0].id, old.pages[0].id);
  assert.equal(fixed.pages[2].label, "(0) Sampul");
  const fine = createProject("folder-tabs");
  assert.equal(normalizeProject(fine), fine);
});

test("simulator 3D: punggung datar, booklet berbalik bertahap, map menutup rapat", () => {
  const model = createFoldModel("folder-tabs", 0.65, 24);
  assert.equal(model.panels.length, 3 + 2 * FOLDER_SECTIONS);
  assert.deepEqual(model.panels.map((p) => p.front.page).slice(0, 5), [2, 2, 23, 5, 3]);
  const width = (c: number[][]) => Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]);
  const tabbed = 1 + TAB_DEPTH;
  const spineW = width(foldPose(model, 0).corners[1]);
  assert.ok(spineW > 0.03 && spineW < 0.08);
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const pose = foldPose(model, Math.min(1, t));
    // Semua panel kaku: lebar map = 1, punggung = tetap, booklet bertab = 1 + TAB_DEPTH.
    assert.ok(near(width(pose.corners[0]), 1), `folder depan @${t}`);
    assert.ok(near(width(pose.corners[1]), spineW), `punggung @${t}`);
    assert.ok(near(width(pose.corners[2]), 1), `folder belakang @${t}`);
    for (let s = 0; s < FOLDER_SECTIONS; s++) {
      assert.ok(near(width(pose.corners[3 + 2 * s]), 1));
      assert.ok(near(width(pose.corners[4 + 2 * s]), tabbed));
    }
  }
  const open = foldPose(model, 0);
  // Terbuka: sampul depan & booklet (0)-(3) di kiri, booklet (4) di kanan.
  assert.ok(open.corners[0].every((p) => p[0] <= 1e-9));
  assert.ok(open.corners[4 + 2 * 4].every((p) => p[0] >= -spineW - 1e-9));
  const mid = foldPose(model, 0.68);
  // Sebelum map menutup: semua booklet sudah rata di kanan, sampul depan masih di kiri.
  assert.ok(mid.corners[0].every((p) => p[0] <= 1e-9));
  assert.ok(mid.corners[4].every((p) => p[0] >= -spineW - 1e-9));
  const shut = foldPose(model, 1);
  const z = (i: number) => shut.corners[i][0][2];
  // Tertutup: sampul depan paling atas, (0) di atas (4), semua di kanan punggung.
  for (let i = 2; i < shut.corners.length; i++) assert.ok(z(0) > z(i));
  assert.ok(z(4) > z(4 + 2 * (FOLDER_SECTIONS - 1)));
  assert.ok(shut.corners.every((c) => c.every((p) => p[0] >= -1e-9)));
});
