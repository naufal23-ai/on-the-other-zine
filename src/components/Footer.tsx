import Link from "next/link";

const GROUPS = [
  {
    title: "Meja kerja",
    links: [
      { href: "/maker", label: "Mulai dari template" },
      { href: "/upload", label: "Unggah zine atau barang" },
    ],
  },
  {
    title: "Toko",
    links: [
      { href: "/arsip", label: "Rak arsip" },
      { href: "/lapak", label: "Lapak" },
      { href: "/lapak?jenis=preloved-book", label: "Buku preloved" },
    ],
  },
  {
    title: "Bantuan",
    links: [
      { href: "/panduan-aman", label: "Aman bertransaksi" },
      { href: "/aturan", label: "Aturan komunitas" },
      { href: "/privasi", label: "Kebijakan privasi" },
      { href: "/akun", label: "Profilmu" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="selalu-terang bg-tinta text-kertas">
      <div className="lebar grid gap-10 py-14 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="sm:col-span-3 lg:col-span-1">
          <p className="judul text-5xl text-kasir sm:text-6xl">
            Lipat sendiri,
            <br />
            sebarkan sendiri.
          </p>
          <p className="mt-5 max-w-md text-kertas/80">
            Transaksi di lapak berlangsung langsung antara pembeli dan penjual. Situs ini tidak
            memegang uangnya, jadi periksa profil penjual sebelum membayar.{" "}
            <Link href="/panduan-aman" className="underline hover:text-kasir">
              Baca panduannya
            </Link>
            .
          </p>
        </div>
        {GROUPS.map((group) => (
          <div key={group.title}>
            <h2 className="font-semibold">{group.title}</h2>
            <ul className="mt-2">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="block py-1.5 text-kertas/80 hover:text-kasir">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </footer>
  );
}
