import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TWIST_CREASES,
  TWIST_FACES,
  TWIST_PIECES,
  type Pt,
} from "../src/lib/twist.ts";
import { clipPolygon, impose, pageSizeMm, posterSizeMm } from "../src/lib/imposition.ts";
import { createFoldModel, foldPose } from "../src/lib/fold.ts";

/** Affine 2D: [a, b, c, d, e, f] artinya x' = a x + b y + e, y' = c x + d y + f. */
type Affine = [number, number, number, number, number, number];

const apply = (m: Affine, [x, y]: Pt): Pt => [m[0] * x + m[1] * y + m[4], m[2] * x + m[3] * y + m[5]];
const compose = (m: Affine, n: Affine): Affine => [
  m[0] * n[0] + m[1] * n[2],
  m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2],
  m[2] * n[1] + m[3] * n[3],
  m[0] * n[4] + m[1] * n[5] + m[4],
  m[2] * n[4] + m[3] * n[5] + m[5],
];
const det = (m: Affine) => m[0] * m[3] - m[1] * m[2];

/** Pantulan di garis lewat a dan b: lipatan rata 180°. */
function reflect([ax, ay]: Pt, [bx, by]: Pt): Affine {
  const len = Math.hypot(bx - ax, by - ay);
  const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
  const r: Affine = [2 * ux * ux - 1, 2 * ux * uy, 2 * ux * uy, 2 * uy * uy - 1, 0, 0];
  const moved = apply(r, [ax, ay]);
  r[4] = ax - moved[0];
  r[5] = ay - moved[1];
  return r;
}

/** Posisi akhir tiap bidang, dihitung hanya dari pola lipatnya. */
function foldedTransforms(): Map<string, Affine> {
  const done = new Map<string, Affine>([["wajik", [1, 0, 0, 1, 0, 0]]]);
  while (done.size < TWIST_FACES.length) {
    for (const face of TWIST_FACES) {
      if (done.has(face.id) || !face.parent || !done.has(face.parent)) continue;
      done.set(face.id, compose(done.get(face.parent)!, reflect(...face.hinge!)));
    }
  }
  return done;
}

function inside(p: Pt, poly: Pt[]): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [a, b] = [poly[i], poly[(i + 1) % poly.length]];
    const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (Math.abs(cross) < 1e-9) continue;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}

const area = (poly: Pt[]) =>
  Math.abs(
    poly.reduce((s, [x, y], i) => {
      const [nx, ny] = poly[(i + 1) % poly.length];
      return s + x * ny - nx * y;
    }, 0)
  ) / 2;

const near = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;

/** Titik halaman (0..2) yang dicetak di titik lembar s. */
function pagePoint(piece: (typeof TWIST_PIECES)[number], s: Pt): Pt {
  const [cx, cy] = [piece.at[0] + 1, piece.at[1] + 1];
  const rad = (-piece.rotation * Math.PI) / 180;
  const [dx, dy] = [s[0] - cx, s[1] - cy];
  return [1 + dx * Math.cos(rad) - dy * Math.sin(rad), 1 + dx * Math.sin(rad) + dy * Math.cos(rad)];
}

test("pola lipat kincir bisa dilipat rata di setiap simpul", () => {
  for (const v of [[2, 1], [3, 2], [2, 3], [1, 2]] as Pt[]) {
    const lines = TWIST_CREASES.filter((c) => near(c.from, v) || near(c.to, v)).map((c) => {
      const other = near(c.from, v) ? c.to : c.from;
      return { angle: Math.atan2(other[1] - v[1], other[0] - v[0]), crease: c.crease };
    });
    assert.equal(lines.length, 4);
    lines.sort((a, b) => a.angle - b.angle);
    const sectors = lines.map((l, i) => {
      const next = lines[(i + 1) % lines.length].angle + (i === lines.length - 1 ? 2 * Math.PI : 0);
      return next - l.angle;
    });
    // Kawasaki: jumlah sudut selang-seling 180°. Maekawa: lembah − gunung = ±2.
    assert.ok(Math.abs(sectors[0] + sectors[2] - Math.PI) < 1e-9);
    const valleys = lines.filter((l) => l.crease === "lembah").length;
    assert.equal(Math.abs(valleys - (4 - valleys)), 2);
  }
});

test("bidang-bidang kincir menutupi seluruh lembar tanpa celah", () => {
  const total = TWIST_FACES.reduce((s, f) => s + area(f.corners), 0);
  assert.ok(Math.abs(total - 16) < 1e-9);
});

test("tertutup jadi persegi 2 × 2 di tengah", () => {
  const folded = foldedTransforms();
  for (const face of TWIST_FACES) {
    for (const corner of face.corners) {
      const [x, y] = apply(folded.get(face.id)!, corner);
      assert.ok(x > 1 - 1e-9 && x < 3 + 1e-9 && y > 1 - 1e-9 && y < 3 + 1e-9, face.id);
    }
  }
});

test("potongan sampul jatuh tepat di tempatnya setelah dilipat", () => {
  const folded = foldedTransforms();
  for (const piece of TWIST_PIECES) {
    const mid: Pt = [
      piece.clip.reduce((s, p) => s + p[0], 0) / piece.clip.length,
      piece.clip.reduce((s, p) => s + p[1], 0) / piece.clip.length,
    ];
    // Titik sampel: titik tengah dan titik dekat setiap sudut potongan.
    const samples: Pt[] = [mid, ...piece.clip.map((p): Pt => [p[0] * 0.8 + mid[0] * 0.2, p[1] * 0.8 + mid[1] * 0.2])];
    for (const s of samples) {
      const front: Pt = piece.face === "depan" ? s : [4 - s[0], s[1]];
      const face = TWIST_FACES.find((f) => inside(front, f.corners));
      assert.ok(face, `titik ${s} tidak ada di bidang mana pun`);
      const m = folded.get(face.id)!;
      const f = apply(m, front);
      const c = pagePoint(piece, s);
      // Sampul depan dilihat dari arah sisi depan wajik; sampul belakang dari baliknya.
      const expected: Pt = piece.page === 1 ? [c[0] + 1, c[1] + 1] : [3 - c[0], c[1] + 1];
      assert.ok(near(f, expected), `hal ${piece.page} di ${face.id}: ${f} ≠ ${expected}`);
      // Sisi kertas yang menghadap pembaca harus sisi yang dicetak.
      const facesViewer = det(m) > 0 ? "depan" : "belakang";
      const seen = piece.page === 1 ? facesViewer : facesViewer === "depan" ? "belakang" : "depan";
      assert.equal(seen, piece.face, `hal ${piece.page} di ${face.id} terbalik sisi`);
    }
  }
});

test("tiap sampul tertutup penuh oleh potongannya", () => {
  for (const page of [1, 2]) {
    const total = TWIST_PIECES.filter((p) => p.page === page).reduce((s, p) => s + area(p.clip), 0);
    assert.ok(Math.abs(total - 4) < 1e-9, `sampul ${page}: ${total}`);
  }
});

test("imposisi kincir: persegi di tengah lembar, sampul seperempat luas", () => {
  for (const paper of ["A4", "A3", "A3+"] as const) {
    for (const marks of [false, true]) {
      const plan = impose("square-twist", paper, marks);
      const g = plan.geometry;
      assert.equal(g.trimW, g.trimH);
      assert.ok(Math.abs(g.trimX + g.trimW / 2 - g.paperW / 2) < 1e-9);
      assert.deepEqual(pageSizeMm("square-twist", paper, marks), { w: g.trimW / 2, h: g.trimW / 2 });
      assert.deepEqual(posterSizeMm(paper, marks, "square-twist"), { w: g.trimW, h: g.trimW });
      assert.equal(plan.sheetCount, 1);
      assert.equal(plan.sides.length, 2);
      const lines = plan.sides[0].lines;
      assert.equal(lines.filter((l) => l.kind === "lipat").length, 12);
      assert.equal(lines.filter((l) => l.kind === "gunting").length, marks ? 0 : 2);
    }
  }
  assert.deepEqual(pageSizeMm("square-twist", "A3", false), { w: 148.5, h: 148.5 });
});

test("imposisi kincir memakai tabel potongan apa adanya", () => {
  const plan = impose("square-twist", "A3", true);
  const g = plan.geometry;
  const u = g.trimW / 4;
  const [front, back] = plan.sides;
  assert.equal(front.cells[0].page, "poster");
  assert.equal(back.cells[0].backgroundOnly, true);
  const cut = [...front.cells.slice(1), ...back.cells.slice(1)];
  assert.equal(cut.length, TWIST_PIECES.length);
  for (const cell of cut) {
    const units = cell.clip!.map(([x, y]): Pt => [(x - g.trimX) / u, (y - g.trimY) / u]);
    const piece = TWIST_PIECES.find((p) => p.clip.every((c, i) => near(c, units[i])));
    assert.ok(piece);
    assert.equal(cell.page, piece.page);
    assert.equal(cell.rotation, piece.rotation);
  }
});

test("potongan dilebarkan: bleed di tepi lembar, tumpukan tipis di dalam", () => {
  const g = impose("square-twist", "A3", true).geometry;
  const u = g.trimW / 4;
  const at = ([x, y]: Pt): Pt => [g.trimX + x * u, g.trimY + y * u];
  // Ujung sudut kiri atas: dua tepi di garis potong, satu diagonal di dalam.
  const tip = clipPolygon([[0, 0], [1, 0], [0, 1]].map((p) => at(p as Pt)), g, 0.25);
  const minX = Math.min(...tip.map((p) => p[0]));
  const minY = Math.min(...tip.map((p) => p[1]));
  assert.ok(Math.abs(minX - (g.trimX - g.bleed)) < 1e-9);
  assert.ok(Math.abs(minY - (g.trimY - g.bleed)) < 1e-9);
  // Diagonalnya hanya bergeser 0,25 mm ke luar.
  const shift = (p: Pt) => (p[0] - g.trimX + (p[1] - g.trimY) - u) / Math.SQRT2;
  assert.ok(tip.some((p) => Math.abs(shift(p) - 0.25) < 1e-9));
});

test("simulator 3D kincir: bidang kaku, berakhir di posisi lipatan yang benar", () => {
  const model = createFoldModel("square-twist", 1);
  const sheetPanels = TWIST_FACES.length;
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const corners = foldPose(model, Math.min(1, t), 0).corners;
    TWIST_FACES.forEach((face, i) => {
      for (let a = 0; a < 4; a++) {
        for (let b = a + 1; b < 4; b++) {
          const flat = Math.hypot(face.corners[a][0] - face.corners[b][0], face.corners[a][1] - face.corners[b][1]);
          const [p, q] = [corners[i][a], corners[i][b]];
          const now = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
          assert.ok(Math.abs(now - flat) < 1e-9, `${face.id} melar @${t}`);
        }
      }
    });
  }
  const folded = foldedTransforms();
  const end = foldPose(model, 1, 0).corners;
  TWIST_FACES.forEach((face, i) => {
    face.corners.forEach((c, k) => {
      const [x, y] = apply(folded.get(face.id)!, c);
      const p = end[i][k];
      assert.ok(Math.abs(p[0] - (x - 2)) < 1e-9 && Math.abs(p[1] - (2 - y)) < 1e-9, face.id);
      assert.ok(Math.abs(p[2]) < 1e-9, `${face.id} belum rata`);
    });
  });
  // Kartu sampul: depan paling dekat penonton, belakang paling jauh, keduanya tegak.
  const pose = foldPose(model, 1);
  const zs = pose.corners.map((c) => c[0][2]);
  assert.equal(Math.max(...zs), zs[sheetPanels]);
  assert.equal(Math.min(...zs), zs[sheetPanels + 1]);
  assert.equal(model.panels[sheetPanels].front.page, 1);
  assert.equal(model.panels[sheetPanels + 1].back.page, 2);
  assert.deepEqual(pose.opacity?.slice(-2), [1, 1]);
  assert.deepEqual(foldPose(model, 0.5).opacity?.slice(-2), [0, 0]);
});
