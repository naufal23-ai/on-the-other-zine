import type { Metadata } from "next";
import { UploadDesk } from "@/components/UploadDesk";

export const metadata: Metadata = {
  title: "Titip karya",
  description: "Unggah zine, poster, buku preloved, atau merch ke rak arsip dan lapak.",
};

export default function UploadPage() {
  return <UploadDesk />;
}
