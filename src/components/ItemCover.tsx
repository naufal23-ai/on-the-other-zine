"use client";

import { useMemo } from "react";
import { PageCanvas } from "@/components/PageCanvas";
import { catalogPageSource } from "@/lib/render/catalog";
import type { CatalogItem } from "@/types/zine";

export const A_SERIES = 1 / Math.SQRT2;

export function ItemCover({ item, className }: { item: CatalogItem; className?: string }) {
  const cover = item.pages[0];
  const source = useMemo(() => catalogPageSource(cover), [cover]);
  return (
    <PageCanvas
      source={source}
      aspect={A_SERIES}
      label={`Sampul ${item.title}`}
      background={item.coverPaper}
      className={className}
    />
  );
}

/** Zine atau buku berdiri di rak, tebalnya mengikuti punggung aslinya. */
export function StandingBook({ item }: { item: CatalogItem }) {
  return (
    <span
      className="buku"
      style={{ "--tebal": `${Math.min(16, Math.max(3, item.spineThicknessMm))}px` } as React.CSSProperties}
    >
      <span className="sampul block">
        <ItemCover item={item} />
      </span>
    </span>
  );
}
