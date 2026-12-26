import type { Metadata } from "next";
import Link from "next/link";
import { Dokumen, type DocSection } from "@/components/Dokumen";
import { KontakPengelola } from "@/components/KontakPengelola";

export const metadata: Metadata = {
  title: "Kebijakan privasi",
  description: "Data apa yang disimpan On The Other Zine, siapa yang bisa melihatnya, dan cara menghapusnya.",
  alternates: { canonical: "/privasi" },
};

/* Isinya harus cocok dengan yang dilakukan kode: device-storage.ts, cloud.ts, dan supabase/schema.sql. */
const SECTIONS: DocSection[] = [
  {
    id: "tanpa-akun",
    title: "Kalau kamu tidak masuk akun",
    body: [
      "Draf zine, foto yang kamu pakai, dan pilihan suasana siang atau malam disimpan di browsermu sendiri. PDF juga disusun di perangkatmu. Tidak ada yang dikirim ke server kami, kecuali kamu mengirim laporan tentang sebuah karya.",
      "Menghapus data situs di browser ikut menghapus drafmu, jadi unduh PDF-nya kalau perlu.",
    ],
  },
  {
    id: "dengan-akun",
    title: "Kalau kamu masuk akun",
    body: [
      "Yang kami simpan:",
      {
        list: [
          <><strong>Email</strong>, untuk mengenali akunmu. Kalau masuk lewat Google, kami juga menerima nama dan alamat foto profilmu dari Google.</>,
          <><strong>Profil:</strong> nama, handle, kota, cerita singkat, dan kontak yang kamu isi sendiri.</>,
          <><strong>Karya yang kamu pasang</strong>, beserta gambar, harga, dan kontak pembeliannya.</>,
          <><strong>Draf yang kamu simpan ke akun</strong>, termasuk foto di dalamnya.</>,
          <><strong>Laporan</strong> yang kamu kirim tentang karya orang lain.</>,
        ],
      },
    ],
  },
  {
    id: "siapa-melihat",
    title: "Siapa yang bisa melihat",
    body: [
      {
        list: [
          <><strong>Semua orang:</strong> profil, karya yang terpasang, serta nomor WhatsApp, Instagram, dan tautan toko yang kamu isi. Kosongkan kontak yang tidak ingin kamu bagikan.</>,
          <><strong>Hanya kamu:</strong> email dan isi draf. Emailmu tidak pernah ditampilkan di situs.</>,
          <><strong>Moderator:</strong> isi laporan, untuk memutuskan apakah sebuah karya perlu disembunyikan.</>,
          <><strong>Pengelola situs:</strong> data di server, sebatas yang diperlukan untuk menjalankan dan memperbaiki situs.</>,
        ],
      },
      "Satu hal tentang foto di draf yang disimpan ke akun: berkasnya punya alamat acak yang tidak ditampilkan di mana pun, tetapi siapa saja yang mendapat alamat itu bisa membukanya. Jangan memakai foto yang sangat pribadi.",
      "Untuk zine berbayar, hanya halaman yang boleh diintip yang diunggah. Halaman lainnya tidak pernah sampai ke server.",
    ],
  },
  {
    id: "pihak-lain",
    title: "Layanan lain yang terlibat",
    body: [
      {
        list: [
          <><strong>Supabase</strong> menyimpan akun, data, dan gambar.</>,
          <><strong>Google</strong>, hanya kalau kamu memilih masuk dengan Google.</>,
          <><strong>Penyedia hosting</strong> menerima data teknis setiap kunjungan, seperti alamat IP dan jenis browser.</>,
          <><strong>WhatsApp, Instagram, dan toko luar</strong>, saat kamu menekan tautannya. Setelah itu aturan mereka yang berlaku.</>,
        ],
      },
      "Situs ini tidak memasang iklan atau pelacak, dan tidak menjual datamu. Pembayaran terjadi langsung antara pembeli dan penjual, jadi kami tidak menerima data rekening atau kartu.",
    ],
  },
  {
    id: "hapus",
    title: "Mengubah dan menghapus data",
    body: [
      <>Ubah profil kapan saja di <Link href="/akun" className="font-semibold underline">pengaturan profil</Link>. Karya bisa diturunkan dari halamannya masing-masing, dan gambarnya ikut dihapus.</>,
      <>Tombol <strong>Hapus akun</strong> di halaman yang sama menghapus profil, karya, draf di akun, dan semua gambarmu. Penghapusan ini tidak bisa dibatalkan.</>,
      "Yang tersisa: laporan yang pernah kamu kirim dan catatan moderasi, tanpa nama akunmu. Salinan yang sudah diunduh orang lain juga berada di luar kendali kami.",
      "Kamu berhak meminta salinan datamu, meminta perbaikan, atau menarik persetujuanmu, sesuai Undang-Undang Pelindungan Data Pribadi (UU No. 27 Tahun 2022).",
    ],
  },
  {
    id: "umur",
    title: "Di bawah 18 tahun",
    body: ["Minta izin orang tua atau wali sebelum membuat akun, dan jangan memasang nomor pribadimu di profil."],
  },
  {
    id: "kontak",
    title: "Pertanyaan dan perubahan",
    body: [
      <KontakPengelola key="kontak" />,
      "Kalau kebijakan ini berubah, tanggal di atas ikut berubah. Perubahan besar akan diumumkan di situs.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <Dokumen
      title="Kebijakan privasi."
      intro="Data apa yang disimpan, siapa yang bisa melihatnya, dan cara menghapusnya."
      updated="27 Desember 2026"
      sections={SECTIONS}
    />
  );
}
