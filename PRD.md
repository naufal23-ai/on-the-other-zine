# PRD: On The Other Zine

Versi 0.1 · 26 Desember 2026 · status: v1 sudah dibangun, belum diluncurkan

Dokumen ini menjelaskan **apa** yang dibangun dan **kenapa**. Rencana kerja ada di [PLAN.md](PLAN.md), aturan tampilan di [DESIGN.md](DESIGN.md), dan konteks produk singkat di [PRODUCT.md](PRODUCT.md).

## 1. Masalah

- Orang yang ingin membuat zine biasanya tersandung di tahap cetak. Urutan halaman (imposisi), sisi bolak-balik, garis potong, dan skala sering salah, sehingga hasil fotokopinya tidak bisa dilipat.
- Tukang fotokopi menerima file tanpa keterangan, lalu menebak kertas, skala, dan sisi.
- Zine yang sudah jadi tersebar di DM Instagram, tidak ada tempat untuk mengarsipkan atau menjualnya bersama poster, buku preloved, dan merch skena.

## 2. Tujuan

1. Orang yang belum pernah membuat zine bisa keluar dari fotokopian membawa zine yang lipatannya benar.
2. PDF yang diunduh langsung dipahami tukang cetak tanpa penjelasan lisan.
3. Pembuat zine bisa mengarsipkan atau melapakkan karyanya dalam beberapa menit.
4. Tampilan situs tidak terasa seperti template marketplace: toko zine yang digelar, berganti jadi kios fotokopi di malam hari.

### Bukan tujuan v1

- Memproses pembayaran, ongkir, atau escrow. Transaksi lewat WhatsApp, Instagram, atau tautan luar.
- Mencetak atas nama pengguna (jasa cetak).
- Aplikasi native. Situs web responsif dulu.
- Bahasa selain Indonesia, mata uang selain IDR.

## 3. Pengguna

| Persona | Kebutuhan utama | Perangkat |
|---|---|---|
| **Pemula** yang ingin membuat zine pertama | Template, panduan lipat, PDF yang aman dibawa ke fotokopian | Sebagian besar HP |
| **Pembuat zine / kolektif** yang sudah punya karya | Arsip publik, lapak, halaman kreator | Laptop dan HP |
| **Penjual** poster, buku preloved, merch | Gelar barang, kontak pembeli langsung | HP |
| **Pembaca / kolektor** | Membaca arsip, menemukan karya, menghubungi penjual | HP |
| **Tukang fotokopi** (pengguna tidak langsung) | Kartu instruksi di halaman pertama PDF | Komputer kios |

## 4. Fitur dan kriteria terima

Status: ✅ sudah ada · 🟡 ada tetapi belum diuji di kondisi nyata · ⬜ belum ada

### 4.1 Beranda (`/`)

- ✅ Hero dengan lembar zine 3D yang terlipat saat penggaris digeser; tiga contoh template.
- ✅ Suasana malam otomatis 19.00 sampai 05.00 waktu perangkat: hero jadi mesin fotokopi 3D (taruh, pindai, keluar, lipat). Sakelar Otomatis / Siang / Malam di menu.
- ✅ Bagian cetak, rak, lapak, dan ajakan.
- **Terima bila:** penggaris bisa dipakai dengan sentuhan dan keyboard; `prefers-reduced-motion` menampilkan keadaan akhir tanpa animasi; tidak ada geser horizontal di lebar 360 px.

### 4.2 Zine Maker (`/maker`, `/maker/[id]`)

- ✅ Pilih template: Mini Zine 8 halaman, Booklet Staples (kelipatan 4), Poster Lipat.
- ✅ Kanvas per halaman: teks (5 huruf), foto dengan filter (riso, raster titik, monokrom, kertas hangat), stiker, coretan; geser, ubah ukuran, putar, urutan lapisan, urungkan/ulangi.
- ✅ Simpan otomatis di perangkat; tersimpan di akun bila Supabase aktif.
- ✅ Simulasi lipat 3D dari pola imposisi yang sama dengan PDF.
- ✅ Cetak: kertas A4 / A3 / A3+, jenis kertas, mode warna, garis potong dan lipat, Kartu Instruksi Tukang Cetak sebagai halaman pertama.
- ✅ Pemeriksaan sebelum cetak (preflight): halaman kosong, teks di bawah 6 pt, teks kurang dari 5 mm dari tepi atau keluar halaman, foto di bawah 150 dpi.
- 🟡 Hasil cetak fisik belum dicoba di fotokopian sungguhan.
- **Terima bila:** PDF dicetak 100% lalu dilipat mengikuti kartu instruksi menghasilkan urutan halaman yang benar untuk ketiga template; garis 50 mm di kartu terukur 50 mm.

### 4.3 Rak arsip (`/arsip`) dan halaman karya (`/karya/[slug]`)

- ✅ Rak berupa lemari buku 3D: punggung buku disusuri dengan tetikus, jari, atau tombol panah; buku yang dilewati berputar memperlihatkan sampulnya.
- ✅ Zine yang dipilih keluar dari rak ke tangan: diputar, dibuka, dibalik halamannya, lalu dikembalikan ke tempatnya. Alamatnya bisa dibagikan (`/arsip?ambil=slug`).
- ✅ Rak disusun ulang menurut kota, pembuat, warna sampul, atau bulan; pencarian.
- ✅ Saringan genre dan isi rak (zine atau buku). Genre dibaca dari tag, dipilih di formulir titip karya, dan ikut di alamat (`/arsip?genre=puisi&isi=buku`).
- ✅ Buku preloved dari lapak ikut dipajang: harganya di punggung, keterangan penjualnya di sampul belakang. Isinya tidak dibaca di situs.
- ✅ Pembaca halaman (flipbook) untuk zine arsip; karya berbayar hanya menampilkan halaman pratinjau.
- ✅ Laporkan konten.
- **Terima bila:** isi penuh zine berbayar tidak pernah tersimpan di server (dijaga juga oleh constraint database); semua zine di rak bisa dipilih dan dibaca hanya dengan keyboard.

### 4.4 Lapak (`/lapak`)

- ✅ Zine cetak, zine PDF, poster, buku preloved (dengan kondisi), merch.
- ✅ Tombol kontak WhatsApp / Instagram / tautan bayar luar; dinonaktifkan untuk isi contoh.
- ✅ Panduan aman bertransaksi `/panduan-aman`.
- **Terima bila:** tidak ada alur checkout palsu; harga dan stok tampil jelas.

### 4.5 Titip karya (`/upload`)

- ✅ Unggah PDF atau gambar, atau terbitkan langsung dari Zine Maker.
- ✅ Formulir per jenis barang, pratinjau sebelum terbit, turunkan karya (gambarnya ikut dihapus).
- 🟡 Belum diuji terhadap proyek Supabase sungguhan (skema sudah diuji di PGlite).

### 4.6 Kreator (`/kreator/[handle]`) dan akun

- ✅ Halaman kreator dengan karya dan kontak.
- ✅ Masuk lewat Google atau tautan email (Supabase). Tanpa Supabase semuanya berjalan di perangkat.
- ✅ Email tidak pernah dipakai sebagai nama publik.
- ✅ Pengaturan profil `/akun`: nama, handle, kota, bio, kontak; ganti handle ikut mengganti nama pembuat di karya lama.
- 🟡 Belum diuji di proyek Supabase sungguhan.

### 4.7 Moderasi

- ✅ Tabel `content_reports` menerima laporan dari siapa pun.
- ✅ Meja moderasi `/moderasi` untuk akun di tabel `moderators`: sembunyikan/tampilkan karya dengan alasan, abaikan atau buka lagi laporan, catatan tindakan.
- ✅ Karya tersembunyi hilang dari rak, lapak, sitemap, dan pencarian; pemilik melihat alasannya.
- ⬜ Pemilik belum bisa mengajukan banding.

## 5. Kebutuhan non-fungsional

- **Aksesibilitas:** kontras minimal 4,5:1 di kedua suasana; semua kontrol bisa dipakai dengan keyboard; label untuk pembaca layar pada kanvas 3D.
- **Kinerja:** animasi 3D di atas 50 fps di laptop biasa; 3D dimuat belakangan (`dynamic`, tanpa SSR); halaman tetap terbaca bila WebGL gagal.
- **Privasi:** data pribadi tidak tampil publik; RLS di semua tabel; unggahan hanya ke folder milik sendiri.
- **Jujur:** tidak ada testimoni, jumlah pengguna, atau klaim penjualan palsu. Isi contoh ditandai `isDemo`.
- **Kebenaran cetak:** tampilan, lipatan 3D, dan PDF dihitung dari satu sumber (`src/lib/imposition.ts`, `src/lib/fold.ts`).

## 6. Ukuran keberhasilan (setelah peluncuran)

Belum ada data. Usulan yang diukur tanpa pelacak pihak ketiga:

- Persentase proyek Zine Maker yang sampai ke unduhan PDF.
- Jumlah karya yang dititipkan per minggu.
- Laporan "lipatan salah" dari pengguna (target: nol).

## 7. Risiko dan pertanyaan terbuka

| Risiko / pertanyaan | Dampak | Penanganan |
|---|---|---|
| Driver printer kios memakai "Fit to page" | Skala salah, lipatan meleset | Kartu instruksi menulis "100%, jangan Fit to Page" dan garis ukur 50 mm |
| Penipuan antar pengguna di lapak | Kepercayaan | Situs tidak memegang uang; tambahkan panduan aman bertransaksi dan moderasi |
| Konten melanggar hak cipta / SARA | Hukum, reputasi | Fitur laporan ada; perlu alur moderasi |
| WebGL lambat di HP murah | Hero berat | Ukur di HP kelas bawah; siapkan gambar statis sebagai cadangan |
| Safari / Firefox belum diuji | Tampilan rusak | Uji lintas browser sebelum peluncuran |
| Siapa yang memoderasi? | Operasional | **Perlu keputusan pemilik**; akun moderator ditambahkan lewat SQL (lihat README) |
| Domain dan hosting | Peluncuran | **Perlu keputusan pemilik** |
