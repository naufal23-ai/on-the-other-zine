import type { CatalogItem, CatalogItemKind } from "@/types/zine";

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatPrice(amount: number | null): string {
  return amount === null ? "Gratis" : rupiah.format(amount).replace(/\s/g, "");
}

const brief = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });

/** Harga untuk stiker kecil di punggung buku: 68 rb, 1,2 jt. */
export const stickerPrice = (amount: number) => brief.format(amount);

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

export const KIND_LABELS: Record<CatalogItemKind, string> = {
  "archive-zine": "Arsip zine",
  "shop-zine-print": "Zine cetak",
  "shop-zine-pdf": "Zine PDF",
  poster: "Poster",
  "preloved-book": "Buku preloved",
  merch: "Merch",
};

export function stockLabel(item: CatalogItem): string {
  if (item.stockStatus === "habis") return "Habis";
  if (item.stockStatus === "arsip") return "Baca gratis";
  if (item.stockCount === undefined) return "Tersedia";
  return item.stockCount === 1 ? "Tinggal satu" : `Sisa ${item.stockCount}`;
}

/** 0812..., +62 812..., dan 62812... menjadi 62812... */
export function normalizeWhatsapp(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export function whatsappLink(phone: string, title: string): string {
  const text = encodeURIComponent(
    `Halo, saya lihat "${title}" di On The Other Zine. Masih ada?`
  );
  return `https://wa.me/${normalizeWhatsapp(phone)}?text=${text}`;
}

export function instagramLink(handle: string): string {
  return `https://instagram.com/${encodeURIComponent(handle.replace(/^@/, "").trim())}`;
}

/** Tautan dari pengguna hanya boleh http(s). */
export function safeUrl(input: string | undefined): string | null {
  if (!input) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export const HANDLE_MAX = 40;

/** Handle dipakai di alamat /kreator/<handle>: huruf kecil, angka, dan tanda hubung. */
export function cleanHandle(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .slice(0, HANDLE_MAX);
}

/** Null bila handle boleh dipakai, atau kalimat yang menjelaskan masalahnya. */
export function handleProblem(handle: string, taken: Iterable<string> = []): string | null {
  if (handle.length < 2) return "Handle minimal 2 karakter.";
  if (handle.length > HANDLE_MAX) return `Handle maksimal ${HANDLE_MAX} karakter.`;
  if (!/^[a-z0-9-]+$/.test(handle)) return "Pakai huruf kecil, angka, dan tanda hubung saja.";
  if (handle.startsWith("-") || handle.endsWith("-")) return "Handle tidak boleh diawali atau diakhiri tanda hubung.";
  for (const other of taken) if (other === handle) return "Handle ini sudah dipakai kreator lain.";
  return null;
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || `karya-${crypto.randomUUID().slice(0, 6)}`
  );
}
