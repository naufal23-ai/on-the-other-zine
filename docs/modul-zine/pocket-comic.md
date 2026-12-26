# Modul Zine: Komik Saku (`pocket-comic`)

Buku ramping 10 × 18,5 cm berpunggung datar. Isinya lembar yang dilipat dua satu per satu, ditumpuk, lalu punggungnya dilem ke sampul terpisah. Satu bentang satu cerita: judulnya di kiri, dua atau tiga panelnya di kanan.

Referensi struktur: Instagram post `Dgz5wdAEROM`. Yang diambil hanya bentuk, ukuran, cara jilid, dan pembagian kiri-kanannya. Cerita, gambar, warna, dan teks contohnya dibuat sendiri.

Sumber kebenaran kode:
- Definisi dan teks panduan: `src/lib/templates.ts` (`ZINE_TEMPLATES["pocket-comic"]`)
- Ukuran, urutan lipatan, lebar punggung, pembagian lembar: `src/lib/pocket.ts`
- Imposisi cetak: `src/lib/imposition.ts` (`pocketGeometry`, `imposePocket`)
- Simulator 3D: `src/lib/fold-pocket.ts` (`pocketModel`, `pocketPanels`, `posePocket`)
- Tutorial bergambar: `src/lib/tutorial-pocket.ts` (`pocketTutorial`)
- Contoh bawaan: `src/lib/starter-pocket.ts` (`pocketDraft`, "Sial Kecil-Kecilan")
- Gambar panel: `public/art/komik-1.svg` sampai `komik-15.svg` dan `komik-sampul.svg`, dibuat `scripts/gambar-komik.ts`
- Tes: `tests/komik-saku.test.ts`

---

## 1. Identitas

| Atribut | Nilai |
|---|---|
| ID template | `pocket-comic` |
| Nama tampilan | Komik Saku |
| Tagline | Kiri judulnya, kanan kejadiannya. |
| Kategori | Zine |
| Jumlah halaman | 20, 28, 36, 44, atau 52, termasuk empat halaman sampul. Bawaan 36 (32 isi). |
| Sisi cetak | Bolak-balik, balik di sisi pendek |
| Alat | Cutter, penggaris besi, jarum atau pin, lem PVA, dua penjepit |
| Kertas bawaan | A4. Isi Bookpaper 90 gsm, sampul Art Carton 210 gsm. |

---

## 2. Struktur fisik

- Halaman tegak 100 × 185 mm (`POCKET_PAGE_MM`).
- Tiap lembar isi 200 × 185 mm dilipat dua, jadi empat halaman berurutan.
- Lipatan DITUMPUK, bukan disarangkan. Akibatnya tidak ada halaman dalam yang menonjol, urutannya gampang diperiksa, dan buku terbuka rata.
- Lipatan ditusuk tiap 5 mm (`PIERCE_MM`) supaya lem mencapai dua halaman dalam. Tanpa tusukan, halaman itu lepas.
- Sampul satu lembar terpisah dengan punggung datar di antara dua garis gores.

Lebar punggung dihitung `spineMm(total)`: 0,3 mm per lembar lipat, dibulatkan ke 0,5 mm.

| Halaman | Lembar lipat | Punggung |
|---|---|---|
| 20 | 4 | 1 mm |
| 28 | 6 | 2 mm |
| 36 | 8 | 2,5 mm |
| 44 | 10 | 3 mm |
| 52 | 12 | 3,5 mm |

---

## 3. Penomoran halaman

| Halaman proyek | Isi |
|---|---|
| 1 | Sampul depan |
| 2 | Balik sampul depan |
| 3 sampai N-2 | Isi 1 sampai Isi N-4 |
| N-1 | Balik sampul belakang |
| N | Sampul belakang |

Lipatan ke-k (mulai 0) memuat halaman proyek 3+4k sampai 6+4k (`foldPages`). Isi bernomor genap selalu di kiri bentang, ganjil di kanan. Jadi judul ditaruh di Isi 2, 4, 6, dan panelnya di Isi 3, 5, 7.

Halaman isi boleh ditukar, sampul tidak, karena sampul dicetak di kertas lain. Mengubah jumlah halaman hanya menambah atau membuang di akhir isi (`resizePocketPages`).

---

## 4. Imposisi cetak

Contoh 36 halaman di A4, sembilan lembar:

| Lembar | Depan | Belakang | Kertas |
|---|---|---|---|
| 1 | 36, punggung, 1 | 2, punggung polos, 35 | Art Carton 210 gsm |
| 2 | 6, 3 | 4, 5 | Bookpaper |
| 3 | 10, 7 | 8, 9 | Bookpaper |
| ... | ... | ... | Bookpaper |
| 9 | 34, 31 | 32, 33 | Bookpaper |

Di A3 dan A3+ dua lipatan dicetak berdampingan, jadi lembar isinya separuh. Halamannya 99,5 mm di A3 dan 100 mm di A3+.

- Bleed 3 mm di tiga sisi, tidak ada bleed di lipatan. Tidak ada tanda sudut; garis luarnya garis potong.
- Warna sampul depan menyambung ke punggung, dan dilebihkan 0,5 mm di bawah kedua sampul supaya tidak ada garis rambut.
- Garis lipat isi dicetak hanya di sisi luar lipatan, yang nanti menempel di punggung.
- Dua garis gores sampul dicetak di sisi dalam. Punggung bagian dalam sengaja polos untuk lem.

---

## 5. Simulator 3D

Lamanya 13 detik.

| t | Tahap | Gerak |
|---|---|---|
| 0 | Lembar | Sampul dan semua lembar isi terbentang di meja |
| 0,22 | Lipat | Tiap lembar menutup, berurutan |
| 0,46 | Tumpuk | Lipatan terbang ke sampul, yang paling belakang dulu |
| 0,7 | Sampul | Sampul menutup. Ini juga posisi diam untuk pengguna yang meminta sedikit gerak |
| 1 | Baca | Dibuka sampai tengah sebuah lipatan, jadi dua halamannya menyambung |

Jarak antar daun (`GAP`) dilebihkan supaya tebalnya terbaca. Pembaca di rak memakai buku bolak-balik biasa.

---

## 6. Contoh bawaan: "Sial Kecil-Kecilan"

Lima belas kejadian sial yang terlalu kecil untuk diceritakan: lampu merah semua, es krim jatuh, baterai satu persen, kucing di atas buku, dan seterusnya.

- Judulnya turun sedikit di tiap bentang (12% sampai 62% tinggi halaman). Kalau halamannya dibuka cepat, tulisannya jatuh pelan-pelan.
- Cerita 9 dan 15 terjadi dalam gelap, jadi halaman judulnya hitam.
- Isi hitam-putih penuh supaya murah difotokopi. Warna hanya di sampul: merah di luar, kuning di dalam.
- Bunyi dan ucapan ("plok.", "PRANG!") elemen teks terpisah, jadi bisa diganti tanpa menggambar ulang.
- Balik sampul belakang berisi tujuh baris untuk diisi pembaca.

Mengganti panel dengan gambar sendiri: hapus gambar di halaman Isi ganjil, lalu unggah gambar 10 × 18,5 cm. Panel contoh memakai area 80 × 158 mm dengan tepi 10 mm.

---

## 7. Langkah merakit

1. Potong semua lembar isi, lalu lipat dua satu per satu dengan nomor kecil di luar.
2. Tusuk lipatannya tiap 5 mm dari dalam.
3. Tumpuk urut dari depan ke belakang, jangan diselipkan.
4. Ratakan, jepit, oles lem PVA dua lapis tipis.
5. Gores dua garis di balik sampul, bungkuskan ke punggung yang masih basah, tindih semalam.

Versi 13 langkah bergambar dan daftar "kalau macet" ada di akhir PDF.

---

## 8. Yang dijaga tes

- Tiap halaman dicetak tepat sekali, dan baliknya halaman yang benar, di tiga ukuran kertas dan lima jumlah halaman.
- Semua yang tercetak muat di area cetak printer.
- Lebar strip punggung dan jarak dua garis gores sama dengan `spineMm`.
- Lembar tidak melar dan tidak melompat selama simulasi.
- Mengubah jumlah halaman tidak menyentuh sampul.
- Judul dan panel tiap cerita contoh jatuh di bentang yang sama.

Basis data: `pocket-comic` sudah ditambahkan ke dua pemeriksaan `template_id` di `supabase/schema.sql`. Skrip itu perlu dijalankan ulang di Supabase.

Belum diuji: cetak bolak-balik, tusuk, dan lem di kertas sungguhan. Angka 0,3 mm per lembar adalah perkiraan, jadi cocokkan dengan tebal tumpukan sebelum menggores sampul.
