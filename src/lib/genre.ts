import type { CatalogItem } from "@/types/zine";

/**
 * Genre dibaca dari tag, jadi karya lama ikut tersaring tanpa mengubah data.
 * `words` adalah sebutan lain yang biasa ditulis orang di kolom tag.
 */
export const GENRES = [
  { id: "puisi", label: "Puisi", words: ["sajak"] },
  { id: "cerita", label: "Cerita", words: ["cerpen", "novel", "fiksi", "prosa", "dongeng"] },
  { id: "komik", label: "Komik", words: ["manga", "kartun"] },
  { id: "ilustrasi", label: "Ilustrasi", words: ["gambar", "sketsa", "seni"] },
  { id: "foto", label: "Foto", words: ["fotografi", "analog"] },
  { id: "esai", label: "Esai", words: ["catatan", "opini", "jurnal", "memoar", "perzine"] },
  { id: "reportase", label: "Reportase", words: ["wawancara", "liputan", "jurnalisme", "sejarah"] },
  { id: "sosial", label: "Sosial", words: ["politik", "aktivisme", "feminisme", "lingkungan"] },
  { id: "kuliner", label: "Kuliner", words: ["resep", "makanan", "masakan", "jajanan"] },
  { id: "musik", label: "Musik", words: ["lagu", "band", "gigs", "skena"] },
  { id: "desain", label: "Desain", words: ["tipografi", "arsitektur"] },
  { id: "panduan", label: "Panduan", words: ["tutorial", "diy"] },
  { id: "humor", label: "Humor", words: ["satir", "parodi"] },
] as const;

/** Untuk karya yang tagnya belum menyebut genre apa pun. */
export const OTHER = { id: "lainnya", label: "Lainnya" } as const;

export type GenreId = (typeof GENRES)[number]["id"] | typeof OTHER.id;

export const SHELF_GENRES: ReadonlyArray<{ id: GenreId; label: string }> = [...GENRES, OTHER];

const byWord = new Map<string, GenreId>(
  GENRES.flatMap(({ id, words }) => [id, ...words].map((word): [string, GenreId] => [word, id]))
);

export const isGenre = (value: string | null): value is GenreId =>
  SHELF_GENRES.some((g) => g.id === value);

/** Satu karya boleh punya beberapa genre, dan selalu punya minimal satu. */
export function genresOf(item: Pick<CatalogItem, "tags">): GenreId[] {
  const found = new Set<GenreId>();
  for (const tag of item.tags) {
    // Dicocokkan per kata utuh: "foto analog" kena, "bandung" bukan "band".
    for (const word of tag.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
      const genre = byWord.get(word);
      if (genre) found.add(genre);
    }
  }
  return found.size ? [...found] : [OTHER.id];
}

export function countGenres(items: Array<Pick<CatalogItem, "tags">>): Map<GenreId, number> {
  const counts = new Map<GenreId, number>();
  for (const item of items) {
    for (const genre of genresOf(item)) counts.set(genre, (counts.get(genre) ?? 0) + 1);
  }
  return counts;
}

export const TAG_LIMIT = 6;

/** Isian tag dari formulir; genre pilihannya disimpan sebagai tag pertama. */
export function readTags(input: string, genre = ""): string[] {
  const tags = [genre, ...input.split(",")].map((t) => t.trim().toLowerCase()).filter(Boolean);
  return [...new Set(tags)].slice(0, TAG_LIMIT);
}
