# Modul Zine: Kalender Meja Spiral (`desk-calendar`)

Kalender meja bolak-balik. Yang duduk di depan melihat tanggal, yang duduk di seberang melihat gambar bulan yang sama. Dijilid di tepi panjang atas dan digantung di dudukan segitiga.

Referensi struktur: kiriman Instagram `DhISruIk02x`. Yang diambil hanya bentuk dan cara kerjanya. Gambar, teks, dan temanya dibuat sendiri.

Sumber kebenaran kode:
- Definisi dan teks panduan: `src/lib/templates.ts` (`ZINE_TEMPLATES["desk-calendar"]`)
- Ukuran, dudukan, urutan halaman: `src/lib/desk.ts`
- Tanggal dan hari libur: `src/lib/calendar.ts`, penggambarnya `src/lib/render/calendar.ts`
- Imposisi cetak: `src/lib/imposition.ts` (`imposeDesk`)
- Simulator 3D dan pembaca rak: `src/lib/fold-calendars.ts` (`deskModel`, `poseDesk`, `deskStops`)
- Tutorial bergambar: `src/lib/tutorial-calendars.ts` (`deskTutorial`)
- Contoh bawaan: `src/lib/starter-calendars.ts` (`deskDraft`, "Satu Hal Kecil Tiap Bulan")
- Tes: `tests/kalender.test.ts`

---

## 1. Identitas

| Atribut | Nilai |
|---|---|
| ID template | `desk-calendar` |
| Nama tampilan | Kalender Meja Spiral |
| Tagline | Kamu lihat tanggalnya, yang di seberang lihat gambarnya. |
| Jumlah halaman | 28, tetap (`DESK_PAGES`) |
| Sisi cetak | Bolak-balik, balik di sisi **pendek**, 5 lembar |
| Alat | Cutter, lem, jilid spiral atau dua ring 25 mm |
| Kertas bawaan | A4. Daun Art Paper 120gsm, dudukan Art Carton 260gsm. |

---

## 2. Urutan halaman

Ini kunci modulnya. Daun dibalik melewati spiral ke sisi belakang dudukan, jadi **gambar suatu bulan dicetak di balik daun sebelumnya**.

| Daun | Depan | Balik |
|---|---|---|
| 1 | hal. 1, sampul | hal. 2, gambar Januari |
| 2 | hal. 3, tanggal Januari | hal. 4, gambar Februari |
| … | … | … |
| 13 | hal. 25, tanggal Desember | hal. 26, penutup |

Halaman 27 jaring dudukan, halaman 28 stiker penanda. `leafPages(i)` memberi pasangan depan dan balik daun ke-i. Setelah daun 1 dibalik: di depan tanggal Januari, di seberang gambar Januari.

Halaman tidak bisa ditukar di editor (`canSwapPages`), karena pasangan depan-baliknya akan rusak.

---

## 3. Struktur fisik

**Daun**: 13 lembar mendatar, 1,45 : 1. Tepi atasnya dipakai jilid, 7% tinggi daun (`DESK_BINDING`). Editor mengarsirnya dan pra-cetak memperingatkan isi yang masuk ke sana.

**Dudukan**: satu jaring, dari atas ke bawah:

| Bagian | Pecahan tinggi daun | Lipatan di bawahnya |
|---|---|---|
| Panel depan (SISI TANGGAL) | 1,05 (`PANEL`) | gunung, jadi puncak |
| Panel belakang (SISI GAMBAR) | 1,05 | gunung |
| Alas | 0,6 (`BASE`) | gunung |
| Tab lem | 0,15 (`GLUE`) | |

Panelnya 5% lebih tinggi dari daun, supaya ada bibir warna yang mengintip di bawah kalender. Miring panelnya `LEAN = asin(BASE / 2 / PANEL)`, sekitar 16,6° dari garis tegak.

**Jilid**: spiral kawat menembus semua daun dan puncak dudukan. Pilihan kedua dua ring 25 mm di lubang 20% dan 80% lebar daun, 7 mm dari tepi.

---

## 4. Geometri di A4

| Ukuran | Nilai |
|---|---|
| Daun | 136,3 × 94 mm |
| Jaring dudukan | 267,9 × 136,3 mm, rebah memanjang |
| Margin lembar | 8 mm |
| Bleed | 3 mm |

`deskLayout()` memilih yang paling kecil dari tiga batas: tinggi kertas, lebar kertas, dan panjang jaring. Dudukan dan daun selalu berskala sama.

---

## 5. Imposisi cetak

- Lembar 1 sampai 4: empat daun per lembar, 2 × 2. Kolom di sisi belakang ditukar.
- Tiga tempat sisa di lembar 4 diisi stiker penanda (hal. 28), semuanya sama.
- Lembar 5: dudukan. Sisi belakangnya kosong, tetapi tetap ada halamannya supaya seluruh berkas bisa dicetak bolak-balik sekaligus.
- Tanda lubang hanya di sampul dan dudukan. Daun lain dilubangi dengan sampul sebagai mal.
- Tanda potong sudut tidak dipakai (`cutsOwnShape`).

---

## 6. Simulator 3D

Lamanya 17 detik.

| t | Tahap | Gerak |
|---|---|---|
| 0 | Potong | 13 daun dan jaring dudukan rebah |
| 0,25 | Dudukan | Jaring ditekuk jadi segitiga |
| 0,46 | Jilid | Daun datang dari yang paling belakang, lalu spiral terpasang |
| 0,71 | Balik | Tiap daun dibalik ke seberang; berhenti di Juli |
| 1 | Seberang | Kalender diputar, gambar Desember terlihat |

`DESK_FLIP` menentukan saat tiap daun dibalik. Perhentian pembaca di rak dihitung dari angka yang sama, jadi jangan menulis waktunya di dua tempat.

**Bingkai pandang** (`steadyFrame`): selama merakit, kamera mengikuti lembarnya. Sesudah itu diam, supaya gambarnya tidak membesar dan mengecil tiap ada daun yang dibalik.

---

## 7. Tanggal dan hari libur

Berlaku untuk ketiga kalender.

- Kotak tanggal adalah elemen `calendar` di halaman: bulan, tahun, huruf, warna, warna aksen, dan tanggal yang dilingkari. Bisa dipindah dan diubah ukurannya.
- Selalu 7 kolom mulai Senin dan 6 baris, supaya tinggi tiap bulan sama.
- Hari Minggu berwarna aksen. Libur nasional tebal dan berwarna aksen. Cuti bersama digarisbawahi.
- "Tahun kalender" di panel kanan mengganti semua halaman sekaligus, termasuk tulisan tahunnya (`changeYear`).
- Tahun bawaan: mulai Juli, tahun depan (`defaultYear`).
- "Mulai kosong" menyisakan nama bulan, tahun, dan kotak tanggalnya.

### Menambah hari libur tahun berikutnya

Lima tanggal selalu ada: 1 Januari, 1 Mei, 1 Juni, 17 Agustus, 25 Desember. Sisanya diisi **hanya** dari SKB 3 Menteri, tidak dihitung sendiri.

1. Tunggu SKB tahun itu terbit (biasanya September atau Oktober tahun sebelumnya).
2. Tambah satu tahun di `MOVING` (`src/lib/calendar.ts`). `leave: true` untuk cuti bersama.
3. Cocokkan dengan dua situs pemerintah, lalu tulis nomor SKB-nya di komentar.

Yang sudah ada: **2027**, SKB No. 1205, 3, dan 2 Tahun 2026. Dicocokkan di [Setneg](https://setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2027) dan [Kemenko PMK](https://kemenkopmk.go.id/node/6444): 18 libur nasional dan 8 cuti bersama.

Untuk tahun yang belum ada, editor dan panel Cetak mengingatkan bahwa tanggal merahnya belum lengkap.

---

## 8. Langkah merakit

1. Potong tiga belas daun dan dudukannya di garis luar. Susun daun dari sampul sampai tanggal Desember.
2. Gores dan tekuk ketiga garis dudukan menjauhi sisi yang tercetak, lalu lem tabnya di balik panel depan.
3. Lubangi tepi panjang atas semua daun dan puncak dudukan. Jilid spiral di fotokopian, atau pasang dua ring 25 mm.
4. Balik satu daun melewati puncak tiap ganti bulan.

Versi 11 langkah bergambar dan daftar "kalau macet" ada di akhir PDF.

---

## 9. Yang dijaga tes

- Balik tiap daun tepat di belakang depannya saat dicetak bolak-balik.
- Setelah daun ke-n dibalik, tanggal di depan dan gambar di seberang bulannya sama.
- Dudukan benar-benar tertutup jadi segitiga dan tidak melar selama ditekuk.
- Margin, bleed, dan ukuran muat di A4, A3, dan A3+.
- Hari pertama tiap bulan, jumlah hari, dan hari libur 2027.

Basis data: ID template ada di dua `check` di `supabase/schema.sql`. Server yang sudah berjalan perlu menjalankan ulang berkas itu, kalau tidak karya dengan template ini ditolak.

Belum diuji: cetak, potong, dan jilid di kertas sungguhan.
