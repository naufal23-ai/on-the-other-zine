# Modul Zine: Folder Tab Bertingkat (`folder-tabs`)

Dokumen ini merinci modul zine **Folder Tab Bertingkat**: struktur fisik, geometri, urutan halaman, aturan imposisi cetak, langkah lipat, dan catatan verifikasi. Setiap zine yang dibangun di proyek ini wajib punya satu file `.md` seperti ini di `docs/modul-zine/`.

Sumber kebenaran kode:
- Definisi template dan teks panduan: `src/lib/templates.ts` (`ZINE_TEMPLATES["folder-tabs"]`)
- Geometri, urutan halaman, dan coakan: `src/lib/folder.ts`
- Imposisi cetak: `src/lib/imposition.ts`
- Simulator 3D: `src/lib/fold.ts`, `src/components/three/FoldStage.tsx`
- Pembaca 3D di rak: `src/components/ZineReader.tsx`, `src/components/three/FlipBook.tsx`
- Contoh bawaan: `src/lib/starter.ts`
- Tes: `tests/folder-tabs.test.ts` (termasuk kinematika 3D)

Referensi visual: video Instagram Reel `Ddf1mvDTmG2` (CC-GLBL Z1NE).

---

## 1. Identitas

| Atribut | Nilai |
|---|---|
| ID template | `folder-tabs` |
| Nama tampilan | Folder Tab Bertingkat |
| Tagline | Satu map, lima booklet, lima tab bertingkat penuh. |
| Oddball | ya (`oddball: true`) |
| Duplex | ya (`isDuplex: true`), bolak-balik |
| Perlu potong | ya (`needsCut: true`) |
| Ukuran default | A3 |
| Kertas default | Art Paper 120gsm |
| Jumlah halaman | Total = `4 + 5 × S`, dengan `S` = halaman per booklet ∈ {4, 8, 12} (`FOLDER_SECTION_PAGES`). Total yang valid: 24, 44, 64. |
| Halaman per booklet | 4, 8, atau 12 (satu sampai tiga lembar staples) |

Catatan: template ini tidak memakai `fixedPageCount` (nilainya `null`). Jumlah halaman hanya boleh salah satu dari tiga total di atas (`isFolderTotal`).

---

## 2. Struktur fisik

Zine terdiri dari dua bagian:

1. **Map (folder)**: lembar 1 pada kertas cetak. Berpunggung datar, dengan dua panel selebar badan booklet dan punggung di tengah.
2. **Lima booklet staples**: tiap booklet dibuat dari lembar bertab di luar, lalu ditumpuk dan dilipat dua. Booklet ditempel berjajar di punggung map.

Tab indeks adalah bagian sampul depan tiap booklet yang diperpanjang ke tepi kanan lembar. Kelima tab membagi penuh tinggi halaman dari atas sampai bawah menjadi lima tingkat yang sama (label `(0)` paling atas sampai `(4)` paling bawah).

### Orientasi tepi depan

Ditentukan oleh `foreEdge`:

- Halaman ganjil pada booklet: tepi depan di **kanan**. Halaman genap: di **kiri**.
- Sampul depan map (luar) dan dalam sampul belakang: di **kanan**.
- Dalam sampul depan dan sampul belakang map (luar): di **kiri**.

---

## 3. Urutan halaman proyek

Indeks dimulai dari 0. Total = `4 + 5S`.

| Indeks | Bagian | Keterangan |
|---|---|---|
| 0 | Sampul depan map (luar) | Lebar = `page`. Ada coakan membulat masuk ke dalam di tepi kanan. |
| 1 | Dalam sampul depan map | Lebar = `page`. Coakan yang sama, di tepi kiri. |
| 2 … 1 + 5S | Lima booklet berurutan | Tiap booklet `S` halaman. Booklet `(0)` paling dekat sampul depan. |
| total − 2 | Dalam sampul belakang map | Lebar = `page`. |
| total − 1 | Sampul belakang map (luar) | Lebar = `page`. Tanpa coakan. |

Halaman yang **lebar** (`isWidePage`) hanya sampul dan balik sampul tiap booklet, yaitu halaman 1 dan 2 dari tiap booklet. Lebarnya `page + tab`. Halaman isi booklet selebar `page`.

Label halaman (`folderLabel`): `Sampul depan folder`, `Dalam sampul depan`, `(k) Sampul` untuk sampul booklet ke-k, `(k) Halaman n` untuk halaman isi, dan label sampul belakang sesuai indeks.

---

## 4. Geometri

Konstanta (`src/lib/folder.ts`):

| Konstanta | Nilai | Arti |
|---|---|---|
| `FOLDER_SECTIONS` | 5 | Jumlah booklet dan jumlah tab |
| `TAB_DEPTH` | 0,065 | Kedalaman tab, pecahan lebar halaman |
| `NOTCH_DEPTH` | 0,04 | Kedalaman coakan sampul depan map, pecahan lebar halaman |
| `SPINE_MM` | 6 | Lebar punggung datar map (mm) |
| `FORE_BLEED_MM` | 3 | Bleed tepi potong di dalam lembar cetak (mm) |
| `TAB_SHOULDER` | 0,034 | Tinggi lengkung bahu tab, pecahan tinggi halaman |
| `TAB_CORNER` | 0,5 × 0,021 | Sudut bulat di ujung atas tab (0) dan ujung bawah tab (4) |
| `NOTCH_SHOULDER` | 0,024 | Tinggi lengkung coakan, pecahan tinggi halaman |
| `CURVE_STEPS` | 10 | Ruas garis lurus per lengkungan |

Rumus `folderLayout(trimW, trimH)`:

```
panel = (trimW − SPINE_MM) / 2          // badan booklet + tab
page  = panel / (1 + TAB_DEPTH)         // badan booklet, sekaligus satu panel map
tab   = page × TAB_DEPTH
notch = page × NOTCH_DEPTH
```

**Bahu tab** berbentuk S (`u = w²(3 − 2w)`): menyinggung tepi halaman di pangkal dan sejajar tepi di ujung, jadi membulat seperti pembatas map sungguhan. Tab `k` menempati `[k/5, (k+1)/5]` dan bertemu tetangganya tepat di pangkal, tanpa celah.

**Coakan** menempati `[1/5, 4/5]` dengan lengkung yang sama, masuk ke dalam. Saat map tertutup, sampul booklet (0) mengintip di sini.

**Satu sumber bentuk.** Jangan menggambar tab atau coakan di tempat lain:

| Fungsi | Dipakai oleh |
|---|---|
| `pageOutline(index, total)` | Bentuk halaman jadi (persen). Simulator dan `clip-path` |
| `outlineClip(outline)` | `clip-path` di editor, thumbnail, dan pembaca per halaman |
| `tabExtent(section, u)` | Batas atas-bawah tab di kedalaman `u`. Daun lentur di pembaca 3D |
| `folderCutaways(index, total)` | Bagian terbuang. Jejak putus-putus di editor, lubang coakan di pembaca 3D |
| `edgeInsets(index, total)` | Jalur yang harus dihindari isi penting. Garis aman editor dan pra-cetak |
| `tabOutline`, `notchOutline` | Garis gunting di imposisi |

---

## 5. Imposisi cetak

Logika di `src/lib/imposition.ts`. Ringkasnya:

- Lembar 1 (folder) berisi sampul depan, dalam sampul depan, dalam sampul belakang, dan sampul belakang map. Lembar ini dipusatkan simetris di lembar cetak supaya bolak-balik sisi pendek tetap presisi.
- Setiap booklet adalah satu set lembar staples dengan halaman dicetak sesuai urutan lipat booklet.
- Sisi cetak: **bolak-balik, balik di sisi pendek** (`Bolak-balik, balik di sisi pendek`).
- Ukuran jadi tercatat di panel Cetak untuk contoh A3: `194,4 × 297 mm`. Untuk satu zine dibutuhkan **6 lembar A3** (lembar folder + 5 lembar booklet, satu per booklet).
- Bleed tepi potong `FORE_BLEED_MM = 3 mm` di dalam lembar.
- Garis gunting lengkung terdiri dari ruas pendek. Tiap ruas menyimpan `run` (panjang yang sudah dilalui) supaya putus-putusnya menyambung di pratinjau dan PDF.
- Ruas yang menempel di tepi atas atau bawah kertas tidak digambar.
- Pemeriksaan pra-cetak (`src/lib/preflight.ts`) harus bersih tanpa peringatan untuk konfigurasi default.

Ukuran kertas yang didukung: A4, A3, A3+. Tes memastikan ketiganya menghasilkan geometri valid, dengan dan tanpa tanda potong.

---

## 6. Tampilan 3D

### Simulator lipat (`src/lib/fold.ts`, `FoldStage.tsx`)

Urutannya mengikuti video referensi, selama 9,5 detik:

| t | Tahap | Gerak |
|---|---|---|
| 0 | Map tertutup | Kelima tab di kanan, booklet (0) mengintip di coakan |
| 0,2 | Buka sampul | Punggung rebah, daftar isi di kiri, sampul (0) di kanan |
| 0,22–0,67 | Balik per tab | Booklet (0)–(3) berbalik satu per satu; tabnya pindah ke kiri |
| 0,7–1 | Tutup lagi | Booklet kembali dari (3) ke (0), disusul sampul depan |

Aturan:

- Bentuk tab dan coakan adalah **geometri** (`FoldPanel.outline`), bukan tekstur bening, supaya tepinya halus.
- Daun di depan selalu berbalik lebih dulu, dengan lama gerak yang sama, jadi tidak ada kertas yang saling menembus. Ini dijaga tes di 101 posisi.
- Kamera hampir tegak lurus dengan lensa panjang (`DESK_VIEW`) dan memakai bingkai tetap (`FoldPose.frame`), jadi buku tidak ikut membesar-mengecil saat ada daun yang berdiri.
- Tebal tumpukan setara punggung 6 mm. Punggung memakai warna latar sampulnya.
- Di mesin fotokopi (mode malam) jumlah halaman diambil dari proyek, bukan dari tekstur yang mungkin masih milik template sebelumnya.

### Pembaca di rak (`ZineReader.tsx`, `FlipBook.tsx`)

`ItemDetail` mengirim `folderTotal` bila zine memakai template ini. Sampul booklet lalu menjadi daun lebar bertab, dan tab yang gambarnya belum dimuat tetap berwarna sesuai latar halamannya. Gambar yang diterbitkan tetap persegi panjang; bentuknya dipasang saat ditampilkan.

---

## 7. Editor dan contoh bawaan

Editor dan thumbnail menampilkan halaman dalam **bentuk jadinya**. Kertas yang digunting hanya berupa jejak putus-putus putih, dan garis aman mengikuti badan halaman, bukan jalur tab.

Contoh "Kumpulan Zine Kota" (`folderDraft` di `src/lib/starter.ts`):

| Seksi | Label tab | Warna | Gambar sampul |
|---|---|---|---|
| (0) Indeks | IDX | `#df2b1f` | huruf "A–Z" |
| (1) Bandung | BDG | `#f08c2e` | `pintu.svg` |
| (2) Yogyakarta | YOG | `#1d8a86` | `becak.svg` |
| (3) Makassar | MKS | `#b9a5e3` | `layangan.svg` |
| (4) Medan | MDN | `#1d4fb8` | `kopi.svg` |

- Map: kuning mustard `#dfd14f`, blok merah di kiri bawah, nomor (0)–(4) sejajar tab.
- Warna seksi sama dengan warna latar gambarnya, jadi gambar menyatu dengan halaman.
- Gambar `/art` berukuran 300 × 424. Supaya tidak gepeng: tinggi = 0,985 × lebar di halaman bertab, 0,925 × lebar di halaman isi (dalam persen halaman).
- Label tab paling panjang sekitar tujuh huruf, misalnya `(2) YOG`. Lebih dari itu patah.

---

## 8. Panduan lipat (teks yang tampil di aplikasi)

1. Gunting tiap lembar booklet di garis tepi kiri dan kanan. Di lembar terluar, ikuti lengkung tabnya: `(0)` paling atas sampai `(4)` paling bawah.
2. Tumpuk lembar satu booklet, lembar bertab paling luar. Staples dua kali di garis tengah, lalu lipat dua. Ulangi untuk kelima booklet.
3. Gunting lembar folder di tepi kiri-kanan mengikuti lengkung coakan di tengah sampul depan, lalu tekuk kedua garis punggung sampai rata.
4. Tempel punggung kelima booklet berjajar di punggung folder, `(0)` paling dekat sampul depan. Tutup map: kelima tab menjorok utuh di tepi kanan.

Catatan cetak:
- Lembar 1 (folder) sebaiknya dicetak di Art Carton 210gsm. Lembar lain di kertas pilihan.
- Tepi folder dan booklet ada di dalam lembar. Sisa kiri dan kanan dibuang.
- Posisi tab tiap lembar berbeda. Jangan disamakan.

---

## 9. Aturan tukar halaman

- Hanya boleh tukar halaman di dalam bagian yang sama (`canSwapFolderPages`). Halaman lebar (sampul tiap booklet) tidak boleh ditukar dengan halaman isi.
- Mengubah `halaman per booklet` memakai `resizeFolderPages`, yang mempertahankan isi yang ada dan mengisi sisanya dengan halaman kosong.

---

## 10. Verifikasi

Perintah yang harus lolos sebelum modul ini dianggap selesai:

```
npx tsc --noEmit
npm test          # termasuk tests/folder-tabs.test.ts
npx next build
```

Cakupan tes:
- Ukuran A4, A3, dan A3+, dengan dan tanpa tanda potong.
- Presisi bolak-balik sisi pendek.
- Rentang tab `0..1`, dan coakan `0.2..0.8`.
- Bahu tab membulat, garis gunting menyambung, dan bentuk halaman + bagian terbuang = halaman utuh.
- Simulator: panel kaku, urutan daun tidak saling mendahului, posisi tab di tiap tahap.

Status terakhir (26 Desember 2026): `tsc` dan build lolos, 76/76 tes lulus. Diperiksa di browser: editor, simulator (siang, malam, HP), panel Cetak, PDF, dan pembaca di rak.

---

## 11. Riwayat revisi penting

- Panel map pertama kali dibuat selebar `page + tab`, sehingga muncul "kuping" di atas dan bawah tab. Diubah menjadi selebar `page` saja.
- Tab pertama kali hanya di tengah (14%–86%). Diubah menjadi penuh 0%–100% dengan lima tingkat sama besar.
- Animasi awal melayang. Diganti urutan balik halaman dengan punggung datar.
- 26 Desember 2026, perbaikan menyeluruh:
  - Tab dan coakan trapesium runcing diganti lengkung.
  - Simulator dulu mulai dari tengah buku dengan kamera sangat miring dan tepi bergerigi. Sekarang mulai dan berakhir dengan map tertutup.
  - Editor dulu menampilkan persegi utuh berarsir merah. Sekarang bentuk jadinya.
  - Pembaca di rak dulu menggepengkan halaman bertab. Sekarang tabnya tampil.
  - Beranda mode malam dulu crash saat berganti ke template ini.
  - Contoh bawaan disusun ulang; gambar tidak lagi gepeng.

Keterkaitan: [[folder-tabs]] adalah modul pertama di `docs/modul-zine/`. Modul zine lain (`mini-8`, `saddle-stitch`, `poster-fold`, `square-twist`, `tulip-fold`) belum punya dokumen serupa.
