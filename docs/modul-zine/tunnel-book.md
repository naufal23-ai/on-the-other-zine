# Modul Zine: Zine Terowongan (`tunnel-book`)

Zine yang tidak dibalik, tetapi ditembus. Enam lapis kertas berlubang disusun berderet. Ditarik, jadilah diorama yang diintip dari depan. Didorong, ia rata lagi.

Sumber kebenaran kode:
- Definisi dan teks panduan: `src/lib/templates.ts` (`ZINE_TEMPLATES["tunnel-book"]`)
- Bentuk lubang dan ukuran: `src/lib/tunnel.ts`
- Imposisi cetak: `src/lib/imposition.ts` (`imposeTunnel`)
- Simulator 3D: `src/lib/fold.ts` (`tunnelModel`, `poseTunnel`)
- Pembaca di rak: `src/components/FoldReader.tsx`
- Sampul di rak: `src/lib/publish.ts` (`drawTunnel`)
- Contoh bawaan: `src/lib/starter.ts` (`tunnelDraft`), gambar `public/art/terowongan-1.svg` sampai `terowongan-6.svg`
- Tes: `tests/tunnel-book.test.ts`

---

## 1. Identitas

| Atribut | Nilai |
|---|---|
| ID template | `tunnel-book` |
| Nama tampilan | Zine Terowongan |
| Tagline | Tarik jadi panggung, lalu intip dari depan. |
| Jumlah halaman | 6, tetap (`TUNNEL_LAYERS`) |
| Sisi cetak | Satu sisi, 3 lembar, dua lapis per lembar |
| Alat | Cutter, lem |
| Kertas bawaan | A4, Art Carton 210gsm. Minimal 160 gsm supaya lapisnya tegak. |

---

## 2. Lapis

| Halaman | Label | Lubang | Sayap |
|---|---|---|---|
| 1 | Bingkai depan | Lengkung panggung; bawahnya lebar untuk judul | tidak |
| 2 | Lapis 2 | Siluet gerobak dan semak, tepi atas berbentuk untaian bendera | ya |
| 3 | Lapis 3 | Atap rumah | ya |
| 4 | Lapis 4 | Menara dan gedung | ya |
| 5 | Lapis 5 | Dua puncak gunung | ya |
| 6 | Layar belakang | utuh | ya |

Siluetnya makin tinggi ke belakang, jadi tiap lapis tetap kelihatan di atas lapis di depannya. Bentuk lubangnya **tetap**. Isi boleh apa saja, asalkan bagian penting ada di luar lubang.

---

## 3. Struktur fisik

Lapis 2 sampai 6 punya sayap di kiri dan kanan. Dari dalam ke luar:

1. **Dinding dalam**, setengah kedalaman ruas. Ditekuk ke arah gambar (lembah).
2. **Dinding luar**, setengah lagi. Lipatan di antaranya ke arah sebaliknya (gunung).
3. **Tab lem**. Ditekuk ke dalam (lembah), dan baliknya ditempel ke punggung lapis di depannya.

Sayapnya ditekuk ke **depan**, bukan ke belakang, supaya sisi yang tercetak ada di dalam terowongan. Dindingnya berwarna latar halaman lapis itu. Lipatan tengahnya masuk ke dalam, jadi zine yang tertutup tidak lebih lebar dari bingkainya.

---

## 4. Geometri

| Konstanta (`tunnel.ts`) | Nilai | Arti |
|---|---|---|
| `TUNNEL_ASPECT` | 2 | Lebar dibagi tinggi halaman |
| `WALL` | 0,37 | Dalam satu ruas, pecahan tinggi halaman |
| `TAB` | 0,106 | Lebar tab lem, pecahan tinggi halaman |
| `HOLE_MARGIN` | 8 | Jarak minimal lubang ke tepi halaman (persen) |
| `TUNNEL_MARGIN_MM` | 10 | Jarak lembar ke tepi kertas |
| `TUNNEL_BLEED_MM` | 3 | Bleed di garis gunting |

`HOLE_MARGIN` harus lebih lebar dari tab lem (5,3% lebar halaman). Kalau tidak, tabnya mengintip di pinggir lubang.

Pada A4: halaman 184 × 92 mm, satu ruas 34 mm, tab 9,8 mm, dan dalamnya sekitar 170 mm saat ditarik penuh.

**Satu sumber bentuk.** Jangan menggambar lubang di tempat lain:

| Fungsi | Dipakai oleh |
|---|---|
| `tunnelHole(index)` | Garis gunting, simulator, pra-cetak, sampul rak |
| `holeClip(index)` | `clip-path` di editor, thumbnail, dan pembaca per halaman |
| `tunnelGuides(index)` | Garis lubang di editor |

Mengubah lubang berarti mengubah gambar contohnya juga. Aturan bentuk baru: satu poligon yang tidak memotong dirinya, jarak ke tepi minimal 8%, dan tidak menutup seluruh lapis di belakangnya.

---

## 5. Imposisi cetak

- Lembar 1 berisi halaman 1 dan 2, lembar 2 halaman 3 dan 4, lembar 3 halaman 5 dan 6.
- Warna latar halaman mengisi sayapnya (`backgroundOnly`), lalu halamannya digambar di atasnya.
- Isi di dalam lubang ikut tercetak lalu dibuang. Itu sekaligus jadi bleed untuk potongan lubangnya.
- Garis gunting dialasi putih tipis supaya terbaca di atas gambar gelap (`SheetLine.plain`).
- Tulisan "LEM DI BALIKNYA" ada di tab (`SheetSide.notes`) dan tertutup setelah dirakit.
- Tanda potong sudut tidak dipakai (`cutsOwnShape`).
- Pra-cetak memperingatkan teks yang titik tengahnya jatuh di dalam lubang.

---

## 6. Simulator 3D

Lubang adalah **geometri** (`FoldPanel.hole`), bukan tekstur bening. Lamanya 13 detik.

| t | Tahap | Gerak |
|---|---|---|
| 0 | Lapis | Enam lapis rebah, dua kolom tiga baris |
| 0,24 | Tekuk | Semua sayap ditekuk ke depan |
| 0,5 | Lem | Lapis datang satu per satu dari yang paling belakang, lalu dirapatkan |
| 0,76 | Tarik | Ditarik penuh, dilihat dari atas samping |
| 1 | Intip | Berputar sampai lubangnya tepat di depan mata |

`aim()` mengganti kemiringan bawaan kamera (`TILT`). Di t = 0 lembarnya tetap rebah, yang dibutuhkan mesin fotokopi malam hari. Di t = 1 bingkainya tegak lurus ke layar. Menggeser gambar memberi efek paralaks.

## 7. Pembaca di rak

Tiga perhentian: tertutup, ditarik, diintip. "Per halaman" menampilkan tiap lapis lengkap dengan lubangnya. Sampul di rak digambar menembus lubang: lapis belakang makin kecil dan berbayang. Gambar itu hanya mengisi bagian yang nanti dibuang, jadi PDF yang diunduh dari rak tetap benar.

---

## 8. Langkah merakit

1. Potong keenam lapis di garis luarnya, lalu buang bagian lubangnya dengan cutter.
2. Tekuk sayap lapis 2 sampai 6 ke arah gambar. Garis di tengah sayap ditekuk ke arah sebaliknya, dan tab lemnya ke dalam.
3. Mulai dari belakang: oleskan lem di balik tab layar belakang, lalu tempelkan ke punggung lapis 5, rata di tepi kiri dan kanan.
4. Ulangi ke depan: lapis 5 ke punggung lapis 4, sampai lapis 2 menempel di punggung bingkai.
5. Setelah kering, pegang bingkai dan layar belakang, tarik pelan, lalu intip dari lubang depan.

---

Langkah rinci bergambar (12 langkah dan daftar "kalau macet") ada di akhir PDF. Isinya di `src/lib/tutorial.ts` (`tunnelTutorial`), penggambarnya di `src/lib/render/tutorial.ts`. Gambarnya memakai `tunnelPanels` yang sama dengan simulator dan halaman buatan pengguna.

Halaman yang benar-benar jadi zine disebut di kartu instruksi dan di bawah tombol unduh ("Yang jadi zine: halaman 3…"). PDF-nya tidak mengisi rentang cetak bawaan (`PrintPageRange`), karena pembaca PDF ada yang menghitungnya dari 0 dan ada yang dari 1. Gambar tutorial diubah jadi JPEG lewat `toDataURL`, bukan `toBlob` (alasannya di `src/lib/pdf-file.ts`).

---

## 9. Yang dijaga tes

- Tiap lubang satu potongan utuh dan tidak memutus pinggir lapisnya.
- Dari depan, setiap lapis masih kelihatan lewat semua lubang di depannya.
- Tab lem selalu tersembunyi di balik pinggir lubang.
- Selama bergerak, sayap tidak lepas dan tidak melar.
- Setelah dirakit, tepi tab berimpit dengan tepi lapis di depannya.
- Di akhir gerakan bingkainya tepat menghadap pembaca.

Belum diuji: cetak, potong, dan rakit di kertas sungguhan.
