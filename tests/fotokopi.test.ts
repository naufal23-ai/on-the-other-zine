import assert from "node:assert/strict";
import test from "node:test";
import { COPIER_STAGES, copierAt } from "../src/lib/copier.ts";

const steps = Array.from({ length: 1001 }, (_, i) => i / 1000);

test("awal: tutup terbuka, lampu mati; akhir: zine terlipat penuh dan semua salinan keluar", () => {
  const start = copierAt(0);
  assert.ok(start.lid > 1 && start.light === 0 && start.fold === 0);
  const end = copierAt(1);
  assert.equal(end.fold, 1);
  assert.equal(end.light, 0);
  for (let i = 0; i < 5; i++) assert.equal(end.copies(i), 1);
});

test("lampu hanya menyala saat kertas ada di kaca dan tutup sudah turun", () => {
  for (const t of steps) {
    const s = copierAt(t);
    if (s.light > 0.5) {
      assert.equal(s.paper, "loading");
      assert.equal(s.move, 1);
      assert.ok(s.lid < 0.25);
    }
  }
});

test("kertas baru dilipat setelah sampai di depan", () => {
  for (const t of steps) {
    const s = copierAt(t);
    if (s.fold > 0) assert.ok(s.paper === "front" && s.move === 1);
  }
});

test("gerakan tidak pernah meloncat", () => {
  for (let i = 1; i < steps.length; i++) {
    const [a, b] = [copierAt(steps[i - 1]), copierAt(steps[i])];
    for (const key of ["lid", "scan", "recede", "fold"] as const) {
      assert.ok(Math.abs(a[key] - b[key]) < 0.03, `${key} di ${steps[i]}`);
    }
  }
  assert.ok(COPIER_STAGES.every((s, i, all) => i === 0 || s.at > all[i - 1].at));
});
