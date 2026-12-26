"use client";

import { Download, ExternalLink, EyeOff, Flag, Instagram, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Eyelets } from "@/components/home/ShopFloor";
import { ItemCover, A_SERIES } from "@/components/ItemCover";
import { ThingShape } from "@/components/LapakThing";
import { PdfReady, type ReadyPdf } from "@/components/PdfReady";
import { ZineReader } from "@/components/ZineReader";
import { KIND_LABELS, formatDate, formatPrice, instagramLink, safeUrl, stockLabel, whatsappLink } from "@/lib/format";
import { buildPrintPdf, buildReadingPdf, downloadPdf, printFileName, printHint } from "@/lib/print-pdf";
import { catalogPageSource, readablePages } from "@/lib/render/catalog";
import { useZineStore } from "@/lib/store";
import { isFolderTotal } from "@/lib/folder";
import { isPocketTotal } from "@/lib/pocket";
import { ZINE_TEMPLATES, fixedPageCount, hasPosterPage } from "@/lib/templates";
import type { CatalogItem } from "@/types/zine";

const REPORT_REASONS = [
  "Karya orang lain dipasang tanpa izin",
  "Penipuan atau barang tidak dikirim",
  "Kebencian, kekerasan, atau pelecehan",
  "Pornografi atau barang terlarang",
  "Spam",
];

export function ItemDetail({ slug }: { slug: string }) {
  const { allItems, ready, user, isModerator, lookUpItem } = useZineStore();
  const [searched, setSearched] = useState("");
  const found = allItems.find((i) => i.slug === slug);
  const missing = ready && !found;
  useEffect(() => {
    if (missing) void lookUpItem(slug).then(() => setSearched(slug));
  }, [missing, slug, lookUpItem]);
  // Karya yang disembunyikan moderator hanya terlihat oleh pemiliknya dan moderator.
  const item = found?.hiddenAt && !isModerator && user?.handle !== found.creatorHandle ? undefined : found;

  if (!item) {
    return (
      <div className="lebar grid min-h-[60dvh] content-center py-20">
        {ready && (found || searched === slug) ? (
          <>
            <h1 className="judul text-5xl">Karya ini sudah tidak ada di rak.</h1>
            <p className="mt-4 text-tinta-2">Mungkin sudah diturunkan pembuatnya.</p>
            <div className="mt-6 flex gap-3">
              <Link href="/arsip" className="tombol tombol-tinta">
                Lihat rak arsip
              </Link>
              <Link href="/lapak" className="tombol tombol-garis">
                Lihat lapak
              </Link>
            </div>
          </>
        ) : (
          <p role="status">Mencari di rak…</p>
        )}
      </div>
    );
  }
  return <Detail key={item.id} item={item} />;
}

function Detail({ item }: { item: CatalogItem }) {
  const isZine = item.kind === "archive-zine" || item.kind.startsWith("shop-zine");
  const pages = useMemo(() => readablePages(item), [item]);
  const readable = isZine && pages.length > 1;

  return (
    <>
      {item.hiddenAt && <HiddenNotice item={item} />}
      {readable ? (
        <ZineReader
          pages={pages}
          title={item.title}
          templateId={item.pages.length === (item.templateId && fixedPageCount(item.templateId)) ? item.templateId : undefined}
          folderTotal={
            item.templateId === "folder-tabs" && isFolderTotal(item.pages.length) ? item.pages.length : undefined
          }
        />
      ) : (
        <div className="terpal relative py-16">
          <Eyelets />
          <div className="lebar flex flex-wrap items-center justify-center gap-10">
            {(item.pages.length > 1 && item.pages.some((p) => p.imageUrl) ? item.pages : [item.pages[0]]).map(
              (page, i) =>
                i === 0 ? (
                  <div key={page.id} className="barang w-[min(20rem,70vw)] -rotate-1">
                    <ThingShape item={item} />
                  </div>
                ) : (
                  <div key={page.id} className="barang w-44 rotate-2 bg-white p-2">
                    <ItemCover item={{ ...item, pages: [page] }} />
                  </div>
                )
            )}
          </div>
        </div>
      )}

      <div className="lebar grid gap-x-16 gap-y-12 py-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:py-20">
        <div>
          <h1 className="judul text-5xl sm:text-6xl">{item.title}</h1>
          <p className="mt-4 text-lg">
            oleh{" "}
            <Link href={`/kreator/${item.creatorHandle}`} className="font-bold underline">
              {item.creatorName}
            </Link>
            {item.city && `, ${item.city}`}
          </p>
          {item.tagline && <p className="mt-6 max-w-[40rem] text-xl font-medium">{item.tagline}</p>}
          {item.description && (
            <p className="mt-4 max-w-[40rem] text-lg whitespace-pre-line text-tinta-2">{item.description}</p>
          )}
          <Facts item={item} />
        </div>
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <Actions item={item} previewing={isZine && pages.length < item.pageCount} shown={pages.length} />
          <OwnerTools item={item} />
          <Report item={item} />
        </aside>
      </div>
    </>
  );
}

function HiddenNotice({ item }: { item: CatalogItem }) {
  const { isModerator, showItem } = useZineStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div role="note" className="selalu-terang bg-tinta text-kertas-terang">
      <div className="lebar flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
        <EyeOff className="size-6 shrink-0 text-kasir" aria-hidden="true" />
        <p className="min-w-0 flex-1">
          <span className="font-bold">Disembunyikan moderator.</span> Karya ini tidak tampil di rak dan
          lapak{isModerator ? "" : "; hanya kamu yang bisa melihatnya"}. Alasannya: {item.hiddenReason}
        </p>
        {isModerator && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const result = await showItem(item.id);
              setBusy(false);
              if (!result.ok) setError(result.message);
            }}
            className="tombol tombol-kertas"
          >
            Tampilkan lagi
          </button>
        )}
        {error && (
          <p role="alert" className="w-full text-sm font-medium text-kasir">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

function Facts({ item }: { item: CatalogItem }) {
  const rows = [
    ["Jenis", KIND_LABELS[item.kind]],
    [item.kind === "merch" ? "Template" : "Lipatan", item.templateId && ZINE_TEMPLATES[item.templateId].name],
    ["Bahan", item.paperSpec],
    ["Edisi", item.editionNote],
    ["Kondisi", item.condition],
    ["Dipasang", formatDate(item.createdAt)],
    ["Tag", item.tags.join(", ")],
  ].filter((row): row is [string, string] => Boolean(row[1]));
  return (
    <dl className="mt-8 max-w-[40rem]">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[7rem_1fr] gap-4 border-t border-garis py-2.5">
          <dt className="text-tinta-2">{label}</dt>
          <dd className="font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Actions({ item, previewing, shown }: { item: CatalogItem; previewing: boolean; shown: number }) {
  if (item.kind === "archive-zine") return <ArchiveActions item={item} />;

  const link = safeUrl(item.contact.externalPayUrl);
  const soldOut = item.stockStatus === "habis";
  return (
    <div className="meja-kasir selalu-terang p-6 shadow-kertas">
      <p className="font-spidol text-5xl leading-none">{formatPrice(item.priceIdr)}</p>
      <p className="mt-2 font-semibold">{stockLabel(item)}</p>
      {previewing && (
        <p className="mt-3 text-[0.9375rem]">
          Yang bisa diintip {shown} dari {item.pageCount} halaman. Sisanya setelah kamu beli.
        </p>
      )}
      {item.isDemo ? (
        <p className="mt-4 border-t border-garis-tegas pt-4 text-[0.9375rem]">
          Ini barang contoh, jadi tidak ada penjual yang bisa dihubungi. Tombol WhatsApp, Instagram,
          dan tautan toko muncul di sini untuk barang sungguhan.
        </p>
      ) : soldOut ? null : (
        <div className="mt-5 space-y-2.5">
          {item.contact.whatsapp && (
            <a href={whatsappLink(item.contact.whatsapp, item.title)} target="_blank" rel="noopener noreferrer" className="tombol tombol-tinta w-full">
              <MessageCircle className="size-5" /> Beli lewat WhatsApp
            </a>
          )}
          {item.contact.instagram && (
            <a href={instagramLink(item.contact.instagram)} target="_blank" rel="noopener noreferrer" className="tombol tombol-kertas w-full">
              <Instagram className="size-5" /> Kirim DM Instagram
            </a>
          )}
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="tombol tombol-kertas w-full">
              <ExternalLink className="size-5" /> Buka {new URL(link).hostname.replace(/^www\./, "")}
            </a>
          )}
          <p className="pt-1 text-sm">
            Transaksi langsung dengan penjual. Situs ini tidak memegang uangnya.{" "}
            <Link href="/panduan-aman" className="font-semibold underline">
              Cara aman membeli
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}

function ArchiveActions({ item }: { item: CatalogItem }) {
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<ReadyPdf | null>(null);
  const [error, setError] = useState("");
  // Yang punya pola lipat diunduh sebagai lembar siap cetak.
  const fixed = item.templateId ? fixedPageCount(item.templateId) : null;
  const withPoster = item.templateId !== undefined && hasPosterPage(item.templateId);
  const posterLast = withPoster && fixed !== null && item.pages.length === fixed + 1;
  const foldable =
    item.templateId !== undefined &&
    (item.templateId === "saddle-stitch"
      ? item.pages.length % 4 === 0
      : item.templateId === "folder-tabs"
        ? isFolderTotal(item.pages.length)
        : item.templateId === "pocket-comic"
        ? isPocketTotal(item.pages.length)
        : withPoster
        ? posterLast
        : item.pages.length === fixed);

  if (!item.allowFreeDownload) {
    return (
      <div className="bg-kertas-redup p-6">
        <p className="font-bold">Hanya untuk dibaca di sini</p>
        <p className="mt-1 text-tinta-2">Pembuatnya tidak membuka unduhan untuk zine ini.</p>
      </div>
    );
  }

  const download = async () => {
    setBusy(true);
    setError("");
    setReady(null);
    try {
      const sources = item.pages.map(catalogPageSource);
      if (foldable && item.templateId) {
        const template = ZINE_TEMPLATES[item.templateId];
        const job = {
          title: item.title,
          author: item.creatorName,
          templateId: item.templateId,
          paperSize: template.defaultSize,
          paperStock: template.defaultStock,
          colorMode: "full-color" as const,
          withMarks: false,
          withFoldLines: template.needsCut,
          withCard: true,
          withTutorial: true,
          pages: posterLast && fixed !== null ? sources.slice(0, fixed) : sources,
          poster: posterLast && fixed !== null ? sources[fixed] : undefined,
        };
        const fileName = printFileName(job);
        setReady({ url: downloadPdf(await buildPrintPdf(job), fileName), fileName, hint: printHint(job) });
      } else {
        const aspect = item.pages[0].aspect ?? A_SERIES;
        const bytes = await buildReadingPdf(item.title, item.creatorName, sources, { w: 148, h: 148 / aspect });
        const fileName = `${item.slug}.pdf`;
        setReady({ url: downloadPdf(bytes, fileName), fileName });
      }
    } catch (e) {
      console.error(e);
      setError("PDF gagal dibuat. Muat ulang halaman, lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="meja-kasir selalu-terang p-6 shadow-kertas">
      <p className="text-lg font-bold">Gratis, boleh dibawa pulang</p>
      <p className="mt-1">
        {foldable
          ? "PDF-nya sudah tersusun jadi lembar siap cetak, lengkap dengan kartu instruksi."
          : "PDF-nya satu halaman per lembar."}
      </p>
      <button type="button" onClick={download} disabled={busy} className="tombol tombol-tinta mt-5 w-full">
        <Download className="size-5" />
        <span aria-live="polite">{busy ? "Menyusun PDF…" : "Unduh PDF"}</span>
      </button>
      {ready && <PdfReady pdf={ready} />}
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-merah">
          {error}
        </p>
      )}
    </div>
  );
}

function OwnerTools({ item }: { item: CatalogItem }) {
  const { user, unpublish } = useZineStore();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  if (item.isDemo || user?.handle !== item.creatorHandle) return null;
  return (
    <div className="space-y-5 border-t border-garis pt-5">
      {item.kind !== "archive-zine" && <StockTools item={item} />}
      {asking ? (
        <div className="space-y-3">
          <p className="font-semibold">Turunkan karya ini? Tidak bisa dikembalikan.</p>
          <div className="flex gap-2">
            <button
              type="button"
              className="tombol tombol-garis text-merah"
              onClick={async () => {
                const result = await unpublish(item);
                if (result.ok) router.push(`/kreator/${item.creatorHandle}`);
                else setError(result.message);
              }}
            >
              Ya, turunkan
            </button>
            <button type="button" className="tombol tombol-garis" onClick={() => setAsking(false)}>
              Batal
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="tombol tombol-garis" onClick={() => setAsking(true)}>
          Turunkan dari rak
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-merah">
          {error}
        </p>
      )}
    </div>
  );
}

/** Zine PDF tidak punya hitungan stok, jadi hanya tersedia atau tidak. */
function StockTools({ item }: { item: CatalogItem }) {
  const { setStock } = useZineStore();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const soldOut = item.stockStatus === "habis";
  const counted = item.kind !== "shop-zine-pdf";

  const save = async (left?: number) => {
    setBusy(true);
    setMessage(null);
    const result = await setStock(item, left);
    setBusy(false);
    setMessage(result.ok ? { text: left === 0 ? "Ditandai habis." : "Stok tersimpan." } : { text: result.message, bad: true });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const typed = String(new FormData(e.currentTarget).get("sisa") ?? "").trim();
        void save(typed === "" ? undefined : Math.max(0, Math.floor(Number(typed))));
      }}
      className="space-y-3"
    >
      <p className="font-semibold">{soldOut ? "Barang ini ditandai habis" : "Stok barangmu"}</p>
      {counted && (
        <div>
          <label htmlFor="sisa-stok" className="mb-1 block text-sm">
            Sisa barang (kosongkan kalau tidak dihitung)
          </label>
          <input
            key={`${item.stockStatus}-${item.stockCount}`}
            id="sisa-stok"
            name="sisa"
            type="number"
            inputMode="numeric"
            min={0}
            max={100000}
            defaultValue={item.stockCount}
            className="isian max-w-32"
          />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {(counted || soldOut) && (
          <button type="submit" disabled={busy} className="tombol tombol-tinta">
            {soldOut ? "Tersedia lagi" : "Simpan stok"}
          </button>
        )}
        {!soldOut && (
          <button type="button" disabled={busy} onClick={() => save(0)} className="tombol tombol-garis">
            Tandai habis
          </button>
        )}
      </div>
      <p role="status" className={`text-sm font-medium ${message?.bad ? "text-merah" : ""}`}>
        {message?.text}
      </p>
    </form>
  );
}

function Report({ item }: { item: CatalogItem }) {
  const { report, online, user } = useZineStore();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  if (item.isDemo || user?.handle === item.creatorHandle) return null;
  if (state === "sent") {
    return (
      <p role="status" className="text-sm">
        {online
          ? "Laporanmu sudah dikirim. Terima kasih."
          : "Laporanmu tersimpan di browser ini. Server belum terhubung, jadi belum ada yang menerimanya."}
      </p>
    );
  }
  return (
    <details className="border-t border-garis pt-4">
      <summary className="flex min-h-11 w-max items-center gap-2 text-sm font-semibold">
        <Flag className="size-4" /> Laporkan karya ini
      </summary>
      <form
        className="mt-3 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          setState("sending");
          setError("");
          const result = await report({
            itemId: item.id,
            reason: String(form.get("alasan")),
            notes: String(form.get("catatan") ?? "").trim(),
          });
          setState(result.ok ? "sent" : "idle");
          if (!result.ok) setError(result.message);
        }}
      >
        <fieldset className="space-y-2">
          <legend className="label">Kenapa?</legend>
          {REPORT_REASONS.map((reason, i) => (
            <label key={reason} className="flex cursor-pointer gap-2.5 text-sm">
              <input type="radio" name="alasan" value={reason} defaultChecked={i === 0} className="mt-0.5 size-4 accent-tinta" />
              {reason}
            </label>
          ))}
        </fieldset>
        <div>
          <label htmlFor="catatan-laporan" className="label">
            Keterangan (boleh kosong)
          </label>
          <textarea id="catatan-laporan" name="catatan" rows={3} maxLength={1000} className="isian" />
        </div>
        <button type="submit" disabled={state === "sending"} className="tombol tombol-tinta">
          {state === "sending" ? "Mengirim…" : "Kirim laporan"}
        </button>
        {error && (
          <p role="alert" className="text-sm font-medium text-merah">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}
