import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { PGliteInterface as PGlite } from "@electric-sql/pglite";
import { ADMIN_DB, bukaDatabase, buatKarya, buatPengguna, nilai, sebagai, tutupSemua } from "./db/pglite.ts";

after(tutupSemua);

/** Toko dengan pemilik, satu staf, satu kreator, satu barang milik toko, dan satu titipan. */
async function siapkanToko() {
  const db = await bukaDatabase();
  const pemilik = await buatPengguna(db, "pemilik-toko", "Pemilik");
  const staf = await buatPengguna(db, "staf-toko", "Staf");
  const kreator = await buatPengguna(db, "citra", "Citra");
  await db.query("insert into public.staff (user_id, role, name) values ($1, 'pemilik', 'Pemilik'), ($2, 'staf', 'Staf')", [
    pemilik,
    staf,
  ]);
  const kamus = await buatKarya(db, pemilik, "Kamus Klakson", 35000);
  const peta = await buatKarya(db, kreator, "Peta Bunyi", 45000);
  const bank = await nilai<string>(db, ADMIN_DB, "select id from public.accounts where system_key = 'bank'");

  await sebagai(db, pemilik, "select public.atur_toko($1)", [
    { whatsapp: "0812 3456 7890", bankLabel: "Rekening BCA toko", bankAccount: "1234567890", bankHolder: "Toko" },
  ]);
  await sebagai(db, pemilik, "select public.atur_ongkir('Jawa Barat', 12000, 5000, '1-2 hari')");

  const kamusInv = await nilai<string>(db, staf, "select public.daftarkan_barang($1, 'milik-toko', 300)", [kamus]);
  const petaInv = await nilai<string>(db, staf, "select public.daftarkan_barang($1, 'titipan', 200, 20)", [peta]);
  // 10 eks Kamus Klakson dibeli Rp 92.000 dari rekening bank; 4 eks Peta Bunyi dititipkan.
  await sebagai(db, staf, "select public.catat_stok_masuk($1, 10, 92000, $2, 'cetak pertama')", [kamusInv, bank]);
  await sebagai(db, staf, "select public.catat_stok_masuk($1, 4)", [petaInv]);

  return { db, pemilik, staf, kreator, kamus, peta, kamusInv, petaInv, bank };
}

const PEMBELI = {
  name: "Reno",
  phone: "0812-1111-2222",
  address: "Jl. Braga No. 10, Sumur Bandung, Bandung",
  province: "Jawa Barat",
  postalCode: "40111",
};

async function pesan(db: PGlite, items: { catalogItemId: string; qty: number }[], pembeli = PEMBELI) {
  return nilai<{ id: string; token: string; number: string }>(db, null, "select public.buat_pesanan($1, $2)", [
    items,
    pembeli,
  ]);
}

async function inv(db: PGlite, id: string) {
  const { rows } = await db.query<{ on_hand: number; held: number; value: string }>(
    "select on_hand, held, value from public.inventory_items where id = $1",
    [id]
  );
  return { onHand: rows[0].on_hand, held: rows[0].held, value: Number(rows[0].value) };
}

async function stokWeb(db: PGlite, karya: string) {
  const { rows } = await db.query<{ stock_count: number; stock_status: string }>(
    "select stock_count, stock_status from public.catalog_items where id = $1",
    [karya]
  );
  return rows[0];
}

async function saldo(db: PGlite, key: string, party?: string): Promise<number> {
  const { rows } = await db.query<{ s: string }>(
    `select coalesce(sum(l.debit - l.credit), 0) as s from public.journal_lines l
       join public.accounts a on a.id = l.account_id
      where a.system_key = $1 and ($2::text is null or l.party = $2)`,
    [key, party ?? null]
  );
  return Number(rows[0].s);
}

async function cekBukuSeimbang(db: PGlite) {
  const { rows } = await db.query<{ d: string; k: string }>(
    "select coalesce(sum(debit), 0) as d, coalesce(sum(credit), 0) as k from public.journal_lines"
  );
  assert.equal(rows[0].d, rows[0].k, "total debit dan kredit seluruh buku harus sama");
  // Buku besar persediaan sama dengan jumlah nilai di kartu stok.
  const { rows: nilaiRak } = await db.query<{ v: string }>("select coalesce(sum(value), 0) as v from public.inventory_items");
  assert.equal(await saldo(db, "persediaan"), Number(nilaiRak[0].v), "saldo persediaan = nilai kartu stok");
}

test("skema buku toko bisa dijalankan ulang", async () => {
  const { db } = await siapkanToko();
  const { readFileSync } = await import("node:fs");
  await db.exec(readFileSync("supabase/schema.sql", "utf8"));
  await db.exec(readFileSync("supabase/buku-toko.sql", "utf8"));
  assert.equal(await nilai<number>(db, ADMIN_DB, "select count(*)::int from public.accounts where system_key is not null"), 11);
  await cekBukuSeimbang(db);
});

test("jurnal tidak seimbang, jurnal satu baris, dan bulan tertutup ditolak", async () => {
  const { db, staf, pemilik, bank } = await siapkanToko();
  const modal = await nilai<string>(db, ADMIN_DB, "select id from public.accounts where system_key = 'modal'");
  await assert.rejects(
    sebagai(db, staf, "select public.catat_jurnal(public.bt_hari_ini(), 'setor modal', $1)", [
      [
        { account: bank, debit: 50000 },
        { account: modal, credit: 40000 },
      ],
    ]),
    /tidak seimbang/
  );
  await assert.rejects(
    sebagai(db, staf, "select public.catat_jurnal(public.bt_hari_ini(), 'setengah', $1)", [[{ account: bank, debit: 1 }]]),
    /dua baris/
  );
  const bulanLalu = await nilai<string>(db, ADMIN_DB, "select (date_trunc('month', public.bt_hari_ini()) - interval '1 day')::date::text");
  await assert.rejects(sebagai(db, staf, "select public.tutup_buku($1::date)", [bulanLalu]), /pemilik/);
  await sebagai(db, pemilik, "select public.tutup_buku($1::date)", [bulanLalu]);
  await assert.rejects(
    sebagai(db, staf, "select public.catat_jurnal($1::date, 'telat', $2)", [
      bulanLalu,
      [
        { account: bank, debit: 1000 },
        { account: modal, credit: 1000 },
      ],
    ]),
    /sudah ditutup/
  );
  await cekBukuSeimbang(db);
});

test("jurnal dan kartu stok tidak bisa diubah atau dihapus, bahkan oleh pemilik database", async () => {
  const { db } = await siapkanToko();
  await assert.rejects(db.query("update public.journal_lines set debit = debit + 1"), /tidak bisa diubah/);
  await assert.rejects(db.query("delete from public.journal_entries"), /tidak bisa diubah/);
  await assert.rejects(db.query("delete from public.stock_moves"), /tidak bisa diubah/);
  await assert.rejects(db.query("truncate public.journal_lines cascade"), /tidak bisa diubah/);
});

test("browser tidak bisa membaca atau menulis buku toko kecuali staf", async () => {
  const { db, kreator, staf, bank } = await siapkanToko();
  const { id } = await pesan(db, [{ catalogItemId: (await db.query<{ id: string }>("select catalog_item_id as id from public.inventory_items limit 1")).rows[0].id, qty: 1 }]);
  // Tanpa izin tabel, anon langsung ditolak; kreator biasa hanya melihat kosong karena RLS.
  await assert.rejects(sebagai(db, null, "select * from public.orders"), /permission denied/);
  await assert.rejects(sebagai(db, null, "select * from public.journal_lines"), /permission denied/);
  assert.equal((await sebagai(db, kreator, "select * from public.orders")).length, 0);
  assert.equal((await sebagai(db, kreator, "select * from public.journal_lines")).length, 0);
  assert.ok((await sebagai(db, staf, "select * from public.journal_lines")).length > 0);
  await assert.rejects(sebagai(db, kreator, "select public.tandai_lunas($1, $2)", [id, bank]), /staf toko/);
  await assert.rejects(sebagai(db, null, "select public.tandai_lunas($1, $2)", [id, bank]), /permission denied/);
  await assert.rejects(sebagai(db, staf, "insert into public.orders (channel, status, buyer_name, subtotal, total) values ('web','lunas','x',0,0)"), /permission denied/);
  await assert.rejects(sebagai(db, null, "select public.bt_posting(current_date, 'x', 'manual', '[]')"), /permission denied/);
  await assert.rejects(sebagai(db, staf, "select public.atur_ongkir('Bali', 1, 1)"), /pemilik/);
});

test("ongkir dihitung per kilo, dibulatkan ke atas, minimal satu kilo", async () => {
  const { db } = await siapkanToko();
  const ongkir = (gram: number) => nilai<string>(db, null, "select public.hitung_ongkir('Jawa Barat', $1)", [gram]);
  assert.equal(Number(await ongkir(1)), 12000);
  assert.equal(Number(await ongkir(1000)), 12000);
  assert.equal(Number(await ongkir(1001)), 17000);
  assert.equal(Number(await ongkir(2500)), 22000);
  assert.equal(await nilai(db, null, "select public.hitung_ongkir('Papua', 500)"), null);
});

test("pesanan keranjang menahan stok, harga dan ongkir dihitung di server", async () => {
  const { db, kamus, peta, kamusInv, petaInv } = await siapkanToko();
  const hasil = await pesan(db, [
    { catalogItemId: kamus, qty: 2 },
    { catalogItemId: peta, qty: 1 },
    { catalogItemId: kamus, qty: 1 },
  ]);
  assert.match(hasil.number, /^OZ-\d+$/);
  const { rows } = await db.query<{ subtotal: string; shipping: string; total: string; weight_grams: number; buyer_phone: string; status: string }>(
    "select subtotal, shipping, total, weight_grams, buyer_phone, status from public.orders where id = $1",
    [hasil.id]
  );
  // 3 x 35.000 + 45.000; berat 3 x 300 + 200 = 1.100 g jadi 2 kg.
  assert.deepEqual(
    { ...rows[0], subtotal: Number(rows[0].subtotal), shipping: Number(rows[0].shipping), total: Number(rows[0].total) },
    { subtotal: 150000, shipping: 17000, total: 167000, weight_grams: 1100, buyer_phone: "6281211112222", status: "menunggu-bayar" }
  );
  assert.deepEqual(await inv(db, kamusInv), { onHand: 10, held: 3, value: 92000 });
  assert.deepEqual(await inv(db, petaInv), { onHand: 4, held: 1, value: 0 });
  assert.equal((await stokWeb(db, kamus)).stock_count, 7);

  const dilihat = await nilai<{ total: number; items: unknown[]; toko: { bankAccount: string } }>(
    db,
    null,
    "select public.lihat_pesanan($1, $2)",
    [hasil.id, hasil.token]
  );
  assert.equal(dilihat.total, 167000);
  assert.equal(dilihat.items.length, 2);
  assert.equal(dilihat.toko.bankAccount, "1234567890");
  assert.equal(await nilai(db, null, "select public.lihat_pesanan($1, gen_random_uuid())", [hasil.id]), null, "tanpa token yang benar, kosong");
  // Belum ada jurnal sebelum lunas.
  assert.equal(await nilai<number>(db, ADMIN_DB, "select count(*)::int from public.journal_entries where order_id = $1", [hasil.id]), 0);
});

test("pesanan ditolak kalau stok kurang, barang bukan rak toko, atau data pembeli salah", async () => {
  const { db, kamus, kreator } = await siapkanToko();
  await assert.rejects(pesan(db, [{ catalogItemId: kamus, qty: 11 }]), /1 sampai 10/);
  await pesan(db, [{ catalogItemId: kamus, qty: 8 }]);
  await assert.rejects(pesan(db, [{ catalogItemId: kamus, qty: 3 }], { ...PEMBELI, phone: "081299990000" }), /tinggal 2/);
  const lain = await buatKarya(db, kreator, "Zine Kreator Sendiri", 20000);
  await assert.rejects(pesan(db, [{ catalogItemId: lain, qty: 1 }]), /tidak bisa dipesan lewat toko/);
  await assert.rejects(pesan(db, [{ catalogItemId: kamus, qty: 1 }], { ...PEMBELI, province: "Papua" }), /belum diatur/);
  await assert.rejects(pesan(db, [{ catalogItemId: kamus, qty: 1 }], { ...PEMBELI, phone: "123" }), /WhatsApp/);
  await assert.rejects(pesan(db, [], PEMBELI), /kosong/);
});

test("satu nomor paling banyak punya tiga pesanan yang belum dibayar", async () => {
  const { db, kamus } = await siapkanToko();
  for (let i = 0; i < 3; i++) await pesan(db, [{ catalogItemId: kamus, qty: 1 }]);
  await assert.rejects(pesan(db, [{ catalogItemId: kamus, qty: 1 }], { ...PEMBELI, phone: "+62 812 1111 2222" }), /3 pesanan/);
});

test("tahanan lewat batas waktu dilepas dan stok web kembali", async () => {
  const { db, kamus, kamusInv, staf } = await siapkanToko();
  const { id } = await pesan(db, [{ catalogItemId: kamus, qty: 4 }]);
  assert.equal(await nilai(db, null, "select public.lepas_tahanan_kedaluwarsa()"), 0);
  await db.query("update public.orders set hold_until = now() - interval '1 minute' where id = $1", [id]);
  assert.equal(await nilai(db, null, "select public.lepas_tahanan_kedaluwarsa()"), 1);
  assert.equal(await nilai(db, ADMIN_DB, "select status from public.orders where id = $1", [id]), "kedaluwarsa");
  assert.deepEqual(await inv(db, kamusInv), { onHand: 10, held: 0, value: 92000 });
  assert.equal((await stokWeb(db, kamus)).stock_count, 10);
  // Transfer telat tetap bisa ditandai lunas selama stoknya masih ada.
  await sebagai(db, staf, "select public.tandai_lunas($1)", [id]);
  assert.deepEqual(await inv(db, kamusInv), { onHand: 6, held: 0, value: 55200 });
  await cekBukuSeimbang(db);
});

test("tandai lunas: penjualan, harga pokok rata-rata, komisi titipan, dan utang ke kreator", async () => {
  const { db, staf, kamus, peta, kamusInv, petaInv, bank } = await siapkanToko();
  const { id } = await pesan(db, [
    { catalogItemId: kamus, qty: 3 },
    { catalogItemId: peta, qty: 2 },
  ]);
  await sebagai(db, staf, "select public.tandai_lunas($1, $2)", [id, bank]);

  // 3 eks dari 10 eks bernilai 92.000: round(27.600) = 27.600.
  assert.deepEqual(await inv(db, kamusInv), { onHand: 7, held: 0, value: 64400 });
  assert.deepEqual(await inv(db, petaInv), { onHand: 2, held: 0, value: 0 });
  assert.equal((await stokWeb(db, kamus)).stock_count, 7);
  assert.equal((await stokWeb(db, peta)).stock_count, 2);

  // Bank: -92.000 beli stok + 105.000 + 90.000 + ongkir (3x300 + 2x200 = 1.300 g, 2 kg = 17.000).
  assert.equal(await saldo(db, "bank"), -92000 + 105000 + 90000 + 17000);
  assert.equal(await saldo(db, "penjualan"), -105000);
  assert.equal(await saldo(db, "hpp"), 27600);
  assert.equal(await saldo(db, "komisi"), -18000);
  assert.equal(await saldo(db, "utang-kreator", "citra"), -72000);
  assert.equal(await saldo(db, "ongkir-masuk"), -17000);
  assert.equal(await nilai(db, ADMIN_DB, "select status from public.orders where id = $1", [id]), "lunas");
  await assert.rejects(sebagai(db, staf, "select public.tandai_lunas($1, $2)", [id, bank]), /sudah lunas/);

  const kartu = await sebagai<{ kind: string; qty: number; entry_id: string | null }>(
    db,
    staf,
    "select kind, qty, entry_id from public.stock_moves where order_id = $1",
    [id]
  );
  assert.equal(kartu.length, 2);
  assert.ok(kartu.every((k) => k.kind === "terjual" && k.qty < 0 && k.entry_id));
  await cekBukuSeimbang(db);
});

test("harga pokok rata-rata bergerak tidak menyisakan rupiah saat stok habis", async () => {
  const { db, staf, kamus, kamusInv, bank } = await siapkanToko();
  // 10 eks @ 9.200, lalu 3 eks seharga 30.001 → nilai 122.001 untuk 13 eks.
  await sebagai(db, staf, "select public.catat_stok_masuk($1, 3, 30001, $2)", [kamusInv, bank]);
  const pembeli = ["081200000001", "081200000002", "081200000003"];
  for (const [i, qty] of [5, 5, 3].entries()) {
    const { id } = await pesan(db, [{ catalogItemId: kamus, qty }], { ...PEMBELI, phone: pembeli[i] });
    await sebagai(db, staf, "select public.tandai_lunas($1)", [id]);
  }
  assert.deepEqual(await inv(db, kamusInv), { onHand: 0, held: 0, value: 0 });
  assert.equal(await saldo(db, "hpp"), 122001, "seluruh nilai beli jadi harga pokok, tanpa sisa pembulatan");
  assert.equal((await stokWeb(db, kamus)).stock_status, "habis");
  await cekBukuSeimbang(db);
});

test("batal sebelum lunas melepas tahanan tanpa jurnal", async () => {
  const { db, staf, kamus, kamusInv } = await siapkanToko();
  const { id } = await pesan(db, [{ catalogItemId: kamus, qty: 2 }]);
  await assert.rejects(sebagai(db, staf, "select public.batalkan_pesanan($1, '')", [id]), /alasan/);
  await sebagai(db, staf, "select public.batalkan_pesanan($1, 'pembeli tidak jadi')", [id]);
  assert.deepEqual(await inv(db, kamusInv), { onHand: 10, held: 0, value: 92000 });
  assert.equal(await nilai<number>(db, ADMIN_DB, "select count(*)::int from public.journal_entries where order_id = $1", [id]), 0);
});

test("batal sesudah lunas membalik jurnal dan mengembalikan stok dengan harga pokok semula", async () => {
  const { db, staf, kamus, peta, kamusInv, petaInv } = await siapkanToko();
  const { id } = await pesan(db, [
    { catalogItemId: kamus, qty: 3 },
    { catalogItemId: peta, qty: 1 },
  ]);
  await sebagai(db, staf, "select public.tandai_lunas($1)", [id]);
  await sebagai(db, staf, "select public.tandai_dikirim($1, 'JNE123')", [id]);
  await sebagai(db, staf, "select public.batalkan_pesanan($1, 'paket hilang, uang dikembalikan')", [id]);

  assert.deepEqual(await inv(db, kamusInv), { onHand: 10, held: 0, value: 92000 });
  assert.deepEqual(await inv(db, petaInv), { onHand: 4, held: 0, value: 0 });
  for (const key of ["penjualan", "hpp", "komisi", "utang-kreator", "ongkir-masuk"]) {
    assert.equal(await saldo(db, key), 0, `${key} kembali nol`);
  }
  assert.equal(await saldo(db, "bank"), -92000, "uang pembeli sudah dikembalikan");
  await assert.rejects(sebagai(db, staf, "select public.batalkan_pesanan($1, 'lagi')", [id]), /sudah batal/);
  await cekBukuSeimbang(db);
});

test("uang kembali tapi barang tidak kembali dibebankan sebagai selisih stok", async () => {
  const { db, staf, kamus, kamusInv } = await siapkanToko();
  const { id } = await pesan(db, [{ catalogItemId: kamus, qty: 1 }]);
  await sebagai(db, staf, "select public.tandai_lunas($1)", [id]);
  await sebagai(db, staf, "select public.batalkan_pesanan($1, 'rusak di jalan', false)", [id]);
  assert.deepEqual(await inv(db, kamusInv), { onHand: 9, held: 0, value: 82800 });
  assert.equal(await saldo(db, "selisih-stok"), 9200);
  assert.equal(await saldo(db, "hpp"), 0);
  await cekBukuSeimbang(db);
});

test("kreator tidak bisa mengubah stok barang di rak toko, tapi tetap bisa mengubah yang lain", async () => {
  const { db, kreator, peta } = await siapkanToko();
  await assert.rejects(
    sebagai(db, kreator, "update public.catalog_items set stock_count = 99 where id = $1", [peta]),
    /dipegang toko/
  );
  await assert.rejects(
    sebagai(db, kreator, "update public.catalog_items set stock_status = 'habis' where id = $1", [peta]),
    /dipegang toko/
  );
  await sebagai(db, kreator, "update public.catalog_items set tagline = 'baru' where id = $1", [peta]);
  // Barang yang tidak di rak toko tetap bebas diatur kreatornya.
  const lain = await buatKarya(db, kreator, "Zine Sendiri", 20000);
  await sebagai(db, kreator, "update public.catalog_items set stock_count = 5 where id = $1", [lain]);
  assert.equal((await stokWeb(db, lain)).stock_count, 5);
});

test("menghapus akun kreator tidak menghapus atau memblokir buku toko", async () => {
  const { db, staf, kreator, peta, petaInv } = await siapkanToko();
  const { id } = await pesan(db, [{ catalogItemId: peta, qty: 1 }]);
  await sebagai(db, staf, "select public.tandai_lunas($1)", [id]);
  await sebagai(db, kreator, "select public.hapus_akun()");
  assert.equal(await nilai(db, ADMIN_DB, "select count(*)::int from public.catalog_items where id = $1", [peta]), 0);
  const { rows } = await db.query<{ catalog_item_id: string | null; title: string }>(
    "select catalog_item_id, title from public.inventory_items where id = $1",
    [petaInv]
  );
  assert.deepEqual(rows[0], { catalog_item_id: null, title: "Peta Bunyi" });
  assert.equal(await saldo(db, "utang-kreator", "citra"), -36000, "utang ke kreator tetap tercatat");
  await cekBukuSeimbang(db);
});

test("hitung ulang stok membukukan selisih dengan harga pokok rata-rata", async () => {
  const { db, staf, kamusInv, petaInv } = await siapkanToko();
  await sebagai(db, staf, "select public.sesuaikan_stok($1, 8, 'dua eks rusak kena air')", [kamusInv]);
  assert.deepEqual(await inv(db, kamusInv), { onHand: 8, held: 0, value: 73600 });
  assert.equal(await saldo(db, "selisih-stok"), 18400);
  await sebagai(db, staf, "select public.sesuaikan_stok($1, 9, 'satu terselip ketemu')", [kamusInv]);
  assert.deepEqual(await inv(db, kamusInv), { onHand: 9, held: 0, value: 82800 });
  await sebagai(db, staf, "select public.sesuaikan_stok($1, 3, 'titipan diambil kreator')", [petaInv]);
  assert.deepEqual(await inv(db, petaInv), { onHand: 3, held: 0, value: 0 });
  await cekBukuSeimbang(db);
});

test("penjualan pameran langsung lunas dengan harga pameran", async () => {
  const { db, staf, kamusInv, petaInv, kamus } = await siapkanToko();
  const kas = await nilai<string>(db, ADMIN_DB, "select id from public.accounts where system_key = 'kas'");
  await sebagai(db, staf, "select public.catat_penjualan_langsung($1, $2, 'Pengunjung')", [
    [
      { inventoryItemId: kamusInv, qty: 2, unitPrice: 30000 },
      { inventoryItemId: petaInv, qty: 1, unitPrice: 45000 },
    ],
    kas,
  ]);
  assert.equal(await saldo(db, "kas"), 105000);
  assert.equal(await saldo(db, "ongkir-masuk"), 0);
  assert.deepEqual(await inv(db, kamusInv), { onHand: 8, held: 0, value: 73600 });
  assert.equal((await stokWeb(db, kamus)).stock_count, 8);
  await cekBukuSeimbang(db);
});

test("catat jurnal manual: persediaan dikunci, utang kreator butuh nama, jurnal balik sekali saja", async () => {
  const { db, staf, bank } = await siapkanToko();
  const akun = async (key: string) => nilai<string>(db, ADMIN_DB, "select id from public.accounts where system_key = $1", [key]);
  const ongkirKeluar = await akun("ongkir-keluar");
  await assert.rejects(
    sebagai(db, staf, "select public.catat_jurnal(public.bt_hari_ini(), 'x', $1)", [
      [
        { account: await akun("persediaan"), debit: 1000 },
        { account: bank, credit: 1000 },
      ],
    ]),
    /Persediaan hanya berubah/
  );
  await assert.rejects(
    sebagai(db, staf, "select public.catat_jurnal(public.bt_hari_ini(), 'setor', $1)", [
      [
        { account: await akun("utang-kreator"), debit: 1000 },
        { account: bank, credit: 1000 },
      ],
    ]),
    /menyebut kreatornya/
  );
  const jurnal = await nilai<string>(db, staf, "select public.catat_jurnal(public.bt_hari_ini(), 'kirim paket', $1)", [
    [
      { account: ongkirKeluar, debit: 15000 },
      { account: bank, credit: 15000 },
    ],
  ]);
  await sebagai(db, staf, "select public.balik_jurnal($1, 'salah akun')", [jurnal]);
  assert.equal(await saldo(db, "ongkir-keluar"), 0);
  await assert.rejects(sebagai(db, staf, "select public.balik_jurnal($1, 'lagi')", [jurnal]), /sudah dibalik/);
  const pesananJurnal = await nilai<string>(db, ADMIN_DB, "select id from public.journal_entries where source = 'stok' limit 1");
  await assert.rejects(sebagai(db, staf, "select public.balik_jurnal($1, 'x')", [pesananJurnal]), /hitung ulang/);
  await cekBukuSeimbang(db);
});
