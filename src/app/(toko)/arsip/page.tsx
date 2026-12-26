import type { Metadata } from "next";
import { ArchiveBrowser } from "@/components/shelf/Bookcase";

export const metadata: Metadata = {
  title: "Rak arsip",
  description: "Zine dan buku preloved dalam satu rak, disaring menurut genre. Tarik satu, lalu baca.",
  alternates: { canonical: "/arsip" },
};

export default function ArchivePage() {
  return <ArchiveBrowser />;
}
