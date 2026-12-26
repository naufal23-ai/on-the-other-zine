/** Isi contoh Komik Saku. Panelnya dibuat scripts/gambar-komik.ts. */
import { INK, PAPER, RED, YELLOW, image, sheet, text, type Bits, type Draft } from "./starter-bits.ts";

const WHITE = "#ffffff";
const FULL: [number, number, number, number] = [0, 0, 100, 100];

interface Mishap {
  title: string;
  note: string;
  /** Halaman judulnya hitam, untuk cerita yang terjadi dalam gelap. */
  dark?: boolean;
  /** Bunyi dan ucapan di atas panel; letaknya persen halaman. */
  words?: Array<[content: string, at: [number, number, number], size: number, color?: string]>;
}

const MISHAPS: Mishap[] = [
  { title: "SEMUA\nLAMPU\nMERAH", note: "Padahal berangkat sepuluh menit lebih awal." },
  { title: "JILATAN\nPERTAMA", note: "Sekaligus yang terakhir.", words: [["plok.", [14, 57, 24], 19]] },
  { title: "SATU\nPERSEN", note: "Tepat waktu kabar pentingnya masuk." },
  { title: "BARU\nBAB DUA", note: "Katanya dia juga mau baca.", words: [["prrrr", [68, 68, 20], 16]] },
  { title: "HAMPIR\nKERING", note: "Kurang lima belas menit lagi." },
  { title: "MASUK DUA\nKELUAR SATU", note: "Mesin cuci tidak pernah mengaku." },
  { title: "LIMA\nMENIT\nLAGI", note: "Dihitung dengan cara yang berbeda.", words: [["lima menit...", [52, 39, 34], 13]] },
  { title: "DIPEGANG\nERAT", note: "Kata siapa." },
  { title: "TAMU\nMALAM", note: "Lampu menyala, dia menghilang.", dark: true, words: [["nguuung", [60, 11, 28], 12, WHITE], ["nguuuuung", [13, 88, 40], 13, WHITE]] },
  { title: "BERHENTI\nDI SEMUA\nLANTAI", note: "Tidak ada yang naik." },
  { title: "NANTI\nDIMINUM", note: "Itu tiga jam yang lalu." },
  { title: "PAYUNGNYA\nDUDUK\nMANIS", note: "Turunnya di halte, ingatnya di trotoar." },
  { title: "NANTI\nDIGESER", note: "Nanti itu tidak pernah datang.", words: [["PRANG!", [16, 66, 40], 24]] },
  { title: "TARIK\nSEDIKIT\nLAGI", note: "Biar kencang.", words: [["tas!", [68, 72, 20], 19]] },
  { title: "MASIH\nADA\nORANG", note: "Halo?", dark: true, words: [["Halo? Aku masih\ndi dalam!", [24, 62, 56], 17, WHITE]] },
];

const plain = (title: string) => title.replaceAll("\n", " ").toLowerCase();

export function pocketDraft(): Draft {
  const spreads = MISHAPS.flatMap(({ title, note, dark, words = [] }, i) => {
    const color = dark ? WHITE : INK;
    // Judulnya turun sedikit di tiap cerita: dibuka cepat, tulisannya jatuh pelan-pelan.
    const y = 12 + i * 3.6;
    const lines = title.split("\n").length;
    return [
      sheet(dark ? INK : WHITE, [
        text(`${i + 1}/${MISHAPS.length}`, [9, 4.6, 40], "mesintik", 11, color),
        text(title, [9, y, 86], "potong", 40, color),
        text(note, [9, y + lines * 7.4 + 2, 74], "mesintik", 11, color),
      ]),
      sheet(WHITE, [
        image(`/art/komik-${i + 1}.svg`, `Panel komik: ${plain(title)}`, FULL),
        // Alas putih supaya tulisannya tidak tenggelam di arsiran.
        ...words.map(([content, at, size, ink = INK]) =>
          text(content, at, "spidol", size, ink, ink === INK ? { bgColor: WHITE } : {})
        ),
      ]),
    ];
  });
  const days: Bits = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].flatMap((day, i) => [
    text(day, [9, 33 + i * 8, 24], "mesintik", 11, INK),
    text("____________________", [34, 33 + i * 8, 58], "mesintik", 9, INK),
  ]);

  return {
    title: "Sial Kecil-Kecilan",
    subtitle: "lima belas kejadian yang tidak masuk berita",
    pages: [
      sheet(RED, [
        image("/art/komik-sampul.svg", "Gelas di ujung meja, sebentar lagi jatuh", FULL),
        text("SIAL\nKECIL-\nKECILAN", [8, 5, 88], "potong", 56, PAPER),
        text("lima belas kejadian\nyang tidak masuk\nberita", [8, 79, 42], "mesintik", 10, PAPER),
      ]),
      sheet(YELLOW, [
        text("Buku ini milik", [9, 8, 80], "mesintik", 12, INK),
        text("____________________", [9, 14, 80], "mesintik", 12, INK),
        text("Kalau tertinggal di bus, itu cerita nomor enam belas. Tolong titipkan ke sopirnya.", [9, 76, 78], "buku", 14, INK),
      ]),
      sheet(WHITE, [
        text("Sial\nkecil-\nkecilan", [9, 34, 84], "buku", 40, INK),
        text("Cerita dan gambar:\nnamamu di sini", [9, 86, 80], "mesintik", 11, INK),
      ]),
      ...spreads,
      sheet(WHITE, [
        text("Tamat,\nuntuk\nsementara.", [9, 34, 84], "buku", 34, INK),
        text(
          "Dilipat satu-satu, ditusuk, lalu dilem punggungnya. Kalau ada halaman yang lepas, anggap saja sial kecil juga.",
          [9, 74, 80],
          "mesintik",
          10,
          INK
        ),
      ]),
      sheet(YELLOW, [
        text("Sial kecilmu\nminggu ini", [9, 8, 84], "buku", 26, INK),
        ...days,
      ]),
      sheet(RED, [
        ...MISHAPS.map(({ title }, i) =>
          text(`${String(i + 1).padStart(2, "0")}  ${plain(title)}`, [9, 8 + i * 4, 84], "mesintik", 11, PAPER)
        ),
        text("Tidak ada yang terluka selama pembuatan komik ini. Kecuali gelasnya.", [9, 84, 70], "mesintik", 10, PAPER),
      ]),
    ],
  };
}
