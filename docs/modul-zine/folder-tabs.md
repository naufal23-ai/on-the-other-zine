# Modul Zine: Folder Tab Bertingkat (`folder-tabs`)

Dokumen ini merinci modul zine **Folder Tab Bertingkat**: struktur fisik, geometri, urutan halaman, aturan imposisi cetak, langkah lipat, dan catatan verifikasi. Setiap zine yang dibangun di proyek ini wajib punya satu file `.md` seperti ini di `docs/modul-zine/`.

Sumber kebenaran kode:
- Definisi template dan teks panduan: `src/lib/templates.ts` (`ZINE_TEMPLATES["folder-tabs"]`)
- Geometri, urutan halaman, dan coakan: `src/lib/folder.ts`
- Imposisi cetak: `src/lib/imposition.ts`
- Simulator 3D: `src/lib/fold.ts`, `src/components/three/FoldStage.tsx`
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

- Halaman ganjil (`page % 2 === 1`) pada booklet: tab/coakan di tepi **kanan**.
- Halaman genap: tepi depan di tepi **kiri**.
- Sampul depan dan dalam depan map: tepi depan di **kanan**.
- Dalam belakang dan sampul belakang map: tepi depan di **kiri** (`foreEdge`).

---

## 3. Urutan halaman proyek

Indeks dimulai dari 0. Total = `4 + 5S`.

| Indeks | Bagian | Keterangan |
|---|---|---|
| 0 | Sampul depan map (luar) | Lebar = `page`. Ada coakan miring masuk ke dalam di tepi kanan. |
| 1 | Dalam sampul depan map | Lebar = `page`. Coakan miring juga. |
| 2 … 1 + 5S | Lima booklet berurutan | Tiap booklet `S` halaman. Booklet `(0)` paling dekat sampul depan. |
| total − 2 | Dalam sampul belakang map | Lebar = `page`. |
| total − 1 | Sampul belakang map (luar) | Lebar = `page`. Tanpa coakan. |

Halaman yang **lebar** (`isWidePage`) hanya sampul dan balik sampul tiap booklet, yaitu halaman 1 dan 2 dari tiap booklet. Lebarnya `page + tab`. Halaman isi booklet selebar `page`.

Label halaman (`folderLabel`): `Sampul depan folder`, `Dalam sampul depan`, `(k) Sampul` untuk sampul booklet ke-k, `(k) Halaman n` untuk halaman isi, dan label sampul belakang sesuai indeks.

---

## 4. Geometri

Semua ukuran dalam fraksi lebar halaman (`w` = lebar halaman, `h` = tinggi halaman) kecuali bila disebut mm.

Konstanta (`src/lib/folder.ts`):

| Konstanta | Nilai | Arti |
|---|---|---|
| `FOLDER_SECTIONS` | 5 | Jumlah booklet dan jumlah tab |
| `TAB_DEPTH` | 0,065 | Kedalaman tab menjorok di luar badan booklet |
| `NOTCH_DEPTH` | 0,04 | Kedalaman coakan miring sampul depan map |
| `SPINE_MM` | 6 | Lebar punggung datar map (mm) |
| `FORE_BLEED_MM` | 3 | Bleed tepi potong di dalam lembar cetak (mm) |
| `TAB_GAP` | 0,006 | Celah antar tab |
| `TAB_CHAMFER` | 0,016 | Sudut miring pada sisi tab |
| `TAB_END_CHAMFER` | 0,006 | Pemotongan ujung tab |
| `NOTCH_CHAMFER` | 0,022 | Kemiringan tepi coakan |

Rumus `folderLayout(trimW, trimH)`:

```
panel = (trimW − SPINE_MM) / 2          // satu panel map, termasuk tanpa tab
page  = panel / (1 + TAB_DEPTH)         // lebar badan booklet
tab   = page × TAB_DEPTH                // kedalaman tab
notch = page × NOTCH_DEPTH              // kedalaman coakan
spine = SPINE_MM
height = trimH
```

Artinya: dua panel map plus punggung pas selebar area potong. Lembar booklet beserta tab dan bleed muat di kertas.

Tab `k` (`tabSpan`): rentang vertikal `[k/5, (k+1)/5]`, dengan celah `TAB_GAP` di tiap sisi, dan sudut miring di tepi tab. Tab `(0)` rata dengan tepi atas, tab `(4)` rata dengan tepi bawah.

Coakan sampul depan map (`notchSpan`): rentang vertikal `[1/5, 4/5]` (persen 20%–80%), sejajar tab `(1)`–`(3)`. Bentuknya trapesium yang masuk ke dalam sedalam `notch`. Akibatnya, saat map tertutup, tepi sampul booklet `(0)` ikut mengintip sedikit di tepi kanan, seperti pada video referensi.

---

## 5. Imposisi cetak

Logika di `src/lib/imposition.ts`. Ringkasnya:

- Lembar 1 (folder) berisi sampul depan, dalam sampul depan, dalam sampul belakang, dan sampul belakang map. Lembar ini dipusatkan simetris di lembar cetak supaya bolak-balik sisi pendek tetap presisi.
- Setiap booklet adalah satu set lembar staples dengan halaman dicetak sesuai urutan lipat booklet.
- Sisi cetak: **bolak-balik, balik di sisi pendek** (`Bolak-balik, balik di sisi pendek`).
- Ukuran jadi tercatat di panel Cetak untuk contoh A3: `194,4 × 297 mm`. Untuk satu zine dibutuhkan **6 lembar A3** (lembar folder + 5 lembar booklet, satu per booklet).
- Bleed tepi potong `FORE_BLEED_MM = 3 mm` di dalam lembar.
- Pemeriksaan pra-cetak (`src/lib/preflight.ts`) harus bersih tanpa peringatan untuk konfigurasi default.

Ukuran kertas yang didukung: A4, A3, A3+. Tes memastikan ketiganya menghasilkan geometri valid, dengan dan tanpa tanda potong.

---

## 6. Simulator 3D (`src/lib/fold.ts`, `FoldStage.tsx`)

Animasi mengikuti urutan video referensi dalam empat tahap:

1. **Bentang terbuka**: booklet `(0)`–`(3)` terlipat di kiri, booklet `(4)` di kanan.
2. **Balik halaman bertahap**: tiap booklet berbalik ke kanan satu per satu, sampai kelima tab berjajar penuh di kanan. Daftar isi kuning tampil di kiri.
3. **Punggung datar**: panel `folder-punggung` menekuk 90° saat map ditutup, dengan ketebalan sesuai lima booklet.
4. **Tertutup**: punggung dan sampul depan bercoak menutup rapat.

---

## 7. Contoh bawaan (`src/lib/starter.ts`)

- Palet kuning mustard, dengan blok aksen merah di kiri bawah sampul.
- Kolom nomor `(0)` sampai `(4)` di sisi kanan sampul depan, sejajar kelima tab.
- Dalam sampul depan kuning berisi daftar isi `(0)`–`(4)`.

---

## 8. Panduan lipat (teks yang tampil di aplikasi)

1. Gunting tiap lembar booklet di garis tepi kiri dan kanan. Lembar terluar ikut membentuk tab bertingkat dari `(0)` sampai `(4)`.
2. Tumpuk lembar satu booklet, lembar bertab paling luar. Staples dua kali di garis tengah, lalu lipat dua. Ulangi untuk kelima booklet.
3. Gunting lembar folder di tepi kiri-kanan mengikuti coakan miring di tengah sampul depan, lalu tekuk kedua garis punggung sampai rata.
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
- Kinematika 3D.

Status terakhir (dicatat saat revisi): `tsc` lolos, 75/75 tes lulus, dan pratinjau editor, panel Cetak, serta 4 tahap simulator sudah diperiksa di browser.

---

## 11. Riwayat revisi penting

- Panel map pertama kali dibuat selebar `page + tab`, sehingga muncul "kuping" di atas dan bawah tab. Diubah menjadi selebar `page` saja.
- Tab pertama kali hanya di tengah (14%–86%). Diubah menjadi penuh 0%–100% dengan lima tingkat sama besar.
- Animasi awal melayang. Diganti urutan balik halaman dengan punggung datar.

Keterkaitan: [[folder-tabs]] adalah modul pertama di `docs/modul-zine/`. Modul zine lain (`mini-8`, `saddle-stitch`, `poster-fold`, `square-twist`, `tulip-fold`) belum punya dokumen serupa.
