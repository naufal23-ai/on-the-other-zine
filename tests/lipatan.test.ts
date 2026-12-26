import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bleedInPageSpace,
  impose,
  pageSizeMm,
  sheetGeometry,
} from "../src/lib/imposition.ts";
import {
  createFoldModel,
  foldPose,
  type FoldModel,
  type PanelFace,
  type Vec3,
} from "../src/lib/fold.ts";

const ASPECT = 1 / Math.SQRT2;
const TEMPLATES = ["mini-8", "saddle-stitch", "poster-fold"] as const;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dist = (a: Vec3, b: Vec3) => Math.hypot(...sub(a, b));
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;

/** Arah "atas" isi halaman di ruang 3D, dibaca dari UV-nya. */
function upVector(face: PanelFace, corners: Vec3[]): Vec3 {
  const top = face.uv.findIndex(([, v]) => v === 1);
  const u = face.uv[top][0];
  const bottom = face.uv.findIndex(([uu, v]) => v === 0 && uu === u);
  return sub(corners[top], corners[bottom]);
}

function pose(model: FoldModel, t: number) {
  return foldPose(model, t, 0).corners;
}

test("booklet: halaman bolak-balik jatuh di punggung yang sama", () => {
  for (const count of [4, 8, 12, 16, 24]) {
    const { sides, geometry } = impose("saddle-stitch", "A4", false, count);
    assert.equal(sides.length, count / 2);
    const seen = new Set<number>();
    for (let i = 0; i < sides.length; i += 2) {
      for (const cell of sides[i].cells) {
        const mirroredX = geometry.paperW - cell.x - cell.w;
        const behind = sides[i + 1].cells.find((c) => near(c.x, mirroredX));
        assert.ok(behind);
        const pair = [cell.page as number, behind.page as number].sort(
          (a, b) => a - b
        );
        assert.equal(pair[1] - pair[0], 1);
        assert.equal(pair[0] % 2, 1);
        pair.forEach((p) => seen.add(p));
      }
    }
    assert.equal(seen.size, count);
  }
});

test("booklet menolak jumlah halaman yang tidak bisa distaples", () => {
  assert.throws(() => impose("saddle-stitch", "A4", false, 10));
});

test("setiap halaman muncul tepat sekali", () => {
  for (const template of ["mini-8", "poster-fold"] as const) {
    const pages = impose(template, "A4", true)
      .sides.flatMap((s) => s.cells)
      .map((c) => c.page)
      .filter((p) => p !== "poster");
    assert.deepEqual([...pages].sort(), [1, 2, 3, 4, 5, 6, 7, 8]);
  }
});

test("poster lipat tidak punya garis gunting", () => {
  const lines = impose("poster-fold", "A3", true).sides.flatMap((s) => s.lines);
  assert.ok(lines.every((l) => l.kind === "lipat"));
});

test("A3+ dipotong pas menjadi A3 dan tanda potong muat di kertas", () => {
  const g = sheetGeometry("A3+", true);
  assert.deepEqual([g.trimW, g.trimH], [420, 297]);
  for (const paper of ["A4", "A3", "A3+"] as const) {
    const s = sheetGeometry(paper, true);
    assert.ok(Math.min(s.trimX, s.trimY) >= s.bleed + 5);
  }
  assert.deepEqual(pageSizeMm("saddle-stitch", "A3+", true), { w: 210, h: 297 });
});

test("bleed hanya di tepi luar lembar, dan ikut berputar", () => {
  const { cells } = impose("mini-8", "A4", true).sides[0];
  const five = cells.find((c) => c.page === 5)!;
  assert.deepEqual(bleedInPageSpace(five), {
    top: 0,
    right: 3,
    bottom: 3,
    left: 0,
  });
});

test("kertas tidak melar selama dilipat", () => {
  for (const template of TEMPLATES) {
    const model = createFoldModel(template, ASPECT, 8);
    for (let t = 0; t <= 1.0001; t += 0.02) {
      for (const [tl, tr, br, bl] of pose(model, Math.min(1, t))) {
        assert.ok(near(dist(tl, tr), 1), `${template} lebar @${t}`);
        assert.ok(near(dist(tl, bl), Math.SQRT2), `${template} tinggi @${t}`);
        assert.ok(near(dist(tl, br), Math.sqrt(3)), `${template} siku @${t}`);
      }
    }
  }
});

test("panel bertetangga tetap menempel kecuali di garis gunting", () => {
  for (const template of ["mini-8", "poster-fold"] as const) {
    const model = createFoldModel(template, ASPECT);
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const c = pose(model, Math.min(1, t));
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const a = c[row * 4 + col];
          const b = c[row * 4 + col + 1];
          assert.ok(near(dist(a[1], b[0]), 0) && near(dist(a[2], b[3]), 0));
        }
      }
      for (let col = 0; col < 4; col++) {
        if (template === "mini-8" && (col === 1 || col === 2)) continue;
        assert.ok(near(dist(c[col][3], c[4 + col][0]), 0));
        assert.ok(near(dist(c[col][2], c[4 + col][1]), 0));
      }
    }
  }
});

test("setelah dilipat semua halaman tegak dan sampul di depan", () => {
  for (const template of TEMPLATES) {
    const model = createFoldModel(template, ASPECT, 8);
    const corners = foldPose(model, 1).corners;
    const depth = new Map<number, number>();
    model.panels.forEach((panel, i) => {
      for (const face of [panel.front, panel.back]) {
        if (typeof face.page !== "number") continue;
        const up = upVector(face, corners[i]);
        assert.ok(up[1] > 1.4, `${template} hal ${face.page} tidak tegak`);
        depth.set(
          face.page,
          corners[i].reduce((sum, p) => sum + p[2], 0) / 4
        );
      }
    });
    const deepest = Math.min(...depth.values());
    const nearest = Math.max(...depth.values());
    assert.ok(near(depth.get(1)!, nearest, 0.02), `${template} sampul`);
    assert.ok(near(depth.get(8)!, deepest, 0.02), `${template} belakang`);
  }
});

test("mini zine: tiap daun berisi halaman ganjil-genap yang berurutan", () => {
  const model = createFoldModel("mini-8", ASPECT);
  const corners = pose(model, 1);
  const byPage = new Map(
    model.panels.map((p, i) => [p.front.page as number, corners[i]])
  );
  for (const odd of [1, 3, 5, 7]) {
    const key = (c: Vec3[]) =>
      c
        .map((p) => p.map((v) => (Math.round(v * 1e4) / 1e4 + 0).toFixed(4)).join())
        .sort()
        .join("|");
    assert.equal(key(byPage.get(odd)!), key(byPage.get(odd + 1)!));
  }
});
