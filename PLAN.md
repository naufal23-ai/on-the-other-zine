# Rencana kerja: On The Other Zine

Diperbarui 26 Desember 2026. Kebutuhan produk ada di [PRD.md](PRD.md).

## Sudah selesai

- [x] Fondasi: Next 16, React 19, Tailwind 4, three.js lewat @react-three/fiber, pdf-lib, Supabase opsional.
- [x] Imposisi dan model lipat untuk tiga template, diuji (`tests/lipatan.test.ts`).
- [x] Zine Maker: kanvas, filter foto, stiker, coretan, urungkan/ulangi, simpan otomatis, preflight.
- [x] PDF siap cetak dengan Kartu Instruksi Tukang Cetak.
- [x] Rak arsip, pembaca halaman, lapak, halaman karya, halaman kreator.
- [x] Rak arsip jadi lemari buku interaktif: zine ditarik dari rak, dibaca di tangan, dikembalikan; susunannya diuji (`tests/rak.test.ts`).
- [x] Saringan genre untuk zine dan buku di rak arsip (`tests/genre.test.ts`).
- [x] Titip karya: unggah PDF/gambar atau terbitkan dari studio; turunkan karya.
- [x] Akun Supabase (Google / tautan email), RLS, storage per pengguna, tabel laporan.
- [x] Suasana malam otomatis (kios fotokopi), sakelar di menu, diuji (`tests/suasana.test.ts`).
- [x] Hero malam: mesin fotokopi 3D yang bisa digeser dan dipencet (`tests/fotokopi.test.ts`).
- [x] Tahap 3 (26 Des 2026): pengaturan profil `/akun`, meja moderasi `/moderasi`, panduan `/panduan-aman`, halaman error, SEO (sitemap, robots, gambar bagikan, metadata per karya dan kreator).

## Tahap berikutnya

Urutan disarankan; tiap tahap bisa dikerjakan terpisah.

### Tahap 1: Amankan dan simpan (segera)

- [ ] Commit pertama seluruh pekerjaan ke cabang ini, lalu buka PR ke `main`.
- [x] `.gitignore` sudah menolak `.env*` kecuali `.env.example`.
- [ ] Tambah CI sederhana: `npm test`, `npm run typecheck`, `npm run build` di setiap PR.

### Tahap 2: Uji di dunia nyata (sebelum peluncuran)

- [ ] Cetak ketiga template di fotokopian sungguhan (A4 dan A3), lipat, dan catat hasilnya.
- [x] Cek kesiapan rilis (27 Des 2026) di versi produksi, mode lokal dan Supabase tiruan: buat profil, bikin, unduh PDF, terbitkan, titip berkas, ganti handle, turunkan. Yang diperbaiki: karya di luar 200 terbaru tidak bisa dibuka, tautan masuk kedaluwarsa tanpa pesan, alamat karya yang bentrok, langit hitam di sampul Kalender Diorama.
- [ ] Hubungkan ke proyek Supabase sungguhan: daftar, simpan draf, titip karya, turunkan, laporkan.
- [ ] Uji Safari (iOS dan macOS) dan Firefox; uji HP Android kelas bawah untuk hero 3D dan rak arsip.
- [ ] Siapkan cadangan statis bila WebGL tidak tersedia atau terlalu lambat.

### Tahap 3: Lengkapi celah produk

- [x] Pengaturan profil `/akun`: nama, handle (karya lama ikut berganti), kota, bio, kontak. Warna avatar belum dipakai di tampilan mana pun, jadi tidak dibuat.
- [x] Moderasi `/moderasi`: laporan per karya, sembunyikan / tampilkan lagi dengan alasan, abaikan, buka lagi, catatan tindakan. Akses lewat tabel `moderators` dan fungsi database.
- [x] Panduan aman bertransaksi `/panduan-aman`, ditautkan dari halaman barang, formulir jual, profil, dan footer.
- [x] Halaman error: `(toko)/error.tsx`, `error.tsx`, `global-error.tsx`; 404 sudah ada.
- [x] SEO: `sitemap.xml`, `robots.txt`, gambar bagikan beranda/karya/kreator, metadata dan canonical per karya dan kreator.
- [ ] Uji meja moderasi dan ganti handle di proyek Supabase sungguhan (sudah diuji di Postgres lokal dan Supabase tiruan).
- [ ] Isi `NEXT_PUBLIC_SITE_URL` saat rilis supaya sitemap dan gambar bagikan memakai domain asli.
- [x] Banding: caranya ada di `/aturan#banding`, lewat email pengelola.
- [x] Ubah stok atau tandai "habis" barang yang sudah terpasang.
- [x] Hapus akun sendiri di `/akun` (fungsi database `hapus_akun`, gambarnya ikut terhapus).

### Tahap 4: Peluncuran

- [ ] Pilih domain dan hosting (misalnya Vercel) — keputusan pemilik.
- [ ] Ganti atau kurangi isi contoh (`isDemo`) dengan karya kreator pertama yang sudah memberi izin.
- [x] Kebijakan privasi `/privasi` dan aturan komunitas `/aturan`. Belum ditinjau ahli hukum.
- [ ] Isi `NEXT_PUBLIC_CONTACT_EMAIL` dengan alamat khusus pengelola.
- [ ] Analitik tanpa pelacak pihak ketiga untuk ukuran di PRD §6.

### Nanti (setelah ada pengguna)

- Template tambahan yang lebih aneh (accordion, french fold, zine sobek).
- Kolaborasi beberapa orang dalam satu zine.
- Bahasa Inggris.

## Cara memeriksa

```bash
npm test          # tes unit (lipatan, suasana, mesin fotokopi)
npm run typecheck
npm run build
npm run dev       # buka http://localhost:3000; pilih ikon bulan untuk suasana malam
```
