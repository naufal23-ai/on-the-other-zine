import type { Metadata } from "next";
import { CreatorPage } from "@/components/CreatorPage";
import { getCreator } from "@/lib/server-data";

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  const found = await getCreator(handle);
  if (!found) return { title: "Kreator", robots: { index: false } };
  const { creator } = found;
  const description = (
    creator.bio || `Zine dan barang dari ${creator.displayName}${creator.city ? `, ${creator.city}` : ""}.`
  ).slice(0, 200);
  return {
    title: creator.displayName,
    description,
    alternates: { canonical: `/kreator/${creator.handle}` },
    openGraph: {
      type: "profile",
      title: creator.displayName,
      description,
      url: `/kreator/${creator.handle}`,
      siteName: "On The Other Zine",
      locale: "id_ID",
    },
  };
}

export default async function CreatorRoute({ params }: Props) {
  const { handle } = await params;
  return <CreatorPage handle={handle} />;
}
