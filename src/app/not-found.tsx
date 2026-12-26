import Link from "next/link";

export default function NotFound() {
  return (
    <div className="lebar grid min-h-[60dvh] content-center py-20">
      <h1 className="judul text-6xl">Halaman ini tercecer.</h1>
      <p className="mt-4 text-lg text-tinta-2">Alamatnya salah, atau halamannya sudah dipindah.</p>
      <Link href="/" className="tombol tombol-tinta mt-6 w-max">
        Kembali ke toko
      </Link>
    </div>
  );
}
