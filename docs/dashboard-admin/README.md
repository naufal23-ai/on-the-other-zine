# Buku toko: dashboard admin On The Other Zine

Versi 0.1 · 27 Desember 2026 · status: desain, belum ada kode

- Berkas desain terbaru: [buku-toko-gelap.figcraft](buku-toko-gelap.figcraft) (buka di FigCraft; halaman Laptop, HP, dan Web utama bisa diklik sebagai prototipe)
- Gambar tiap layar: [gambar-gelap/](gambar-gelap/)
- Versi pertama yang serba terang, untuk pembanding: [buku-toko.figcraft](buku-toko.figcraft) dan [gambar/](gambar/)

Semua nama, pesanan, dan angka di desain adalah contoh. Angkanya dihitung dari satu buku besar contoh, jadi neraca, kartu stok, dan rekonsiliasi saling cocok.

## Keputusan pemilik

| Hal | Keputusan |
|---|---|
| Persediaan | Barang milik sendiri jadi aset. Titipan kreator hanya dihitung jumlahnya; pendapatannya cuma komisi |
| Penjualan | Dua jalur: payment gateway di web, atau WhatsApp yang ditandai lunas oleh admin |
| Barang yang bisa dibayar di web | Semua barang di lapak, termasuk yang dikirim langsung oleh kreator |
| Dana kreator | Ditahan, lalu dilepas manual oleh admin |
| Komisi | Bawaan bisa diatur, bisa ditimpa per kreator atau per pesanan sebelum dana dilepas |
| Biaya gateway | Dibayar pembeli. QRIS dikunci ditanggung toko (lihat "Harus dipastikan") |
| Tahan stok pesanan WhatsApp | 24 jam, lalu kembali otomatis |
| Harga pokok | Rata-rata bergerak |
| Penyusutan | Garis lurus, umur dari kelompok pajak (kelompok 1: 4 tahun, kelompok 2: 8 tahun), bisa diubah |
| Akun uang | Kas tunai, rekening bank, e-wallet, ditambah saldo gateway |
| Peran | Pemilik dan staf. Staf tidak bisa tutup buku atau mengubah aset |
| Pembukuan | Berpasangan (debit/kredit) di balik layar |
| Tampilan | Buku kas toko; dirancang untuk laptop, HP untuk catat cepat |

## Layar

| Layar | Menjawab |
|---|---|
| Hari ini | Apa yang harus dikerjakan, dan berapa uang yang benar-benar milik toko |
| Pesanan | Siapa belum bayar, siapa perlu dikirim, apa akibatnya kalau ditandai lunas |
| Stok | Buku besar persediaan dan kartu stok per barang: di rak, ditahan, tampil di web, nilai |
| Masuk & keluar | Pendapatan dan pengeluaran per bulan, per kategori, sampai laba bersih |
| Kas & bank | Rekonsiliasi per akun: saldo buku, saldo bank, selisih, dan usulan pasangannya |
| Aset | Buku besar aset, susut per bulan, nilai buku, jadwal susut |
| Dana kreator | Dana ditahan, komisi, setoran titipan |
| Laporan | Laba rugi, neraca, dan daftar periksa tutup buku |
| Sambungan web | Apa yang tersambung, cara bayar, aturan stok, catatan kejadian |
| Catat transaksi | Satu formulir untuk uang keluar, uang masuk, stok, pindah uang, aset, dan pameran |

Ada juga 4 layar HP, 3 layar di sisi pembeli (web utama), dan 3 keadaan khusus: stok kosong, gateway putus, dan akses staf.

## Rekomendasi desain

1. **Mulai dari pekerjaan, bukan angka.** Hari ini dibuka dengan daftar yang harus diselesaikan.
2. **Pisahkan uang toko dan uang kreator di mana-mana.** Karena semua barang bisa dibayar di web, saldo rekening selalu lebih besar dari milik toko.
3. **Tunjukkan akibat sebelum tombol ditekan.** Berlaku untuk Tandai lunas, Simpan, dan Lepas dana.
4. **Simpan debit/kredit, jangan dipamerkan.** Bisa dibuka lewat "Lihat sebagai debit dan kredit".
5. **Garis ganda hanya untuk jumlah akhir.** Ini penanda khas buku kas dan satu-satunya hiasan tabel.
6. **Satu warna, satu arti.** Merah muda riso: aksi utama. Kuning: menunggu tindakan atau milik kreator. Biru: dari atau ke web. Hijau: cocok dan milik toko. Merah: selisih atau putus.
7. **Mejanya gelap, kertasnya terang.** Latar memakai alas potong gelap (`#083a30`, sudah ada di sistem desain web), sidebar `#04231c`, dan panel uang `#021712`. Tabel tetap di kertas terang supaya angka panjang mudah dibaca. Tampilannya sama siang dan malam.

Judul memakai Londrina Solid, teks dan angka Schibsted Grotesk (tanpa `tabular-nums`, karena fitur itu melebarkan titik ribuan), nomor pesanan Martian Mono. Warna grafik `#1b4bb8` dan `#c47a2c` lolos uji buta warna dan kontras 3:1.

## Integrasi dengan web

Dashboard dibangun di aplikasi Next.js dan proyek Supabase yang sama, di rute `/admin`. Tidak ada sinkronisasi antar-database: stok dan pesanan dibaca dari tabel yang sama.

| Kejadian | Yang terjadi dalam satu transaksi database |
|---|---|
| Pembayaran gateway diterima | Pesanan lunas, jurnal dibuat, kartu stok keluar, `catalog_items.stock_count` turun |
| Pesanan WhatsApp dibuat | Stok ditahan 24 jam; belum ada jurnal |
| Admin menandai lunas | Tahanan jadi stok keluar, jurnal dibuat |
| 24 jam lewat | Tahanan dilepas, stok web kembali |
| Dana dilepas | Utang ke kreator berkurang, komisi jadi pendapatan |

Yang perlu ditambah atau diubah:

- Tabel baru: `accounts`, `journal_entries`, `journal_lines`, `inventory_items`, `stock_moves`, `stock_holds`, `orders`, `order_items`, `payments`, `payouts`, `bank_statements`, `bank_lines`, `assets`, `commission_rules`, `period_closings`, `staff`.
- `catalog_items` sekarang bisa diubah langsung oleh pemilik karya, termasuk `stock_count`. Untuk barang yang stoknya dipegang toko, kolom itu harus dikunci dan hanya diubah lewat fungsi database.
- Jurnal tidak pernah diubah atau dihapus; koreksi memakai jurnal balik. Database menolak jurnal yang tidak seimbang dan bulan yang sudah ditutup.
- Webhook gateway diverifikasi tanda tangannya dan aman bila terkirim dua kali (kunci unik per pembayaran). Kunci rahasianya hanya di server.
- `PRODUCT.md`, `PRD.md`, dan `/panduan-aman` masih menulis "situs tidak memproses pembayaran". Ketiganya harus diperbarui saat tahap 4 dirilis.

## Urutan membangun

1. Buku besar, stok, dan pesanan WhatsApp
2. Masuk & keluar, aset, laporan
3. Rekonsiliasi kas dan bank
4. Payment gateway dan dana kreator

Tahap 1 sampai 3 sudah berguna tanpa gateway.

## Harus dipastikan sebelum tahap 4

- **Menampung dana penjual lain** bisa punya syarat izin. Tanyakan ke penyedia gateway apakah tersedia akun marketplace dengan pembagian dana, dan minta jawabannya tertulis.
- **Biaya QRIS** umumnya tidak boleh dibebankan ke pembeli. Pastikan aturan terbaru dan tarifnya ke penyedia. Angka 0,7% dan Rp 4.500 di desain hanya contoh.
- **Kelompok pajak aset** dan perlakuan pajak lainnya sebaiknya dicek dengan konsultan pajak.
- **Belum diputuskan:** ongkir, refund dan keluhan pembeli, serta batas waktu dana kreator boleh ditahan.
