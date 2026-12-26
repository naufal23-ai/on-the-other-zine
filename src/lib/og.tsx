import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CatalogItem } from "@/types/zine";

/** Bahan bersama untuk gambar bagikan (opengraph-image). Selalu suasana siang: alas potong hijau. */

export const OG_SIZE = { width: 1200, height: 630 };

const C = {
  alas: "#0d5546",
  kertas: "#fffdf7",
  tinta: "#161513",
  kasir: "#ffcf24",
  riso: "#ff4f9a",
  terpal: "#1b4bb8",
};

type FontSpec = { name: string; data: ArrayBuffer; weight: 400 | 700 | 900; style: "normal" };

const fontCache = new Map<string, Promise<ArrayBuffer | null>>();

/** Huruf diambil dari Google Fonts dalam format TTF; gagal berarti memakai huruf bawaan. */
function googleFont(family: string, weight: number): Promise<ArrayBuffer | null> {
  const key = `${family}:${weight}`;
  if (!fontCache.has(key)) {
    fontCache.set(
      key,
      (async () => {
        try {
          const css = await fetch(
            `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}`,
            { next: { revalidate: 60 * 60 * 24 * 30 } }
          ).then((r) => (r.ok ? r.text() : ""));
          const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
          if (!url) return null;
          const res = await fetch(url);
          return res.ok ? await res.arrayBuffer() : null;
        } catch {
          return null;
        }
      })()
    );
  }
  return fontCache.get(key)!;
}

export async function ogFonts(): Promise<FontSpec[]> {
  const [cut, body, bold] = await Promise.all([
    googleFont("Londrina Solid", 900),
    googleFont("Schibsted Grotesk", 400),
    googleFont("Schibsted Grotesk", 700),
  ]);
  const fonts: FontSpec[] = [];
  if (cut) fonts.push({ name: "Londrina Solid", data: cut, weight: 900, style: "normal" });
  if (body) fonts.push({ name: "Schibsted Grotesk", data: body, weight: 400, style: "normal" });
  if (bold) fonts.push({ name: "Schibsted Grotesk", data: bold, weight: 700, style: "normal" });
  return fonts;
}

const artCache = new Map<string, Promise<string | null>>();

/** Ilustrasi contoh di /public/art dibaca langsung dari disk. */
function localArt(path: string): Promise<string | null> {
  if (!artCache.has(path)) {
    artCache.set(
      path,
      readFile(join(process.cwd(), "public", path.replace(/^\/+/, "")))
        .then((buf) => `data:image/svg+xml;base64,${buf.toString("base64")}`)
        .catch(() => null)
    );
  }
  return artCache.get(path)!;
}

/** Sumber gambar sampul: unggahan pengguna (URL publik) atau ilustrasi contoh. */
export async function coverImage(item: CatalogItem): Promise<string | null> {
  const page = item.pages[0];
  if (!page) return null;
  if (page.imageUrl && /^https?:\/\//.test(page.imageUrl)) return page.imageUrl;
  if (page.art) return localArt(page.art);
  return null;
}

/** Alas potong: hijau dengan garis milimeter. */
export function Mat({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        backgroundColor: C.alas,
        backgroundImage:
          "linear-gradient(rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(rgba(255,255,255,0.075) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.075) 1px, transparent 1px)",
        backgroundSize: "100px 100px, 100px 100px, 20px 20px, 20px 20px",
        fontFamily: "Schibsted Grotesk",
        color: C.kertas,
      }}
    >
      {children}
    </div>
  );
}

export function Wordmark() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "Londrina Solid", fontSize: 34, color: C.kertas }}>
      <svg width="40" height="40" viewBox="0 0 32 32">
        <path d="M3 7l13 4v18L3 24z" fill={C.riso} />
        <path d="M29 7l-13 4v18l13-5z" fill={C.kasir} />
        <path d="M3 7l13-4 13 4-13 4z" fill={C.terpal} />
      </svg>
      On The Other Zine
    </div>
  );
}

/** Sampul zine sebagai selembar kertas di atas alas. Ilustrasi contoh sudah satu halaman penuh. */
export function Cover({
  item,
  src,
  width,
  turn = -3,
}: {
  item: CatalogItem;
  src: string | null;
  width: number;
  turn?: number;
}) {
  const page = item.pages[0];
  const height = Math.round(width * Math.SQRT2);
  const uploaded = Boolean(page?.imageUrl);
  return (
    <div
      style={{
        width,
        height,
        display: "flex",
        position: "relative",
        transform: `rotate(${turn}deg)`,
        backgroundColor: page?.bgColor ?? item.coverPaper,
        color: page?.inkColor ?? item.coverInk,
        boxShadow: "0 3px 4px rgba(0,0,0,0.25), 0 28px 40px -12px rgba(0,0,0,0.55)",
        overflow: "hidden",
      }}
    >
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} width={width} height={height} style={{ position: "absolute", left: 0, top: 0, objectFit: "cover" }} alt="" />
      )}
      {!uploaded && (
        <div
          style={{
            display: "flex",
            position: "absolute",
            left: 0,
            top: 0,
            width,
            padding: Math.round(width * 0.08),
            fontFamily: "Londrina Solid",
            fontSize: Math.round(width * 0.13),
            lineHeight: 0.95,
          }}
        >
          {page?.heading ?? item.title}
        </div>
      )}
    </div>
  );
}

export function Tag({ children, tone = "kasir" }: { children: React.ReactNode; tone?: "kasir" | "kertas" }) {
  return (
    <div
      style={{
        display: "flex",
        padding: "8px 16px",
        borderRadius: 3,
        backgroundColor: tone === "kasir" ? C.kasir : C.kertas,
        color: C.tinta,
        fontSize: 26,
        fontWeight: 700,
      }}
    >
      {children}
    </div>
  );
}

/** Judul dipotong supaya muat tiga baris. */
export function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export const OG_COLORS = C;
