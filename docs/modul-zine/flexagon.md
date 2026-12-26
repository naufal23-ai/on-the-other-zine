# Modul Zine: Zine Tanpa Ujung (`flexagon`)

Zine segi enam yang dibalik dari dalam ke luar. Secara matematis ini heksafleksagon tiga muka (*trihexaflexagon*). Ia punya tiga halaman, tetapi hanya dua yang bisa ditemukan dengan membolak-baliknya. Halaman kedua terlipat di dalam sampai zinenya dilentur.

Sumber kebenaran kode:
- Definisi dan teks panduan: `src/lib/templates.ts` (`ZINE_TEMPLATES.flexagon`)
- Lipatan, letak potongan, dan gerak lentur: `src/lib/flexagon.ts`
- Imposisi cetak: `src/lib/imposition.ts` (`imposeFlexagon`)
- Simulator 3D: `src/lib/fold.ts` (`flexModel`, `poseFlexagon`)
- Pembaca di rak: `src/components/FoldReader.tsx`
- Contoh bawaan: `src/lib/starter.ts` (`flexagonDraft`), gambar `public/art/ujung-1.svg` sampai `ujung-3.svg`
- Tes: `tests/flexagon.test.ts`

---

## 1. Identitas

| Atribut | Nilai |
|---|---|
| ID template | `flexagon` |
| Nama tampilan | Zine Tanpa Ujung |
| Tagline | Tekuk, buka dari tengah, halamannya berganti. Terus begitu. |
| Jumlah halaman | 3, tetap |
| Label halaman | Muka pertama, Muka tersembunyi, Muka ketiga |
| Sisi cetak | Satu sisi |
| Hasil | 1 lembar jadi 2 zine kembar (`copies: 2`) |
| Alat | Gunting, lem |
| Kertas bawaan | A4, HVS 80gsm. Kertas tebal sulit dilentur. |

---

## 2. Struktur fisik

Satu zine dibuat dari satu **pita** berisi 10 segitiga sama sisi (daun 0 sampai 9). Pita dicetak dua baris:

- **Baris atas**: sisi depan pita.
- **Baris bawah**: sisi belakangnya, tercermin di seberang garis lipat panjang.

Setelah dilipat dua memanjang dan dilem, pitanya jadi bolak-balik walau dicetak satu sisi. Dari 20 sisi segitiga, 18 dipakai halaman (3 × 6) dan 2 jadi bidang lem: daun 0 dan daun 9 di baris atas.

Titik pita `V0`–`V11` berselang-seling di dua tepi. Daun ke-`i` adalah segitiga `V(i)`, `V(i+1)`, `V(i+2)`. Engsel sesudah daun 2, 5, dan 8 dilipat penuh. Setelah itu `V2 = V5 = V8 = V11` menjadi pusat segi enam.

---

## 3. Bagaimana halamannya berganti

Segi enam jadi terdiri dari enam bagian yang berselang-seling satu lapis dan dua lapis. Halaman tersembunyi ada di antara dua lapis itu.

Sekali lentur:

1. Tiga rusuk **lembah** ditekan sampai bertemu. Segi enamnya jadi tiga sirip.
2. Titik tengah atas merekah keluar, dan halaman tersembunyi terbuka.
3. Rusuk lembah menjadi pusat baru, pusat lama menjadi rusuk **ujung**, rusuk ujung menjadi lembah.

| Keadaan | Atas | Bawah | Tersembunyi |
|---|---|---|---|
| Awal | 1 | 3 (teracak) | 2 |
| Lentur 1 | 2 | 1 (teracak) | 3 |
| Lentur 2 | 3 | 2 (teracak) | 1 |
| Lentur 3 | 1 lagi, terputar (`FLEX_TURN`) | 3 (teracak) | 2 |

Muka bawah selalu **teracak**: enam segitiganya benar, tetapi sudut luarnya berkumpul di tengah. Itu sifat fleksagon, bukan salah cetak. Desain dengan pola memusat tetap menarik saat teracak.

Hanya satu dari dua kelompok rusuk yang bisa ditekan. Kalau zinenya tidak mau terbuka, geser cubitan ke lipatan sebelahnya.

---

## 4. Geometri halaman

- Kotak halaman `2a × √3a` (`a` = sisi segitiga), segi enam dengan sudut di kiri dan kanan. Bentuknya di `HEXAGON` (persen halaman).
- Editor dan thumbnail memakai `outlineClip(HEXAGON)`. Garis bantu `flexGuides()` menandai enam segitiga yang nanti terpisah.
- Pra-cetak memperingatkan teks yang kotaknya kena sudut segi enam. Teks rata tengah tidak diperiksa, karena kotaknya biasanya lebih lebar dari tulisannya.

| Kertas | Sisi segitiga | Ukuran jadi |
|---|---|---|
| A4 | 50,4 mm | 100,7 × 87,2 mm |
| A3 | 72,7 mm | 145,5 × 126 mm |

---

## 5. Imposisi cetak

**Letak potongan tidak ditulis tangan.** `flexagon.ts` melenturkan pitanya (`FLEX_STATES`), mencatat sisi daun mana yang tampak di atas pada tiap keadaan, lalu menghitung pusat dan putarannya di lembar (`FLEX_PIECES`). Jangan mengubah hasilnya langsung; ubah aturan lipatnya.

- Tiap potongan adalah halaman utuh yang diputar kelipatan 60° lalu dipotong segitiga (`PlacedPage.clip`).
- `clipBleed` memberi bleed 3 mm hanya di rusuk yang jatuh di garis gunting. Rusuk lipat hanya ditumpuk tipis.
- Dua pita bersusun dengan jarak 6 mm, dan jarak ke tepi kertas selalu 10 mm.
- Tanda potong sudut tidak dipakai (`cutsOwnShape`). Garis gunting dan tulisan LEM selalu tercetak; garis lipat bisa dimatikan.
- Garis panjang tengah adalah lipatan gunung. Garis pendek tidak diberi arah karena harus ditekuk ke dua arah.

---

## 6. Simulator 3D

Panel memakai gambar lembar cetaknya sendiri (`lembar-depan`), jadi yang dilentur di layar persis yang tercetak. Lamanya 15 detik.

| t | Tahap | Gerak |
|---|---|---|
| 0 | Pita | Pita rebah, dua baris |
| 0,18 | Dilem | Baris bawah berputar ke balik |
| 0,46 | Hal. 1 | Digulung tiga kali; daun pertama terangkat sebentar supaya ujungnya menyelip |
| 0,63 | Hal. 2 | Lentur pertama |
| 0,8 | Hal. 3 | Lentur kedua |
| 1 | Lagi | Lentur ketiga sambil diputar, kembali ke halaman 1 |

- Segitiganya kaku. Bila rusuk lembah turun `β`, rusuk ujung turun `tipAngle(β)`, supaya keduanya selalu mengapit 60°.
- `leafLevel` mengatur urutan lapis kertas saat sirip rapat, supaya tidak ada lapis yang berebut tempat.
- Bingkai kamera tetap (`FoldPose.frame`), jadi gambarnya tidak membesar-mengecil saat dilentur.

## 7. Pembaca di rak

`readerStops("flexagon")` memberi tiga perhentian dan `loopAt`. Tombol maju dan mundur tidak pernah mati: dari halaman 3 maju ke halaman 1, dan sebaliknya. Menggeser memutar zinenya; mengetuk melanjutkan. "Per halaman" menampilkan tiap muka dalam bentuk segi enam.

---

## 8. Langkah merakit

1. Gunting satu pita. Lipat dua di garis panjang tengahnya, gambar di luar, lalu lem bagian dalamnya sampai rata.
2. Tekuk semua garis pendek bolak-balik ke dua arah, tiap garis dua kali.
3. Letakkan pita dengan kedua tulisan LEM menghadap ke atas. Hitung tiga segitiga dari kiri, lipat sisanya menimpa ke atas. Hitung tiga lagi, lipat menimpa sekali lagi.
4. Selipkan ujungnya ke bawah segitiga pertama, tekuk segitiga terakhir ke atas, lalu lem kedua tulisan LEM berhadapan.
5. Untuk membuka: cubit jadi tiga sirip, lalu rekahkan titik tengah atasnya.

---

Langkah rinci bergambar (14 langkah dan daftar "kalau macet") ada di akhir PDF. Isinya di `src/lib/tutorial.ts` (`flexTutorial`), penggambarnya di `src/lib/render/tutorial.ts`. Gambarnya memakai `flexPanels` yang sama dengan simulator dan halaman buatan pengguna. Rusuk yang harus ditekan dihitung `pressEdges`; kalau aturan lipat berubah, cocokkan lagi teksnya.

Halaman yang benar-benar jadi zine disebut di kartu instruksi dan di bawah tombol unduh ("Yang jadi zine: halaman 3…"). PDF-nya tidak mengisi rentang cetak bawaan (`PrintPageRange`), karena pembaca PDF ada yang menghitungnya dari 0 dan ada yang dari 1. Gambar tutorial diubah jadi JPEG lewat `toDataURL`, bukan `toBlob` (alasannya di `src/lib/pdf-file.ts`).

---

## 9. Yang dijaga tes

- Tiap halaman tepat enam segitiga yang menutup segi enam, tanpa celah dan tanpa tumpang tindih.
- Pita yang digulung menghasilkan segi enam yang sama dengan keadaan awal model lentur.
- Selama dilentur, sisi segitiga tetap 1 dan engsel antardaun tidak lepas.
- Halaman 2 tidak tampak di sisi mana pun sebelum dilentur.
- Halaman 1 di akhir putaran tampil persis seperti di awal.
- Lembar A4, A3, dan A3+ muat dengan jarak 10 mm dari tepi.

Belum diuji: cetak dan lipat di kertas sungguhan. Tebal kertas bisa membuat sambungan bergeser sekitar setengah milimeter.
