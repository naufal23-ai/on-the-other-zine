/** Isi contoh ketiga kalender. Gambar laut dan kursi dibuat scripts/gambar-kalender.ts. */
import type { CanvasElement } from "@/types/zine";
import { MONTHS, defaultYear } from "./calendar.ts";
import { DESK_ASPECT } from "./desk.ts";
import {
  BLUE,
  GREEN,
  INK,
  PAPER,
  PINK,
  RED,
  YELLOW,
  image,
  newId,
  sheet,
  sticker,
  text,
  type Draft,
} from "./starter-bits.ts";

const dates =
  (
    month: number,
    [x, y, width, height]: [number, number, number, number],
    color: string,
    accent: string,
    year: number
  ) =>
  (zIndex: number): CanvasElement => ({
    id: newId("tanggal"),
    type: "calendar",
    year,
    month,
    x,
    y,
    width,
    height,
    rotation: 0,
    zIndex,
    font: "grotesk",
    color,
    accent,
    showNames: true,
    marked: [],
  });

const LILAC = "#b9a3e3";
const SKY = "#8cc8ea";
const ORANGE = "#f08c2e";
const LEAF = "#cfe4b5";

/** Gambar, latar yang menyambung dengannya, warna judul, judul, lalu bisikannya. */
const SMALL_THINGS: Array<[art: string, ground: string, ink: string, title: string, note: string]> = [
  ["hujan", SKY, BLUE, "SEDIA PAYUNG", "Satu lagi untuk teman yang selalu lupa."],
  ["kopi", BLUE, YELLOW, "SEDUH DULU", "Rapatnya bisa menunggu sepuluh menit."],
  ["kompor", "#f7d6e2", RED, "MASAK BANYAK", "Ada tamu. Selalu ada tamu."],
  ["pos", "#23407c", PAPER, "BALAS SURAT", "Yang sudah tiga bulan di laci."],
  ["kucing", "#f7d9df", INK, "JANGAN DIUSIR", "Dia sedang menjaga kursimu."],
  ["layangan", LILAC, INK, "ANGIN BAGUS", "Cari lapangan, bukan sinyal."],
  ["angkot", "#e8552d", PAPER, "KIRI, BANG", "Sekali-sekali turun sebelum tujuan."],
  ["panggung", "#38245c", YELLOW, "NAIK SAJA", "Lomba karaoke RT butuh peserta."],
  ["kipas", INK, PINK, "NOMOR TIGA", "Kipasnya, bukan kamu."],
  ["becak", "#1f8a82", YELLOW, "PELAN SAJA", "Kotanya belum ke mana-mana."],
  ["halte", GREEN, PINK, "TUNGGU DULU", "Yang lewat belum tentu busmu."],
  ["jajanan", PINK, INK, "JAJAN LAGI", "Tahun ini kamu sudah cukup bekerja."],
];

/** Latar, nama bulan, angka, dan tanggal merah halaman tanggal. */
const DATE_INKS: Array<[ground: string, title: string, ink: string, accent: string]> = [
  [PAPER, BLUE, INK, RED],
  [YELLOW, INK, INK, "#b8230f"],
  [PAPER, RED, INK, RED],
  [SKY, "#23407c", INK, "#b8230f"],
  [PINK, INK, INK, "#5c0826"],
  [PAPER, "#6b4fb0", INK, RED],
  [ORANGE, INK, INK, "#7a1206"],
  [PAPER, "#38245c", INK, RED],
  [LEAF, GREEN, INK, "#b8230f"],
  [PAPER, "#14716a", INK, RED],
  [GREEN, YELLOW, PAPER, YELLOW],
  [PAPER, "#c71f6d", INK, RED],
];

/** Kalender meja: tanggal di sini, gambar bulan yang sama di seberang meja. */
export function deskDraft(year = defaultYear()): Draft {
  const picture = (m: number) => {
    const [art, ground, ink, title, note] = SMALL_THINGS[m];
    return sheet(ground, [
      // Gambarnya melewati tepi halaman supaya bleed-nya penuh.
      image(`/art/${art}.svg`, `Ilustrasi ${MONTHS[m]}`, [48, -4, 56, 108]),
      text(MONTHS[m], [6, 15, 38], "mesintik", 9, ink),
      text(title, [6, 24, 41], "potong", 33, ink),
      text(note, [6, 79, 37], "buku", 9, ink),
    ]);
  };
  const table = (m: number) => {
    const [ground, title, ink, accent] = DATE_INKS[m];
    return sheet(ground, [
      text(MONTHS[m].toUpperCase(), [5.5, 13, 74], "potong", 42, title),
      text(String(year), [74, 14, 20], "mesintik", 14, ink, { align: "right" }),
      dates(m + 1, [5, 36, 90, 58], ink, accent, year),
    ]);
  };
  const markers: Array<[Parameters<typeof sticker>[0], string, string]> = [
    ["star-burst", YELLOW, "GAJIAN"],
    ["price-tag", PINK, "BAYAR"],
    ["indie-stamp", RED, "TENGGAT"],
    ["edisi-terbatas", BLUE, "LIBUR"],
    ["indie-stamp", GREEN, "LUNAS"],
    ["edisi-terbatas", RED, "ULTAH"],
    ["star-burst", ORANGE, "PULANG"],
    ["price-tag", SKY, "ARISAN"],
    ["price-tag", LEAF, "KONTROL"],
    ["indie-stamp", BLUE, "JANGAN LUPA"],
    ["edisi-terbatas", GREEN, "KENCAN"],
    ["star-burst", PINK, "RAPAT"],
  ];
  return {
    title: "Satu Hal Kecil Tiap Bulan",
    subtitle: `Kalender meja ${year}`,
    pages: [
      sheet(PINK, [
        image("/art/mesin.svg", "Mesin yang sedang mencetak kalender", [48, -4, 56, 108]),
        text(String(year), [5.5, 13, 60], "potong", 78, INK),
        text("SATU HAL KECIL TIAP BULAN", [5.5, 52, 50], "potong", 22, PAPER),
        text("Tanggalnya di sini, gambarnya di seberang meja.", [5.5, 80, 41], "mesintik", 7.5, INK),
      ]),
      ...MONTHS.flatMap((_, m) => [picture(m), table(m)]),
      sheet(YELLOW, [
        text("SUDAH SETAHUN.", [6, 22, 80], "potong", 48, INK),
        text("Putar dudukannya, mulai dari gambar mana saja yang kamu kangen.", [6, 72, 60], "buku", 11, INK),
      ]),
      sheet(RED, [
        // Panel depan ada di paruh atas jaring dan berdiri terbalik.
        text("SISI TANGGAL", [15, 17, 70], "potong", 26, PAPER, { align: "center", rotation: 180 }),
        text(String(year), [10, 44, 80], "potong", 84, YELLOW, { align: "center" }),
        text("SISI GAMBAR", [15, 63, 70], "potong", 22, PAPER, { align: "center" }),
      ]),
      sheet(PAPER, [
        ...markers.map(([kind, color, label], i) => {
          // Yang bundar lebih sempit daripada yang melebar, supaya tingginya mirip.
          const round = kind === "star-burst" || kind === "edisi-terbatas";
          const width = round ? 15 : 20;
          const height = width * (round ? 1 : 0.44) * DESK_ASPECT;
          const [cx, cy] = [16 + (i % 4) * 22.7, 20 + Math.floor(i / 4) * 30];
          return sticker(kind, [cx - width / 2, cy - height / 2, width, height], color, label, i % 2 ? 4 : -4);
        }),
      ]),
    ],
  };
}

/** Kalender kartu: dua belas tempat duduk, satu warna tinta. */
export function ringDraft(year = defaultYear()): Draft {
  const chairs = [
    "Kursi plastik",
    "Bangku warung",
    "Kursi goyang",
    "Sofa ruang tamu",
    "Kursi teras",
    "Kursi bar",
    "Bangku taman",
    "Kursi sekolah",
    "Kursi pantai",
    "Dingklik",
    "Kursi tukang cukur",
    "Kursi lipat",
  ];
  const card = "#fbfaf5";
  return {
    title: "Duduk Dulu",
    subtitle: `Kalender kartu ${year}`,
    pages: [
      sheet("#ffffff", [
        text(`${String(year).slice(0, 2)}\n${String(year).slice(2)}`, [6, 16, 88], "potong", 213, INK, { align: "center" }),
        text("DUDUK DULU", [10, 88, 80], "potong", 24, BLUE, { align: "center" }),
      ]),
      ...MONTHS.map((name, m) =>
        sheet(card, [
          image(`/art/kursi-${m + 1}.svg`, chairs[m], [10, 10.5, 80, 39.2]),
          text(chairs[m], [10, 50.6, 80], "mesintik", 9.5, BLUE),
          text(name, [10, 55, 58], "grotesk", 25, INK, { weight: "bold" }),
          text(String(year), [64, 55, 26], "grotesk", 25, "#8d9196", { align: "right" }),
          dates(m + 1, [7, 62.5, 86, 33], INK, BLUE, year),
        ])
      ),
    ],
  };
}

/** Warna kartu diorama dari sampul sampai Desember, lalu warna tulisannya. */
const REEF: Array<[ground: string, ink: string, accent: string]> = [
  [PAPER, INK, RED],
  ["#ffd02e", INK, "#b8230f"],
  ["#ffb3cf", INK, "#b8230f"],
  ["#a9d8c4", INK, "#b8230f"],
  ["#ff8a5c", INK, "#7a1206"],
  ["#c9b6ea", INK, "#a51d4d"],
  ["#ffa94d", INK, "#9c1f0c"],
  ["#d3e27a", INK, "#b8230f"],
  ["#b53420", PAPER, YELLOW],
  ["#f2c29a", INK, "#b8230f"],
  ["#f29ac0", INK, "#9c1f0c"],
  ["#f7dc6a", INK, "#b8230f"],
  ["#8ec4dd", INK, "#9c1f0c"],
];

/** Kalender diorama: menyelam makin dalam tiap bulan. */
export function dioramaDraft(year = defaultYear()): Draft {
  const layer = (i: number) => image(`/art/laut-${i + 1}.svg`, `Dasar laut lapis ${i + 1}`, [0, 0, 100, 100]);
  return {
    title: "Menyelam Setahun",
    subtitle: `Kalender diorama ${year}`,
    pages: [
      sheet(REEF[0][0], [
        layer(0),
        text("MENYELAM SETAHUN", [8, 59, 84], "potong", 36, "#0f2f57", { align: "center" }),
        text(`Kalender ${year}`, [8, 82, 84], "spidol", 15, RED, { align: "center" }),
      ]),
      ...MONTHS.map((name, m) => {
        const [ground, ink, accent] = REEF[m + 1];
        return sheet(ground, [
          layer(m + 1),
          text(name.toUpperCase(), [8, 55.6, 60], "potong", 22, ink),
          text(String(year), [68, 56.4, 24], "mesintik", 12, ink, { align: "right" }),
          dates(m + 1, [6.5, 63, 87, 27.6], ink, accent, year),
        ]);
      }),
      sheet("#e9c07c", [
        text("BULANNYA HABIS? CABUT, PINDAH KE BELAKANG", [8, 81, 84], "potong", 15, "#0f2f57", { align: "center" }),
      ]),
    ],
  };
}
