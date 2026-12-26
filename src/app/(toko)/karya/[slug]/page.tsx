import type { Metadata } from "next";
import { ItemDetail } from "@/components/ItemDetail";
import { KIND_LABELS } from "@/lib/format";
import { getItem } from "@/lib/server-data";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = await getItem(slug);
  // Karya baru di perangkat (mode lokal) atau yang tersembunyi tidak dikenal server.
  if (!item) return { title: "Karya", robots: { index: false } };
  const description = (item.tagline || item.description || `${KIND_LABELS[item.kind]} oleh ${item.creatorName}`).slice(0, 200);
  return {
    title: item.title,
    description,
    alternates: { canonical: `/karya/${item.slug}` },
    openGraph: {
      type: "article",
      title: item.title,
      description,
      url: `/karya/${item.slug}`,
      siteName: "On The Other Zine",
      locale: "id_ID",
    },
  };
}

export default async function ItemPage({ params }: Props) {
  const { slug } = await params;
  return <ItemDetail slug={slug} />;
}
