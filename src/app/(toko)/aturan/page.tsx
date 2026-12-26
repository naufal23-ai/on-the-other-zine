import type { Metadata } from "next";
import Link from "next/link";
import { Dokumen, type DocSection } from "@/components/Dokumen";
import { KontakPengelola } from "@/components/KontakPengelola";

export const metadata: Metadata = {
  title: "Aturan komunitas",
  description: "Yang boleh dan tidak boleh dipasang di rak arsip dan lapak On The Other Zine, dan apa yang terjadi kalau dilanggar.",
  alternates: { canonical: "/aturan" },
};

const SECTIONS: DocSection[] = [
  {
    id: "karya",
    title: "Pasang karya yang memang milikmu",
    body: [
      "Karyamu tetap milikmu. Dengan memasangnya, kamu mengizinkan situs ini menampilkannya, dan mengizinkan orang mengunduhnya kalau kamu membuka unduhan.",
      "Memakai foto, gambar, atau tulisan orang lain perlu izin mereka. Untuk karya bersama, sebutkan semua yang terlibat.",
      "Buku preloved boleh dijual lagi. Bajakan dan fotokopi buku orang lain tidak.",
    ],
  },
  {
    id: "dilarang",
    title: "Yang tidak boleh dipasang",
    body: [
      {
        list: [
          "Kebencian terhadap suku, agama, ras, gender, orientasi seksual, atau disabilitas.",
          "Ancaman, ajakan melakukan kekerasan, atau pelecehan terhadap orang tertentu.",
          "Pornografi, dan apa pun yang menampilkan anak secara seksual.",
          "Data pribadi orang lain tanpa izinnya, seperti alamat atau nomor telepon.",
          "Barang yang dilarang hukum.",
          "Spam, tautan jebakan, atau barang yang tidak benar-benar ada.",
        ],
      },
      "Zine boleh keras, marah, dan mengkritik yang berkuasa. Yang dilarang adalah menyerang orang karena siapa dirinya.",
    ],
  },
  {
    id: "berjualan",
    title: "Berjualan dengan jujur",
    body: [
      "Foto dan keterangannya harus sesuai dengan barangnya. Tulis cacatnya, sebutkan ongkirnya, dan tandai habis kalau sudah terjual.",
      <>Uang dan barang tidak lewat situs ini, jadi kesepakatannya tanggung jawab penjual dan pembeli. Baca <Link href="/panduan-aman" className="font-semibold underline">panduan aman bertransaksi</Link> sebelum mulai.</>,
    ],
  },
  {
    id: "pelanggaran",
    title: "Kalau ada yang melanggar",
    body: [
      <>Buka halaman karyanya, lalu pilih <strong>Laporkan karya ini</strong>. Kamu tidak perlu punya akun, dan pemiliknya tidak diberi tahu siapa yang melapor.</>,
      "Moderator membaca laporannya. Karya yang melanggar disembunyikan dari rak dan lapak, dan pemiliknya bisa membaca alasannya di halaman karya itu.",
    ],
  },
  {
    id: "banding",
    title: "Kalau karyamu disembunyikan",
    body: [
      "Baca dulu alasannya di halaman karyamu. Kalau menurutmu keliru, sampaikan ke pengelola dengan judul karya dan penjelasanmu.",
      <KontakPengelola key="kontak" />,
    ],
  },
];

export default function RulesPage() {
  return (
    <Dokumen
      title="Aturan komunitas."
      intro="Rak dan lapak ini dipakai bersama. Aturannya sedikit, supaya semua orang betah."
      updated="27 Desember 2026"
      sections={SECTIONS}
    />
  );
}
