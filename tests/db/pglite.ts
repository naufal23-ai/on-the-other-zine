import { PGlite, type PGliteInterface, type Transaction } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

let dasar: Promise<PGlite> | undefined;
const terbuka: PGliteInterface[] = [];

/** Menutup semua database tes; tanpa ini proses Node tidak pernah selesai. */
export async function tutupSemua() {
  await Promise.all(terbuka.splice(0).map((db) => db.close()));
  if (dasar) await (await dasar).close();
  dasar = undefined;
}

/**
 * Database Postgres di memori dengan schema.sql dan buku-toko.sql, untuk menguji aturan di SQL.
 * Menyiapkan Postgres butuh belasan detik, jadi dibuat sekali lalu disalin untuk tiap tes.
 */
export async function bukaDatabase(): Promise<PGliteInterface> {
  dasar ??= (async () => {
    const db = new PGlite();
    for (const file of ["tests/db/supabase-shim.sql", "supabase/schema.sql", "supabase/buku-toko.sql"]) {
      await db.exec(readFileSync(file, "utf8"));
    }
    return db;
  })();
  const db = await (await dasar).clone();
  terbuka.push(db);
  return db;
}

/** Pengganti uid untuk membaca sebagai pemilik database, tanpa RLS. */
export const ADMIN_DB = "admin-db";

/**
 * Menjalankan query sebagai pengguna Supabase: peran anon (uid null) atau authenticated dengan auth.uid() = uid.
 * Satu transaksi per panggilan, sama seperti satu permintaan dari browser.
 */
export async function sebagai<T = Record<string, unknown>>(
  db: PGliteInterface,
  uid: string | null,
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  if (uid === ADMIN_DB) return (await db.query<T>(sql, params)).rows;
  return db.transaction(async (tx: Transaction) => {
    await tx.query("select set_config('uji.uid', $1, true)", [uid ?? ""]);
    await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
    const result = await tx.query<T>(sql, params);
    return result.rows;
  });
}

/** Satu nilai dari baris pertama. */
export async function nilai<T>(db: PGliteInterface, uid: string | null, sql: string, params: unknown[] = []): Promise<T> {
  const rows = await sebagai<Record<string, T>>(db, uid, sql, params);
  return Object.values(rows[0] ?? {})[0] as T;
}

export async function buatPengguna(db: PGliteInterface, handle: string, nama: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>("insert into auth.users default values returning id");
  const id = rows[0].id;
  await db.query("insert into public.profiles (id, handle, display_name, city) values ($1, $2, $3, 'Bandung')", [
    id,
    handle,
    nama,
  ]);
  return id;
}

export async function buatKarya(
  db: PGliteInterface,
  kreator: string,
  judul: string,
  harga: number,
  jenis = "shop-zine-print"
): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `insert into public.catalog_items (slug, creator_id, creator_handle, creator_name, kind, title, price_idr, stock_count)
     values ($1, $2, '', '', $3, $4, $5, 3) returning id`,
    [judul.toLowerCase().replace(/\W+/g, "-"), kreator, jenis, judul, harga]
  );
  return rows[0].id;
}
