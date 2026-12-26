import { toItem, toProfile } from "@/lib/cloud";
import { SEED_CATALOG, SEED_CREATORS } from "@/lib/seed-data";
import type { CatalogItem, CreatorProfile } from "@/types/zine";

/**
 * Data rak untuk metadata, sitemap, dan gambar bagikan. Dibaca di server dengan kunci anon,
 * jadi hanya melihat yang memang publik (karya tersembunyi sudah disaring RLS).
 * Aturan contoh sama dengan di browser: isi contoh hanya tampil selama rak server masih kosong.
 */

const LIST_COLUMNS =
  "id,slug,kind,title,tagline,description,creator_handle,creator_name,city,price_idr,stock_status,page_count,preview_page_limit,allow_free_download,created_at";

async function rest<T>(path: string): Promise<T | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function remoteItems(): Promise<CatalogItem[]> {
  const rows = await rest<any[]>(`catalog_items?select=${LIST_COLUMNS}&order=created_at.desc&limit=1000`);
  return (rows ?? []).map(toItem);
}

export async function listItems(): Promise<CatalogItem[]> {
  const remote = await remoteItems();
  return remote.length > 0 ? remote : SEED_CATALOG;
}

export async function getItem(slug: string): Promise<CatalogItem | null> {
  const rows = await rest<any[]>(`catalog_items?select=*&slug=eq.${encodeURIComponent(slug)}&limit=1`);
  if (rows?.[0]) return toItem(rows[0]);
  const remote = await remoteItems();
  return remote.length > 0 ? null : (SEED_CATALOG.find((i) => i.slug === slug) ?? null);
}

export async function listCreators(): Promise<CreatorProfile[]> {
  const [rows, remote] = await Promise.all([rest<any[]>("profiles?select=*&limit=2000"), remoteItems()]);
  const creators = (rows ?? []).map(toProfile);
  return remote.length > 0 ? creators : [...creators, ...SEED_CREATORS];
}

export async function getCreator(handle: string): Promise<{ creator: CreatorProfile; items: CatalogItem[] } | null> {
  const creator = (await listCreators()).find((c) => c.handle === handle);
  if (!creator) return null;
  if (creator.isDemo) return { creator, items: SEED_CATALOG.filter((i) => i.creatorHandle === handle) };
  const rows = await rest<any[]>(
    `catalog_items?select=*&creator_handle=eq.${encodeURIComponent(handle)}&order=created_at.desc&limit=12`
  );
  return { creator, items: (rows ?? []).map(toItem) };
}
