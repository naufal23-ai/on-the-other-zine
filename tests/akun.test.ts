import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanHandle, handleProblem } from "../src/lib/format.ts";
import { countByStatus, friendlyError, groupReports, signInProblem } from "../src/lib/moderation.ts";
import type { CatalogItem, ContentReport } from "../src/types/zine.ts";

test("handle dibersihkan jadi aman untuk alamat", () => {
  assert.equal(cleanHandle("Kolektif Kertas Bekas!"), "kolektif-kertas-bekas-");
  assert.equal(cleanHandle("Rumah  Jamur"), "rumah-jamur");
  assert.equal(cleanHandle("Café Ñoño"), "cafe-nono");
  assert.equal(cleanHandle("x".repeat(80)).length, 40);
});

test("handle yang salah dijelaskan, yang benar lolos", () => {
  assert.equal(handleProblem("kertas-bekas"), null);
  assert.match(handleProblem("a") ?? "", /minimal/);
  assert.match(handleProblem("-kertas") ?? "", /tanda hubung/);
  assert.match(handleProblem("Kertas") ?? "", /huruf kecil/);
  assert.match(handleProblem("dipakai", ["lain", "dipakai"]) ?? "", /sudah dipakai/);
});

const report = (id: string, itemId: string, status: ContentReport["status"], day: number): ContentReport => ({
  id,
  itemId,
  reason: "Spam",
  status,
  createdAt: `2026-12-${String(day).padStart(2, "0")}T10:00:00Z`,
});

test("laporan dikelompokkan per karya, yang paling banyak laporan terbukanya di atas", () => {
  const reports = [
    report("1", "a", "baru", 1),
    report("2", "b", "baru", 3),
    report("3", "b", "baru", 2),
    report("4", "c", "diabaikan", 5),
  ];
  const items = [{ id: "b", title: "B" } as CatalogItem];
  const groups = groupReports(reports, items, "baru");
  assert.deepEqual(groups.map((g) => g.itemId), ["b", "a"]);
  assert.equal(groups[0].item?.title, "B");
  assert.equal(groups[0].reports[0].id, "2");
  assert.equal(groups[1].item, undefined);
  assert.equal(groupReports(reports, items, "semua").length, 3);
  assert.deepEqual(countByStatus(reports), { baru: 3, ditindak: 0, diabaikan: 1, semua: 4 });
});

test("galat database jadi kalimat biasa", () => {
  const duplicate = (name: string) => ({ code: "23505", message: `duplicate key value violates unique constraint "${name}"` });
  assert.equal(friendlyError(duplicate("profiles_handle_key")), "Handle ini sudah dipakai kreator lain.");
  assert.match(friendlyError(duplicate("catalog_items_slug_key")), /^Judul ini bentrok/);
  assert.equal(friendlyError(null), "Sambungan ke server terputus.");
});

test("galat masuk akun menjelaskan langkah berikutnya", () => {
  assert.match(signInProblem("otp_expired"), /Minta yang baru/);
  assert.match(signInProblem("over_email_send_rate_limit"), /Tunggu/);
  // Kode yang belum dikenal tidak boleh tampil mentah.
  assert.match(signInProblem("unexpected_failure"), /^Belum bisa masuk/);
  assert.match(signInProblem(undefined), /^Belum bisa masuk/);
});
