import type { EditorFontId } from "@/types/zine";

export const EDITOR_FONTS: Record<
  EditorFontId,
  { label: string; cssVar: string; leading: number }
> = {
  potong: { label: "Guntingan", cssVar: "--nf-potong", leading: 0.98 },
  spidol: { label: "Spidol", cssVar: "--nf-spidol", leading: 1.15 },
  mesintik: { label: "Mesin tik", cssVar: "--nf-mesintik", leading: 1.36 },
  buku: { label: "Buku", cssVar: "--nf-buku", leading: 1.38 },
  grotesk: { label: "Grotesk", cssVar: "--nf-grotesk", leading: 1.34 },
};

const families = new Map<string, string>();

/** Nama keluarga font yang dibuat next/font, dibaca dari variabel CSS. */
function familyFromVar(cssVar: string): string {
  const known = families.get(cssVar);
  if (known) return known;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(cssVar)
    .trim();
  if (value) families.set(cssVar, value);
  return value || "sans-serif";
}

export function canvasFont(
  font: EditorFontId,
  weight: "normal" | "bold",
  px: number
): string {
  const numeric = weight === "bold" ? (font === "potong" ? 900 : 700) : 400;
  return `${numeric} ${px}px ${familyFromVar(EDITOR_FONTS[font].cssVar)}`;
}

let ready: Promise<void> | null = null;

/** Canvas tidak menunggu font, jadi semuanya dimuat dulu sebelum menggambar. */
export function ensureFonts(): Promise<void> {
  ready ??= Promise.all(
    (Object.keys(EDITOR_FONTS) as EditorFontId[]).flatMap((font) =>
      (["normal", "bold"] as const).map((weight) =>
        document.fonts.load(canvasFont(font, weight, 20), "Aa0")
      )
    )
  ).then(
    () => undefined,
    () => undefined
  );
  return ready;
}
