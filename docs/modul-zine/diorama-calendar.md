# Modul Zine: Kalender Diorama (`diorama-calendar`)

Tiga belas kartu berjendela yang berdiri berlapis di satu dudukan. Tiap kartu menambah satu lapis siluet, jadi jendelanya membentuk satu pemandangan tembus pandang. Separuh bawahnya tanggalan bulan itu. Tiap ganti bulan, kartu depan pindah ke belakang dan pemandangannya ikut berubah.

Referensi struktur: Instagram Reel `DeYhebtPaNH`. Yang diambil hanya bentuk dan cara kerjanya. Dudukan kayu di referensi diganti balok kertas yang dicetak di sisa lembar terakhir. Pemandangan dasar lautnya, teks, dan temanya dibuat sendiri.

Sumber kebenaran kode:
- Definisi dan teks panduan: `src/lib/templates.ts` (`ZINE_TEMPLATES["diorama-calendar"]`)
- Bentuk jendela, siluet, dan jaring dudukan: `src/lib/diorama.ts`
- Imposisi cetak: `src/lib/imposition.ts` (`imposeDiorama`)
- Simulator 3D dan pembaca rak: `src/lib/fold-calendars.ts` (`dioramaModel`, `poseDiorama`, `dioramaStops`)
- Tutorial bergambar: `src/lib/tutorial-calendars.ts` (`dioramaTutorial`)
- Sampul di rak: `src/lib/publish.ts` (`drawLayers`)
- Contoh bawaan: `src/lib/starter-calendars.ts` (`dioramaDraft`, "Menyelam Setahun")
- Gambar laut: `public/art/laut-1.svg` sampai `laut-13.svg`, dibuat `scripts/gambar-kalender.ts`
- Tanggal dan hari libur: `src/lib/calendar.ts`, dijelaskan di `desk-calendar.md` bagian 7
- Tes: `tests/kalender.test.ts`

---

## 1. Identitas

| Atribut | Nilai |
|---|---|
| ID template | `diorama-calendar` |
| Nama tampilan | Kalender Diorama |
| Tagline | Dua belas bulan bertumpuk jadi satu pemandangan. |
| Jumlah halaman | 14, tetap (`DIORAMA_PAGES`): sampul, 12 bulan, dudukan |
| Sisi cetak | Satu sisi, 7 lembar, dua kartu per lembar |
| Alat | Cutter tajam, alas potong, lem |
| Kertas bawaan | A4, Art Carton 260gsm. Minimal 210 gsm supaya kartunya tegak. |

---

## 2. Kartu dan lapisnya

Kartu 0,85 : 1. Jendelanya 6% sampai 94% lebar dan 5% sampai 54% tinggi (`WINDOW`). Di bawahnya nama bulan dan tanggalan. 8% paling bawah masuk ke alur (`SLOT_DEPTH`), jadi jangan diisi.

| Halaman | Bulan | Siluet |
|---|---|---|
| 1 | Sampul, paling depan | lamun di kiri |
| 2 | Januari | lamun di kanan |
| 3, 4 | Februari, Maret | karang otak kiri, lalu kanan |
| 5, 6 | April, Mei | menara rendah, gundukan tengah |
| 7, 8, 9 | Juni, Juli, Agustus | karang kipas, menara di bingkai kiri, lalu kanan |
| 10 | September | karang tengah dan perahu yang menggantung dari atas |
| 11, 12 | Oktober, November | tebing kiri, puncak tengah |
| 13 | Desember, paling belakang | tebing kanan |

Siluetnya makin tinggi ke belakang dan warnanya makin terang, jadi tiap lapis tetap kelihatan di atas lapis di depannya.

---

## 3. Mengubah siluet

Bentuk jendela **tetap** dan hanya ditulis di `LAYERS` (`diorama.ts`). Tiap lapis punya fungsi tinggi dasar laut (`floor`) dan, bila ada, yang menggantung dari atas (`ceiling`).

| Fungsi | Dipakai oleh |
|---|---|
| `dioramaHole(index)` | Garis gunting, simulator, tutorial, pra-cetak, sampul rak |
| `pageClip` (`page-shape.ts`) | Editor, thumbnail, pembaca per halaman |
| `seabed`, `overhang` | Gambar contoh |

Sesudah mengubah `LAYERS`, buat ulang gambarnya:

```bash
node --no-warnings scripts/gambar-kalender.ts
```

Aturan siluet baru: jangan ada bagian yang melayang (semua harus menyambung ke bingkai), dan jangan menutup seluruh lapis di belakangnya. Tes memeriksa keduanya.

---

## 4. Dudukan

Satu jaring yang jadi balok dengan alur di atasnya. Ukurannya pecahan tinggi kartu, dari atas ke bawah:

| Bagian | Ukuran | Tekuk garis di bawahnya |
|---|---|---|
| Alas | 0,25 | gunung |
| Dinding belakang | 0,17 | gunung |
| Atas belakang | 0,10 | gunung |
| Dinding alur belakang | 0,08 | **lembah** |
| Dasar alur | 0,05 | **lembah** |
| Dinding alur depan | 0,08 | gunung |
| Atas depan | 0,10 | gunung |
| Dinding depan (ada tulisannya) | 0,17 | gunung |
| Tab lem | 0,075 | |

Alurnya 8,1 mm di A4. Tiga belas kartu 260 gsm tebalnya sekitar 4 sampai 5 mm, jadi masih ada ruang untuk mencabut. Lebar balok 82% lebar kartu (`STAND_WIDTH`), sehingga kedua sudut bawah kartu menjulur keluar.

Garis tekuk jaringnya dicetak lebih gelap dan tebal (`firm` di `SheetLine`), karena harus digores tepat dan arah tekuknya dibaca dari bentuk garisnya.

Rongganya perlu diisi karton bekas atau koin. Balok kertas kosong terlalu ringan.

---

## 5. Geometri dan imposisi di A4

| Ukuran | Nilai |
|---|---|
| Kartu | 137,5 × 161,8 mm |
| Jaring dudukan | 112,8 × 173,9 mm |
| Margin lembar | minimal 8 mm |
| Bleed | 3 mm |

- Lembar 1 sampai 6: dua kartu berurutan. Lembar 7: Desember dan jaring dudukan.
- Isi di dalam garis jendela ikut tercetak lalu dibuang. Gambar contohnya dilebihkan sedikit melewati garis, jadi potongan yang meleset 1 mm tidak kelihatan.
- Sudut jendela dibulatkan supaya cutter bisa berbelok.
- Tanda potong sudut tidak dipakai (`cutsOwnShape`).

---

## 6. Simulator 3D

Jendelanya **geometri**, bukan tekstur bening. Lamanya 18 detik.

| t | Tahap | Gerak |
|---|---|---|
| 0 | Potong | 13 kartu dan jaring dudukan rebah |
| 0,225 | Tekuk | Jaring ditekuk jadi balok beralur |
| 0,44 | Susun | Kartu turun ke alur satu per satu, Desember dulu |
| 0,61 | Lihat | Kamera menghadap jendela, semua lapis terlihat |
| 1 | Ganti bulan | Kartu depan diangkat dan pindah ke belakang, sampai Desember |

Kartu baru pindah ke belakang setelah lepas dari alur, jadi tidak ada kartu yang menembus kartu lain. `DIORAMA_TURN` menentukan waktunya, dan perhentian pembaca di rak dihitung dari angka yang sama.

---

## 7. Langkah merakit

1. Potong ketiga belas kartu di garis luarnya, lalu buang bagian dalam jendelanya.
2. Gores semua garis di jaring dudukan. Garis titik-strip ditekuk menjauhi sisi tercetak, garis putus-putus sebaliknya.
3. Lipat jadi balok dengan alur di atasnya, isi pemberat, lalu lem tabnya di bagian dalam alas.
4. Masukkan kartu mulai dari Desember, sampai sampul paling depan.
5. Tiap ganti bulan, cabut kartu paling depan dan pindahkan ke paling belakang.

Versi 10 langkah bergambar dan daftar "kalau macet" ada di akhir PDF.

---

## 8. Yang dijaga tes

- Dari depan, setiap lapis masih kelihatan lewat semua jendela di depannya.
- Tumpukan 13 kartu muat di alurnya.
- Dudukan benar-benar tertutup dan tidak melar selama ditekuk.
- Kartu dan bleed-nya muat di A4, A3, dan A3+.

Basis data: lihat catatan `supabase/schema.sql` di `desk-calendar.md` bagian 9.

Belum diuji: memotong jendelanya, menyusun, dan kestabilan dudukan di kertas sungguhan.
