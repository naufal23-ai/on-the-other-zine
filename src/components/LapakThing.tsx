"use client";

import Link from "next/link";
import { ItemCover, StandingBook } from "@/components/ItemCover";
import { formatPrice } from "@/lib/format";
import type { CatalogItem } from "@/types/zine";

/** Bentuk barang di atas terpal mengikuti jenisnya. */
export function ThingShape({ item }: { item: CatalogItem }) {
  const page = item.pages[0];
  if (item.kind === "merch" && page?.art) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={page.art} alt={item.title} className="block w-full" style={{ aspectRatio: "300/424" }} />
    );
  }
  if (item.kind === "merch") {
    return (
      <span className="block bg-white p-2.5 pb-9">
        <ItemCover item={item} />
      </span>
    );
  }
  if (item.kind === "poster") return <ItemCover item={item} />;
  return <StandingBook item={item} />;
}

export function PriceTag({ item, className = "" }: { item: CatalogItem; className?: string }) {
  return (
    <span
      className={`selalu-terang inline-flex items-center gap-2 bg-kertas-terang py-1 pr-3 pl-2 font-spidol text-2xl leading-none text-tinta shadow-kertas ${className}`}
      style={{ clipPath: "polygon(0.7rem 0, 100% 0, 100% 100%, 0.7rem 100%, 0 70%, 0 30%)" }}
    >
      <span aria-hidden="true" className="ml-1 size-2 rounded-full bg-terpal-gelap" />
      {item.stockStatus === "habis" ? "Habis" : formatPrice(item.priceIdr)}
    </span>
  );
}

export function LapakThing({
  item,
  tilt,
  className = "",
}: {
  item: CatalogItem;
  tilt: number;
  className?: string;
}) {
  return (
    <Link
      href={`/karya/${item.slug}`}
      className={`group block text-white ${className}`}
    >
      <span className="barang relative block" style={{ rotate: `${tilt}deg` }}>
        <ThingShape item={item} />
        <PriceTag item={item} className="absolute -right-2 -bottom-3 rotate-3" />
      </span>
      <span className="mt-7 block leading-tight font-semibold group-hover:underline">
        {item.title}
      </span>
      <span className="block text-sm text-white/85">{item.city}</span>
    </Link>
  );
}
