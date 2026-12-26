import type { CatalogItem, ZineTemplateId } from "@/types/zine";

/** Susunan rak arsip: ukuran buku, pembagian bilik, dan pengelompokannya. */

export type Arrangement = "kota" | "pembuat" | "warna" | "bulan";

export const ARRANGEMENTS: Array<{ id: Arrangement; label: string }> = [
  { id: "kota", label: "Kota" },
  { id: "pembuat", label: "Pembuat" },
  { id: "warna", label: "Warna" },
  { id: "bulan", label: "Bulan" },
];

/** Buku preloved ikut dipajang di rak arsip; membelinya tetap lewat lapak. */
export const isBook = (item: Pick<CatalogItem, "kind">) => item.kind === "preloved-book";

export const onShelf = (item: Pick<CatalogItem, "kind">) => item.kind === "archive-zine" || isBook(item);

export type Binding = "staples" | "lipat" | "lakban" | "lem";

export interface BookSize {
  /** Semua ukuran relatif terhadap tinggi buku terbesar di rak. */
  height: number;
  width: number;
  spine: number;
  binding: Binding;
}

const A_SERIES = 1 / Math.SQRT2;
const WIDEST = 0.72;

/** Templat yang tidak disebut memakai tinggi umum. */
const HEIGHTS: Partial<Record<ZineTemplateId, number>> = {
  "mini-8": 0.82,
  "poster-fold": 0.9,
  "saddle-stitch": 1,
  "pocket-comic": 0.92,
};
const COMMON_HEIGHT = 0.95;

export function bookSize(item: CatalogItem): BookSize {
  const aspect = item.pages[0]?.aspect ?? A_SERIES;
  // Halaman mendatar tetap muat di bilik: lebarnya dibatasi, tingginya ikut turun.
  const usual = (item.templateId && HEIGHTS[item.templateId]) ?? COMMON_HEIGHT;
  const height = Math.min(usual, WIDEST / aspect);
  return {
    height,
    width: height * aspect,
    // Zine asli tipis; punggungnya dilebihkan sedikit supaya judulnya terbaca.
    spine: Math.min(0.22, 0.1 + Math.max(1, item.spineThicknessMm) * 0.01),
    binding: isBook(item)
      ? "lem"
      : item.templateId === "saddle-stitch"
        ? "staples"
        : ["folder-tabs", "tunnel-book", "desk-calendar", "ring-calendar", "diorama-calendar", "pocket-comic"].includes(item.templateId ?? "")
          ? "lem"
          : item.templateId
            ? "lipat"
            : "lakban",
  };
}

const COLOR_ORDER = [
  "Merah",
  "Merah muda",
  "Jingga",
  "Kuning",
  "Hijau",
  "Biru",
  "Ungu",
  "Putih",
  "Hitam",
];

/** Nama warna sampul, seperti orang menyebutnya di toko. */
export function colorName(hex: string): string {
  const full = hex.replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3");
  const value = /^#[0-9a-f]{6}/i.test(full) ? parseInt(full.slice(1, 7), 16) : 0xffffff;
  const [r, g, b] = [value >> 16, (value >> 8) & 255, value & 255].map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  const chroma = max - min;
  if (light < 0.14) return "Hitam";
  if (chroma < 0.1) return light < 0.4 ? "Hitam" : "Putih";
  const hue =
    60 *
    (max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4);
  if (hue >= 300 && hue < 348) return "Merah muda";
  if (hue < 22 || hue >= 348) return light > 0.72 ? "Merah muda" : "Merah";
  if (hue < 42) return "Jingga";
  if (hue < 70) return "Kuning";
  if (hue < 168) return "Hijau";
  if (hue < 255) return "Biru";
  return "Ungu";
}

const monthName = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

function groupOf(item: CatalogItem, arrangement: Arrangement): { sort: string; name: string } {
  switch (arrangement) {
    case "kota": {
      const city = item.city.trim();
      return city ? { sort: city.toLowerCase(), name: city } : { sort: "\uffff", name: "Tanpa kota" };
    }
    case "pembuat":
      return { sort: item.creatorName.toLowerCase(), name: item.creatorName };
    case "warna": {
      const name = colorName(item.coverPaper);
      return { sort: String(COLOR_ORDER.indexOf(name)), name };
    }
    case "bulan": {
      const month = item.createdAt.slice(0, 7);
      // Bulan terbaru di depan.
      const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
      return { sort: String(999999 - index), name: monthName.format(new Date(`${month}-01T00:00:00Z`)) };
    }
  }
}

export interface Bay {
  key: string;
  group: string;
  /** Bilik kedua dan seterusnya dari kelompok yang sama. */
  continued: boolean;
  zines: CatalogItem[];
  /** Masih ada ruang, jadi zine terakhir bersandar ke sebelahnya. */
  leaning: boolean;
}

/** Lebar isi bilik relatif terhadap tinggi buku terbesar. */
const BAY_ROOM = 1.2;
const LEAN_ROOM = 0.09;
export const BAY_LIMIT = 4;

/** Satu zine menghadap depan, sisanya tampak punggungnya. */
export function bayWidth(zines: CatalogItem[]): number {
  const sizes = zines.map(bookSize);
  const spines = sizes.reduce((sum, s) => sum + s.spine, 0);
  const widest = Math.max(0, ...sizes.map((s) => s.width * 0.95 - s.spine * 0.69));
  return spines + widest;
}

const hasSlack = (zines: CatalogItem[]) =>
  zines.length > 1 && bayWidth(zines) + LEAN_ROOM <= BAY_ROOM;

/** Mengisi bilik satu per satu sampai penuh, urutannya tetap. */
function pack(items: CatalogItem[]): CatalogItem[][] {
  const bays: CatalogItem[][] = [];
  for (const item of items) {
    const last = bays.at(-1);
    if (last && last.length < BAY_LIMIT && bayWidth([...last, item]) <= BAY_ROOM) last.push(item);
    else bays.push([item]);
  }
  return bays;
}

export function arrangeShelf(items: CatalogItem[], arrangement: Arrangement): Bay[] {
  const groups = new Map<string, { sort: string; items: CatalogItem[] }>();
  for (const item of items) {
    const { sort, name } = groupOf(item, arrangement);
    const group = groups.get(name) ?? { sort, items: [] };
    group.items.push(item);
    groups.set(name, group);
  }
  const ordered = [...groups].sort(
    ([a, x], [b, y]) => x.sort.localeCompare(y.sort, "id", { numeric: true }) || a.localeCompare(b, "id")
  );

  const shelves = ordered.map(([group, { items: members }]) => ({
    group,
    zines: [...members].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  }));

  if (arrangement === "warna") {
    // Warna disusun menyambung seperti pelangi, tidak berganti bilik di tiap warna.
    return pack(shelves.flatMap((s) => s.zines)).map((zines, i) => {
      const colors = [...new Set(zines.map((z) => colorName(z.coverPaper)))];
      const [first] = colors;
      const last = colors.at(-1)?.toLowerCase();
      return {
        key: `warna:${i}`,
        group: colors.length === 1 ? first : `${first} ${colors.length === 2 ? "dan" : "sampai"} ${last}`,
        continued: false,
        zines,
        leaning: hasSlack(zines),
      };
    });
  }

  return shelves.flatMap(({ group, zines: all }) =>
    pack(all).map((zines, i) => ({
      key: `${arrangement}:${group}:${i}`,
      group,
      continued: i > 0,
      zines,
      leaning: hasSlack(zines),
    }))
  );
}

/** Berapa bilik kosong yang melengkapi baris terakhir, minimal `minRows` baris. */
export function emptyBays(filled: number, columns: number, minRows: number): number {
  const rows = Math.max(minRows, Math.ceil(filled / columns));
  return rows * columns - filled;
}
