# On The Other Zine

Bikin zine di browser, unduh PDF yang langsung dipahami tukang cetak, lalu titipkan di rak arsip atau gelar di lapak.

| Dokumen | Isi |
|---|---|
| [PRD.md](PRD.md) | Masalah, pengguna, fitur, kriteria terima, risiko |
| [PLAN.md](PLAN.md) | Yang sudah selesai dan tahap berikutnya |
| [DESIGN.md](DESIGN.md) | Sistem tampilan: warna, huruf, komponen, aturan |
| [PRODUCT.md](PRODUCT.md) | Konteks produk singkat dan arah desain |
| [docs/modul-zine/](docs/modul-zine) | Rincian tiap template zine: bentuk, imposisi, simulator, aturan |
| [AGENTS.md](AGENTS.md) | Catatan untuk agen AI (dibuat oleh `next dev`) |

## Menjalankan

Butuh Node.js 20.9 atau lebih baru.

```bash
npm install
npm run dev        # http://localhost:3000
```

Tanpa konfigurasi apa pun, situs berjalan penuh dalam **mode lokal**: draf, karya, dan profil tersimpan di perangkat, dan rak berisi contoh (ditandai `isDemo`).

### Menyambungkan Supabase (opsional)

1. Buat proyek Supabase, lalu jalankan [`supabase/schema.sql`](supabase/schema.sql) di SQL editor. Skrip ini membuat tabel, RLS, dan bucket `karya`.
2. Aktifkan login Google dan/atau tautan email di Authentication.
3. Salin `.env.example` ke `.env.local` dan isi `NEXT_PUBLIC_SUPABASE_URL` serta `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Jadikan akunmu moderator (setelah masuk sekali), di SQL Editor:
   ```sql
   insert into public.moderators (user_id) values ('<id dari Authentication > Users>');
   ```
   Meja moderasinya ada di `/moderasi`. ID akunmu juga tampil di halaman itu bila belum jadi moderator.

Isi `NEXT_PUBLIC_CONTACT_EMAIL` dengan alamat khusus pengelola; alamat itu tampil untuk umum di `/privasi` dan `/aturan`.

Saat rilis, isi `NEXT_PUBLIC_SITE_URL` (misalnya `https://domainmu.id`) supaya sitemap, robots, dan gambar bagikan memakai domain asli.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` / `npm start` | Build dan jalankan versi produksi |
| `npm test` | Tes unit: imposisi & lipatan, susunan rak & genre, suasana, mesin fotokopi, handle & moderasi |
| `npm run typecheck` | Pemeriksaan TypeScript |

Untuk mencoba suasana malam di siang hari, pilih ikon bulan di menu.

## Struktur

```
src/
  app/
    (toko)/            beranda, arsip, lapak, karya, kreator, maker, upload, akun, moderasi, panduan-aman
    (studio)/maker/[id] studio Zine Maker layar penuh
    globals.css        token warna, permukaan toko, suasana malam
    rak.css            lemari arsip dan zine di tangan (CSS 3D)
  components/
    home/              hero, bagian cetak, rak & lapak di beranda
    shelf/             lemari buku di /arsip: bilik, buku 3D, zine di tangan
    maker/             studio: kanvas, inspektur, cetak, terbit
    three/             adegan 3D: lembar lipat, mesin fotokopi, flipbook
  lib/
    imposition.ts      urutan halaman di lembar cetak (sumber kebenaran cetak)
    fold.ts            model lipat 3D dari imposisi yang sama
    folder.ts, flexagon.ts, tunnel.ts, twist.ts, tulip.ts   bentuk template yang tidak biasa
    shelf.ts           susunan rak: ukuran buku, isi bilik, urutan kota/pembuat/warna/bulan
    genre.ts           genre rak, dibaca dari tag karya
    print-pdf.ts       PDF siap cetak + Kartu Instruksi Tukang Cetak
    preflight.ts       pemeriksaan sebelum cetak
    moderation.ts      pengelompokan laporan untuk meja moderasi
    server-data.ts     data rak di server untuk metadata, sitemap, gambar bagikan
    og.tsx             bahan gambar bagikan (opengraph-image)
    suasana.ts         jam siang/malam (19.00–05.00)
    copier.ts          naskah animasi mesin fotokopi
    store.tsx, cloud.ts, supabase.ts, device-storage.ts   data lokal & awan
  types/zine.ts        tipe data proyek dan katalog
supabase/schema.sql    skema database, RLS, storage
tests/                 tes unit (node --test)
```

## Prinsip

1. Kebenaran cetak didahulukan: tampilan, lipatan 3D, dan PDF dihitung dari satu sumber.
2. Bisa dicoba tanpa akun.
3. Karya pengguna tidak pernah berubah warna karena tema.
4. Tidak ada klaim, testimoni, atau angka palsu.
