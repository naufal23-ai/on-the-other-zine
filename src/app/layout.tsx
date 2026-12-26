import type { Metadata, Viewport } from "next";
import {
  Archivo_Black,
  Courier_Prime,
  Gochi_Hand,
  Londrina_Solid,
  Martian_Mono,
  Schibsted_Grotesk,
  Vollkorn,
} from "next/font/google";
import { AuthModal } from "@/components/AuthModal";
import { MoodProvider, MoodScript } from "@/components/Suasana";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { ZineStoreProvider } from "@/lib/store";
import "./globals.css";

const potong = Londrina_Solid({
  subsets: ["latin"],
  weight: ["400", "900"],
  variable: "--nf-potong",
});
const grotesk = Schibsted_Grotesk({ subsets: ["latin"], variable: "--nf-grotesk" });
const ukur = Martian_Mono({ subsets: ["latin"], variable: "--nf-ukur", preload: false });
const mesintik = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--nf-mesintik",
  preload: false,
});
const spidol = Gochi_Hand({
  subsets: ["latin"],
  weight: "400",
  variable: "--nf-spidol",
  preload: false,
});
const buku = Vollkorn({ subsets: ["latin"], variable: "--nf-buku", preload: false });
// Huruf judul malam; tidak dipakai di dalam zine.
const toner = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  variable: "--nf-toner",
  preload: false,
});

const description =
  "Bikin zine di browser, unduh PDF yang langsung dipahami tukang cetak, lalu titipkan di rak arsip atau gelar di lapak.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: "On The Other Zine: bikin, cetak, dan sebarkan zine",
    template: "%s | On The Other Zine",
  },
  description,
  openGraph: {
    title: SITE_NAME,
    siteName: SITE_NAME,
    description,
    locale: "id_ID",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#fffdf7" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const fonts = [potong, grotesk, ukur, mesintik, spidol, buku, toner].map((f) => f.variable).join(" ");
  return (
    <html lang="id" className={fonts} data-suasana="siang" suppressHydrationWarning>
      <body>
        <MoodScript />
        <svg aria-hidden="true" className="absolute size-0">
          <filter id="toner">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
            <feDisplacementMap in="SourceGraphic" scale="3" />
          </filter>
        </svg>
        <MoodProvider>
          <ZineStoreProvider>
            {children}
            <AuthModal />
          </ZineStoreProvider>
        </MoodProvider>
      </body>
    </html>
  );
}
