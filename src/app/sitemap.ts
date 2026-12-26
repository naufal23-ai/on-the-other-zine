import type { MetadataRoute } from "next";
import { listCreators, listItems } from "@/lib/server-data";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [items, creators] = await Promise.all([listItems(), listCreators()]);
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/maker`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/arsip`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/lapak`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/upload`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/panduan-aman`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/aturan`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privasi`, changeFrequency: "yearly", priority: 0.3 },
  ];
  return [
    ...pages,
    ...items.map((item) => ({
      url: `${SITE_URL}/karya/${item.slug}`,
      lastModified: new Date(item.createdAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...creators.map((creator) => ({
      url: `${SITE_URL}/kreator/${creator.handle}`,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}
