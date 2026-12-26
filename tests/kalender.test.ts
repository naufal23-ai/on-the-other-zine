import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import {
  MONTHS,
  changeYear,
  daysInMonth,
  defaultYear,
  firstColumn,
  holidayNames,
  holidaysIn,
  monthCells,
  parseDays,
  projectYear,
} from "../src/lib/calendar.ts";
import { BASE, DESK_LEAVES, DESK_PAGES, DESK_STAND, DESK_STICKERS, GLUE, LEAN, PANEL, deskLayout, leafPages } from "../src/lib/desk.ts";
import {
  DIORAMA_CARDS,
  DIORAMA_PAGES,
  DIORAMA_STAND,
  SLOT_DEPTH,
  STAND_FOLDS,
  STAND_NET,
  STAND_PARTS,
  WINDOW,
  dioramaHole,
  dioramaLayout,
} from "../src/lib/diorama.ts";
import { deskLeaf, deskStand, dioramaStand } from "../src/lib/fold-calendars.ts";
import { createFoldModel, foldPose, readerStops, type Vec3 } from "../src/lib/fold.ts";
import { impose, pageSizeAt, pageSizeMm, sheetGeometry } from "../src/lib/imposition.ts";
import { RING_CARDS, RING_HOLES } from "../src/lib/ring.ts";
import { createProject } from "../src/lib/starter.ts";
import { ZINE_TEMPLATES, canSwapPages, describeJob, fixedPageCount, pageLabel } from "../src/lib/templates.ts";
import { insidePolygon } from "../src/lib/tunnel.ts";
import type { Pt } from "../src/lib/twist.ts";

const PAPERS = ["A4", "A3", "A3+"] as const;
const CALENDARS = [
  ["desk-calendar", DESK_PAGES],
  ["ring-calendar", RING_CARDS],
  ["diorama-calendar", DIORAMA_PAGES],
] as const;
const gap = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

test("tanggal 1 jatuh di hari yang benar", () => {
  // 1 Januari 2027 Jumat, 1 Februari 2027 Senin, 1 Agustus 2027 Minggu.
  assert.equal(firstColumn(2027, 1), 4);
  assert.equal(firstColumn(2027, 2), 0);
  assert.equal(firstColumn(2027, 8), 6);
  assert.equal(daysInMonth(2027, 2), 28);
  assert.equal(daysInMonth(2028, 2), 29);
  for (let year = 2026; year <= 2032; year++) {
    MONTHS.forEach((_, m) => {
      const cells = monthCells(year, m + 1);
      assert.equal(cells.length, daysInMonth(year, m + 1));
      for (const { day, col, row } of cells) {
        assert.equal((new Date(Date.UTC(year, m, day)).getUTCDay() + 6) % 7, col);
        assert.ok(row < 6);
      }
    });
  }
});

test("tanggal merah 2027 sesuai SKB: 18 libur nasional, 8 cuti bersama", () => {
  const all = MONTHS.flatMap((_, m) => holidaysIn(2027, m + 1));
  assert.equal(all.filter((h) => !h.leave).length, 18);
  assert.equal(all.filter((h) => h.leave).length, 8);
  assert.deepEqual(holidayNames(2027, 3), [
    "8 Nyepi",
    "10-11 Idulfitri",
    "26 Wafat Yesus Kristus",
    "28 Paskah",
    "Cuti bersama 9, 12, 15, 25",
  ]);
  // Tahun yang SKB-nya belum ada hanya berisi yang tanggalnya tetap.
  assert.equal(MONTHS.flatMap((_, m) => holidaysIn(2030, m + 1)).length, 5);
});

test("ganti tahun mengubah kotak tanggal dan tulisannya sekaligus", () => {
  for (const [template] of CALENDARS) {
    const { pages } = createProject(template);
    const from = projectYear(pages)!;
    const later = changeYear(pages, 2031);
    assert.equal(projectYear(later), 2031);
    const words = later.flatMap((p) => p.elements).flatMap((e) => (e.type === "text" ? [e.text] : []));
    assert.ok(words.some((w) => w.replace("\n", "").includes("2031")), template);
    assert.ok(!words.some((w) => w.replace("\n", "").includes(String(from))), template);
    assert.deepEqual(changeYear(later, from).map((p) => p.elements.length), pages.map((p) => p.elements.length));
  }
  assert.equal(defaultYear(new Date(2026, 11, 27)), 2027);
  assert.equal(defaultYear(new Date(2027, 1, 1)), 2027);
  assert.deepEqual(parseDays("3, 17 dan 21; 40, 3"), [3, 17, 21]);
});

test("semua yang dicetak muat di area cetak printer dan tidak bertumpuk", () => {
  for (const [template, total] of CALENDARS) {
    for (const paper of PAPERS) {
      const { paperW, paperH } = sheetGeometry(paper, false);
      const { sides } = impose(template, paper, false, total);
      for (const side of sides) {
        side.cells.forEach((a, i) => {
          assert.ok(a.x - a.bleed.left >= 4.9 && a.x + a.w + a.bleed.right <= paperW - 4.9, `${template} ${paper} x`);
          assert.ok(a.y - a.bleed.top >= 4.9 && a.y + a.h + a.bleed.bottom <= paperH - 4.9, `${template} ${paper} y`);
          for (const b of side.cells.slice(i + 1)) {
            const apartX = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w);
            const apartY = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);
            // Dua bleed 3 mm harus muat di antaranya.
            assert.ok(Math.max(apartX, apartY) >= 5.99, `${template} ${paper} terlalu rapat`);
          }
        });
      }
    }
  }
});

test("kalender meja: balik daun jatuh tepat di belakang depannya", () => {
  for (const paper of PAPERS) {
    const { sides, sheetCount, geometry } = impose("desk-calendar", paper, false, DESK_PAGES);
    assert.equal(sheetCount, 5);
    const at = (face: string, page: number) =>
      sides.flatMap((s) => s.cells.map((c) => ({ ...c, sheet: s.sheet, face: s.face }))).find((c) => c.face === face && c.page === page);
    for (let i = 0; i < DESK_LEAVES; i++) {
      const [recto, verso] = leafPages(i);
      const [a, b] = [at("depan", recto)!, at("belakang", verso)!];
      assert.equal(a.sheet, b.sheet);
      // Balik di sisi pendek: x tercermin, y tetap, dan keduanya tegak.
      assert.ok(Math.abs(a.x + a.w - (geometry.paperW - b.x)) < 1e-9 && Math.abs(a.y - b.y) < 1e-9);
      assert.equal(a.rotation, 0);
      assert.equal(b.rotation, 0);
    }
    assert.equal(sides.flatMap((s) => s.cells).filter((c) => c.page === DESK_STICKERS).length, 3);
    // Tiap lembar punya dua sisi, jadi seluruh berkas aman dicetak bolak-balik.
    assert.equal(sides.length, sheetCount * 2);
    sides.forEach((s, i) => assert.equal(s.face, i % 2 ? "belakang" : "depan"));
  }
});

test("kalender meja: di depan tanggalnya, di seberang gambar bulan yang sama", () => {
  const model = createFoldModel("desk-calendar", 1.45, DESK_PAGES);
  const stops = readerStops("desk-calendar")!.stops;
  MONTHS.forEach((name, m) => {
    const stop = stops[m + 1];
    const { corners } = foldPose(model, stop.at);
    // Terluar di tiap sisi: daun dengan sudut gantung paling jauh dari dudukan.
    const flipped = m + 1;
    const front = model.panels[flipped].front.page as number;
    const back = model.panels[flipped - 1].back.page as number;
    assert.equal(pageLabel("desk-calendar", front - 1, DESK_PAGES), `Tanggal ${name}`);
    assert.equal(pageLabel("desk-calendar", back - 1, DESK_PAGES), `Gambar ${name}`);
    assert.deepEqual(stop.pages, [front - 1, back - 1]);
    // Yang sudah dibalik dan yang belum menggantung di dua sisi yang berbeda.
    assert.ok(gap(corners[flipped - 1][2], corners[flipped][2]) > BASE * 0.9);
  });
});

test("dudukan segitiga menutup rapat dan daunnya bersandar di luar", () => {
  const [front, back, base, tab] = deskStand([0, 0, 0], 1);
  assert.ok(gap(front[2], back[1]) < 1e-9 && gap(back[2], base[1]) < 1e-9);
  // Ujung alas bertemu tepi bawah panel depan; tab menempel di balik panel itu.
  assert.ok(gap(base[2], front[1]) < 1e-9);
  assert.ok(Math.abs(gap(tab[0], tab[3]) - GLUE) < 1e-9);
  const down: Vec3 = [0, -Math.cos(LEAN), Math.sin(LEAN)];
  assert.ok(gap(tab[3], front[0].map((v, i) => v - down[i] * GLUE)) < 1e-9);
  // Tegak: kedua panel berakhir di ketinggian yang sama.
  assert.ok(Math.abs(front[0][1] - back[3][1]) < 1e-9);
  for (const [i, flipped] of [[0, 0], [12, 0], [0, 1], [11, 1]]) {
    const low = deskLeaf(i, [0, 0, 0], flipped)[3];
    const panel = Math.abs(low[1]) * Math.tan(LEAN);
    assert.ok(Math.abs(low[2]) > panel, `daun ${i} menembus dudukan`);
    // Bibir dudukan mengintip di bawah daun.
    assert.ok(low[1] > -PANEL * Math.cos(LEAN));
  }
});

test("kalender kartu: tiap bulan sekali, sampulnya di lembar sendiri", () => {
  const { sides } = impose("ring-calendar", "A4", false, RING_CARDS);
  assert.deepEqual(sides.map((s) => s.cells.map((c) => c.page)), [[2, 3, 4], [5, 6, 7], [8, 9, 10], [11, 12, 13], [1, 1, 1]]);
  assert.ok(sides.every((s) => s.holes!.length === 6 && s.holes!.every((h) => !h.optional)));
  const { w, h } = pageSizeMm("ring-calendar", "A4", false);
  assert.ok(Math.abs(w - 89.7) < 0.1 && Math.abs(h - 183) < 0.1);
  // Pembolong satu lubang menjangkau sekitar 10 mm dari tepi.
  for (const [, v] of RING_HOLES) assert.ok(v * h < 10 && v * h - 2.5 > 4);
});

test("kalender diorama: lubang tiap kartu satu potongan di dalam jendela", () => {
  for (let i = 0; i < DIORAMA_CARDS; i++) {
    const hole = dioramaHole(i)!;
    for (const [x, y] of hole) {
      assert.ok(x >= WINDOW.left - 1e-9 && x <= WINDOW.right + 1e-9);
      assert.ok(y >= WINDOW.top - 1e-9 && y <= WINDOW.bottom + 1e-9);
    }
    // Atas dan bawah lubang tidak pernah bersentuhan: selalu ada celah untuk melihat ke belakang.
    for (let x = WINDOW.left + 3; x < WINDOW.right - 3; x += 1) {
      const open = Array.from({ length: 100 }, (_, k): Pt => [x + 0.013, WINDOW.top + (k / 100) * (WINDOW.bottom - WINDOW.top)]).filter((p) => insidePolygon(hole, p));
      assert.ok(open.length >= 5, `kartu ${i + 1} tertutup di x ${x}`);
    }
  }
  assert.equal(dioramaHole(DIORAMA_STAND - 1), null);
});

test("kalender diorama: dari depan semua lapis kelihatan, dan sisanya tembus", () => {
  const seen = Array.from({ length: DIORAMA_CARDS }, () => 0);
  let through = 0;
  for (let x = WINDOW.left + 0.5; x < WINDOW.right; x++) {
    for (let y = WINDOW.top + 0.5; y < WINDOW.bottom; y++) {
      const first = seen.findIndex((_, i) => !insidePolygon(dioramaHole(i)!, [x, y]));
      if (first < 0) through++;
      else seen[first]++;
    }
  }
  seen.forEach((count, i) => assert.ok(count > 45, `kartu ${i + 1} hanya terlihat ${count}`));
  assert.ok(through > 500, `celah tembus ${through}`);
});

test("dudukan diorama: baloknya menutup dan alurnya muat semua kartu", () => {
  assert.equal(STAND_FOLDS.length, 8);
  const parts = dioramaStand([0, 0, 0], 1);
  const part = (id: string) => parts[STAND_PARTS.findIndex((p) => p.id === id)];
  // Ujung dinding depan kembali ke awal alas.
  assert.ok(gap(part("dinding-depan")[3], part("alas")[0]) < 1e-9);
  assert.ok(Math.abs(part("atas-depan")[0][1] - part("atas-belakang")[0][1]) < 1e-9);
  // Alas alur menggantung di atas alas balok.
  assert.ok(part("dasar-alur")[0][1] > part("alas")[0][1]);
  for (const paper of PAPERS) {
    const { paperW, paperH } = sheetGeometry(paper, false);
    const { h, net } = dioramaLayout(paperW, paperH);
    const slot = 0.05 * h;
    // Art carton 260 gsm sekitar 0,32 mm.
    assert.ok(slot > DIORAMA_CARDS * 0.32 && slot < 15, `${paper}: alur ${slot}`);
    assert.ok(Math.abs(net.h - STAND_NET * h) < 1e-9);
    assert.ok(SLOT_DEPTH * h > 10);
  }
});

test("gerak ketiga kalender: tidak melar, tidak melompat, dan sahih", () => {
  for (const [template, total] of CALENDARS) {
    const { w, h } = pageSizeMm(template, "A4", false);
    const model = createFoldModel(template, w / h, total);
    const start = foldPose(model, 0).corners;
    const sizes = start.map((c) => [gap(c[0], c[1]), gap(c[1], c[2])]);
    let previous: Vec3[] | null = null;
    for (let step = 0; step <= 800; step++) {
      const { corners, rings } = foldPose(model, step / 800);
      corners.forEach((c, i) => {
        assert.ok(c.flat().every(Number.isFinite));
        // Lembar yang sedang berpindah tempat boleh menyusut sedikit, tidak boleh melar.
        assert.ok(gap(c[0], c[1]) < sizes[i][0] + 1e-6 && gap(c[1], c[2]) < sizes[i][1] + 1e-6, `${template} ${model.panels[i].id}`);
      });
      if (rings) assert.equal(rings.centers.length, model.rings!.count);
      const now = corners.flat();
      if (previous) assert.ok(now.every((p, k) => gap(p, previous![k]) < 0.45), `${template} melompat di ${step / 800}`);
      previous = now;
    }
  }
});

test("spesifikasi, label, dan contoh bawaan", () => {
  for (const [template, total] of CALENDARS) {
    assert.equal(fixedPageCount(template), total);
    assert.equal(ZINE_TEMPLATES[template].category, "kalender");
    const project = createProject(template);
    assert.equal(project.pages.length, total);
    assert.equal(canSwapPages(template, 1, 2, total), false);
    assert.equal(new Set(project.pages.map((p) => p.label)).size, total);
    const elements = project.pages.flatMap((p) => p.elements);
    assert.deepEqual(elements.flatMap((e) => (e.type === "calendar" ? [e.month] : [])), MONTHS.map((_, m) => m + 1));
    for (const el of elements) if (el.type === "image") assert.ok(existsSync(`public${el.src}`), el.src);
    // Contoh bawaan tidak boleh memunculkan peringatan jarak aman di sisi kiri dan kanan.
    project.pages.forEach((page, i) => {
      const { w } = pageSizeAt(template, "A4", false, i, total);
      for (const el of page.elements) {
        if (el.type !== "text" || Math.abs(el.rotation) >= 1) continue;
        assert.ok((el.x / 100) * w >= 4.5 && ((100 - el.x - el.width) / 100) * w >= 4.5, `${template} ${page.label}: ${el.text}`);
      }
    });
    // Mulai kosong tetap menyediakan nama bulan, tahun, dan kotak tanggalnya, tanpa isi lain.
    const blank = createProject(template, "kosong").pages.filter((p) => p.elements.length);
    assert.equal(blank.length, 12);
    blank.forEach((page, m) => {
      const [grid] = page.elements.filter((e) => e.type === "calendar");
      const words = page.elements.flatMap((e) => (e.type === "text" ? [e.text.toUpperCase()] : []));
      assert.deepEqual(words, [MONTHS[m].toUpperCase(), String(grid.type === "calendar" && grid.year)]);
      assert.equal(page.elements.length, 3);
    });
    for (const { at, pages } of readerStops(template)!.stops) {
      assert.ok(at >= 0 && at <= 1 && pages.every((i) => i >= 0 && i < total));
    }
    assert.match(readFileSync("supabase/schema.sql", "utf8"), new RegExp(`'${template}'`));
  }
  assert.equal(describeJob({ templateId: "desk-calendar", paperSize: "A4", withMarks: false, pageCount: 28 }).paper, "5 lembar A4");
  const net = pageSizeAt("desk-calendar", "A4", false, DESK_STAND - 1, DESK_PAGES);
  const { w, h } = deskLayout(297, 210);
  assert.ok(Math.abs(net.w - w) < 1e-9 && Math.abs(net.h - h * (PANEL * 2 + BASE + GLUE)) < 1e-9);
});
