# Modul Merch: Kartu Sulam (`stitch-card`)

Kartu persegi 13,5 cm yang dilubangi mengikuti kisi 3 mm, lalu disulam silang dengan tangan. Kartunya dicetak hampir polos; gambarnya datang dari benang. Tidak ada lipatan.

Referensi struktur: Instagram reel `Df3HIE6KXua` (kartu karton yang dilubangi lalu disulam silang).

- Terlihat di video: karton tebal, pola ditaruh di atas kartu, dilubangi satu per satu, lalu disulam silang.
- Perkiraan dari video, bukan angka yang disebut pembuatnya: ukuran kartu sekitar 14 sampai 15 cm dan jarak lubang sekitar 3 mm.
- Tidak ada di video: tulisan atau font. Huruf sulam di template ini buatan sendiri.
- Tambahan kami: ukuran 13,5 cm supaya dua kartu muat di A4, lembar pola seukuran kartu, dan penutup belakang.

Motif, huruf, warna, dan teks contohnya dibuat sendiri.

Sumber kebenaran kode:
- Definisi dan teks panduan: `src/lib/templates.ts` (`ZINE_TEMPLATES["stitch-card"]`)
- Ukuran, kisi, lubang, hitungan benang, pola otomatis: `src/lib/stitch.ts`
- Huruf sulam: `src/lib/stitch-fonts.ts` (daftar, Kotak, Kecil, `wordRows`), `src/lib/stitch-alphabets.ts` (tujuh huruf bernama), dan `src/lib/stitch-alphabets-own.ts` (enam huruf gaya sendiri)
- Motif bawaan: `src/lib/stitch-motifs.ts` (kelompok dan motif besar) dan `src/lib/stitch-motifs-simple.ts` (38 motif simpel)
- Gambar silang, lubang, dan pola: `src/lib/render/stitch.ts` (`drawStitch`)
- Imposisi cetak: `src/lib/imposition.ts` (`stitchGeometry`, `imposeStitch`)
- Simulator 3D: `src/lib/fold-stitch.ts` (`stitchModel`, `poseStitch`)
- Tutorial bergambar: `src/lib/tutorial-stitch.ts` (`stitchTutorial`)
- Contoh bawaan: `src/lib/starter-stitch.ts` (`stitchDraft`, "Bangun Duluan")
- Panel editor: `src/components/maker/StitchPanel.tsx`
- Tes: `tests/kartu-sulam.test.ts`

---

## 1. Identitas

| Atribut | Nilai |
|---|---|
| ID template | `stitch-card` |
| Nama tampilan | Kartu Sulam |
| Tagline | Karton, jarum, benang merah. |
| Kategori | Merch |
| Jumlah halaman | 3, tetap |
| Sisi cetak | Satu sisi |
| Alat | Jarum pentul, jarum sulam tumpul, benang sulam, alas busa, selotip kertas |
| Kertas bawaan | A4. Kartu Art Carton 260 gsm, pola dan penutup HVS. |

---

## 2. Struktur fisik

| Ukuran | Nilai | Konstanta |
|---|---|---|
| Sisi kartu | 135 mm | `STITCH_CARD_MM` |
| Kisi | 45 × 45 kotak | `STITCH_CELLS` |
| Jarak lubang | 3 mm | `STITCH_PITCH_MM` |
| Lubang terluar dari tepi | 9 mm (3 kotak) | `STITCH_EDGE` |
| Bleed | 3 mm | `STITCH_BLEED_MM` |
| Margin lembar minimal | 8 mm | `STITCH_MARGIN_MM` |

- Satu silang mengisi satu kotak dan memakai empat lubang di sudutnya. Kotak yang bersebelahan berbagi lubang.
- Lubang hanya ada di area motif, jadi sisa kartunya tetap utuh dan kuat.
- Lebih rapat dari 3 mm, kertas di antara lubang gampang sobek.

---

## 3. Halaman proyek

| Halaman | Isi | Catatan |
|---|---|---|
| 1 | Kartu | Satu-satunya halaman yang disulam |
| 2 | Penutup belakang | Menutup jalur benang, ada tempat menulis pesan |
| 3 | Pola tusuk | Titik lubangnya disalin otomatis dari halaman 1 |

`syncGuide` dijalankan setiap kali proyek berubah, jadi pola dan kartu tidak mungkin berbeda. Halaman tidak bisa ditukar. Titik di halaman pola tidak bisa dipilih; teks atau gambar tambahan di sana tetap aman.

---

## 4. Data sulaman

Satu sulaman adalah elemen `type: "stitch"`:

- `rows`: baris kotak. `#` benang utama, `o` benang kedua, `.` kosong.
- `x`, `y`, `width`, `height`: persen kartu, selalu jatuh tepat di kisi.
- `text` dan `font`: hanya ada kalau berasal dari tulisan. Begitu kotaknya diubah dengan Jarum, ia menjadi gambar biasa.
- `guide`: salinan di halaman pola.

Elemen yang sama digambar dengan empat cara: `sulam` (benang), `lubang` (titik lubang di kartu), `pola` (kotak abu, titik hitam, dan tanda silang untuk warna kedua), `polos` (tidak tampak, dipakai saat mencetak kartu).

---

## 5. Alat di editor

- **Motif**: 49 motif bawaan dalam lima kelompok (Hewan, Alam, Makanan, Benda, Hiasan), diurutkan dari yang silangnya paling sedikit, dan "Sulam tulisan". Yang baru ditaruh di tempat paling kosong (`freeSpot`).
- **Jarum**: ketuk atau seret kotak kosong untuk menyilang, mulai dari silang untuk membuangnya. Tidak bisa menusuk lebih dekat dari 9 mm ke tepi.
- **Pilih**: seret atau panah menggeser satu kotak demi satu kotak. Tidak bisa diputar atau diperbesar, karena lubangnya harus tetap di kisi.
- Panel halaman menghitung jumlah silang, lubang, dan panjang benang. Panjangnya perkiraan: dua garis miring di depan dan dua sisi kotak di belakang per silang, ditambah 20%.

### Menambah motif

Yang simpel: tambahkan `art(id, nama, kelompok, gambar)` di `SIMPLE_MOTIFS`, atau `strip(...)` untuk pinggiran yang berulang. Batasnya 60 silang, dua benang, dan 39 × 39 kotak; tes memeriksanya. Yang lebih besar masuk `LARGE_MOTIFS`, paling besar 45 × 45. Semua baris harus sama panjang.

### Menambah huruf

1. Tambahkan id di `StitchFontId` (`src/types/zine.ts`).
2. Tambahkan entri di `STITCH_FONTS`: nama, gaya singkat (`look`), catatan, tinggi, jarak antar huruf, lebar spasi, dan bentuk tiap huruf dalam baris `#` dan `.`.

Pilihan di editor, pola, PDF, dan tes langsung ikut. Tes mewajibkan A sampai Z dan 0 sampai 9 lengkap dan tidak ada dua huruf yang bentuknya sama.

Kalau hurufnya punya huruf kecil, isi a sampai z juga. `joined: true` merapatkan huruf kecil supaya bersambung; tes memeriksa ke-676 pasangannya benar bersentuhan. `o` di bentuk huruf memakai benang kedua.

| Huruf | Tinggi | Huruf kecil | Watak |
|---|---|---|---|
| Kotak | 7 kotak (21 mm) | tidak | Tegas, gampang dibaca |
| Kecil | 5 kotak (15 mm) | tidak | Paling hemat tempat |
| Winifred | 11 kotak (33 mm), huruf besarnya 8 | ya, bersambung | Tulisan tangan ringan |
| Kensington | 11 kotak (33 mm) | tidak | Tinggi, ramping, pinggang di atas |
| Arthur | 10 kotak (30 mm), huruf besarnya 8 | ya | Berkait seperti huruf buku |
| Rosewood | 9 kotak (27 mm) | tidak | Poster koboi, kaki dan kepala tebal |
| Penelope | 9 kotak (27 mm) | tidak | Art deco, bundaran lebar |
| Beloved | 11 kotak (33 mm) | tidak | Inisial berikal, satu hati benang kedua |
| Florian | 11 kotak (33 mm) | tidak | Inisial berdaun, satu bunga benang kedua |
| Embun | 10 kotak (30 mm), badan hurufnya 5 | hanya huruf kecil | Minimalis, tipis dan lapang; titik i dan j benang kedua |
| Kala | 11 kotak (33 mm) | tidak | Majalah mode, batang tebal bertemu garis tipis |
| Kopi | 11 kotak (33 mm), badan hurufnya 6 | hanya huruf kecil | Retro, gemuk dan bulat; titik i dan j benang kedua |
| Rasi | 9 kotak (27 mm) | tidak | Rasi bintang, titik berjarak satu kotak, dua benang |
| Prangko | 11 kotak (33 mm) | tidak | Tiap huruf satu prangko bergerigi, hurufnya benang kedua |
| Senja | 8 kotak (24 mm) | tidak | Huruf Kotak dengan bayangan benang kedua |

Huruf besar dan kecil saling menggantikan: font tanpa huruf kecil memakai huruf besarnya, Embun dan Kopi sebaliknya. Beloved dan Florian lebar, jadi pas untuk satu sampai tiga huruf; Prangko paling banyak empat huruf sebaris.

Enam terakhir (Embun sampai Senja) rancangan gaya sendiri, tanpa rujukan. Tiga di antaranya dibentuk otomatis dari bentuk yang lebih sederhana di `stitch-alphabets-own.ts`: `scatter` memberi jarak satu kotak antar titik (Rasi), `stampLetters` membungkus huruf dengan prangko, dan `castShadow` menjatuhkan bayangan satu kotak ke kanan bawah. Prangko dan Senja memakai huruf Kotak sebagai dasarnya, jadi mengubah Kotak ikut mengubah keduanya. Rasi, Prangko, dan Senja butuh dua warna benang yang jelas bedanya.

Asal tujuh nama itu: disebut pengguna dari sebuah video yang tidak berhasil ditemukan (dicari 27 Desember 2026). Bentuknya rancangan sendiri atas persetujuan pengguna, jadi TIDAK meniru font di video itu maupun font lain yang senama.

---

## 6. Imposisi cetak

| Lembar | Isi di A4 | Isi di A3 dan A3+ | Kertas |
|---|---|---|---|
| 1 "Kartu" | 2 kartu | 4 kartu | Art Carton 260 gsm |
| 2 "Pola dan penutup" | 1 pola, 1 penutup | 2 pola, 2 penutup | HVS |

- Kartu dicetak TANPA benang (`bare`). Hanya warna latar, teks, dan fotonya yang keluar.
- Satu set A4 menghasilkan satu kartu jadi. Kartu kedua adalah cadangan kalau ada yang sobek.
- Garis luarnya garis potong. Tidak ada garis lipat, jadi pilihan itu tidak muncul di panel cetak.
- Skala harus 100%. Kalau mengecil, jarak lubangnya ikut mengecil.

---

## 7. Simulator 3D

Lamanya 12 detik.

| t | Tahap | Gerak |
|---|---|---|
| 0 | Potong | Kartu, pola, dan penutup berjajar |
| 0,22 | Pola | Kartu meluncur ke bawah pola |
| 0,44 | Tusuk | Pola terangkat, lubangnya sudah ada di kartu |
| 0,78 | Sulam | Benang muncul jalur demi jalur dari atas. Ini posisi diam untuk pengguna yang meminta sedikit gerak |
| 1 | Tutup | Penutup menempel di belakang, kartunya berputar memperlihatkan punggung lalu kembali ke depan |

---

## 8. Contoh bawaan: "Bangun Duluan"

Ayam jago, matahari, dan dua rumpun rumput. 448 silang, 651 lubang, kira-kira 8 m benang tiga helai. Benangnya merah, kuning, dan hijau di atas kartu krem.

---

## 9. Langkah merakit

1. Potong kartu, pola, dan penutup. Ukur kartunya: harus 13,5 cm.
2. Tempel pola di atas kartu dengan selotip kertas, taruh di alas busa, tusuk semua titik.
3. Lepas polanya. Sulam silang dengan tiga helai benang; garis atasnya selalu searah.
4. Selipkan ujung benang ke bawah tiga jahitan di balik kartu. Jangan disimpul.
5. Lem penutup belakang di keempat tepinya.

Versi 12 langkah bergambar dan daftar "kalau macet" ada di akhir PDF.

---

## 10. Masuk ke lapak

Karya dari template merch selalu dipasang sebagai `kind: "merch"` di Lapak, tidak ditanya lagi. Yang tampil hanya kartu yang sudah disulam dan penutupnya (`publishedPages`), dengan bentuk persegi aslinya. Pola tusuknya tidak ikut dipasang.

---

## 11. Yang dijaga tes

- Kartu, pola, dan penutup seukuran, tidak bertumpuk, dan di dalam margin di tiga ukuran kertas.
- Hanya kartunya yang dicetak tanpa benang.
- Pola selalu sama dengan kartunya, dan catatan pembuat di halaman pola tidak hilang.
- Lubang yang dipakai bersama dihitung sekali.
- Mengisi dan membuang kotak tidak menggeser sisanya.
- Semua huruf lengkap, sama tinggi, dan berbeda satu sama lain.
- Tulisan yang terlalu panjang atau hanya spasi ditolak.
- Contohnya tidak punya lubang yang terlalu dekat ke tepi.
- Panel simulator tidak melar, dan kartunya berakhir menghadap depan.

Basis data: `stitch-card` sudah ditambahkan ke dua pemeriksaan `template_id` di `supabase/schema.sql`. Skrip itu perlu dijalankan ulang di Supabase.

Belum diuji: mencetak, menusuk, dan menyulam di karton sungguhan. Panjang benang dan ketahanan jarak 3 mm di 260 gsm masih perkiraan, jadi coba satu motif kecil dulu.
