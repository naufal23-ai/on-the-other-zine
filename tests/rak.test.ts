import assert from "node:assert/strict";
import test from "node:test";
import { SEED_CATALOG } from "../src/lib/seed-data.ts";
import {
  ARRANGEMENTS,
  BAY_LIMIT,
  arrangeShelf,
  bayWidth,
  bookSize,
  colorName,
  emptyBays,
} from "../src/lib/shelf.ts";
import type { CatalogItem } from "../src/types/zine.ts";

const [sample] = SEED_CATALOG;
const zine = (id: string, patch: Partial<CatalogItem> = {}): CatalogItem => ({ ...sample, id, slug: id, ...patch });

test("setiap susunan memuat semua zine tepat satu kali", () => {
  const zines = SEED_CATALOG.filter((i) => i.kind === "archive-zine");
  const many = Array.from({ length: 53 }, (_, i) =>
    zine(`z${i}`, {
      city: ["Malang", "", "Solo"][i % 3],
      creatorName: `Pembuat ${i % 7}`,
      coverPaper: ["#ff4f9a", "#1d4fb8", "#161513", "#f6f1e4", "rusak"][i % 5],
      spineThicknessMm: 1 + (i % 20),
      createdAt: `2026-${String(1 + (i % 12)).padStart(2, "0")}-15T20:00:00Z`,
    })
  );
  for (const { id } of ARRANGEMENTS) {
    for (const items of [zines, many, []]) {
      const placed = arrangeShelf(items, id).flatMap((b) => b.zines.map((z) => z.id));
      assert.deepEqual([...placed].sort(), items.map((z) => z.id).sort());
    }
  }
});

test("isi bilik selalu muat, walau zinenya tebal atau mendatar", () => {
  const wide = { ...sample.pages[0], aspect: 1.6 };
  const items = Array.from({ length: 30 }, (_, i) =>
    zine(`t${i}`, { spineThicknessMm: i, pages: i % 3 ? sample.pages : [wide] })
  );
  for (const bay of arrangeShelf(items, "kota")) {
    assert.ok(bay.zines.length <= BAY_LIMIT);
    assert.ok(bay.zines.length === 1 || bayWidth(bay.zines) <= 1.2);
  }
  assert.ok(bookSize(zine("w", { pages: [wide] })).width <= 0.7201);
});

test("bilik lanjutan hanya diberi nama sekali", () => {
  const bays = arrangeShelf(Array.from({ length: 9 }, (_, i) => zine(`k${i}`)), "kota");
  assert.deepEqual(bays.map((b) => b.continued), bays.map((_, i) => i > 0));
  assert.equal(new Set(bays.map((b) => b.key)).size, bays.length);
});

test("terbaru di depan dan kota kosong di belakang", () => {
  const bays = arrangeShelf(
    [
      zine("lama", { city: "", createdAt: "2026-01-02" }),
      zine("baru", { city: "Ambon", createdAt: "2026-12-24" }),
      zine("tengah", { city: "Ambon", createdAt: "2026-06-01" }),
    ],
    "kota"
  );
  assert.deepEqual(bays.map((b) => b.group), ["Ambon", "Tanpa kota"]);
  assert.deepEqual(bays[0].zines.map((z) => z.id), ["baru", "tengah"]);
  const months = arrangeShelf(
    [zine("a", { createdAt: "2025-12-31" }), zine("b", { createdAt: "2026-01-01" })],
    "bulan"
  );
  assert.deepEqual(months.map((b) => b.group), ["Januari 2026", "Desember 2025"]);
});

test("susunan warna menyambung seperti pelangi", () => {
  const hues = ["#161513", "#1d4fb8", "#e8542f", "#ffd02e", "#0f6b52", "#d93a22"];
  const bays = arrangeShelf(hues.map((coverPaper, i) => zine(`w${i}`, { coverPaper })), "warna");
  assert.deepEqual(
    bays.flatMap((b) => b.zines.map((z) => colorName(z.coverPaper))),
    ["Merah", "Merah", "Kuning", "Hijau", "Biru", "Hitam"]
  );
  assert.deepEqual(bays.map((b) => b.group), ["Merah sampai hijau", "Biru dan hitam"]);
});

test("nama warna sesuai sampul", () => {
  const cases: Array<[string, string]> = [
    ["#1d4fb8", "Biru"],
    ["#ff4f9a", "Merah muda"],
    ["#fbd9e4", "Merah muda"],
    ["#f3b8a4", "Merah muda"],
    ["#e8542f", "Merah"],
    ["#f08c2e", "Jingga"],
    ["#ffd02e", "Kuning"],
    ["#0f6b52", "Hijau"],
    ["#f6f1e4", "Putih"],
    ["#161513", "Hitam"],
    ["#fff", "Putih"],
    ["", "Putih"],
  ];
  for (const [hex, name] of cases) assert.equal(colorName(hex), name, hex);
});

test("bilik kosong melengkapi baris terakhir", () => {
  assert.equal(emptyBays(6, 4, 2), 2);
  assert.equal(emptyBays(8, 4, 2), 0);
  assert.equal(emptyBays(9, 4, 2), 3);
  assert.equal(emptyBays(0, 3, 2), 6);
  assert.equal(emptyBays(3, 1, 2), 0);
});
