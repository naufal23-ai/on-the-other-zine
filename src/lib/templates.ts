import type {
  PaperSizeId,
  PaperStockId,
  PrintColorMode,
  TemplateSpec,
  ZineTemplateId,
} from "@/types/zine";
import { canSwapFolderPages, folderLabel, isFolderTotal } from "./folder.ts";
import { TUNNEL_LAYERS } from "./tunnel.ts";
import { PAPER_MM, impose, pageSizeAt, posterSizeMm } from "./imposition.ts";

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
    tools: "Gunting",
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
    tools: "Staples",
    bindNote: "staples 2x di punggung",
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
    tools: "Tangan saja",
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
    poster: { label: "Poster", short: "Poster" },
    printerNotes: [
      "Tidak ada bagian yang digunting. Posternya harus utuh.",
      "Baris atas sisi halaman memang terbalik. Itu benar, jangan diputar.",
    ],
  },
  "folder-tabs": {
    id: "folder-tabs",
    name: "Folder Tab Bertingkat",
    tagline: "Satu map, lima booklet, lima tab bertingkat penuh.",
    description:
      "Map berpunggung datar berisi lima booklet staples. Kelima tab indeks membagi penuh tepi kanan dari atas sampai bawah dan menjorok keluar melampaui tepi map; sampul depan map dicoak di tengah supaya tepi booklet pertama ikut mengintip.",
    oddball: true,
    isDuplex: true,
    needsCut: true,
    tools: "Gunting, staples, lem",
    bindNote: "staples 2x tiap booklet, tempel di punggung folder",
    defaultSize: "A3",
    defaultStock: "Art Paper 120gsm",
    cutNote: "potong tepi map, coakan sampul depan, tepi booklet, dan tab",
    foldingSteps: [
      "Gunting tiap lembar booklet di garis tepi kiri dan kanan. Di lembar terluar, ikuti lengkung tabnya: (0) paling atas sampai (4) paling bawah.",
      "Tumpuk lembar satu booklet, lembar bertab paling luar. Staples dua kali di garis tengah, lalu lipat dua. Ulangi untuk kelima booklet.",
      "Gunting lembar folder di tepi kiri-kanan mengikuti lengkung coakan di tengah sampul depan, lalu tekuk kedua garis punggung sampai rata.",
      "Tempel punggung kelima booklet berjajar di punggung folder, booklet (0) paling dekat sampul depan. Tutup map: kelima tab menjorok utuh di tepi kanan.",
    ],
    printerNotes: [
      "Lembar 1 adalah folder. Kalau bisa, cetak lembar ini di Art Carton 210gsm; lembar lainnya di kertas pilihan.",
      "Tepi folder dan booklet ada di dalam lembar, bukan di tepi kertas. Potong di garis gunting, sisa kiri dan kanan dibuang.",
      "Lembar pertama tiap booklet punya tab di sisi kanan yang membagi tinggi halaman jadi lima tingkat. Posisi tabnya beda-beda; jangan disamakan.",
    ],
  },
  "square-twist": {
    id: "square-twist",
    name: "Lipat Kincir",
    tagline: "Tarik dua sudutnya, lembarnya berputar terbuka.",
    description:
      "Selembar persegi tanpa lem dan staples. Tertutup jadi kotak seperempat ukuran, dibuka dengan menarik dua sudut yang berseberangan: lembarnya memuntir lalu membentang penuh.",
    oddball: true,
    isDuplex: true,
    needsCut: true,
    tools: "Gunting",
    defaultSize: "A3",
    defaultStock: "Art Paper 120gsm",
    pageLabels: ["Sampul depan", "Sampul belakang"],
    poster: { label: "Bentang dalam", short: "Dalam" },
    cutNote: "potong jadi persegi",
    foldingSteps: [
      "Gunting lembar jadi persegi. Letakkan dengan bentang dalam menghadap ke atas.",
      "Tekuk tiap garis satu per satu lalu buka lagi: garis putus-putus (lembah) ke arahmu, garis titik-strip (gunung) menjauh.",
      "Tahan wajik tengah tetap datar. Dorong keempat sisi ke tengah sambil memutar berlawanan arah jarum jam.",
      "Tekan sampai rata: empat sayap menutup seperti kincir dan sampul depan muncul. Untuk membuka, tarik dua sudut yang berseberangan.",
    ],
    printerNotes: [
      "Hasil jadinya persegi. Buang sisa kertas di kiri dan kanan lembar.",
      "Segitiga-segitiga di pinggir dan di tengah memang tampak terpotong. Itu bagian sampul yang baru utuh setelah dilipat.",
      "Cetak bolak-balik, balik di sisi pendek. Wajik di sisi belakang harus jatuh tepat di balik wajik garis lipat.",
    ],
  },
  "tulip-fold": {
    id: "tulip-fold",
    name: "Lipat Tulip",
    tagline: "Tarik dua belahan sampulnya, lembarnya mekar.",
    description:
      "Selembar kertas memanjang tanpa lem dan staples. Tertutup jadi kotak dengan sampul terbelah di tengah; ditarik ke kiri dan kanan, lembarnya mekar seperti kelopak tulip lalu membentang penuh. Di baliknya ada empat kantong untuk tulisan.",
    oddball: true,
    isDuplex: true,
    needsCut: true,
    tools: "Gunting",
    defaultSize: "A3",
    defaultStock: "Bookpaper 90gsm",
    pageLabels: ["Sampul depan", "Sampul belakang", "Bentang luar"],
    poster: { label: "Bentang dalam", short: "Dalam" },
    cutNote: "potong jadi lembar 2 : 1",
    foldingSteps: [
      "Gunting lembar jadi persegi panjang 2 : 1. Letakkan dengan bentang dalam menghadap ke atas.",
      "Tekuk tiap garis satu per satu lalu buka lagi: garis putus-putus (lembah) ke arahmu, garis titik-strip (gunung) menjauh.",
      "Mulai dari ujung kanan: tekan titik temu enam garis, lalu lipat segitiga ujung ke kiri sampai tepinya jatuh di tengah wajik. Kantong di atas dan bawahnya ikut menyelip ke dalam.",
      "Ulangi di ujung kiri sampai kedua tepi bertemu dan sampul depan utuh. Untuk membuka, tarik kedua belahan sampul ke kiri dan kanan.",
    ],
    printerNotes: [
      "Hasil jadinya lembar 2 : 1 selebar kertas. Buang sisa kertas di atas dan bawahnya.",
      "Wajik dan dua segitiga di ujung sisi belakang memang miring. Itu sampul yang baru tegak setelah dilipat.",
      "Cetak bolak-balik, balik di sisi pendek. Wajik di sisi belakang harus jatuh tepat di balik wajik garis lipat.",
    ],
  },
  flexagon: {
    id: "flexagon",
    name: "Zine Tanpa Ujung",
    tagline: "Tekuk, buka dari tengah, halamannya berganti. Terus begitu.",
    description:
      "Segi enam yang dibalik dari dalam ke luar. Halaman keduanya tidak bisa ditemukan dari depan maupun belakang: ia baru muncul saat zinenya dilentur, lalu yang ketiga, lalu kembali ke yang pertama. Dicetak satu sisi, dan selembar kertas jadi dua zine.",
    oddball: true,
    isDuplex: false,
    needsCut: true,
    tools: "Gunting, lem",
    copies: 2,
    defaultSize: "A4",
    defaultStock: "HVS 80gsm",
    pageLabels: ["Muka pertama", "Muka tersembunyi", "Muka ketiga"],
    cutNote: "gunting dua pita mengikuti garis luarnya",
    bindNote: "lipat dua memanjang lalu lem",
    foldingSteps: [
      "Gunting satu pita. Lipat dua di garis panjang tengahnya, gambar di luar, lalu lem bagian dalamnya sampai rata.",
      "Tekuk semua garis pendek bolak-balik ke dua arah, tiap garis dua kali.",
      "Letakkan pita dengan kedua tulisan LEM menghadap ke atas. Hitung tiga segitiga dari kiri, lipat sisanya menimpa ke atas. Hitung tiga lagi, lipat menimpa sekali lagi.",
      "Selipkan ujungnya ke bawah segitiga pertama, tekuk segitiga terakhir ke atas, lalu lem kedua tulisan LEM berhadapan.",
      "Untuk membuka: cubit jadi tiga sirip, lalu rekahkan titik tengah atasnya. Kalau tidak mau terbuka, geser cubitan ke lipatan sebelah.",
    ],
    printerNotes: [
      "Cetak satu sisi saja. Sisi belakangnya nanti dilem.",
      "Halaman memang tampak terpotong jadi segitiga dan terputar. Gambarnya baru utuh setelah dilipat.",
      "Dua pita di lembar ini kembar: satu lembar jadi dua zine.",
    ],
  },
  "tunnel-book": {
    id: "tunnel-book",
    name: "Zine Terowongan",
    tagline: "Tarik jadi panggung, lalu intip dari depan.",
    description:
      "Enam lapis kertas berlubang yang ditarik jadi diorama. Ceritanya tidak dibalik per halaman tapi dilihat menembus: bingkai, empat lapis siluet, dan layar di ujungnya. Didorong lagi, jadi rata dan muat di amplop.",
    oddball: true,
    isDuplex: false,
    needsCut: true,
    tools: "Cutter, lem",
    defaultSize: "A4",
    defaultStock: "Art Carton 210gsm",
    pageLabels: ["Bingkai depan", "Lapis 2", "Lapis 3", "Lapis 4", "Lapis 5", "Layar belakang"],
    cutNote: "potong enam lapis dan lubangnya",
    bindNote: "lem sayap tiap lapis",
    foldingSteps: [
      "Potong keenam lapis di garis luarnya, lalu buang bagian lubangnya dengan cutter.",
      "Tekuk sayap lapis 2 sampai 6 ke arah gambar. Garis di tengah sayap ditekuk ke arah sebaliknya, dan tab lemnya ke dalam.",
      "Mulai dari belakang: oleskan lem di balik tab layar belakang, lalu tempelkan ke punggung lapis 5, rata di tepi kiri dan kanan.",
      "Ulangi ke depan: lapis 5 ke punggung lapis 4, sampai lapis 2 menempel di punggung bingkai.",
      "Setelah kering, pegang bingkai dan layar belakang, tarik pelan, lalu intip dari lubang depan.",
    ],
    printerNotes: [
      "Cetak satu sisi di kertas tebal, minimal 160 gsm. Kertas tipis membuat lapisnya melengkung.",
      "Bagian di dalam garis lubang memang ikut tercetak. Itu yang nanti dibuang.",
      "Pemotongan lubang bisa dikerjakan pembuatnya sendiri. Lembar utuh saja sudah cukup.",
    ],
  },
};

export const TEMPLATE_LIST: TemplateSpec[] = [
  ZINE_TEMPLATES["mini-8"],
  ZINE_TEMPLATES["saddle-stitch"],
  ZINE_TEMPLATES["poster-fold"],
  ZINE_TEMPLATES["square-twist"],
  ZINE_TEMPLATES["tulip-fold"],
  ZINE_TEMPLATES["folder-tabs"],
  ZINE_TEMPLATES.flexagon,
  ZINE_TEMPLATES["tunnel-book"],
];

/** Punya halaman besar selembar penuh di posterBack. */
export function hasPosterPage(template: ZineTemplateId): boolean {
  return ZINE_TEMPLATES[template].poster !== undefined;
}

/** Digunting mengikuti bentuknya sendiri; bleed selalu ada dan tanda potong tidak dipakai. */
export function cutsOwnShape(template: ZineTemplateId): boolean {
  return template === "flexagon" || template === "tunnel-book";
}

/** Cara merakitnya dijelaskan langkah demi langkah di akhir PDF (src/lib/tutorial.ts). */
export function hasTutorial(template: ZineTemplateId): boolean {
  return cutsOwnShape(template);
}

/** Jumlah halaman biasa yang dicetak lipatan ini (booklet: bebas, kelipatan 4). */
export function fixedPageCount(template: ZineTemplateId): number | null {
  if (template === "saddle-stitch" || template === "folder-tabs") return null;
  if (template === "square-twist") return 2;
  if (template === "tunnel-book") return TUNNEL_LAYERS;
  return template === "tulip-fold" || template === "flexagon" ? 3 : 8;
}

export const BOOKLET_PAGE_COUNTS = [8, 12, 16, 20, 24];

export function pageLabel(
  template: ZineTemplateId,
  index: number,
  total: number
): string {
  if (template === "folder-tabs" && isFolderTotal(total)) return folderLabel(index, total);
  const custom = ZINE_TEMPLATES[template].pageLabels?.[index];
  if (custom) return custom;
  if (index === 0) return "Sampul depan";
  if (index === total - 1) return "Sampul belakang";
  return `Halaman ${index + 1}`;
}

/**
 * Boleh dua halaman bersebelahan bertukar tempat? Bentang luar Lipat Tulip
 * dan halaman lebar Folder Tab terikat bentuknya, jadi tidak.
 */
export function canSwapPages(
  template: ZineTemplateId,
  a: number,
  b: number,
  total: number
): boolean {
  if (Math.min(a, b) < 0 || Math.max(a, b) >= total) return false;
  if (template === "tulip-fold") return Math.max(a, b) < 2;
  if (template === "folder-tabs") return isFolderTotal(total) && canSwapFolderPages(a, b, total);
  return true;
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
    /** "1 lembar A4", ditambah hasilnya bila lebih dari satu zine. */
    paper: `${sheetCount} lembar ${spec.paperSize}${template.copies ? `, jadi ${template.copies} zine` : ""}`,
    // Halaman pertama: sampul depan, atau map tertutup untuk Folder Tab.
    finished: formatMm(
      pageSizeAt(spec.templateId, spec.paperSize, spec.withMarks, 0, spec.pageCount)
    ),
    poster: hasPosterPage(spec.templateId)
      ? formatMm(posterSizeMm(spec.paperSize, spec.withMarks, spec.templateId))
      : null,
    sides: template.isDuplex
      ? "Bolak-balik, balik di sisi pendek"
      : "Satu sisi saja",
  };
}
