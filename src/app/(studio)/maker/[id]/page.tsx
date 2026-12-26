import type { Metadata } from "next";
import { StudioLoader } from "@/components/maker/StudioLoader";

export const metadata: Metadata = { title: "Meja kerja" };

export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StudioLoader id={id} />;
}
