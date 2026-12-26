import assert from "node:assert/strict";
import test from "node:test";
import { GENRES, SHELF_GENRES, TAG_LIMIT, countGenres, genresOf, isGenre, readTags } from "../src/lib/genre.ts";
import { SEED_CATALOG } from "../src/lib/seed-data.ts";
import { isBook, onShelf } from "../src/lib/shelf.ts";

const tagged = (...tags: string[]) => ({ tags });

test("genre dikenali dari nama, sebutan lain, dan tag beberapa kata", () => {
  assert.deepEqual(genresOf(tagged("puisi")), ["puisi"]);
  assert.deepEqual(genresOf(tagged("Cerpen")), ["cerita"]);
  assert.deepEqual(genresOf(tagged("foto analog")), ["foto"]);
  assert.deepEqual(genresOf(tagged("resep", "ilustrasi")), ["kuliner", "ilustrasi"]);
});

test("hanya kata utuh yang dihitung", () => {
  assert.deepEqual(genresOf(tagged("bandung")), ["lainnya"]);
  assert.deepEqual(genresOf(tagged("anak band")), ["musik"]);
});

test("tanpa genre masuk Lainnya, jadi tidak ada karya yang hilang dari saringan", () => {
  assert.deepEqual(genresOf(tagged()), ["lainnya"]);
  assert.deepEqual(genresOf(tagged("hujan", "bandung")), ["lainnya"]);
});

test("satu sebutan tidak dipakai dua genre", () => {
  const words = GENRES.flatMap((g) => [g.id, ...g.words]);
  assert.equal(new Set(words).size, words.length);
});

test("jumlah per genre menghitung karya bergenre ganda di keduanya", () => {
  const counts = countGenres([tagged("puisi"), tagged("puisi", "foto"), tagged("sajak", "puisi")]);
  assert.equal(counts.get("puisi"), 3);
  assert.equal(counts.get("foto"), 1);
  assert.equal(counts.get("komik"), undefined);
});

test("genre dari formulir jadi tag pertama, tanpa ganda, dan tetap dibatasi", () => {
  assert.deepEqual(readTags(" Hujan, puisi ,, kota", "puisi"), ["puisi", "hujan", "kota"]);
  assert.deepEqual(readTags("", ""), []);
  const many = readTags("a,b,c,d,e,f,g,h", "komik");
  assert.equal(many.length, TAG_LIMIT);
  assert.equal(many[0], "komik");
});

test("nilai genre dari alamat diperiksa", () => {
  assert.ok(SHELF_GENRES.every((g) => isGenre(g.id)));
  assert.ok(!isGenre("ngawur"));
  assert.ok(!isGenre(null));
});

test("contoh di rak punya zine dan buku, semuanya bergenre", () => {
  const shelf = SEED_CATALOG.filter(onShelf);
  assert.ok(shelf.some(isBook) && shelf.some((i) => !isBook(i)));
  assert.deepEqual(shelf.filter((i) => genresOf(i).includes("lainnya")).map((i) => i.id), []);
});
