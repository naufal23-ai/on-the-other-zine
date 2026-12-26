# Modul Zine: Kalender Kartu Cincin (`ring-calendar`)

Tiga belas kartu ramping yang digantung di dua ring buku. Tanpa lipatan dan tanpa lem, jadi ini kalender yang paling gampang dirakit. Sampulnya dicetak di kalkir, sehingga kartu Januari membayang di baliknya.

Referensi struktur: Instagram Reel `DgvQgMuhFOA`. Yang diambil hanya bentuk dan cara kerjanya. Gambar, teks, dan temanya dibuat sendiri.

Sumber kebenaran kode:
- Definisi dan teks panduan: `src/lib/templates.ts` (`ZINE_TEMPLATES["ring-calendar"]`)
- Ukuran, lubang, pembagian lembar: `src/lib/ring.ts`
- Imposisi cetak: `src/lib/imposition.ts` (`imposeRing`)
- Simulator 3D dan pembaca rak: `src/lib/fold-calendars.ts` (`ringModel`, `poseRing`, `ringStops`)
- Tutorial bergambar: `src/lib/tutorial-calendars.ts` (`ringTutorial`)
- Contoh bawaan: `src/lib/starter-calendars.ts` (`ringDraft`, "Duduk Dulu")
- Gambar kursi: `public/art/kursi-1.svg` sampai `kursi-12.svg`, dibuat `scripts/gambar-kalender.ts`
- Tanggal dan hari libur: `src/lib/calendar.ts`, dijelaskan di `desk-calendar.md` bagian 7
- Tes: `tests/kalender.test.ts`

---

## 1. Identitas

| Atribut | Nilai |
|---|---|
| ID template | `ring-calendar` |
| Nama tampilan | Kalender Kartu Cincin |
| Tagline | Tiga belas kartu, dua cincin, tanpa lipatan. |
| Jumlah halaman | 13, tetap (`RING_CARDS`): sampul, Januari sampai Desember |
| Sisi cetak | Satu sisi, 5 lembar |
| Alat | Cutter, pembolong satu lubang, dua ring 25 mm |
| Kertas bawaan | A4, Art Carton 210gsm. Sampul di kalkir 90 gsm. |

---

## 2. Struktur fisik

- Kartu tegak 0,49 : 1 (`RING_ASPECT`), hampir satu banding dua.
- Dua lubang di 33% dan 67% lebar kartu, 4,5% dari tepi atas (`RING_HOLES`). Jari-jari tanda 2,5 mm.
- Jalur ring 5% di tepi atas (`RING_BINDING`), di luar jarak aman biasa. Pra-cetak memperingatkan isi yang masuk ke sana.
- Tiap ganti bulan, kartu depan diputar ke atas melewati ring lalu turun di belakang. Tidak ada yang disobek.

Isi kartu contoh dari atas: gambar persegi, nama kursi, nama bulan dan tahun, kotak tanggal, lalu nama hari liburnya.

---

## 3. Geometri di A4

| Ukuran | Nilai |
|---|---|
| Kartu | 89,7 × 183 mm |
| Margin lembar | minimal 8 mm |
| Bleed | 3 mm |
| Jarak lubang ke tepi atas | 8,2 mm |

---

## 4. Imposisi cetak

| Lembar | Isi | Kertas |
|---|---|---|
| 1 | Januari, Februari, Maret | tebal |
| 2 | April, Mei, Juni | tebal |
| 3 | Juli, Agustus, September | tebal |
| 4 | Oktober, November, Desember | tebal |
| 5 | Sampul, tiga kembar | kalkir |

Sampulnya sengaja di lembar sendiri supaya kertasnya bisa beda. Isinya tiga kembar karena tinta di kalkir gampang tergores, jadi ada dua cadangan. Tanda lubang ada di semua kartu.

---

## 5. Simulator 3D

Lamanya 14 detik.

| t | Tahap | Gerak |
|---|---|---|
| 0 | Potong | 13 kartu rebah, dua baris |
| 0,27 | Susun | Kartu ditumpuk dari Desember sampai sampul |
| 0,455 | Ring | Dua ring terpasang |
| 1 | Putar tiap bulan | Tiap kartu berputar ke belakang sampai Desember |

Sampulnya digambar 84% pekat, jadi Januari membayang seperti di kalkir. `RING_FLIP` menentukan saat tiap kartu berputar, dan perhentian pembaca di rak (13, satu per kartu) dihitung dari angka yang sama.

---

## 6. Langkah merakit

1. Potong tiap kartu di garis luarnya. Dari tiga sampul kembar, pakai satu.
2. Lubangi kedua tanda bundar di tepi atas. Satu kartu jadi mal untuk yang lain.
3. Susun dari sampul, Januari, sampai Desember, lalu masukkan dua ring dan tutup.
4. Gantung di paku atau taruh di meja. Tiap ganti bulan, putar kartu depan ke belakang.

Versi 6 langkah bergambar dan daftar "kalau macet" ada di akhir PDF.

---

## 7. Yang dijaga tes

- Tiap bulan dicetak tepat sekali, sampul tiga kali.
- Kartu dan bleed-nya muat di A4, A3, dan A3+.
- Kartu tidak melar dan tidak melompat selama berputar.

Basis data: lihat catatan `supabase/schema.sql` di `desk-calendar.md` bagian 9.

Belum diuji: cetak di kalkir, pelubangan, dan ring sungguhan.
