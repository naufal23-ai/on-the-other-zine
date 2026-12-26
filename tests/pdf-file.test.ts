import assert from "node:assert/strict";
import test from "node:test";
import { dataUrlBytes, printedRange } from "../src/lib/pdf-file.ts";

test("isi gambar terbaca utuh dari data URL", () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
  const url = `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
  assert.deepEqual(dataUrlBytes(url), bytes);
});

test("kanvas yang gagal dibaca tidak dianggap gambar", () => {
  // Isi yang dikembalikan browser saat memorinya habis.
  assert.equal(dataUrlBytes("data:,"), null);
  assert.equal(dataUrlBytes("data:image/jpeg;base64,"), null);
});

test("halaman yang dicetak dihitung mulai dari 1, setelah kartu instruksi", () => {
  assert.equal(printedRange(1, true).label, "halaman 3");
  assert.equal(printedRange(3, true).label, "halaman 3 sampai 5");
  assert.equal(printedRange(1, false).label, "halaman 1");
  assert.equal(printedRange(2, false).label, "halaman 1 sampai 2");
});
