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
import { TAB_DEPTH, folderTotal, isFolderTotal, tabSpan } from "./folder.ts";
import { ZINE_TEMPLATES, pageLabel } from "./templates.ts";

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

/**
 * Bentang dalam kincir: segitiga di tengah tiap tepi nanti tertimpa potongan
 * sampul, jadi isinya ditaruh di persegi tengah dan di keempat pojok.
 */
function twistDraft(): Draft {
  return {
    title: "Kincir",
    subtitle: "Zine lipat puntir",
    pages: [
      sheet(YELLOW, [
        text("KINCIR", [8, 8, 84], "potong", 64, INK),
        text("zine lipat puntir", [8, 34, 60], "spidol", 20, INK),
        sticker("star-burst", [58, 58, 34, 30], PINK, "TARIK SUDUTNYA", 8),
      ]),
      sheet(BLUE, [
        text("Selembar kertas,\nempat sayap,\nnol staples.", [22, 34, 56], "mesintik", 14, PAPER, {
          align: "center",
        }),
        sticker("indie-stamp", [30, 68, 40, 11], YELLOW, "EDISI 1", -6),
      ]),
    ],
    poster: sheet(PAPER, [
      text("BUKA\nPELAN-PELAN", [28, 28, 44], "potong", 17, BLUE),
      text(
        "Wajik di tengah tidak pernah bergerak. Yang berputar empat sayapnya, seperti kincir di pematang.",
        [28, 52, 44],
        "buku",
        5.6,
        INK
      ),
      text("angin utara", [56, 6, 30], "spidol", 6, RED),
      text("angin timur", [78, 56, 19], "spidol", 6, RED),
      text("angin selatan", [3, 80, 30], "spidol", 6, RED),
      text("angin barat", [3, 4, 20], "spidol", 6, RED),
      sticker("coffee-ring", [78, 78, 18, 16], "#8a5a34"),
      sticker("indie-stamp", [4, 26, 19, 7], GREEN, "LIPAT LEMBAH", -8),
    ]),
  };
}

/**
 * Tulip: sampul depan terbelah di diagonal kanan atas ke kiri bawah. Bentang
 * luar hanya terlihat di empat kantong segitiganya; ujung dan wajiknya
 * tertimpa sampul.
 */
function tulipDraft(): Draft {
  const pocket = (title: string, body: string, x: number, top: boolean, color: string): Bits => {
    const at = top ? 4 : 70;
    return [
      text(title, [x + 15, at, 20], "potong", 5, color, { align: "center" }),
      text(body, [x + 15, at + 8, 20], "mesintik", 2.4, INK, { align: "center" }),
    ];
  };
  return {
    title: "Tulip",
    subtitle: "Zine lipat mekar",
    pages: [
      sheet(PINK, [
        text("TULIP", [8, 8, 60], "potong", 60, INK),
        text("zine lipat mekar", [8, 34, 50], "spidol", 18, INK),
        sticker("star-burst", [56, 60, 36, 30], YELLOW, "TARIK KE SAMPING", -8),
      ]),
      sheet(BLUE, [
        text("Satu lembar,\nempat kantong,\nnol staples.", [20, 34, 60], "mesintik", 13, PAPER, {
          align: "center",
        }),
        sticker("indie-stamp", [30, 68, 40, 11], YELLOW, "EDISI 1", -6),
      ]),
      sheet(PAPER, [
        ...pocket("CARA BUKA", "Pegang kedua belahan sampul, tarik pelan ke kiri dan kanan.", 0, true, RED),
        ...pocket("CARA TUTUP", "Dorong kedua ujung ke tengah. Kantongnya menyelip sendiri.", 50, true, RED),
        ...pocket("DI BALIKNYA", "Satu bentang utuh tanpa sambungan.", 0, false, BLUE),
        ...pocket("EDISI 1", "Satu lembar, dua belas lipatan, nol staples.", 50, false, BLUE),
      ]),
    ],
    poster: sheet(YELLOW, [
      text("MEKAR", [5, 6, 58], "potong", 40, INK),
      text("pelan-pelan, satu kelopak tiap kali", [5, 38, 52], "spidol", 8, RED),
      text(
        "Tulip ini dilipat tanpa satu guntingan pun. Wajik di tengah diam di tempat, dua belahan sampul berputar keluar, dan empat kantong di baliknya ikut terbuka seperti kelopak.",
        [5, 54, 44],
        "buku",
        3.2,
        INK
      ),
      image("/art/lipat.svg", "Lembar kertas yang sedang dilipat", [62, 5, 31.8, 90]),
      sticker("indie-stamp", [6, 84, 20, 9], GREEN, "TANPA STAPLES", -6),
    ]),
  };
}

/** Warna map dan kelima tab, mengikuti palet map referensi. */
const MUSTARD = "#dfd14f";
const FOLDER_SECTIONS_DRAFT = [
  { tag: "IDX", name: "Indeks A–Z", color: "#df2b1f", ink: PAPER, art: "/art/tipografi.svg" },
  { tag: "BDG", name: "Bandung", color: "#ef6a56", ink: INK, art: "/art/angkot.svg" },
  { tag: "YK", name: "Yogyakarta", color: "#2462e0", ink: PAPER, art: "/art/becak.svg" },
  { tag: "MKS", name: "Makassar", color: "#f2dc24", ink: INK, art: "/art/layangan.svg" },
  { tag: "MDN", name: "Medan", color: "#3ac44c", ink: INK, art: "/art/kopi.svg" },
];

/**
 * Label tegak di jalur tab. Halaman bertab kira-kira 1,44 kali lebih tinggi
 * dari lebarnya di A4 maupun A3, jadi kotak teks yang diputar bisa dihitung
 * dalam persen halaman.
 */
function tabLabel(section: number, label: string, color: string, side: "kanan" | "kiri"): Bits[number] {
  const [a, b] = tabSpan(section);
  const strip = 100 - 100 / (1 + TAB_DEPTH);
  const ratio = 1.44;
  const width = (b - a) * 0.72 * ratio * 100;
  const height = strip / ratio;
  const cx = side === "kanan" ? 100 - strip / 2 : strip / 2;
  const cy = ((a + b) / 2) * 100;
  return text(label, [cx - width / 2, cy - height / 2, width], "grotesk", 8, color, {
    rotation: side === "kanan" ? 90 : -90,
    height,
    align: "center",
    weight: "bold",
  });
}

/**
 * Folder tab: map kuning berpunggung datar berisi lima booklet empat halaman.
 * Nomor (0)–(4) di kolom kanan sampul sejajar dengan lima tab penuh di tepi
 * luar, dan menjauhi coakan miring di tengah tepi depan.
 */
function folderDraft(): Draft {
  const booklets = FOLDER_SECTIONS_DRAFT.flatMap((s, i) => {
    const tag = `(${i}) ${s.tag}`;
    return [
      sheet(s.color, [
        text(`(${i})`, [8, 6, 70], "potong", 80, s.ink),
        text(s.name.toUpperCase(), [8, 36, 78], "potong", 30, s.ink),
        text("Kumpulan Zine Kota, edisi 01", [8, 86, 78], "mesintik", 9, s.ink),
        tabLabel(i, tag, s.ink, "kanan"),
      ]),
      sheet(s.color, [
        text(
          i === 0
            ? "Indeks huruf A sampai Z: satu huruf, satu kata yang sering kami dengar di lapak zine."
            : `Seksi ini berisi kreator dari ${s.name}. Satu kreator, satu bentang: profil di kiri, karya di kanan.`,
          [14, 10, 76],
          "buku",
          15,
          s.ink
        ),
        tabLabel(i, tag, s.ink, "kiri"),
      ]),
      sheet(PAPER, [
        text("NAMA KREATOR", [8, 7, 84], "grotesk", 30, INK, { weight: "bold" }),
        text("@handle", [8, 20, 30], "mesintik", 12, PAPER, { bgColor: INK, align: "center" }),
        text("Ilustrator dan pembuat zine. Ganti dengan bio singkat: kota, alat favorit, dan zine pertama yang dibuat.", [8, 30, 80], "buku", 16, INK),
        image(s.art, s.name, [8, 52, 84, 40]),
      ]),
      sheet(PAPER, [
        text(`(${i}) SELESAI`, [8, 80, 60], "grotesk", 14, INK, { weight: "bold" }),
        text("CC-ZINE / EDT.01", [8, 88, 60], "mesintik", 10, INK),
      ]),
    ];
  });
  return {
    title: "Kumpulan Zine Kota",
    subtitle: "Map berisi lima booklet bertab",
    pages: [
      sheet(MUSTARD, [
        text("KUMPULAN\nZINE KOTA", [6, 5, 58], "potong", 42, INK),
        text("5 KOTA · 1 MAP", [6, 54, 46], "grotesk", 11, INK, {
          bgColor: "#df2b1f",
          weight: "bold",
        }),
        text("EDT.01", [6, 82, 46], "potong", 28, INK),
        ...FOLDER_SECTIONS_DRAFT.map((_, i) =>
          text(`(${i})`, [68, 5 + i * 20, 24], "grotesk", 22, INK, {
            align: "right",
            weight: "bold",
          })
        ),
      ]),
      sheet(MUSTARD, [
        text("ISI MAP", [12, 6, 44], "potong", 30, INK),
        text("Kumpulan Zine Kota\nEdisi 01", [12, 24, 34], "mesintik", 9, INK),
        ...FOLDER_SECTIONS_DRAFT.map((s, i) =>
          text(`(${i})  ${s.name}`, [46, 8 + i * 19, 46], "grotesk", 13, INK, {
            weight: "bold",
          })
        ),
      ]),
      ...booklets,
      sheet(PAPER, [
        text("KREDIT", [8, 7, 76], "potong", 30, INK),
        text("Desain dan susun: tulis namamu.\nCetak: tulis percetakannya.\nKertas: tulis jenis kertasnya.", [8, 24, 76], "mesintik", 13, INK),
      ]),
      sheet(MUSTARD, [
        text("Kumpulan Zine Kota adalah map berisi lima booklet. Cetak ulang, sebarkan, tukar.", [14, 70, 72], "buku", 13, INK),
      ]),
    ],
  };
}

/**
 * Proyek Folder Tab yang jumlah halamannya tidak cocok (misalnya dibuat
 * sebelum strukturnya lengkap) dilengkapi jadi lima booklet empat halaman.
 */
export function normalizeProject(project: ZineProject): ZineProject {
  if (project.templateId !== "folder-tabs" || isFolderTotal(project.pages.length)) return project;
  const total = folderTotal(4);
  const pages = Array.from(
    { length: total },
    (_, i) => project.pages[i] ?? blankPage(i, project.templateId, total)
  );
  return {
    ...project,
    pages: pages.map((p, i) => ({ ...p, label: pageLabel(project.templateId, i, total) })),
  };
}

const DRAFTS: Record<ZineTemplateId, () => Draft> = {
  "mini-8": miniDraft,
  "saddle-stitch": bookletDraft,
  "poster-fold": posterDraft,
  "square-twist": twistDraft,
  "tulip-fold": tulipDraft,
  "folder-tabs": folderDraft,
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
    includeFoldLines: templateId !== "saddle-stitch" && templateId !== "poster-fold",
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
      label: template.poster?.label ?? "Poster",
    },
    updatedAt: new Date().toISOString(),
  };
}
