import type { SupabaseClient, User } from "@supabase/supabase-js";
import type {
  CatalogItem,
  CatalogPage,
  ContentReport,
  CreatorProfile,
  ModerationAction,
  ReportStatus,
  ZineProject,
} from "@/types/zine";

/** Semua percakapan dengan Supabase ada di berkas ini. Tabelnya di supabase/schema.sql. */

const BUCKET = "karya";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export function toItem(row: Row): CatalogItem {
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    title: row.title,
    tagline: row.tagline,
    description: row.description,
    creatorHandle: row.creator_handle,
    creatorName: row.creator_name,
    city: row.city,
    priceIdr: row.price_idr,
    stockStatus: row.stock_status,
    stockCount: row.stock_count ?? undefined,
    condition: row.book_condition ?? undefined,
    templateId: row.template_id ?? undefined,
    paperSpec: row.paper_spec ?? undefined,
    editionNote: row.edition_note ?? undefined,
    allowFreeDownload: row.allow_free_download,
    previewPageLimit: row.preview_page_limit,
    pageCount: row.page_count,
    coverAccent: row.cover_data?.coverAccent ?? "#1d4fb8",
    coverPaper: row.cover_data?.coverPaper ?? "#f6f1e4",
    coverInk: row.cover_data?.coverInk ?? "#161513",
    spineThicknessMm: row.cover_data?.spineThicknessMm ?? 3,
    pages: row.pages ?? [],
    contact: row.contact ?? {},
    tags: row.tags ?? [],
    createdAt: row.created_at,
    hiddenAt: row.hidden_at ?? undefined,
    hiddenReason: row.hidden_reason ?? undefined,
  };
}

export function toProfile(row: Row): CreatorProfile {
  return {
    handle: row.handle,
    displayName: row.display_name,
    city: row.city,
    bio: row.bio,
    avatarAccent: row.avatar_accent,
    instagram: row.instagram ?? undefined,
    whatsapp: row.whatsapp ?? undefined,
    storeUrl: row.store_url ?? undefined,
    joinedAt: row.created_at,
    specialty: row.specialty ?? "",
  };
}

export async function fetchShelves(client: SupabaseClient) {
  const [items, profiles] = await Promise.all([
    client
      .from("catalog_items")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
    client.from("profiles").select("*").limit(500),
  ]);
  if (items.error) throw items.error;
  if (profiles.error) throw profiles.error;
  return {
    items: items.data.map(toItem),
    creators: profiles.data.map(toProfile),
  };
}

/** Rak hanya memuat karya terbaru; yang lebih lama diambil saat halamannya dibuka. */
export async function fetchItem(client: SupabaseClient, slug: string): Promise<CatalogItem | null> {
  const { data, error } = await client.from("catalog_items").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? toItem(data) : null;
}

export async function fetchCreator(client: SupabaseClient, handle: string) {
  const [profile, items] = await Promise.all([
    client.from("profiles").select("*").eq("handle", handle).maybeSingle(),
    client
      .from("catalog_items")
      .select("*")
      .eq("creator_handle", handle)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  if (profile.error) throw profile.error;
  if (items.error) throw items.error;
  return { creator: profile.data ? toProfile(profile.data) : null, items: items.data.map(toItem) };
}

/** Profil dibuat saat pertama kali masuk. */
export async function loadOrCreateProfile(
  client: SupabaseClient,
  user: User
): Promise<CreatorProfile> {
  const existing = await client
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return toProfile(existing.data);

  // Profil terbaca publik, jadi alamat email tidak pernah dipakai sebagai nama.
  const name =
    (user.user_metadata?.full_name as string | undefined)?.trim().slice(0, 80) || "Kreator baru";
  const base =
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") ||
    "kreator";
  const created = await client
    .from("profiles")
    .insert({
      id: user.id,
      handle: `${base}-${user.id.slice(0, 4)}`,
      display_name: name,
    })
    .select("*")
    .single();
  if (created.error?.code === "23505") {
    // Tab lain baru saja membuatnya.
    const other = await client.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (other.data) return toProfile(other.data);
  }
  if (created.error) throw created.error;
  return toProfile(created.data);
}

export async function updateProfile(
  client: SupabaseClient,
  userId: string,
  patch: Partial<CreatorProfile>
) {
  const { error } = await client
    .from("profiles")
    .update({
      handle: patch.handle,
      display_name: patch.displayName,
      city: patch.city,
      bio: patch.bio,
      specialty: patch.specialty ?? "",
      instagram: patch.instagram || null,
      whatsapp: patch.whatsapp || null,
      store_url: patch.storeUrl || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  if (error) throw error;
}

const uploaded = new Map<string, string>();

async function uploadImage(
  client: SupabaseClient,
  userId: string,
  src: string,
  reuse = true
): Promise<string> {
  if (!src.startsWith("data:") && !src.startsWith("blob:")) return src;
  const known = uploaded.get(src);
  if (reuse && known) return known;
  const blob = await (await fetch(src)).blob();
  const ext = blob.type.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await client.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: blob.type });
  if (error) throw error;
  const url = client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  if (reuse) uploaded.set(src, url);
  return url;
}

export async function publishItem(
  client: SupabaseClient,
  userId: string,
  item: CatalogItem
): Promise<CatalogItem> {
  // Berkasnya tidak dibagi dengan draf, supaya aman dihapus saat karya diturunkan.
  const pages: CatalogPage[] = [];
  for (const page of item.pages) {
    pages.push(
      page.imageUrl
        ? { ...page, imageUrl: await uploadImage(client, userId, page.imageUrl, false) }
        : page
    );
  }
  // Nama, handle, dan kota diisi trigger di database, bukan dari browser.
  const insert = (slug: string) => client
    .from("catalog_items")
    .insert({
      slug,
      creator_id: userId,
      kind: item.kind,
      title: item.title,
      tagline: item.tagline,
      description: item.description,
      price_idr: item.priceIdr,
      stock_status: item.stockStatus,
      stock_count: item.stockCount ?? null,
      book_condition: item.condition ?? null,
      template_id: item.templateId ?? null,
      paper_spec: item.paperSpec ?? null,
      edition_note: item.editionNote ?? null,
      allow_free_download: Boolean(item.allowFreeDownload),
      preview_page_limit: item.previewPageLimit,
      page_count: item.pageCount,
      cover_data: {
        coverAccent: item.coverAccent,
        coverPaper: item.coverPaper,
        coverInk: item.coverInk,
        spineThicknessMm: item.spineThicknessMm,
      },
      pages,
      contact: item.contact,
      tags: item.tags,
    })
    .select("*")
    .single();
  let saved = await insert(item.slug);
  // Alamatnya bisa sudah dipakai karya lama yang tidak ikut dimuat di rak.
  if (saved.error?.code === "23505") saved = await insert(`${item.slug}-${crypto.randomUUID().slice(0, 4)}`);
  if (saved.error) throw saved.error;
  return toItem(saved.data);
}

/** Mengembalikan false kalau karyanya turun tapi gambarnya masih tertinggal. */
export async function removeItem(client: SupabaseClient, item: CatalogItem): Promise<boolean> {
  const { error } = await client.from("catalog_items").delete().eq("id", item.id);
  if (error) throw error;
  const marker = `/object/public/${BUCKET}/`;
  const paths = item.pages.flatMap((page) => {
    const at = page.imageUrl?.indexOf(marker) ?? -1;
    return at < 0 ? [] : [page.imageUrl!.slice(at + marker.length)];
  });
  if (paths.length === 0) return true;
  const files = await client.storage.from(BUCKET).remove(paths);
  return !files.error;
}

export async function updateStock(
  client: SupabaseClient,
  id: string,
  stockStatus: CatalogItem["stockStatus"],
  stockCount?: number
): Promise<CatalogItem> {
  const { data, error } = await client
    .from("catalog_items")
    .update({ stock_status: stockStatus, stock_count: stockCount ?? null })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return toItem(data);
}

/** Gambar dulu, baru akunnya: sesudah akun hilang, tidak ada lagi yang berhak menghapus gambarnya. */
export async function deleteAccount(client: SupabaseClient, userId: string) {
  const files = client.storage.from(BUCKET);
  for (;;) {
    const { data, error } = await files.list(userId, { limit: 100 });
    if (error) throw error;
    if (data.length === 0) break;
    const removed = await files.remove(data.map((file) => `${userId}/${file.name}`));
    if (removed.error) throw removed.error;
    if (removed.data.length === 0) throw new Error("Gambarmu belum bisa dihapus dari server.");
  }
  const { error } = await client.rpc("hapus_akun");
  if (error) throw error;
}

export async function saveProject(
  client: SupabaseClient,
  userId: string,
  project: ZineProject
) {
  const withUploads = async (page: ZineProject["posterBack"]) => ({
    ...page,
    elements: await Promise.all(
      page.elements.map(async (el) =>
        el.type === "image"
          ? { ...el, src: await uploadImage(client, userId, el.src) }
          : el
      )
    ),
  });
  const payload: ZineProject = {
    ...project,
    pages: await Promise.all(project.pages.map(withUploads)),
    posterBack: await withUploads(project.posterBack),
  };
  const { error } = await client.from("zine_projects").upsert(
    {
      id: project.id,
      user_id: userId,
      title: project.title,
      template_id: project.templateId,
      payload,
      updated_at: project.updatedAt,
    },
    { onConflict: "user_id,id" }
  );
  if (error) throw error;
}

export async function fetchProjects(
  client: SupabaseClient
): Promise<ZineProject[]> {
  const { data, error } = await client
    .from("zine_projects")
    .select("payload")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data.map((row) => row.payload as ZineProject);
}

export async function removeProject(client: SupabaseClient, id: string) {
  const { error } = await client.from("zine_projects").delete().eq("id", id);
  if (error) throw error;
}

export async function sendReport(
  client: SupabaseClient,
  report: { itemId: string; reason: string; notes?: string }
) {
  const { error } = await client.from("content_reports").insert({
    item_id: report.itemId,
    reason: report.reason,
    notes: report.notes || null,
  });
  if (error) throw error;
}

/* ---- Moderasi. Aturan aksesnya di bagian 4b supabase/schema.sql. ---- */

export async function isModerator(client: SupabaseClient): Promise<boolean> {
  const { data, error } = await client.rpc("is_moderator");
  if (error) throw error;
  return data === true;
}

function toReport(row: Row): ContentReport {
  return {
    id: row.id,
    itemId: row.item_id,
    reason: row.reason,
    notes: row.notes ?? undefined,
    status: row.status,
    handledNote: row.handled_note ?? undefined,
    handledAt: row.handled_at ?? undefined,
    createdAt: row.created_at,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Laporan terbaru beserta karyanya, termasuk yang sudah disembunyikan. */
export async function fetchModeration(client: SupabaseClient) {
  const [reports, log] = await Promise.all([
    client.from("content_reports").select("*").order("created_at", { ascending: false }).limit(300),
    client.from("moderation_log").select("*").order("created_at", { ascending: false }).limit(20),
  ]);
  if (reports.error) throw reports.error;
  if (log.error) throw log.error;
  const ids = [...new Set(reports.data.map((r) => r.item_id as string))].filter((id) => UUID.test(id));
  let items: CatalogItem[] = [];
  if (ids.length > 0) {
    const found = await client.from("catalog_items").select("*").in("id", ids);
    if (found.error) throw found.error;
    items = found.data.map(toItem);
  }
  const actions: ModerationAction[] = log.data.map((row) => ({
    id: row.id,
    itemId: row.item_id ?? undefined,
    reportId: row.report_id ?? undefined,
    action: row.action,
    note: row.note ?? undefined,
    createdAt: row.created_at,
  }));
  return { reports: reports.data.map(toReport), items, actions };
}

export async function hideItem(client: SupabaseClient, itemId: string, reason: string) {
  const { error } = await client.rpc("sembunyikan_karya", { p_item: itemId, p_alasan: reason });
  if (error) throw error;
}

export async function showItem(client: SupabaseClient, itemId: string) {
  const { error } = await client.rpc("tampilkan_karya", { p_item: itemId });
  if (error) throw error;
}

export async function markReport(client: SupabaseClient, reportId: string, status: ReportStatus, note?: string) {
  const { error } = await client.rpc("tandai_laporan", {
    p_laporan: reportId,
    p_status: status,
    p_catatan: note || null,
  });
  if (error) throw error;
}
