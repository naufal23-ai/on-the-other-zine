import assert from "node:assert/strict";
import { test } from "node:test";
import { TULIP_CREASES, TULIP_FACES, TULIP_PIECES, tulipGuides } from "../src/lib/tulip.ts";
import type { Pt } from "../src/lib/twist.ts";
import { impose, pageSizeAt, pageSizeMm, posterSizeMm } from "../src/lib/imposition.ts";
import { createFoldModel, foldPose, tulipPoint } from "../src/lib/fold.ts";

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

function reflect([ax, ay]: Pt, [bx, by]: Pt): Affine {
  const len = Math.hypot(bx - ax, by - ay);
  const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
  const r: Affine = [2 * ux * ux - 1, 2 * ux * uy, 2 * ux * uy, 2 * uy * uy - 1, 0, 0];
  const moved = apply(r, [ax, ay]);
  r[4] = ax - moved[0];
  r[5] = ay - moved[1];
  return r;
}

/** Posisi akhir tiap bidang (dilihat dari sisi belakang), hanya dari pola lipatnya. */
function foldedTransforms(): Map<string, Affine> {
  const done = new Map<string, Affine>([["wajik", [1, 0, 0, 1, 0, 0]]]);
  while (done.size < TULIP_FACES.length) {
    for (const face of TULIP_FACES) {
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

const near = (a: Pt, b: Pt, eps = 1e-9) => Math.hypot(a[0] - b[0], a[1] - b[1]) < eps;
const DIAMOND: Pt[] = [[2, 0], [3, 1], [2, 2], [1, 1]];

/** Titik halaman (0..√2, y ke bawah) yang dicetak di titik lembar s. */
function pagePoint(piece: (typeof TULIP_PIECES)[number], s: Pt): Pt {
  const rad = (-piece.rotation * Math.PI) / 180;
  const [dx, dy] = [s[0] - piece.center[0], s[1] - piece.center[1]];
  const half = Math.SQRT2 / 2;
  return [half + dx * Math.cos(rad) - dy * Math.sin(rad), half + dx * Math.sin(rad) + dy * Math.cos(rad)];
}

/** Kebalikannya: titik halaman ke titik di bingkai dengan halaman berpusat c, diputar r. */
function placePage(p: Pt, c: Pt, rotation: number): Pt {
  const rad = (rotation * Math.PI) / 180;
  const half = Math.SQRT2 / 2;
  const [dx, dy] = [p[0] - half, p[1] - half];
  return [c[0] + dx * Math.cos(rad) - dy * Math.sin(rad), c[1] + dx * Math.sin(rad) + dy * Math.cos(rad)];
}

test("pola lipat tulip bisa dilipat rata di kedua simpul", () => {
  for (const v of [[1, 1], [3, 1]] as Pt[]) {
    const lines = TULIP_CREASES.filter((c) => near(c.from, v) || near(c.to, v)).map((c) => {
      const other = near(c.from, v) ? c.to : c.from;
      return { angle: Math.atan2(other[1] - v[1], other[0] - v[0]), crease: c.crease };
    });
    assert.equal(lines.length, 6);
    lines.sort((a, b) => a.angle - b.angle);
    const sectors = lines.map((l, i) => {
      const next = lines[(i + 1) % lines.length].angle + (i === lines.length - 1 ? 2 * Math.PI : 0);
      return next - l.angle;
    });
    // Kawasaki: jumlah sudut selang-seling 180°. Maekawa: lembah − gunung = ±2.
    assert.ok(Math.abs(sectors[0] + sectors[2] + sectors[4] - Math.PI) < 1e-9);
    const valleys = lines.filter((l) => l.crease === "lembah").length;
    assert.equal(Math.abs(valleys - (6 - valleys)), 2);
  }
});

test("bidang tulip menutupi seluruh lembar 4 × 2 tanpa celah", () => {
  const total = TULIP_FACES.reduce((s, f) => s + area(f.corners), 0);
  assert.ok(Math.abs(total - 8) < 1e-9);
  // Setiap garis lipat adalah engsel, atau tepi bersama dua bidang.
  for (const c of TULIP_CREASES) {
    const sharing = TULIP_FACES.filter((f) =>
      f.corners.some((p) => near(p, c.from)) && f.corners.some((p) => near(p, c.to))
    );
    assert.equal(sharing.length, 2, `${c.from}-${c.to}`);
  }
});

test("tertutup jadi persegi wajik, sampul depan dari dua ujung bertemu di tengah", () => {
  const folded = foldedTransforms();
  for (const face of TULIP_FACES) {
    const m = folded.get(face.id)!;
    for (const corner of face.corners) {
      const p = apply(m, corner);
      assert.ok(inside(p, DIAMOND), `${face.id} keluar wajik: ${p}`);
    }
  }
  // Tepi kiri dan kanan lembar menjadi satu belahan tegak di tengah wajik.
  const right = folded.get("ujung-kanan")!;
  const left = folded.get("ujung-kiri")!;
  assert.ok(near(apply(right, [4, 0]), [2, 0]) && near(apply(right, [4, 2]), [2, 2]));
  assert.ok(near(apply(left, [0, 0]), [2, 0]) && near(apply(left, [0, 2]), [2, 2]));
  // Sampul depan menghadap ke sisi sebaliknya dari wajik: bidangnya terbalik.
  assert.ok(det(right) < 0 && det(left) < 0);
});

test("potongan sampul jatuh tepat di tempatnya setelah dilipat", () => {
  const folded = foldedTransforms();
  for (const piece of TULIP_PIECES) {
    const mid: Pt = [
      piece.clip.reduce((s, p) => s + p[0], 0) / piece.clip.length,
      piece.clip.reduce((s, p) => s + p[1], 0) / piece.clip.length,
    ];
    const samples: Pt[] = [mid, ...piece.clip.map((p): Pt => [p[0] * 0.8 + mid[0] * 0.2, p[1] * 0.8 + mid[1] * 0.2])];
    for (const s of samples) {
      const face = TULIP_FACES.find((f) => inside(s, f.corners));
      assert.ok(face, `titik ${s} tidak ada di bidang mana pun`);
      const m = folded.get(face.id)!;
      const landed = apply(m, s);
      const c = pagePoint(piece, s);
      // Sampul depan dilihat dari arah sebaliknya (x tercermin di sekitar x = 2),
      // halaman tegak diputar 45° berlawanan jarum jam; sampul belakang dari
      // sisi belakang, diputar 45° searah jarum jam.
      const expected =
        piece.page === 1
          ? ((q: Pt): Pt => [4 - q[0], q[1]])(placePage(c, [2, 1], -45))
          : placePage(c, [2, 1], 45);
      assert.ok(near(landed, expected), `hal ${piece.page} di ${face.id}: ${landed} ≠ ${expected}`);
      // Sisi belakang kertas (yang dicetak sampul) harus menghadap pembacanya.
      const facesBack = det(m) > 0;
      assert.equal(facesBack, piece.page === 2, `hal ${piece.page} di ${face.id} terbalik sisi`);
    }
  }
});

test("tiap sampul tertutup penuh oleh potongannya", () => {
  for (const page of [1, 2]) {
    const total = TULIP_PIECES.filter((p) => p.page === page).reduce((s, p) => s + area(p.clip), 0);
    assert.ok(Math.abs(total - 2) < 1e-9, `sampul ${page}: ${total}`);
  }
});

test("dibalik seperti halaman buku, sampul belakang ikut tegak", () => {
  // Arah "atas" halaman, dalam koordinat sisi belakang saat zine tertutup.
  const up = (rotation: number): Pt => {
    const rad = (rotation * Math.PI) / 180;
    return [Math.sin(rad), -Math.cos(rad)];
  };
  const [front] = TULIP_PIECES;
  const back = TULIP_PIECES.find((p) => p.page === 2)!;
  // Sampul depan dilihat dari sisi sebaliknya: x tercermin.
  const frontUp = up(front.rotation);
  const mirrored: Pt = [-frontUp[0], frontUp[1]];
  assert.ok(near(mirrored, up(back.rotation)));
});

test("arah tekuk sesuai: lembah menekuk ke arah sisi depan (bentang dalam)", () => {
  // Kedua sisi setengah terlipat. z di sini menghadap sisi belakang, jadi
  // sisi depan (bentang dalam) ada di arah z negatif.
  const at = (p: Pt) => tulipPoint(p, 1, 1);
  const byId = new Map(TULIP_FACES.map((f) => [f.id, f]));
  for (const face of TULIP_FACES.filter((f) => f.parent)) {
    const [a, b] = face.hinge!;
    const crease = TULIP_CREASES.find(
      (c) => (near(c.from, a) && near(c.to, b)) || (near(c.from, b) && near(c.to, a))
    )!;
    const parent = byId.get(face.parent!)!.corners;
    const normal = (pts: Array<[number, number, number]>) => {
      const [p0, p1, p2] = pts;
      const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    };
    // Normal induk yang searah sisi depan saat masih datar.
    const flatN = normal(parent.map((p) => tulipPoint(p, 0, 0)));
    const now = parent.map(at);
    const n = normal(now).map((v) => v * (flatN[2] < 0 ? 1 : -1));
    const mid = [0, 1, 2].map((k) => face.corners.reduce((s, p) => s + at(p)[k], 0) / face.corners.length);
    const p0 = now[0];
    const toward = n[0] * (mid[0] - p0[0]) + n[1] * (mid[1] - p0[1]) + n[2] * (mid[2] - p0[2]);
    assert.ok(Math.abs(toward) > 1e-3, face.id);
    assert.equal(toward > 0 ? "lembah" : "gunung", crease.crease, face.id);
  }
});

test("simulator 3D tulip: bidang kaku, berakhir di posisi lipatan yang benar", () => {
  const model = createFoldModel("tulip-fold", 1);
  for (let t = 0; t <= 1.0001; t += 0.01) {
    const corners = foldPose(model, Math.min(1, t), 0).corners;
    TULIP_FACES.forEach((face, i) => {
      const flatPts = face.corners;
      // Panel segitiga mengulang sudut; bandingkan semua pasangan titik unik.
      const now = corners[i];
      for (let a = 0; a < flatPts.length; a++) {
        for (let b = a + 1; b < flatPts.length; b++) {
          const flat = Math.hypot(flatPts[a][0] - flatPts[b][0], flatPts[a][1] - flatPts[b][1]);
          const [p, q] = [tulipPoint(flatPts[a], 0, 0), tulipPoint(flatPts[b], 0, 0)];
          assert.ok(Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - flat) < 1e-9);
        }
      }
      for (let a = 0; a < 4; a++) {
        for (let b = a + 1; b < 4; b++) {
          const ia = model.panels[i].front.uv[a];
          const ib = model.panels[i].front.uv[b];
          // Jarak di lembar dari UV (lebar 4, tinggi 2).
          const flat = Math.hypot((ia[0] - ib[0]) * 4, (ia[1] - ib[1]) * 2);
          const [p, q] = [now[a], now[b]];
          const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
          assert.ok(Math.abs(d - flat) < 1e-9, `${face.id} melar @${t.toFixed(2)}: ${d} ≠ ${flat}`);
        }
      }
    });
  }
  // Tertutup: rata, dan tiap bidang ada di tempat yang dihitung dari pantulan.
  const folded = foldedTransforms();
  TULIP_FACES.forEach((face) => {
    for (const c of face.corners) {
      const p = tulipPoint(c, Math.PI, Math.PI);
      const expected = apply(folded.get(face.id)!, c);
      assert.ok(Math.abs(p[2]) < 1e-9, `${face.id} belum rata`);
      assert.ok(near([p[0], p[1]], expected), `${face.id}: ${p} ≠ ${expected}`);
    }
  });
  // Sampul depan paling dekat penonton dan menghadap ke sana.
  const pose = foldPose(model, 1);
  const depth = (i: number) => pose.corners[i].reduce((s, p) => s + p[2], 0) / 4;
  const front = TULIP_FACES.findIndex((f) => f.id === "ujung-kanan");
  const wajik = TULIP_FACES.findIndex((f) => f.id === "wajik");
  for (let i = 0; i < TULIP_FACES.length; i++) {
    if (TULIP_FACES[i].layer < 3) assert.ok(depth(front) > depth(i));
  }
  assert.ok(depth(wajik) < depth(front));
  assert.ok(Math.abs(pose.turnZ + Math.PI / 4) < 1e-9);
  assert.equal(model.panels[front].back.page, "lembar-belakang");
});

test("imposisi tulip: lembar 2 : 1 selebar kertas, sampul persegi miring", () => {
  for (const paper of ["A4", "A3", "A3+"] as const) {
    for (const marks of [false, true]) {
      const plan = impose("tulip-fold", paper, marks, 3);
      const g = plan.geometry;
      assert.ok(Math.abs(g.trimW - 2 * g.trimH) < 1e-9);
      assert.ok(Math.abs(g.trimY + g.trimH / 2 - g.paperH / 2) < 1e-9);
      const cover = pageSizeMm("tulip-fold", paper, marks);
      assert.ok(Math.abs(cover.w - (g.trimW / 4) * Math.SQRT2) < 1e-9 && cover.w === cover.h);
      assert.deepEqual(posterSizeMm(paper, marks, "tulip-fold"), { w: g.trimW, h: g.trimH });
      assert.deepEqual(pageSizeAt("tulip-fold", paper, marks, 2), { w: g.trimW, h: g.trimH });
      assert.deepEqual(pageSizeAt("tulip-fold", paper, marks, 0), cover);
      assert.equal(plan.sheetCount, 1);
      const [front, back] = plan.sides;
      assert.deepEqual(front.cells.map((c) => c.page), ["poster"]);
      assert.deepEqual(back.cells.map((c) => c.page), [3, 1, 1, 2]);
      assert.equal(front.lines.filter((l) => l.kind === "lipat").length, 12);
      assert.equal(front.lines.filter((l) => l.kind === "gunting").length, marks ? 0 : 2);
      // Kotak sampul berpusat di titik potongannya dan seukuran halamannya.
      const u = g.trimW / 4;
      back.cells.slice(1).forEach((cell, i) => {
        const piece = TULIP_PIECES[i];
        assert.ok(Math.abs(cell.x + cell.w / 2 - (g.trimX + piece.center[0] * u)) < 1e-9);
        assert.ok(Math.abs(cell.y + cell.h / 2 - (g.trimY + piece.center[1] * u)) < 1e-9);
        assert.ok(Math.abs(cell.w - cover.w) < 1e-9);
        assert.equal(cell.rotation, piece.rotation);
      });
    }
  }
  // A3 tanpa tanda potong: lembar 420 × 210, tertutup 148,5 mm persegi.
  assert.equal(pageSizeMm("tulip-fold", "A3", false).w.toFixed(1), "148.5");
  assert.deepEqual(posterSizeMm("A3", false, "tulip-fold"), { w: 420, h: 210 });
});

test("garis bantu editor: bentang luar memperlihatkan bagian tertutup, arah tekuk dibalik", () => {
  const outer = tulipGuides("bentang-luar");
  const inner = tulipGuides("bentang-dalam");
  assert.equal(outer.filter((g) => g.style === "tertutup").length, 3);
  assert.equal(inner.filter((g) => g.style === "tertutup").length, 0);
  const count = (gs: typeof outer, s: string) => gs.filter((g) => g.style === s).length;
  assert.equal(count(inner, "lembah"), 8);
  assert.equal(count(outer, "gunung"), 8);
  assert.deepEqual(tulipGuides("sampul-depan")[0].points, [[100, 0], [0, 100]]);
});
