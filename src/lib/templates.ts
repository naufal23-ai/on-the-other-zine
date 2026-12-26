import type {
  PaperSizeId,
  PaperStockId,
  PrintColorMode,
  TemplateSpec,
  ZineTemplateId,
} from "@/types/zine";
import { PAPER_MM, impose, pageSizeMm, posterSizeMm } from "@/lib/imposition";

export const PAPER_SIZES: Record<
  PaperSizeId,
  { label: string; note: string }
> = {
  A4: { label: "A4", note: "Ada di semua fotokopian dan printer rumah." },
  A3: { label: "A3", note: "Digital printing dan fotokopian besar." },
  "A3+": {
    label: "A3+",
    note: "Kertas mesin digital printing. Dipotong jadi A3 pas, warna sampai tepi.",
  },
};

export const PAPER_STOCKS: PaperStockId[] = [
  "HVS 80gsm",
  "Bookpaper 72gsm",
  "Bookpaper 90gsm",
  "Kertas Koran / Newsprint",
  "Art Paper 120gsm",
  "Art Carton 210gsm",
];

export const COLOR_MODES: Record<
  PrintColorMode,
  { label: string; note: string }
> = {
  "full-color": { label: "Warna penuh", note: "Digital printing biasa." },
  "bw-photocopy": {
    label: "Fotokopi",
    note: "Diubah jadi hitam-putih, paling murah diperbanyak.",
  },
  "riso-2color": {
    label: "Riso 2 warna",
    note: "PDF dipisah jadi dua plat: Fluorescent Pink dan Blue.",
  },
};

export const ZINE_TEMPLATES: Record<ZineTemplateId, TemplateSpec> = {
  "mini-8": {
    id: "mini-8",
    name: "Mini Zine",
    tagline: "Satu lembar, satu guntingan, delapan halaman.",
    description:
      "Format paling klasik. Cetak satu sisi, lipat, gunting sekali di tengah, dorong jadi buku saku. Tidak perlu staples.",
    oddball: false,
    isDuplex: false,
    needsCut: true,
    defaultSize: "A4",
    defaultStock: "HVS 80gsm",
    foldingSteps: [
      "Lipat lembar jadi delapan kotak mengikuti garis putus-putus, lalu buka lagi.",
      "Lipat dua melintang, lalu gunting garis tengah dari sisi lipatan sampai silang pertama.",
      "Buka penuh, lipat memanjang dengan gambar di luar.",
      "Dorong kedua ujung ke tengah sampai membentuk tanda plus, lalu tutup dengan sampul di depan.",
    ],
    printerNotes: [
      "Baris atas memang terbalik. Itu benar, jangan diputar.",
      "Garis gunting hanya di bagian tengah lembar, jangan sampai ke tepi.",
    ],
  },
  "saddle-stitch": {
    id: "saddle-stitch",
    name: "Booklet Staples",
    tagline: "Tumpuk, lipat dua, staples di punggung.",
    description:
      "Untuk cerita yang lebih panjang, 8 sampai 24 halaman. Urutan halamannya disusun otomatis untuk cetak bolak-balik.",
    oddball: false,
    isDuplex: true,
    needsCut: false,
    defaultSize: "A4",
    defaultStock: "Bookpaper 72gsm",
    foldingSteps: [
      "Susun lembar sesuai nomor. Lembar 1 paling bawah, sampulnya menghadap meja.",
      "Ratakan tumpukan, lalu staples dua kali di garis lipat dari sisi sampul.",
      "Lipat semua lembar sekaligus di garis tengah, tekan dengan penggaris.",
    ],
    printerNotes: [
      "Halaman 1 tidak bersebelahan dengan halaman 2. Itu benar, urutannya pas setelah dilipat.",
      "Kalau halaman belakang terbalik, ganti pengaturan ke balik di sisi pendek.",
    ],
  },
  "poster-fold": {
    id: "poster-fold",
    name: "Poster Lipat",
    tagline: "Buku saku yang kalau dibuka jadi poster.",
    description:
      "Satu lembar tanpa guntingan. Dari luar buku saku, dibalik jadi panorama empat halaman, dibuka penuh jadi poster utuh.",
    oddball: true,
    isDuplex: true,
    needsCut: false,
    defaultSize: "A3",
    defaultStock: "Art Paper 120gsm",
    pageLabels: [
      "Sampul depan",
      "Spread kiri",
      "Spread kanan",
      "Panorama 1",
      "Panorama 2",
      "Panorama 3",
      "Panorama 4",
      "Sampul belakang",
    ],
    foldingSteps: [
      "Letakkan lembar dengan poster menghadap ke atas.",
      "Lipat memanjang di garis tengah, poster tersembunyi di dalam.",
      "Hadapkan strip dengan sampul di kiri, lalu lipat zig-zag tiga kali seperti akordeon.",
      "Tekan semua lipatan. Sampul ada di depan, sampul belakang di sisi sebaliknya.",
    ],
    printerNotes: [
      "Tidak ada bagian yang digunting. Posternya harus utuh.",
      "Baris atas sisi halaman memang terbalik. Itu benar, jangan diputar.",
    ],
  },
};

export const TEMPLATE_LIST: TemplateSpec[] = [
  ZINE_TEMPLATES["mini-8"],
  ZINE_TEMPLATES["saddle-stitch"],
  ZINE_TEMPLATES["poster-fold"],
];

export const BOOKLET_PAGE_COUNTS = [8, 12, 16, 20, 24];

export function pageLabel(
  template: ZineTemplateId,
  index: number,
  total: number
): string {
  const custom = ZINE_TEMPLATES[template].pageLabels?.[index];
  if (custom) return custom;
  if (index === 0) return "Sampul depan";
  if (index === total - 1) return "Sampul belakang";
  return `Halaman ${index + 1}`;
}

const mm = (v: number) =>
  Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ",");

export function formatMm(size: { w: number; h: number }): string {
  return `${mm(size.w)} × ${mm(size.h)} mm`;
}

export function paperLabel(paper: PaperSizeId): string {
  return `${paper} (${formatMm(PAPER_MM[paper])})`;
}

export interface JobSpec {
  templateId: ZineTemplateId;
  paperSize: PaperSizeId;
  withMarks: boolean;
  pageCount: number;
}

export function describeJob(spec: JobSpec) {
  const template = ZINE_TEMPLATES[spec.templateId];
  const { sheetCount } = impose(
    spec.templateId,
    spec.paperSize,
    spec.withMarks,
    spec.pageCount
  );
  return {
    sheetCount,
    finished: formatMm(
      pageSizeMm(spec.templateId, spec.paperSize, spec.withMarks)
    ),
    poster:
      spec.templateId === "poster-fold"
        ? formatMm(posterSizeMm(spec.paperSize, spec.withMarks))
        : null,
    sides: template.isDuplex
      ? "Bolak-balik, balik di sisi pendek"
      : "Satu sisi saja",
  };
}
