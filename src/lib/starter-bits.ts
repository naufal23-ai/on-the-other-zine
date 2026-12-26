import type {
  CanvasElement,
  EditorFontId,
  ImageCanvasElement,
  StickerKind,
  TextCanvasElement,
  ZinePage,
} from "@/types/zine";

/** Warna dan penyusun elemen untuk isi contoh. */
export const PAPER = "#f6f1e4";
export const INK = "#161513";
export const PINK = "#ff4f9a";
export const BLUE = "#1d4fb8";
export const YELLOW = "#ffd02e";
export const GREEN = "#0f6b52";
export const RED = "#d93a22";

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export type Bits = Array<(z: number) => CanvasElement>;

export const text =
  (
    content: string,
    [x, y, width]: [number, number, number],
    font: EditorFontId,
    fontSize: number,
    color: string,
    extra: Partial<TextCanvasElement> = {}
  ) =>
  (zIndex: number): CanvasElement => ({
    id: newId("teks"),
    type: "text",
    text: content,
    x,
    y,
    width,
    height: 10,
    rotation: 0,
    zIndex,
    font,
    fontSize,
    color,
    align: "left",
    weight: font === "potong" ? "bold" : "normal",
    ...extra,
  });

export const sticker =
  (
    kind: StickerKind,
    [x, y, width, height]: [number, number, number, number],
    color: string,
    label = "",
    rotation = 0
  ) =>
  (zIndex: number): CanvasElement => ({
    id: newId("stiker"),
    type: "sticker",
    sticker: kind,
    x,
    y,
    width,
    height,
    rotation,
    zIndex,
    color,
    label,
  });

export const image =
  (
    src: string,
    alt: string,
    [x, y, width, height]: [number, number, number, number],
    extra: Partial<ImageCanvasElement> = {}
  ) =>
  (zIndex: number): CanvasElement => ({
    id: newId("gambar"),
    type: "image",
    src,
    alt,
    x,
    y,
    width,
    height,
    rotation: 0,
    zIndex,
    filter: "none",
    opacity: 1,
    ...extra,
  });

export const sheet = (backgroundColor: string, bits: Bits = []): Omit<ZinePage, "id" | "label"> => ({
  backgroundColor,
  elements: bits.map((bit, i) => bit(i + 1)),
});

export type Draft = {
  title: string;
  subtitle: string;
  pages: Array<Omit<ZinePage, "id" | "label">>;
  poster?: Omit<ZinePage, "id" | "label">;
};
