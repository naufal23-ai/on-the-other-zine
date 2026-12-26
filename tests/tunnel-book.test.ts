import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { createFoldModel, foldPose, readerStops, type Vec3 } from "../src/lib/fold.ts";
import { impose, pageSizeMm, sheetGeometry } from "../src/lib/imposition.ts";
import { createProject } from "../src/lib/starter.ts";
import { describeJob, fixedPageCount } from "../src/lib/templates.ts";
import {
  HOLE_MARGIN,
  TAB,
  TUNNEL_ASPECT,
  TUNNEL_LAYERS,
  WALL,
  holeClip,
  insidePolygon,
  tunnelGuides,
  tunnelHole,
  tunnelLayout,
} from "../src/lib/tunnel.ts";
import type { Pt } from "../src/lib/twist.ts";

const PAPERS = ["A4", "A3", "A3+"] as const;
const gap = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
const crosses = (a: Pt, b: Pt, c: Pt, d: Pt) => {
  const side = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < -1e-9 && side(c, d, a) * side(c, d, b) < -1e-9;
};

test("lima lapis berlubang, layar belakang utuh", () => {
  assert.equal(Array.from({ length: TUNNEL_LAYERS }, (_, i) => tunnelHole(i)).filter(Boolean).length, 5);
  assert.equal(tunnelHole(5), null);
  assert.equal(holeClip(5), undefined);
  assert.deepEqual(tunnelGuides(5), []);
});

test("tiap lubang satu potongan utuh yang tidak memutus pinggir lapisnya", () => {
  for (let i = 0; i < 5; i++) {
    const hole = tunnelHole(i)!;
    for (const [x, y] of hole) {
      assert.ok(x >= HOLE_MARGIN - 1e-9 && x <= 100 - HOLE_MARGIN + 1e-9, `lapis ${i + 1}: x ${x}`);
      assert.ok(y >= HOLE_MARGIN - 1e-9 && y <= 85, `lapis ${i + 1}: y ${y}`);
    }
    hole.forEach((a, m) => {
      for (let n = m + 2; n < hole.length; n++) {
        if (m === 0 && n === hole.length - 1) continue;
        assert.ok(!crosses(a, hole[m + 1], hole[n], hole[(n + 1) % hole.length]), `lapis ${i + 1} memotong diri`);
      }
    });
  }
});

test("tab lem tersembunyi di balik pinggir setiap lubang", () => {
  assert.ok((TAB / TUNNEL_ASPECT) * 100 < HOLE_MARGIN);
});

test("dari depan, setiap lapis masih kelihatan lewat lubang di depannya", () => {
  for (let layer = 1; layer < TUNNEL_LAYERS; layer++) {
    let seen = 0;
    for (let x = 1; x < 100; x++) {
      for (let y = 1; y < 100; y++) {
        const open = (i: number) => insidePolygon(tunnelHole(i)!, [x, y]);
        const through = Array.from({ length: layer }, (_, i) => open(i)).every(Boolean);
        if (through && (layer === 5 || !open(layer))) seen++;
      }
    }
    assert.ok(seen > 150, `lapis ${layer + 1} hanya terlihat ${seen}`);
  }
});

test("lembar cetak: tiga lembar satu sisi, dua lapis per lembar", () => {
  for (const paper of PAPERS) {
    const { paperW, paperH } = sheetGeometry(paper, false);
    const { sides, sheetCount } = impose("tunnel-book", paper, false, 6);
    assert.equal(sheetCount, 3);
    assert.ok(sides.every((s) => s.face === "depan"));
    const pages = sides.flatMap((s) => s.cells.filter((c) => !c.backgroundOnly).map((c) => c.page));
    assert.deepEqual(pages, [1, 2, 3, 4, 5, 6]);
    for (const line of sides.flatMap((s) => s.lines)) {
      for (const x of [line.x1, line.x2]) assert.ok(x >= 9.99 && x <= paperW - 9.99);
      for (const y of [line.y1, line.y2]) assert.ok(y >= 9.99 && y <= paperH - 9.99);
    }
    // Lapis 1 tanpa sayap; lima lapis lain masing-masing enam garis lipat dan dua bidang lem.
    assert.equal(sides.flatMap((s) => s.lines.filter((l) => l.kind === "lipat")).length, 30);
    assert.equal(sides.flatMap((s) => s.notes ?? []).length, 10);
    const { w, h, wall } = tunnelLayout(paperW, paperH);
    assert.ok(Math.abs(w / h - TUNNEL_ASPECT) < 1e-9);
    assert.ok(Math.abs(wall / h - WALL) < 1e-9);
  }
});

const model = createFoldModel("tunnel-book", TUNNEL_ASPECT, 6);
const panel = (id: string) => model.panels.findIndex((p) => p.id === id);

test("sayap tersambung dan tidak melar di sepanjang gerakan", () => {
  assert.equal(model.panels.length, 1 + 5 * 7);
  let previous: Vec3[] | null = null;
  for (let t = 0; t <= 1.00001; t += 0.005) {
    const { corners } = foldPose(model, Math.min(1, t), 0);
    for (let i = 2; i <= TUNNEL_LAYERS; i++) {
      const [mid, inner, outer, tab] = ["", "-kanan-dinding-dalam", "-kanan-dinding-luar", "-kanan-tab"].map(
        (part) => corners[panel(`lapis-${i}${part}`)]
      );
      assert.ok(gap(mid[1], inner[0]) < 1e-9 && gap(inner[1], outer[0]) < 1e-9 && gap(outer[1], tab[0]) < 1e-9);
      assert.ok(Math.abs(gap(inner[0], inner[1]) - WALL / 2) < 1e-9);
      assert.ok(Math.abs(gap(tab[0], tab[1]) - TAB) < 1e-9);
    }
    const now = corners.flat();
    if (previous) assert.ok(now.every((p, k) => gap(p, previous![k]) < 0.45), `melompat di t = ${t.toFixed(3)}`);
    previous = now;
  }
});

test("setelah dirakit, tiap tab menempel di punggung lapis di depannya", () => {
  for (const t of [0.53, 0.65, 0.77, 1]) {
    const { corners } = foldPose(model, t, 0);
    for (let i = 2; i <= TUNNEL_LAYERS; i++) {
      for (const [side, edge] of [["kiri", 0], ["kanan", 1]] as const) {
        const tab = corners[panel(`lapis-${i}-${side}-tab`)];
        const front = corners[panel(`lapis-${i - 1}`)];
        // Tepi luar tab berimpit dengan tepi lapis depannya.
        assert.ok(gap(tab[side === "kiri" ? 1 : 0], front[edge]) < 1e-9, `t ${t}, lapis ${i} ${side}`);
      }
    }
  }
});

test("di akhir, terowongan menghadap lurus ke pembaca", () => {
  const { corners } = foldPose(model, 1, 0);
  // Kemiringan bawaan kamera (x lalu y) membuat bingkainya tegak lurus layar.
  const [x, y] = [-0.42, 0.3];
  const seen = corners[panel("lapis-1")].map(([a, b, c]) => {
    const [p, q] = [a * Math.cos(y) + c * Math.sin(y), -a * Math.sin(y) + c * Math.cos(y)];
    return [p, b * Math.cos(x) - q * Math.sin(x), b * Math.sin(x) + q * Math.cos(x)];
  });
  assert.ok(seen.every((p) => Math.abs(p[2] - seen[0][2]) < 1e-9));
  assert.ok(Math.abs(seen[0][1] - seen[1][1]) < 1e-9);
});

test("spesifikasi, pembaca, dan contoh bawaan", () => {
  assert.equal(fixedPageCount("tunnel-book"), 6);
  assert.equal(readerStops("tunnel-book")?.stops.length, 3);
  assert.equal(readerStops("mini-8"), null);
  const info = describeJob({ templateId: "tunnel-book", paperSize: "A4", withMarks: false, pageCount: 6 });
  assert.equal(info.paper, "3 lembar A4");
  const { w, h } = pageSizeMm("tunnel-book", "A4", false);
  assert.ok(Math.abs(w - 184) < 0.5 && Math.abs(h - 92) < 0.5);
  for (const template of ["flexagon", "tunnel-book"] as const) {
    for (const el of createProject(template).pages.flatMap((p) => p.elements)) {
      if (el.type === "image") assert.ok(existsSync(`public${el.src}`), el.src);
    }
  }
});
