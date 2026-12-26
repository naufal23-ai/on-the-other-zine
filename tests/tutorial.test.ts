import assert from "node:assert/strict";
import { test } from "node:test";
import { TEMPLATE_LIST, hasTutorial } from "../src/lib/templates.ts";
import { pressEdges, tutorialFor } from "../src/lib/tutorial.ts";

test("pilihan tutorial hanya muncul di template yang punya tutorial", () => {
  for (const { id } of TEMPLATE_LIST) assert.equal(tutorialFor(id) !== null, hasTutorial(id), id);
});

test("tiap langkah punya teks yang muat dan gambar yang sah", () => {
  for (const id of ["flexagon", "tunnel-book", "desk-calendar", "ring-calendar", "diorama-calendar", "pocket-comic", "stitch-card"] as const) {
    const tutorial = tutorialFor(id)!;
    // Kalender Kartu Cincin tanpa lipatan dan tanpa lem: enam langkah cukup.
    assert.ok(tutorial.steps.length >= (id === "ring-calendar" ? 6 : 10) && tutorial.trouble.length >= 4);
    for (const step of tutorial.steps) {
      assert.ok(step.text.length > 60 && step.text.length < 290, `${step.title}: ${step.text.length} huruf`);
      assert.ok(step.figures.length === 1 || step.figures.length === 2, step.title);
      for (const { quads, lines = [] } of step.figures) {
        assert.ok(quads.length + lines.length > 0, step.title);
        const numbers = [...quads.flatMap((q) => q.corners.flat()), ...lines.flatMap((l) => l.points.flat())];
        assert.ok(numbers.every(Number.isFinite), step.title);
      }
    }
  }
});

test("rusuk yang disebut di teks sama dengan rusuk yang benar-benar menekuk", () => {
  // 0 = sudut kanan, berlawanan jarum jam.
  assert.deepEqual(pressEdges(0), [0, 120, 240]);
  assert.deepEqual(pressEdges(1), [60, 180, 300]);
  assert.deepEqual(pressEdges(2), [0, 120, 240]);
  const text = (title: string) => tutorialFor("flexagon")!.steps.find((s) => s.title === title)!.text;
  assert.match(text("Tekan tiga rusuk"), /sudut kanan, kiri atas, dan kiri bawah/);
  assert.match(text("Lanjut ke halaman 3"), /sudut kiri, kanan atas, dan kanan bawah/);
  assert.match(text("Kembali ke halaman 1"), /sudut kanan, kiri atas, dan kiri bawah/);
});
