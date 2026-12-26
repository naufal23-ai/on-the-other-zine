import { Search } from "lucide-react";
import { genresOf } from "@/lib/genre";
import type { CatalogItem } from "@/types/zine";

export function matchesQuery(item: CatalogItem, query: string): boolean {
  if (!query) return true;
  const haystack = [item.title, item.tagline, item.creatorName, item.city, ...item.tags, ...genresOf(item)]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

export function SearchBox({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-tinta-2" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="isian min-h-12 pl-11"
      />
    </div>
  );
}
