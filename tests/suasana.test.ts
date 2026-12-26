import assert from "node:assert/strict";
import test from "node:test";
import { MOOD_SCRIPT, moodAt, nextChange, resolveMood } from "../src/lib/suasana.ts";

const at = (h: number, m = 0, s = 0) => new Date(2026, 11, 31, h, m, s);

test("malam mulai tepat jam 7 malam dan selesai tepat jam 5 pagi", () => {
  assert.equal(moodAt(at(18, 59, 59)), "siang");
  assert.equal(moodAt(at(19)), "malam");
  assert.equal(moodAt(at(0)), "malam");
  assert.equal(moodAt(at(4, 59, 59)), "malam");
  assert.equal(moodAt(at(5)), "siang");
});

test("pilihan pengunjung mengalahkan jam", () => {
  assert.equal(resolveMood("siang", at(23)), "siang");
  assert.equal(resolveMood("malam", at(12)), "malam");
  assert.equal(resolveMood("otomatis", at(23)), "malam");
});

test("pergantian berikutnya selalu di depan dan benar-benar mengganti suasana", () => {
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 30]) {
      const now = at(h, m);
      const next = nextChange(now);
      assert.ok(next > now);
      assert.ok(next.getTime() - now.getTime() <= 14 * 3600e3);
      assert.notEqual(moodAt(next), moodAt(now));
    }
  }
  assert.equal(nextChange(at(20)).getFullYear(), 2027);
});

test("skrip awal sepakat dengan moodAt di setiap jam", () => {
  for (let h = 0; h < 24; h++) {
    for (const saved of [null, "siang", "malam", "otomatis", "ngawur"]) {
      const dataset: Record<string, string> = {};
      class FakeDate extends Date {
        getHours() {
          return h;
        }
      }
      new Function("localStorage", "document", "Date", MOOD_SCRIPT)(
        { getItem: () => saved },
        { documentElement: { dataset } },
        FakeDate
      );
      const expected = saved === "siang" || saved === "malam" ? saved : moodAt(at(h));
      assert.equal(dataset.suasana, expected);
    }
  }
});
