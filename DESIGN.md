---
name: On The Other Zine
description: Toko zine yang digelar; malam hari berubah jadi kios fotokopi.
colors:
  alas-potong: "#0d5546"
  alas-potong-gelap: "#083a30"
  terpal-biru: "#1b4bb8"
  terpal-biru-gelap: "#12368c"
  kuning-kasir: "#ffcf24"
  riso-merah-muda: "#ff4f9a"
  riso-merah-muda-gelap: "#e93683"
  kayu-rak: "#a8764a"
  kayu-rak-gelap: "#6f4726"
  kertas: "#f3eee0"
  kertas-terang: "#fffdf7"
  kertas-redup: "#e3dbc6"
  tinta: "#161513"
  tinta-2: "#4a443b"
  tinta-3: "#665e52"
  merah-salah: "#c42d18"
  hijau-ok: "#0b6146"
  malam-ruang: "#171b19"
  malam-ruang-gelap: "#0f1211"
  malam-kertas: "#1b1f1d"
  malam-kertas-terang: "#232826"
  malam-tinta: "#f1f3ec"
  hijau-pemindai: "#3dff8f"
  hijau-pemindai-gelap: "#22e078"
typography:
  display:
    fontFamily: "Londrina Solid, Arial Narrow, sans-serif"
    fontSize: "clamp(3.4rem, 8.2vw, 6rem)"
    fontWeight: 900
    lineHeight: 0.94
    letterSpacing: "-0.005em"
  display-malam:
    fontFamily: "Archivo Black, Arial Black, sans-serif"
    fontWeight: 400
    lineHeight: 0.84
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Londrina Solid, Arial Narrow, sans-serif"
    fontSize: "3rem"
    fontWeight: 900
    lineHeight: 0.94
  body:
    fontFamily: "Schibsted Grotesk, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  body-lead:
    fontFamily: "Schibsted Grotesk, system-ui, sans-serif"
    fontSize: "1.125rem"
    lineHeight: 1.55
  label:
    fontFamily: "Schibsted Grotesk, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 620
  ukuran:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "0.625rem"
rounded:
  kertas: "3px"
  dialog: "4px"
  bulat: "9999px"
spacing:
  tepi: "clamp(1rem, 4vw, 3rem)"
  isi-maks: "82rem"
  bagian: "5rem"
components:
  button-primary:
    backgroundColor: "{colors.riso-merah-muda}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.kertas}"
    padding: "0.55rem 1.1rem"
    height: "2.75rem"
  button-primary-hover:
    backgroundColor: "{colors.riso-merah-muda-gelap}"
  button-kertas:
    backgroundColor: "{colors.kertas-terang}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.kertas}"
    padding: "0.55rem 1.1rem"
    height: "2.75rem"
  button-kertas-hover:
    backgroundColor: "{colors.kertas-redup}"
  button-tinta:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.kertas-terang}"
    rounded: "{rounded.kertas}"
    padding: "0.55rem 1.1rem"
    height: "2.75rem"
  input:
    backgroundColor: "{colors.kertas-terang}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.kertas}"
    padding: "0.55rem 0.75rem"
    height: "2.75rem"
  penggaris:
    backgroundColor: "{colors.kuning-kasir}"
    rounded: "{rounded.kertas}"
    height: "3.25rem"
  penggaris-pegangan:
    backgroundColor: "{colors.riso-merah-muda}"
    rounded: "{rounded.kertas}"
    width: "2.75rem"
    height: "3.9rem"
---

# Design System: On The Other Zine

## Overview

**Creative North Star: "Toko zine yang digelar"**

Setiap bagian situs adalah satu permukaan nyata di toko zine: alas potong hijau bergaris milimeter, meja kasir kuning, rak kayu, terpal biru lapak. Pengunjung tidak melihat "kartu fitur", mereka melihat barang di atas permukaan. Material memberi rasa, tetapi karya pengguna selalu memimpin: warna sampul, halaman, dan PDF tidak pernah diubah oleh tema.

Pukul 19.00 sampai 05.00 waktu perangkat, toko yang sama berubah jadi **kios fotokopi jam 2 pagi**: ruang gelap, kertas fotokopian bertitik toner, rak besi, satu warna aksi hijau pemindai, dan huruf judul bertekstur toner. Token warnanya sama, hanya nilainya yang ditukar, jadi setiap halaman ikut berubah tanpa kode terpisah.

Halaman kerja (studio, lapak, formulir) memakai pola antarmuka yang akrab. Dunia toko hanya hadir lewat material, tidak lewat tata letak yang aneh. Rak arsip pengecualiannya: di sana raknya sendiri yang jadi antarmuka, sedangkan pencarian dan pilihan susunan tetap memakai pola akrab.

**Key Characteristics:**
- Permukaan fisik, bukan kartu: alas potong, terpal, meja kasir, rak.
- Sudut kertas hampir tajam (3px), bayangan kertas yang menempel di meja.
- Satu warna aksi per suasana: merah muda riso di siang hari, hijau pemindai di malam hari.
- Huruf judul seperti guntingan kertas; angka ukuran memakai huruf monospace kecil.
- Gerak punya fungsi: melipat, memindai, mencetak. Semua bisa digeser lewat penggaris.

## Colors

Palet alat tulis toko fotokopi: hijau alas potong, biru terpal, kuning kasir, kertas bookpaper, tinta hitam, dan satu warna riso untuk aksi.

### Primary
- **Merah Muda Riso** (riso-merah-muda): satu-satunya warna aksi di siang hari: tombol utama, pegangan penggaris, cincin fokus, seleksi teks. Teks di atasnya selalu tinta pekat.
- **Hijau Pemindai** (hijau-pemindai): menggantikan merah muda riso di malam hari, di token yang sama (`--riso`). Dipakai juga untuk cahaya lampu pemindai dan pendar pegangan penggaris.

### Secondary
- **Hijau Alas Potong** (alas-potong): permukaan hero dan studio, dengan garis milimeter putih tipis per 20 px dan garis tebal per 100 px.
- **Biru Terpal** (terpal-biru): permukaan lapak; tekstur tenun dan lipatan terpal dari gradien.

### Tertiary
- **Kuning Kasir** (kuning-kasir): meja kasir fotokopian dan badan penggaris. Di malam hari berganti kertas fotokopian abu terang (`#e9ece3`) dengan bintik toner.
- **Kayu Rak** (kayu-rak): papan rak arsip. Di malam hari berganti rak besi abu.

### Neutral
- **Kertas** (kertas): latar halaman.
- **Kertas Terang** (kertas-terang): permukaan yang diangkat: tombol kertas, isian, dialog.
- **Kertas Redup** (kertas-redup): hover tombol kertas, jalur scrollbar.
- **Tinta** (tinta), **Tinta 2**, **Tinta 3**: teks utama, teks sekunder, teks bantu/placeholder.
- **Garis** (`rgb(22 21 19 / 0.16)`) dan **Garis Tegas** (`/ 0.38`): pembatas dan tepi isian.
- **Merah Salah** dan **Hijau OK**: hanya untuk status (galat, berhasil), tidak untuk dekorasi.
- Malam: **Ruang Malam**, **Kertas Malam**, **Tinta Malam** menggantikan kertas dan tinta lewat token yang sama.

### Named Rules
**The Satu Tinta Aksi Rule.** Hanya ada satu warna aksi per suasana. Merah muda riso dan hijau pemindai tidak pernah tampil bersama.

**The Tinta Pekat Rule.** Teks di atas warna terang (riso, kasir, hijau pemindai) selalu memakai `--pekat` (#161513), di kedua suasana. `--tinta` berubah terang di malam hari, jadi jangan dipakai di atas warna aksi.

**The Karya Tidak Ikut Tema Rule.** Sampul, halaman zine, pembaca, dan PDF tidak pernah berubah warna karena suasana. Pengecualian satu-satunya: sampul di rak tampil hitam-putih di malam hari dan kembali berwarna saat disentuh atau difokus.

**The Selalu Terang Rule.** Permukaan yang harus tetap seperti kertas di malam hari (lembar kertas di studio, kartu instruksi) diberi kelas `.selalu-terang`, yang mengembalikan token kertas dan tinta siang.

## Typography

**Display Font:** Londrina Solid (cadangan Arial Narrow)
**Display Malam:** Archivo Black (cadangan Arial Black), dengan filter SVG `#toner`
**Body Font:** Schibsted Grotesk (cadangan system-ui)
**Label/Mono Font:** Martian Mono, untuk angka ukuran dan nomor alas potong

**Character:** Judul seperti huruf yang digunting dari kertas warna lalu ditempel; teks kerja grotesk yang rapi dan mudah dibaca di HP. Di malam hari judulnya berganti huruf tebal bertekstur toner fotokopi.

Huruf di dalam zine (Courier Prime, Gochi Hand, Vollkorn, ditambah dua di atas) adalah pilihan pengguna di studio, bukan bagian sistem antarmuka.

### Hierarchy
- **Display** (900, `clamp(3.4rem, 8.2vw, 6rem)`, 0.94): judul hero saja.
- **Display Malam** (400, `font-size-adjust` 0.385 untuk judul, 0.44 untuk judul besar, 0.84): menggantikan display di malam hari dengan lebar yang setara.
- **Headline** (900, 3rem naik ke 3.75–4.5rem di ≥640px, 0.94): judul halaman dan bagian ("Rak arsip", "Gelar lapak di sini.").
- **Body** (400, 1rem, 1.55): teks kerja. Paragraf pengantar memakai 1.125rem dan lebar maksimal sekitar 34rem.
- **Label** (620, 0.875rem): label isian, label tahap penggaris (0.8125rem).
- **Ukuran** (Martian Mono, 0.625rem): angka garis alas potong, ukuran kertas.

### Named Rules
**The Guntingan Hanya Untuk Judul Rule.** Londrina Solid dan Archivo Black hanya untuk judul (`.judul`). Tombol, label, dan teks panjang selalu Schibsted Grotesk.

**The Seimbang Rule.** Judul memakai `text-wrap: balance`, paragraf memakai `text-wrap: pretty`.

## Layout

- Wadah isi selebar maksimal 82rem, tepi kiri-kanan `clamp(1rem, 4vw, 3rem)` (`.lebar`).
- Hero mengisi tinggi layar dikurangi bilah navigasi di ≥1024px: kolom teks 5 bagian, kolom 3D 7 bagian. Di bawah 1024px kolom menumpuk, teks di atas.
- Bagian beranda berjarak vertikal sekitar 5rem (`py-20`); jarak antar elemen kecil 0.75–1.5rem.
- Navigasi penuh di ≥1024px; di bawahnya menu HP dengan tombol 44px.
- Tidak boleh ada geser horizontal di lebar 360px.
- Alas potong memakai grid 20px / 100px yang sama dengan nomor kolom dan baris di tepinya, sehingga terasa bisa diukur.

## Elevation & Depth

Kedalaman datang dari benda yang diletakkan di atas permukaan: kertas punya bayangan pendek yang menempel, benda yang diangkat punya bayangan lebih panjang. Tidak ada kartu melayang atau blur kaca.

### Shadow Vocabulary
- **Bayang Kertas** (`0 1px 1px rgb(20 12 4 / 0.14), 0 10px 22px -10px rgb(20 12 4 / 0.38)`): tombol, penggaris, kertas di meja.
- **Bayang Angkat** (`0 2px 3px rgb(20 12 4 / 0.16), 0 26px 38px -16px rgb(20 12 4 / 0.5)`): pegangan penggaris, benda yang sedang dipegang.
- **Bayang Dialog** (`0 40px 90px -20px rgb(0 0 0 / 0.6)`): lembar dialog di atas latar gelap.
- Malam: bayangan memakai hitam murni dengan opasitas lebih tinggi; benda aktif boleh berpendar hijau (`0 0 22px rgb(61 255 143 / 0.55)`).

### Named Rules
**The Benda Di Atas Meja Rule.** Bayangan selalu menjelaskan benda nyata yang terletak di permukaan. Bila tidak bisa dijelaskan sebagai benda, jangan beri bayangan.

## Shapes

Sudut kertas: 3px untuk tombol, isian, penggaris, pilihan; 4px untuk dialog; 1–2px untuk sampul buku (punggung lebih tajam). Bulat penuh hanya untuk tombol putar di malam hari. Buku di rak punya ketebalan kertas di sisi kanan; barang di terpal sedikit miring dan tegak saat disentuh.

## Components

### Buttons
Taktil dan pendek, seperti menekan tombol mesin.
- **Shape:** sudut kertas (3px), tinggi minimal 44px (2.75rem).
- **Utama:** latar riso, teks tinta pekat, bayang kertas. Hover ke riso gelap.
- **Kertas:** latar kertas terang, teks tinta. Di malam hari diberi garis tepi tegas agar terlihat di ruang gelap.
- **Tinta:** latar tinta, teks kertas terang, untuk aksi tegas di permukaan terang.
- **Garis:** tepi 1.5px garis tegas, tanpa latar.
- **Hover / Focus / Active:** transisi warna 160ms; tekan turun 1px; fokus memakai garis riso 3px berjarak 2px.

### Chips
- **Pilihan template di hero:** label dengan garis putih tipis; yang terpilih berlatar kertas terang dengan teks tinta. Fokus keyboard memakai garis riso.

### Cards / Containers
Situs ini tidak memakai kartu generik. Wadah adalah permukaan toko:
- **Alas potong** (hero, studio), **meja kasir** (bagian cetak), **rak** (arsip), **terpal** (lapak), **ajakan** (bagian titip karya).
- **Dialog lembar:** kertas terang, sudut 4px, latar belakang hijau gelap transparan (malam: hitam).

### Inputs / Fields
- **Style:** tepi 1.5px garis tegas, latar kertas terang, sudut 3px, tinggi 44px.
- **Focus:** garis riso 3px.
- **Error:** tepi merah salah dan `aria-invalid="true"`.
- **Placeholder:** tinta 3.

### Navigation
Bilah atas berlatar kertas; tautan "Bikin zine", "Rak arsip", "Lapak", "Titip karya"; sakelar suasana tiga ikon (otomatis, siang, malam) dan tombol masuk. Di bawah 1024px menjadi tombol menu dengan daftar tautan dan sakelar yang sama.

### Penggaris lipat (signature)
Penggaris kuning dengan garis ukur hitam; pegangannya balok riso dengan satu garis tengah. Menggeser penggaris memajukan animasi lipat atau mesin fotokopi; label tahap di bawahnya bisa diklik. Muncul di hero dan di dialog "Coba lipat" studio. Tombol putar di sebelahnya memutar animasi otomatis.

### Lemari arsip (signature)
Lemari kayu (malam: rak besi dengan neon di bawah tiap papan) yang dibagi jadi bilik. Satu bilik memuat paling banyak empat zine: satu menghadap depan, sisanya tampak punggungnya, dan yang terakhir bersandar bila masih ada ruang. Papan nama kasir di sudut kiri atas menyebut kelompoknya. Bibir papannya polos, tanpa label judul.
- **Buku:** tinggi dan lebar mengikuti template dan proporsi halaman, tebal punggung mengikuti ketebalan kertas. Jilid terlihat di punggung: staples, pita warna untuk zine lipat, lakban hitam untuk unggahan tanpa template, garis ganda dan stiker harga untuk buku preloved.
- **Sekat genre:** kartu karton yang berdiri di atas lemari, masing-masing dengan jumlah isinya. Yang dipilih naik dan berwarna kasir. Tempatnya tidak pernah bergeser; genre yang sedang kosong memudar. Bila tidak muat, sekatnya bertumpuk jadi dua baris; di HP deretnya digeser mendatar.
- **Menyusuri:** buku di bawah tetikus, jari, atau fokus berputar menghadap depan (560ms) dan yang lain merapat.
- **Mengambil:** buku terbang dari tempatnya ke tengah layar, raknya meredup, dan tempatnya di rak kosong sampai dikembalikan. Aksi utamanya satu: Buka zinenya, lalu Balik halaman, lalu Tutup sampulnya.
- **Tempat kosong:** diisi alat toko dan satu zine polos "zinemu di sini?" yang menuju Titip karya.
- **Kinerja:** hanya `transform` dan `opacity` yang bergerak saat zine terbang; sampul digambar sekali sebagai gambar kecil; bilik yang jauh dari layar tidak digambar.

### Mesin fotokopi 3D (malam)
Hero malam: mesin 3D dengan tutup berengsel, kaca, tiga laci (A4, F4, A3), baki samping, layar penghitung, tombol mulai hijau yang bisa dipencet. Lampu pemindai menyapu seluruh hero dan meninggalkan salinan hijau di judul. Semua gerak dihitung dari satu nilai 0–1, jadi penggaris bisa memutarnya maju dan mundur.

### Meja titip karya (malam)
Di malam hari halaman Titip karya jadi meja kios fotokopi di bawah lampu neon (`src/app/titip.css`); tampilan siangnya tidak berubah.
- **Panel jenis:** enam tombol mesin; yang dipilih tertekan, jadi kertas terang, dan lampunya hijau.
- **Mesin:** area unggah dilihat dari atas. Garis bentuk di kaca mengikuti jenis barang; setelah berkas masuk, tiga halaman pertama tampak di kaca dan semuanya keluar di baki bawah.
- **Lampu pemindai:** menyapu saat kursor atau berkas berada di atas mesin, bolak-balik selama berkas dibuka, dan sekali saat halaman masuk. Diam kalau pengunjung minta gerak dikurangi.
- **Nota:** formulirnya kertas fotokopian (`.selalu-terang`) dengan ujung sobekan bergerigi.

## Do's and Don'ts

### Do:
- **Do** ganti warna lewat token (`--riso`, `--kertas`, `--tinta`, dan lainnya) supaya suasana malam ikut berubah tanpa kode tambahan.
- **Do** pakai `--pekat` untuk teks di atas riso, kasir, dan hijau pemindai.
- **Do** pakai `.selalu-terang` untuk permukaan yang harus tetap kertas di malam hari.
- **Do** jaga kontras teks minimal 4.5:1 di kedua suasana.
- **Do** hormati `prefers-reduced-motion`: tampilkan keadaan akhir, bukan animasi.
- **Do** pakai istilah fotokopian ("lipat", "potong", "bolak-balik", "tukang cetak"), bukan istilah aplikasi.

### Don't:
- **Don't** pakai susunan hero + tiga kartu fitur.
- **Don't** tambahkan eyebrow / kicker kecil di atas judul.
- **Don't** pakai emoji sebagai ikon; pakai lucide-react.
- **Don't** ubah warna karya, halaman zine, pembaca, atau PDF karena suasana.
- **Don't** tulis testimoni, jumlah pengguna, atau klaim penjualan yang belum ada.
- **Don't** tampilkan merah muda riso dan hijau pemindai bersamaan.
