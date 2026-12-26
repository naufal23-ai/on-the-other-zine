import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#isi"
        className="sr-only z-50 bg-kasir p-3 font-semibold text-pekat focus:not-sr-only focus:absolute"
      >
        Langsung ke isi
      </a>
      <Navbar />
      <main id="isi" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
