import type { Metadata } from "next";
import { Suspense } from "react";
import { LapakBrowser } from "@/components/CatalogBrowser";

export const metadata: Metadata = {
  title: "Lapak",
  description: "Zine cetak, zine PDF, poster, buku preloved, dan merch langsung dari pembuatnya.",
};

export default function LapakPage() {
  return (
    <Suspense fallback={<div className="terpal min-h-[80dvh]" />}>
      <LapakBrowser />
    </Suspense>
  );
}
