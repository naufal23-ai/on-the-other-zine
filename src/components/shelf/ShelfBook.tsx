"use client";

import Link from "next/link";
import { memo } from "react";
import { A_SERIES } from "@/components/ItemCover";
import { CoverThumb } from "@/components/shelf/CoverThumb";
import { formatPrice, stickerPrice } from "@/lib/format";
import { bookSize, isBook } from "@/lib/shelf";
import type { CatalogItem } from "@/types/zine";

/** Warna dan panjang judul, dipakai punggung di rak dan di tangan. */
export function coverStyle(item: CatalogItem): Record<string, string | number> {
  return {
    "--sampul": item.coverPaper,
    "--tinta-sampul": item.coverInk,
    "--aksen": item.coverAccent,
    "--huruf": Math.max(6, item.title.length),
  };
}

export function Spine({ item, className = "" }: { item: CatalogItem; className?: string }) {
  return (
    <span aria-hidden="true" className={`punggung jilid-${bookSize(item).binding} ${className}`}>
      <span className="judul-punggung">{item.title}</span>
      {isBook(item) && (
        <span className="stiker-harga">
          {item.stockStatus === "habis" || item.priceIdr === null ? "Habis" : stickerPrice(item.priceIdr)}
        </span>
      )}
    </span>
  );
}

/** Harga buku preloved, atau kabar bahwa sudah laku. */
export const bookPrice = (item: CatalogItem) =>
  item.stockStatus === "habis" ? "Sudah laku" : formatPrice(item.priceIdr);

interface Props {
  item: CatalogItem;
  /** Menghadap depan; yang lain hanya terlihat punggungnya. */
  open: boolean;
  leaning: boolean;
  /** Sedang dipegang, jadi tempatnya di rak kosong. */
  taken: boolean;
  /** Sisi 3D dan sampulnya baru digambar saat biliknya dekat layar. */
  solid: boolean;
  onReach: (id: string) => void;
  onTake: (item: CatalogItem) => void;
}

export const ShelfBook = memo(function ShelfBook({ item, open, leaning, taken, solid, onReach, onTake }: Props) {
  const cover = item.pages[0];
  const size = bookSize(item);
  const style = {
    ...coverStyle(item),
    "--h": `calc(var(--tb) * ${size.height.toFixed(4)})`,
    "--l": `calc(var(--tb) * ${size.width.toFixed(4)})`,
    "--t": `calc(var(--tb) * ${size.spine.toFixed(4)})`,
  } as React.CSSProperties;

  return (
    <li
      data-zine={item.id}
      data-buka={open || undefined}
      data-sandar={leaning || undefined}
      data-diambil={taken || undefined}
      className="selot"
      style={style}
      onPointerEnter={(e) => e.pointerType === "mouse" && onReach(item.id)}
    >
      <Link
        href={`/karya/${item.slug}`}
        prefetch={false}
        draggable={false}
        aria-label={[item.title, isBook(item) && `buku preloved, ${bookPrice(item)}`, item.creatorName, item.city]
          .filter(Boolean)
          .join(", ")}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && onReach(item.id)}
        onClick={(e) => {
          // Buka di tab baru tetap berjalan seperti tautan biasa.
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          onReach(item.id);
          onTake(item);
        }}
      >
        <span className="badan">
          <Spine item={item} />
          {solid && (
            <>
              <span className="muka-depan">
                <CoverThumb page={cover} aspect={cover.aspect ?? A_SERIES} facing={open} />
              </span>
              <span className="muka-belakang" />
              <span className="muka-atas" />
            </>
          )}
        </span>
      </Link>
    </li>
  );
});
