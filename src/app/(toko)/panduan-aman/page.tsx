import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Aman bertransaksi di lapak",
  description:
    "Kebiasaan sederhana untuk pembeli dan penjual zine, poster, buku preloved, dan merch yang bertransaksi langsung.",
  alternates: { canonical: "/panduan-aman" },
};

const BUYER = [
  ["Lihat halaman kreatornya dulu.", "Apakah ada karya lain, kota, dan kontak yang sama dengan yang menghubungimu?"],
  ["Hubungi lewat kontak di halaman karya.", "Bukan lewat nomor atau akun yang dikirim orang lain di kolom komentar."],
  ["Minta foto terbaru.", "Terutama untuk buku preloved: minta foto barangnya bersama secarik kertas bertuliskan namamu dan tanggal hari ini."],
  ["Cocokkan nama penerima uang.", "Nama rekening atau e-wallet sebaiknya sama dengan nama penjual atau kolektifnya. Kalau beda, tanyakan alasannya."],
  ["Untuk harga besar, pilih cara bayar yang melindungi pembeli.", "Misalnya rekening bersama, marketplace, atau bayar di tempat ramai saat bertemu langsung."],
  ["Simpan buktinya.", "Tangkapan layar obrolan, bukti transfer, dan nomor resi."],
  ["Jangan pernah bagikan kode OTP, PIN, atau kata sandi.", "Penjual tidak membutuhkannya untuk menerima pembayaran."],
];

const SELLER = [
  ["Sebutkan harga, ongkir, dan cara kirim sebelum pembeli membayar.", "Kesepakatan yang tertulis di obrolan lebih mudah ditelusuri."],
  ["Foto kondisi aslinya.", "Tulis cacatnya untuk buku preloved, dan bahan serta ukuran untuk poster atau merch."],
  ["Cek mutasi rekeningmu sendiri sebelum mengirim.", "Tangkapan layar bukti transfer mudah dipalsukan."],
  ["Jangan buka tautan “konfirmasi pembayaran” dari pembeli.", "Pembayaran yang sah terlihat di aplikasi bankmu sendiri."],
  ["Kirim nomor resi setelah barang dikirim.", "Untuk zine PDF, kirim berkasnya hanya ke pembeli yang sudah membayar."],
  ["Tandai habis barang yang sudah terjual.", "Supaya tidak ada yang membayar untuk barang yang sudah tidak ada."],
];

function Steps({ items }: { items: string[][] }) {
  return (
    <ol className="mt-6 space-y-5">
      {items.map(([title, body], i) => (
        <li key={title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
          <span aria-hidden="true" className="text-lg leading-7 font-bold text-tinta-3 tabular-nums">
            {i + 1}
          </span>
          <p>
            <span className="block text-lg font-semibold">{title}</span>
            <span className="text-tinta-2">{body}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

export default function SafetyGuidePage() {
  return (
    <div className="lebar grid gap-x-16 gap-y-12 py-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:py-16">
      <article className="max-w-[44rem]">
        <h1 className="judul text-5xl sm:text-7xl">Aman bertransaksi di lapak.</h1>
        <p className="mt-5 text-lg text-tinta-2">
          On The Other Zine mempertemukan pembeli dan penjual. Uangnya tidak lewat sini dan barangnya
          tidak dikirim dari sini, jadi kesepakatan sepenuhnya antara kalian berdua. Kebiasaan di bawah
          ini membantu keduanya tenang.
        </p>

        <section aria-labelledby="pembeli" className="mt-12">
          <h2 id="pembeli" className="judul text-4xl">
            Sebelum membayar
          </h2>
          <Steps items={BUYER} />
        </section>

        <section aria-labelledby="penjual" className="mt-14">
          <h2 id="penjual" className="judul text-4xl">
            Saat berjualan
          </h2>
          <Steps items={SELLER} />
        </section>

        <section aria-labelledby="masalah" className="mt-14">
          <h2 id="masalah" className="judul text-4xl">
            Kalau ada masalah
          </h2>
          <div className="mt-5 space-y-4 text-lg">
            <p>
              Buka halaman barangnya, lalu pilih <strong>Laporkan karya ini</strong>. Moderator bisa
              menyembunyikannya dari rak dan lapak.
            </p>
            <p>
              Situs ini tidak bisa mengembalikan uang. Kalau kamu tertipu, hubungi bank atau penyedia
              e-wallet secepatnya dengan bukti transfer, lalu laporkan ke polisi bila perlu.
            </p>
          </div>
        </section>
      </article>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="meja-kasir selalu-terang p-6 shadow-kertas">
          <p className="text-lg font-bold">Ringkasnya</p>
          <ul className="mt-3 space-y-2">
            <li>Kontak dari halaman karya, bukan dari orang lain.</li>
            <li>Nama penerima uang sama dengan nama penjual.</li>
            <li>Simpan semua bukti.</li>
            <li>OTP dan PIN tidak untuk siapa pun.</li>
          </ul>
          <Link href="/lapak" className="tombol tombol-tinta mt-6 w-full">
            Kembali ke lapak
          </Link>
        </div>
      </aside>
    </div>
  );
}
