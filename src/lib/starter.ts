import type {
  CanvasElement,
  EditorFontId,
  ImageCanvasElement,
  StickerKind,
  TextCanvasElement,
  ZinePage,
  ZineProject,
  ZineTemplateId,
} from "@/types/zine";
import { ZINE_TEMPLATES, pageLabel } from "@/lib/templates";

const PAPER = "#f6f1e4";
const INK = "#161513";
const PINK = "#ff4f9a";
const BLUE = "#1d4fb8";
const YELLOW = "#ffd02e";
const GREEN = "#0f6b52";
const RED = "#d93a22";

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

type Bits = Array<(z: number) => CanvasElement>;

const text =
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

const sticker =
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

const image =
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

const sheet = (backgroundColor: string, bits: Bits = []): Omit<ZinePage, "id" | "label"> => ({
  backgroundColor,
  elements: bits.map((bit, i) => bit(i + 1)),
});

type Draft = {
  title: string;
  subtitle: string;
  pages: Array<Omit<ZinePage, "id" | "label">>;
  poster?: Omit<ZinePage, "id" | "label">;
};

/** Zine tentang cara melipat zine ini. Isinya sekaligus petunjuk. */
function miniDraft(): Draft {
  return {
    title: "Satu Lembar Cukup",
    subtitle: "Panduan bikin zine",
    pages: [
      sheet(PINK, [
        text("SATU LEMBAR CUKUP", [8, 6, 84], "potong", 66, INK),
        image("/art/lipat.svg", "Kertas yang sedang dilipat", [2, 48, 96, 50]),
        sticker("star-burst", [66, 40, 28, 20], YELLOW, "8 HAL", 10),
      ]),
      sheet(YELLOW, [
        text("ZINE ITU APA?", [8, 7, 84], "potong", 44, INK),
        text(
          "Buku kecil yang kamu buat, kamu cetak, dan kamu bagikan sendiri. Tidak ada redaktur. Tidak ada syarat.",
          [8, 40, 82],
          "buku",
          19,
          INK
        ),
      ]),
      sheet(PAPER, [
        text("YANG PERLU DISIAPKAN", [8, 7, 84], "potong", 34, BLUE),
        text(
          "1 lembar A4\n1 gunting\n1 fotokopian\n1 hal yang ingin kamu omongkan",
          [8, 36, 84],
          "mesintik",
          19,
          INK
        ),
        sticker("coffee-ring", [56, 70, 38, 27], "#8a5a34"),
      ]),
      sheet(BLUE, [
        text("LIPAT", [8, 6, 84], "potong", 84, PAPER),
        image("/art/lipat.svg", "Arah lipatan", [6, 30, 88, 62]),
      ]),
      sheet(GREEN, [
        text("GUNTING", [8, 6, 84], "potong", 72, YELLOW),
        image("/art/gunting.svg", "Gunting di garis tengah", [0, 28, 100, 50]),
        text("Cuma garis tengahnya. Jangan sampai ke tepi.", [8, 77, 84], "buku", 17, PAPER),
      ]),
      sheet(RED, [
        text("SALAH CETAK ITU GAYA", [8, 7, 84], "potong", 54, PAPER),
        text("Miring sedikit, tinta kurang, staples meleset. Biarkan.", [8, 66, 82], "mesintik", 18, PAPER),
      ]),
      sheet(PAPER, [
        text("BAGIKAN", [8, 7, 84], "potong", 60, RED),
        text(
          "Titip di warung.\nSelipkan di buku perpustakaan.\nTukar dengan zine orang.\nTaruh di rak arsip.",
          [8, 32, 84],
          "buku",
          18,
          INK
        ),
        sticker("indie-stamp", [44, 78, 48, 15], BLUE, "CETAK SENDIRI", -7),
      ]),
      sheet(INK, [
        text("SEKARANG GILIRANMU", [8, 28, 84], "potong", 56, YELLOW),
        text("Hapus semua isinya, ganti dengan punyamu.", [8, 72, 80], "mesintik", 16, PAPER),
      ]),
    ],
  };
}

function bookletDraft(): Draft {
  return {
    title: "Kucing yang Kutemui",
    subtitle: "Jurnal pengamatan",
    pages: [
      sheet(PAPER, [
        image("/art/kucing.svg", "Kucing hitam", [0, 0, 100, 100]),
        text("KUCING YANG KUTEMUI", [7, 5, 86], "potong", 52, INK),
      ]),
      sheet(BLUE, [
        text("MINGGU PERTAMA", [8, 7, 84], "potong", 46, YELLOW),
        text("Mulai mencatat karena bosan menunggu bus. Aturannya: hanya kucing yang menatap balik.", [8, 40, 80], "buku", 18, PAPER),
      ]),
      sheet(YELLOW, [
        text("NO. 1", [8, 7, 60], "potong", 70, INK),
        text("Depan apotek.\nTidak mau dipanggil.\nMenerima tatapan, menolak elusan.", [8, 40, 84], "mesintik", 17, INK),
        sticker("edisi-terbatas", [62, 74, 30, 21], RED, "GALAK", 12),
      ]),
      sheet(PINK, [
        text("TEMPEL FOTOMU DI SINI", [8, 7, 84], "potong", 42, INK),
        image("/art/kucing.svg", "Contoh foto dengan raster titik", [14, 36, 72, 52], {
          filter: "halftone",
          rotation: -4,
          withTape: true,
        }),
      ]),
      sheet(PAPER, [
        text("NO. 7", [8, 7, 60], "potong", 70, RED),
        text("Tidur di atas motor orang. Pemiliknya menunggu sampai dia bangun. Kami menunggu bersama, dua puluh menit, tanpa bicara.", [8, 38, 84], "buku", 17.5, INK),
      ]),
      sheet(GREEN, [
        text("yang paling lama menatap ternyata yang paling lapar", [10, 26, 78], "spidol", 34, PAPER),
      ]),
      sheet(PAPER, [
        text("KOLOFON", [8, 7, 84], "potong", 46, BLUE),
        text("Ditulis di halte.\nDilipat di meja makan.\nDistaples dua kali.", [8, 32, 84], "mesintik", 17, INK),
        sticker("indie-stamp", [44, 76, 48, 15], RED, "EDISI 1", -6),
      ]),
      sheet(PINK, [
        text("Kalau ketemu kucing, salam.", [10, 40, 78], "potong", 40, INK),
      ]),
    ],
  };
}

function posterDraft(): Draft {
  return {
    title: "Peta Pulang",
    subtitle: "Buku saku dan poster",
    pages: [
      sheet(BLUE, [
        image("/art/bunyi.svg", "Garis kontur", [0, 0, 100, 100]),
        text("PETA PULANG", [8, 6, 84], "potong", 80, PAPER),
      ]),
      sheet(YELLOW, [
        text("BELOK KIRI DI TUKANG BUBUR", [8, 7, 84], "potong", 44, INK),
        text("Kalau tutup, berarti sudah lewat jam sepuluh dan kamu terlambat makan malam.", [8, 56, 82], "buku", 17, INK),
      ]),
      sheet(PINK, [
        text("LURUS TERUS SAMPAI ADA SUARA", [8, 7, 84], "potong", 44, INK),
        text("Tetangga masih latihan drum. Artinya tinggal dua rumah lagi.", [8, 60, 82], "buku", 17, INK),
      ]),
      sheet(INK, [text("BALIK", [8, 34, 84], "potong", 100, YELLOW)]),
      sheet(INK, [text("LAGI", [8, 34, 84], "potong", 100, PINK)]),
      sheet(INK, [text("BUKA", [8, 34, 84], "potong", 100, PAPER)]),
      sheet(INK, [
        text("SEMUA", [8, 36, 84], "potong", 88, YELLOW),
        text("ada poster di dalam", [8, 62, 84], "spidol", 22, PAPER),
      ]),
      sheet(PAPER, [
        text("Sampai rumah.", [10, 34, 80], "potong", 50, BLUE),
        sticker("indie-stamp", [28, 72, 56, 15], RED, "TANPA GUNTINGAN", -6),
      ]),
    ],
    poster: sheet(PINK, [
      image("/art/bunyi-poster.svg", "Peta kontur", [0, 0, 100, 100]),
      text("PULANG", [3, 4, 94], "potong", 86, INK, { align: "center" }),
      text("lewat jalan yang berisik", [10, 88, 80], "spidol", 22, PAPER, {
        align: "center",
        bgColor: INK,
        rotation: -2,
      }),
    ]),
  };
}

const DRAFTS: Record<ZineTemplateId, () => Draft> = {
  "mini-8": miniDraft,
  "saddle-stitch": bookletDraft,
  "poster-fold": posterDraft,
};

export function blankPage(index: number, template: ZineTemplateId, total: number): ZinePage {
  return {
    id: newId("hal"),
    label: pageLabel(template, index, total),
    backgroundColor: "#ffffff",
    elements: [],
  };
}

export function createProject(
  templateId: ZineTemplateId,
  mode: "contoh" | "kosong" = "contoh"
): ZineProject {
  const template = ZINE_TEMPLATES[templateId];
  const draft = DRAFTS[templateId]();
  const total = draft.pages.length;
  const blank = mode === "kosong";

  return {
    id: newId("zine"),
    title: blank ? "Zine tanpa judul" : draft.title,
    subtitle: blank ? "" : draft.subtitle,
    authorName: "",
    templateId,
    paperSize: template.defaultSize,
    paperStock: template.defaultStock,
    colorMode: "full-color",
    includeBleedMarks: false,
    includeFoldLines: templateId === "mini-8",
    includeOperatorSheet: true,
    pages: blank
      ? Array.from({ length: total }, (_, i) => blankPage(i, templateId, total))
      : draft.pages.map((p, i) => ({
          ...p,
          id: newId("hal"),
          label: pageLabel(templateId, i, total),
        })),
    posterBack: {
      ...(blank || !draft.poster ? sheet("#ffffff") : draft.poster),
      id: newId("poster"),
      label: "Poster",
    },
    updatedAt: new Date().toISOString(),
  };
}
