import type { Metadata } from "next";
import { ArchiveBrowser } from "@/components/CatalogBrowser";

export const metadata: Metadata = {
  title: "Rak arsip",
  description: "Baca zine sampai halaman terakhir, gratis.",
};

export default function ArchivePage() {
  return <ArchiveBrowser />;
}
