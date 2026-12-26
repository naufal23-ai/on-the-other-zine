import assert from "node:assert/strict";
import { test } from "node:test";
import { creaseAngles, horizontalFromDiagonal, miuraGeometry } from "../src/lib/miura.ts";

const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test("posisi simpul P1 dan P2 sesuai rumus penutupan", () => {
  const g = miuraGeometry(Math.sqrt(3));
  close(g.x2, (3 - 1) / (2 * Math.sqrt(3)));
  close(g.x1 + g.x2, g.w);
  close(g.points.BR[1], 3 * g.h);
});

test("tiap simpul interior: 4 lipatan, Kawasaki (sektor berselang-seling = 180°)", () => {
  const g = miuraGeometry(Math.sqrt(3));
  for (const key of ["P1", "P2"] as const) {
    const at = g.points[key];
    const rays = creaseAngles(at, g.creases);
    assert.equal(rays.length, 4, `${key} harus derajat 4`);
    const sectors = rays.map((r, i) => {
      const next = rays[(i + 1) % rays.length].angle;
      return (next - r.angle + 360) % 360;
    });
    close(sectors[0] + sectors[2], 180, 1e-6);
    close(sectors[1] + sectors[3], 180, 1e-6);
  }
});

test("Maekawa: selisih gunung dan lembah tiap simpul interior = ±2", () => {
  const g = miuraGeometry(Math.sqrt(3));
  for (const key of ["P1", "P2"] as const) {
    const rays = creaseAngles(g.points[key], g.creases);
    const mountain = rays.filter((r) => r.crease === "gunung").length;
    const valley = rays.length - mountain;
    assert.equal(Math.abs(mountain - valley), 2);
  }
});

test("sudut horizontal dari diagonal: 0 → 0, π → π, dan monoton", () => {
  const gamma = Math.PI / 3;
  close(horizontalFromDiagonal(0, gamma), 0);
  close(horizontalFromDiagonal(Math.PI, gamma), Math.PI);
  let prev = -1;
  for (let i = 1; i < 180; i++) {
    const v = horizontalFromDiagonal((i * Math.PI) / 180, gamma);
    assert.ok(v > prev);
    prev = v;
  }
});

test("lebar lembar harus lebih besar dari h", () => {
  assert.throws(() => miuraGeometry(1));
});
