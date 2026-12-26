"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { normalizeWhatsapp, safeUrl, slugify } from "@/lib/format";
import { GENRES, readTags } from "@/lib/genre";
import { isBook, onShelf } from "@/lib/shelf";
import { useZineStore } from "@/lib/store";
import type {
  BookCondition,
  CatalogItem,
  CatalogItemKind,
  CatalogPage,
  ZineTemplateId,
} from "@/types/zine";

const CONDITIONS: BookCondition[] = ["Seperti Baru", "Bagus (Terawat)", "Ada Jejak Baca"];

interface Props {
  kind: CatalogItemKind;
  /** Dipanggil saat dikirim, supaya halaman baru difoto ketika benar-benar perlu. */
  getPages: () => Promise<CatalogPage[]>;
  pageCount: number;
  initial?: { title?: string; tagline?: string; paperSpec?: string; templateId?: ZineTemplateId };
  onPublished?: () => void;
}

type Errors = Partial<Record<"title" | "price" | "contact" | "pages", string>>;

export function ItemForm({ kind, getPages, pageCount, initial = {}, onPublished }: Props) {
  const id = useId();
  const router = useRouter();
  const { user, setAuthOpen, publish, online } = useZineStore();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState("");

  const paid = kind !== "archive-zine";
  const isZine = kind === "archive-zine" || kind.startsWith("shop-zine");
  const field = (name: string) => `${id}-${name}`;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "").trim();

    const title = get("title");
    const price = Number(get("price").replace(/\D/g, ""));
    const whatsapp = get("whatsapp") ? normalizeWhatsapp(get("whatsapp")) : undefined;
    const instagram = get("instagram").replace(/^@/, "") || undefined;
    const link = get("link");
    const next: Errors = {};
    if (!title) next.title = "Beri judul dulu.";
    if (pageCount === 0) next.pages = "Tambahkan minimal satu halaman atau foto.";
    if (paid) {
      if (!price) next.price = "Isi harganya, minimal Rp1.";
      if (!whatsapp && !instagram && !link) {
        next.contact = "Isi salah satu, supaya pembeli bisa menghubungimu.";
      } else if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 15)) {
        next.contact = "Nomor WhatsApp-nya belum lengkap. Contoh: 0812 3456 7890.";
      } else if (link && !safeUrl(link)) {
        next.contact = "Tautannya tidak valid. Contoh: https://tokopedia.com/namatoko.";
      }
    }
    setErrors(next);
    setFailure("");
    if (Object.keys(next).length > 0) return;
    if (!user) {
      setAuthOpen(true);
      return;
    }

    setBusy(true);
    try {
      const pages = await getPages();
      const cover = pages[0];
      const stock = get("stock") ? Number(get("stock")) : undefined;
      const item: CatalogItem = {
        id: crypto.randomUUID(),
        slug: slugify(title),
        kind,
        title,
        tagline: get("tagline"),
        description: get("description"),
        creatorHandle: user.handle,
        creatorName: user.displayName,
        city: user.city,
        priceIdr: paid ? price : null,
        stockStatus: paid ? "tersedia" : "arsip",
        stockCount: paid && kind !== "shop-zine-pdf" ? stock : undefined,
        condition: kind === "preloved-book" ? (get("condition") as BookCondition) : undefined,
        templateId: initial.templateId,
        paperSpec: get("spec") || undefined,
        allowFreeDownload: !paid && form.get("download") === "on",
        previewPageLimit: !paid
          ? pages.length
          : isZine
            ? Math.min(pages.length, Number(get("preview")) || 3)
            : pages.length,
        pageCount: pages.length,
        coverAccent: cover.accentColor,
        coverPaper: cover.bgColor,
        coverInk: cover.inkColor,
        spineThicknessMm: kind === "preloved-book" ? 14 : 3,
        pages,
        contact: {
          whatsapp,
          instagram,
          externalPayUrl: safeUrl(link) ?? undefined,
        },
        tags: readTags(get("tags"), get("genre")),
        createdAt: new Date().toISOString(),
      };
      const result = await publish(item);
      if (!result.ok) {
        setFailure(result.message);
        return;
      }
      onPublished?.();
      router.push(`/karya/${result.slug}`);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Karyamu belum terpasang. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const issue = (name: keyof Errors) =>
    errors[name] && (
      <p id={field(`${name}-salah`)} role="alert" className="mt-1.5 text-sm font-medium text-merah">
        {errors[name]}
      </p>
    );

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <label htmlFor={field("title")} className="label">
          Judul
        </label>
        <input
          id={field("title")}
          name="title"
          defaultValue={initial.title}
          maxLength={120}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? field("title-salah") : undefined}
          className="isian"
        />
        {issue("title")}
      </div>
      <div>
        <label htmlFor={field("tagline")} className="label">
          Satu kalimat tentang isinya
        </label>
        <input id={field("tagline")} name="tagline" defaultValue={initial.tagline} maxLength={140} className="isian" />
      </div>
      <div>
        <label htmlFor={field("description")} className="label">
          Cerita lengkapnya (boleh kosong)
        </label>
        <textarea id={field("description")} name="description" rows={4} maxLength={2000} className="isian resize-y" />
      </div>

      {paid && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor={field("price")} className="label">
              Harga (Rp)
            </label>
            <input
              id={field("price")}
              name="price"
              inputMode="numeric"
              placeholder="25000"
              aria-invalid={Boolean(errors.price)}
              aria-describedby={errors.price ? field("price-salah") : undefined}
              className="isian"
            />
            {issue("price")}
          </div>
          {kind !== "shop-zine-pdf" && (
            <div>
              <label htmlFor={field("stock")} className="label">
                Stok
              </label>
              <input
                id={field("stock")}
                name="stock"
                type="number"
                min={1}
                defaultValue={kind === "preloved-book" ? 1 : undefined}
                className="isian"
              />
            </div>
          )}
          {kind === "preloved-book" && (
            <div className="col-span-2">
              <label htmlFor={field("condition")} className="label">
                Kondisi buku
              </label>
              <select id={field("condition")} name="condition" defaultValue={CONDITIONS[1]} className="isian">
                {CONDITIONS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          )}
          {isZine && pageCount > 1 && (
            <div className="col-span-2">
              <label htmlFor={field("preview")} className="label">
                Halaman yang boleh diintip
              </label>
              <select id={field("preview")} name="preview" defaultValue={Math.min(3, pageCount)} className="isian">
                {[1, 2, 3, 4, 6, 8]
                  .filter((n) => n < pageCount || n === 1)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n} halaman pertama
                    </option>
                  ))}
              </select>
              <p className="mt-1.5 text-sm text-tinta-2">Halaman lainnya tidak ikut disimpan di situs.</p>
            </div>
          )}
        </div>
      )}

      {onShelf({ kind }) && (
        <div>
          <label htmlFor={field("genre")} className="label">
            Genre
          </label>
          <select
            id={field("genre")}
            name="genre"
            defaultValue=""
            aria-describedby={field("genre-guna")}
            className="isian sm:max-w-80"
          >
            <option value="">Belum yakin</option>
            {GENRES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
          <p id={field("genre-guna")} className="mt-1.5 text-sm text-tinta-2">
            {isBook({ kind })
              ? "Bukumu juga dipajang di rak arsip, disaring menurut genre ini."
              : "Dipakai untuk menyaring zine di rak arsip."}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={field("spec")} className="label">
            {isZine || kind === "poster" ? "Kertas dan ukuran" : "Bahan dan ukuran"}
          </label>
          <input id={field("spec")} name="spec" defaultValue={initial.paperSpec} maxLength={100} className="isian" />
        </div>
        <div>
          <label htmlFor={field("tags")} className="label">
            Tag, pisahkan dengan koma
          </label>
          <input id={field("tags")} name="tags" placeholder="hujan, kota" maxLength={120} className="isian" />
        </div>
      </div>

      {paid ? (
        <fieldset aria-describedby={errors.contact ? field("contact-salah") : undefined}>
          <legend className="label">Pembeli menghubungimu lewat</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={field("whatsapp")} className="mb-1 block text-sm">
                WhatsApp
              </label>
              <input id={field("whatsapp")} name="whatsapp" type="tel" defaultValue={user?.whatsapp} placeholder="0812…" className="isian" />
            </div>
            <div>
              <label htmlFor={field("instagram")} className="mb-1 block text-sm">
                Instagram
              </label>
              <input id={field("instagram")} name="instagram" defaultValue={user?.instagram} placeholder="namaakun" className="isian" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor={field("link")} className="mb-1 block text-sm">
                Tautan toko atau pembayaran
              </label>
              <input id={field("link")} name="link" type="url" defaultValue={user?.storeUrl} placeholder="https://" className="isian" />
            </div>
          </div>
          {issue("contact")}
          <p className="mt-3 text-sm text-tinta-2">
            Kontak ini tampil untuk siapa saja yang membuka halaman barangmu.{" "}
            <Link href="/panduan-aman" className="font-semibold text-tinta underline">
              Cara aman berjualan
            </Link>
          </p>
        </fieldset>
      ) : (
        <label className="flex cursor-pointer gap-3">
          <input type="checkbox" name="download" defaultChecked className="mt-1 size-5 accent-tinta" />
          <span>
            <span className="block font-semibold">Boleh diunduh sebagai PDF</span>
            <span className="block text-sm text-tinta-2">Kalau tidak, zine hanya bisa dibaca di situs.</span>
          </span>
        </label>
      )}

      {issue("pages")}
      {failure && (
        <p role="alert" className="font-medium text-merah">
          {failure}
        </p>
      )}
      <div>
        <button type="submit" disabled={busy} className="tombol tombol-utama min-h-13 w-full text-lg sm:w-auto sm:px-7">
          {busy ? "Memasang…" : paid ? "Gelar di lapak" : "Pasang di rak arsip"}
        </button>
        {!online && (
          <p className="mt-3 text-sm text-tinta-2">
            Server belum terhubung, jadi karyamu baru terlihat di browser ini.
          </p>
        )}
      </div>
    </form>
  );
}
