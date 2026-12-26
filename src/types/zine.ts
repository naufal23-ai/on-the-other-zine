export type ZineTemplateId =
  | "mini-8"
  | "saddle-stitch"
  | "poster-fold"
  | "square-twist"
  | "tulip-fold"
  | "folder-tabs"
  | "flexagon"
  | "tunnel-book"
  | "desk-calendar"
  | "ring-calendar"
  | "diorama-calendar"
  | "pocket-comic"
  | "stitch-card";

export type PaperSizeId = "A4" | "A3" | "A3+";

export type PaperStockId =
  | "HVS 80gsm"
  | "Bookpaper 72gsm"
  | "Bookpaper 90gsm"
  | "Art Paper 120gsm"
  | "Art Carton 210gsm"
  | "Art Carton 260gsm"
  | "Kertas Koran / Newsprint";

export type PrintColorMode = "full-color" | "riso-2color" | "bw-photocopy";

export type ElementFilter =
  | "none"
  | "risograph"
  | "halftone"
  | "monochrome"
  | "warm-paper";

export type StickerKind =
  | "washi-tape"
  | "edisi-terbatas"
  | "scissor-guide"
  | "star-burst"
  | "paper-clip"
  | "coffee-ring"
  | "price-tag"
  | "indie-stamp";

export type EditorFontId = "potong" | "grotesk" | "mesintik" | "spidol" | "buku";

/** Huruf sulam silang (src/lib/stitch-fonts.ts). */
export type StitchFontId =
  | "kotak"
  | "kecil"
  | "winifred"
  | "kensington"
  | "arthur"
  | "rosewood"
  | "penelope"
  | "beloved"
  | "florian"
  | "embun"
  | "kala"
  | "kopi"
  | "rasi"
  | "prangko"
  | "senja";

export interface BaseCanvasElement {
  id: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  width: number; // percentage 0..100
  height: number; // percentage 0..100
  rotation: number; // degrees
  zIndex: number;
}

export interface TextCanvasElement extends BaseCanvasElement {
  type: "text";
  text: string;
  font: EditorFontId;
  fontSize: number; // satuan 1/300 lebar halaman
  color: string;
  align: "left" | "center" | "right";
  weight: "normal" | "bold";
  bgColor?: string;
}

export interface ImageCanvasElement extends BaseCanvasElement {
  type: "image";
  src: string; // dataUrl or image URL
  alt: string;
  filter: ElementFilter;
  opacity: number;
  withTape?: boolean;
}

export interface StickerCanvasElement extends BaseCanvasElement {
  type: "sticker";
  sticker: StickerKind;
  color: string;
  label?: string;
}

export interface DoodleCanvasElement extends BaseCanvasElement {
  type: "doodle";
  points: Array<{ x: number; y: number }>; // 0..100 relatif terhadap kotak elemen
  color: string;
  strokeWidth: number;
}

/** Kotak tanggal satu bulan. Hari dan tanggal merahnya dihitung, bukan diketik. */
export interface CalendarCanvasElement extends BaseCanvasElement {
  type: "calendar";
  year: number;
  month: number; // 1..12
  font: EditorFontId;
  color: string;
  /** Hari Minggu dan tanggal merah. */
  accent: string;
  /** Nama tanggal merah ditulis di bawah kotaknya. */
  showNames: boolean;
  /** Tanggal yang dilingkari sendiri, misalnya ulang tahun. */
  marked: number[];
}

/** Sulaman di Kartu Sulam. Selalu menempel di kisi, tidak bisa diputar atau diperbesar. */
export interface StitchCanvasElement extends BaseCanvasElement {
  type: "stitch";
  /** Baris kotak: "#" benang utama, "o" benang kedua, "." kosong. */
  rows: string[];
  color: string;
  accent: string;
  /** Nama motif, untuk daftar isi halaman. */
  label: string;
  /** Diisi bila sulamannya tulisan. */
  text?: string;
  font?: StitchFontId;
  /** Salinan di halaman pola: tampil sebagai titik tusuk dan tidak bisa diubah. */
  guide?: boolean;
}

export type CanvasElement =
  | StitchCanvasElement
  | CalendarCanvasElement
  | TextCanvasElement
  | ImageCanvasElement
  | StickerCanvasElement
  | DoodleCanvasElement;

export interface ZinePage {
  id: string;
  label: string;
  backgroundColor: string;
  elements: CanvasElement[];
}

export interface ZineProject {
  id: string;
  title: string;
  subtitle: string;
  authorName: string;
  templateId: ZineTemplateId;
  paperSize: PaperSizeId;
  paperStock: PaperStockId;
  colorMode: PrintColorMode;
  includeBleedMarks: boolean;
  includeFoldLines: boolean;
  includeOperatorSheet: boolean;
  /** Tutorial bergambar di akhir PDF; kosong (draf lama) berarti ikut. */
  includeTutorial?: boolean;
  pages: ZinePage[];
  posterBack: ZinePage; // poster Poster Lipat, atau bentang dalam Lipat Kincir/Tulip
  updatedAt: string;
}

export type CatalogItemKind =
  | "archive-zine"
  | "shop-zine-print"
  | "shop-zine-pdf"
  | "poster"
  | "preloved-book"
  | "merch";

export type StockStatus = "tersedia" | "edisi-terbatas" | "habis" | "arsip";

export type BookCondition =
  | "Seperti Baru"
  | "Bagus (Terawat)"
  | "Ada Jejak Baca";

export interface CatalogPage {
  id: string;
  label: string;
  imageUrl?: string; // halaman unggahan atau hasil render Zine Maker
  aspect?: number; // lebar dibagi tinggi, untuk halaman unggahan
  art?: string; // ilustrasi SVG di /public/art
  bgColor: string;
  inkColor: string;
  accentColor: string;
  heading?: string;
  body?: string;
  caption?: string;
  layout?: "cover" | "editorial" | "collage" | "poem" | "poster" | "back" | "object";
}

export interface SellerContact {
  whatsapp?: string; // format 628xxx
  instagram?: string; // handle tanpa @
  externalPayUrl?: string;
  externalPayLabel?: string;
}

export interface CatalogItem {
  id: string;
  slug: string;
  kind: CatalogItemKind;
  title: string;
  tagline: string;
  description: string;
  creatorHandle: string;
  creatorName: string;
  city: string;
  priceIdr: number | null;
  stockStatus: StockStatus;
  stockCount?: number;
  condition?: BookCondition;
  templateId?: ZineTemplateId;
  paperSpec?: string;
  editionNote?: string;
  allowFreeDownload?: boolean;
  previewPageLimit: number;
  coverAccent: string;
  coverPaper: string;
  coverInk: string;
  spineThicknessMm: number;
  pages: CatalogPage[];
  pageCount: number; // jumlah halaman asli; pages bisa lebih sedikit bila hanya pratinjau
  posterBack?: CatalogPage;
  contact: SellerContact;
  tags: string[];
  createdAt: string;
  isDemo?: boolean; // isi contoh bawaan: kontak penjual dinonaktifkan
  /** Diisi bila moderator menyembunyikan karya ini; hanya pemilik dan moderator yang melihatnya. */
  hiddenAt?: string;
  hiddenReason?: string;
}

export type ReportStatus = "baru" | "ditindak" | "diabaikan";

export interface ContentReport {
  id: string;
  itemId: string;
  reason: string;
  notes?: string;
  status: ReportStatus;
  handledNote?: string;
  handledAt?: string;
  createdAt: string;
}

export interface ModerationAction {
  id: string;
  itemId?: string;
  reportId?: string;
  action: "sembunyikan" | "tampilkan" | "ditindak" | "diabaikan" | "dibuka-lagi";
  note?: string;
  createdAt: string;
}

export interface CreatorProfile {
  handle: string;
  displayName: string;
  city: string;
  bio: string;
  avatarAccent: string;
  instagram?: string;
  whatsapp?: string;
  storeUrl?: string;
  joinedAt: string;
  specialty: string;
  isDemo?: boolean;
}

/** Penyaring di halaman Bikin zine. */
export type TemplateCategory = "zine" | "kalender" | "merch";

export interface TemplateSpec {
  id: ZineTemplateId;
  category: TemplateCategory;
  name: string;
  tagline: string;
  description: string;
  oddball: boolean;
  isDuplex: boolean;
  needsCut: boolean;
  defaultSize: PaperSizeId;
  defaultStock: PaperStockId;
  pageLabels?: string[];
  /** Halaman besar selembar penuh: poster, atau bentang dalam. */
  poster?: { label: string; short: string };
  /** Penyelesaian untuk tukang cetak bila ada yang digunting. */
  cutNote?: string;
  /** Penyelesaian sesudah digunting, sebelum dilipat: staples atau lem. */
  bindNote?: string;
  /** Alat yang perlu disiapkan pembuatnya. */
  tools: string;
  /** Berapa zine yang jadi dari sekali cetak, bila lebih dari satu. */
  copies?: number;
  foldingSteps: string[];
  printerNotes: string[];
}
