/**
 * Tutorial merakit untuk PDF: tiap langkah punya teks dan gambar. Gambarnya
 * bukan ilustrasi terpisah, melainkan model lipatan yang sama dengan simulator,
 * dihentikan di saat yang tepat.
 */
import type { ZineTemplateId } from "@/types/zine";
import { FLEX_LEAVES, FLEX_STATES, TRI_H, type LeafState } from "./flexagon.ts";
import {
  createFoldModel,
  flexPanels,
  tunnelPanels,
  wing,
  type FlexMoment,
  type FoldPanel,
  type Vec3,
} from "./fold.ts";
import { TUNNEL_ASPECT, TUNNEL_LAYERS, WALL } from "./tunnel.ts";
import { deskTutorial, dioramaTutorial, ringTutorial } from "./tutorial-calendars.ts";
import { pocketTutorial } from "./tutorial-pocket.ts";
import { stitchTutorial } from "./tutorial-stitch.ts";

export type Mark = "lembah" | "gunung" | "tekan" | "arah" | "potong";

export interface Quad extends FoldPanel {
  corners: [Vec3, Vec3, Vec3, Vec3];
  /** Diwarnai: bidang yang dilem, atau lubang yang dibuang. */
  tint?: "lem" | "buang";
  badge?: { text: string; at: Vec3 };
}

export interface Figure {
  quads: Quad[];
  /** Kemiringan pandangan (radian): naik-turun, lalu kiri-kanan. */
  view: { x: number; y: number };
  /** Quad digambar menurut urutannya, bukan menurut jaraknya. */
  ordered?: boolean;
  /** Jarak kamera; kosong berarti tanpa perspektif. */
  camera?: number;
  lines?: Array<{ points: Vec3[]; mark: Mark }>;
  labels?: Array<{ at: Vec3; text: string }>;
}

export interface TutorialStep {
  title: string;
  text: string;
  figures: Figure[];
  /** Gambarnya disusun ke bawah, untuk bentuk yang memanjang. */
  column?: boolean;
}

export interface Tutorial {
  /** Satu kalimat pengantar sesudah daftar alat. */
  note: string;
  tools: string;
  steps: TutorialStep[];
  trouble: Array<[problem: string, fix: string]>;
}

const LAYER = 0.02;

/* -------------------------------------------------------- Zine Tanpa Ujung */

const DESK = { x: -0.5, y: 0.06 };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const pointAt = (radius: number, degrees: number, z = 0.04): Vec3 => [
  radius * Math.cos((degrees * Math.PI) / 180),
  radius * Math.sin((degrees * Math.PI) / 180),
  z,
];

/** Arah rusuk (derajat) yang ditekan supaya halaman berikutnya terbuka. */
export function pressEdges(step: number): number[] {
  const valley = (leaf: LeafState) => (((leaf.tip + 60 * leaf.side) % 360) + 360) % 360;
  return [...new Set(FLEX_STATES[step].map(valley))].sort((a, b) => a - b);
}

function flexTutorial(): Tutorial {
  const model = createFoldModel("flexagon", 1 / TRI_H, 3);
  const quads = (moment: FlexMoment, options: { numbers?: boolean; glue?: string[] } = {}): Quad[] =>
    flexPanels(moment, LAYER).map((corners, i): Quad => {
      const panel = model.panels[i];
      const leaf = i % FLEX_LEAVES;
      const [a, b, , d] = corners;
      // Nomor digeser ke puncak segitiga supaya tidak menutupi tulisan LEM.
      const flat = flexPanels({ half: 1 }, 0)[i];
      const tip = [a, b, d][[flat[0], flat[1], flat[3]].findIndex((p) => Math.abs(p[0] - ((leaf + 1) / 2 - 1)) < 1e-6)];
      const at = [0, 1, 2].map((k) => lerp((a[k] + b[k] + d[k]) / 3, tip[k], 0.5)) as Vec3;
      return {
        ...panel,
        corners,
        ...(options.numbers ? { badge: { text: String(leaf + 1), at } } : {}),
        ...(options.glue?.includes(panel.id) ? { tint: "lem" as const } : {}),
      };
    });
  /** Jejak satu titik daun dari satu saat ke saat lain, jadi panah gerak. */
  const trace = (leaf: number, corner: number, from: FlexMoment, to: FlexMoment) => {
    const at = (k: number): FlexMoment => {
      const value = (key: "half" | "first" | "second" | "lift" | "tab") => lerp(from[key] ?? 0, to[key] ?? 0, k);
      return { half: value("half"), first: value("first"), second: value("second"), lift: value("lift"), tab: value("tab") };
    };
    return {
      points: Array.from({ length: 13 }, (_, i) => flexPanels(at(i / 12), 0)[leaf][corner]),
      mark: "arah" as const,
    };
  };
  const pressed = (step: number) =>
    pressEdges(step).map((a) => ({ points: [pointAt(0.05, a), pointAt(1, a)], mark: "tekan" as const }));
  const flat = { half: 1 };
  const rolled = { half: 1, first: 1, second: 1, tab: 1 };
  const page = (step: number): Figure => ({
    quads: quads({ ...rolled, flex: { step, swing: 0 } }),
    view: DESK,
    lines: pressed(step),
  });
  const bend = (step: number, swing: number): Figure => ({
    quads: quads({ ...rolled, flex: { step, swing } }),
    view: { x: -0.75, y: 0.06 },
  });
  const inside = model.panels.map((p) => p.id);
  // Garis pendek di antara dua daun: baris atas (1) atau bawah (-1).
  const hinges = (row: 1 | -1) => Array.from({ length: 9 }, (_, i) => {
    const y = (k: number) => (k % 2 === 0 ? 0 : TRI_H * row);
    return { points: [[(i + 1) / 2 - 1, y(i + 1), 0.03], [(i + 2) / 2 - 1, y(i + 2), 0.03]] as Vec3[], mark: "lembah" as const };
  });

  return {
    note: "Tunggu lem kering sebelum lanjut ke langkah berikutnya.",
    tools: "gunting, penggaris, bolpoin habis, lem kertas, pensil, buku tebal",
    steps: [
      {
        title: "Gunting satu pita",
        text: "Potong tepat di garis putus-putus paling luar. Hasilnya satu pita berisi dua baris segitiga. Lembar ini memuat dua pita kembar; simpan yang satu lagi untuk zine kedua.",
        figures: [{ quads: quads({ half: 0 }), view: { x: 0, y: 0 } }],
      },
      {
        title: "Gores semua garis lipat",
        text: "Tempelkan penggaris di garis panjang tengah (merah) dan semua garis pendek (biru), lalu gores dengan bolpoin habis. Cukup menekan kertas, jangan sampai sobek. Garis yang digores melipat lurus sendiri.",
        figures: [
          {
            quads: quads({ half: 0 }),
            view: { x: 0, y: 0 },
            lines: [...hinges(1), ...hinges(-1), { points: [[-1, 0, 0.03], [4, 0, 0.03]], mark: "gunung" }],
          },
        ],
      },
      {
        title: "Lipat dua memanjang",
        column: true,
        text: "Pegang pita dengan tulisan LEM di baris atas. Tekuk baris bawah ke belakang di garis panjang tengah, sampai gambar ada di kedua sisi luar dan bagian putih tersembunyi di dalam.",
        figures: [
          {
            quads: quads({ half: 0.42 }),
            view: { x: -0.95, y: 0.06 },
            lines: [trace(FLEX_LEAVES + 5, 3, { half: 0.05 }, { half: 0.75 })],
          },
          { quads: quads(flat), view: DESK },
        ],
      },
      {
        title: "Lem bagian dalamnya",
        text: "Buka lagi. Ratakan lem tipis di seluruh bagian putih, sampai ke tepi. Lipat kembali, usap dari tengah ke luar, lalu tindih buku 10 menit. Lem yang terlalu banyak membuat pita bergelombang.",
        figures: [{ quads: quads({ half: 0.3 }, { glue: inside }), view: { x: -0.35, y: Math.PI - 0.2 } }],
      },
      {
        title: "Beri nomor dan lemaskan",
        text: "Tulis nomor 1 sampai 10 dengan pensil seperti di gambar, tulisan LEM ada di nomor 1 dan 10. Tekuk setiap garis pendek ke depan sampai rata, buka, lalu ke belakang sampai rata. Jangan dilewati: ini yang membuat zinenya mudah dibuka.",
        figures: [{ quads: quads(flat, { numbers: true }), view: { x: 0, y: 0 }, lines: hinges(1) }],
      },
      {
        title: "Lipatan pertama",
        text: "Letakkan pita di meja dengan nomor menghadapmu. Tahan segitiga 1, 2, 3. Angkat semua sisanya dan lipat menimpa ke atas, di garis antara nomor 3 dan 4.",
        figures: [
          {
            quads: quads({ half: 1, first: 0.3 }, { numbers: true }),
            view: DESK,
            lines: [trace(9, 1, { half: 1, first: 0.3 }, { half: 1, first: 0.8 })],
          },
          { quads: quads({ half: 1, first: 1 }, { numbers: true }), view: DESK },
        ],
      },
      {
        title: "Lipatan kedua",
        text: "Hitung tiga segitiga berikutnya: 4, 5, 6. Lipat sisanya menimpa ke atas sekali lagi, di garis antara nomor 6 dan 7. Bentuk segi enamnya mulai terlihat.",
        figures: [
          {
            quads: quads({ half: 1, first: 1, second: 0.3 }, { numbers: true }),
            view: DESK,
            lines: [trace(9, 1, { half: 1, first: 1, second: 0.3 }, { half: 1, first: 1, second: 0.75 })],
          },
          { quads: quads({ half: 1, first: 1, second: 0.85, lift: 0.4 }, { numbers: true }), view: DESK },
        ],
      },
      {
        title: "Selipkan ujungnya",
        text: "Angkat segitiga 1 sebentar. Masukkan segitiga 9 ke bawahnya, lalu turunkan lagi segitiga 1. Sekarang segi enamnya utuh dan hanya nomor 10 yang menjulur keluar.",
        figures: [
          { quads: quads({ half: 1, first: 1, second: 1, lift: 0.4 }, { numbers: true }), view: DESK },
          { quads: quads({ half: 1, first: 1, second: 1 }, { numbers: true }), view: DESK },
        ],
      },
      {
        title: "Kunci dengan lem",
        text: "Oleskan lem di tulisan LEM nomor 1. Tekuk segitiga 10 menimpa ke atasnya, sehingga kedua tulisan LEM berhadapan. Tekan sampai kering. Jangan sampai lem merembes ke segitiga sebelah.",
        figures: [
          {
            quads: quads({ half: 1, first: 1, second: 1, tab: 0.35 }, { glue: ["daun-0-depan", "daun-9-depan"], numbers: true }),
            view: DESK,
            lines: [trace(9, 3, { half: 1, first: 1, second: 1, tab: 0.35 }, { half: 1, first: 1, second: 1, tab: 0.85 })],
          },
          { quads: quads(rolled), view: DESK },
        ],
      },
      {
        title: "Cek kedua sisinya",
        text: "Satu sisi harus menampilkan halaman 1 utuh (kiri). Baliknya halaman 3, tapi segitiganya teracak (kanan). Itu memang benar, bukan salah lipat. Kalau tidak ada sisi yang utuh, buka lemnya sebelum kering dan ulangi dari langkah 6.",
        figures: [
          { quads: quads(rolled), view: DESK },
          { quads: quads(rolled), view: { x: -0.3, y: Math.PI } },
        ],
      },
      {
        title: "Tekan tiga rusuk",
        text: "Pegang halaman 1 tegak. Tekan ke bawah tiga rusuk merah: ke sudut kanan, kiri atas, dan kiri bawah. Tiga rusuk lainnya naik sendiri, sampai kertasnya jadi tiga sirip.",
        figures: [page(0), bend(0, 0.72)],
      },
      {
        title: "Rekahkan dari tengah",
        text: "Saat ketiga sirip rapat, puncak tengahnya bisa dibuka. Masukkan ujung jari ke celahnya dan dorong ke luar, seperti membuka kuncup bunga. Halaman 2 yang tersembunyi muncul.",
        figures: [bend(0, 1.3), bend(0, 1.65)],
      },
      {
        title: "Lanjut ke halaman 3",
        text: "Ratakan halaman 2. Rusuk yang ditekan sekarang bergeser satu: ke sudut kiri, kanan atas, dan kanan bawah. Tekan, rapatkan, rekahkan lagi dari tengah.",
        figures: [page(1), page(2)],
      },
      {
        title: "Kembali ke halaman 1",
        text: "Di halaman 3, tekan lagi rusuk ke sudut kanan, kiri atas, dan kiri bawah. Halaman 1 muncul kembali dalam keadaan miring; putar zinenya sampai tegak. Begitu seterusnya, tanpa ujung.",
        figures: [bend(2, 0.72), { quads: quads(rolled), view: DESK }],
      },
    ],
    trouble: [
      ["Tengahnya tidak mau terbuka", "Kamu menekan tiga rusuk yang salah. Ratakan lagi, lalu tekan tiga rusuk di antaranya."],
      ["Terasa kaku atau mau sobek", "Lipatannya belum lemas. Tekuk semua garis pendek bolak-balik beberapa kali lagi."],
      ["Gambar di satu sisi teracak", "Itu sisi belakang, memang selalu begitu. Sisi yang utuh adalah sisi depan."],
      ["Segi enamnya tidak pas menutup", "Ada lipatan yang meleset dari garisnya. Lipat ulang tepat di garis goresan."],
      ["Ada segitiga yang menempel", "Lemnya merembes. Selipkan kertas tipis atau penggaris pelan-pelan sampai lepas."],
    ],
  };
}

/* --------------------------------------------------------- Zine Terowongan */

const HALF = TUNNEL_ASPECT / 2;
const ABOVE = { x: 0.35, y: 0.5 };

function tunnelTutorial(): Tutorial {
  const model = createFoldModel("tunnel-book", TUNNEL_ASPECT, TUNNEL_LAYERS);
  const panelsOf = (i: number) => (i === 0 ? model.panels.slice(0, 1) : model.panels.slice(1 + (i - 1) * 7, 1 + i * 7));
  const layer = (
    i: number,
    at: Vec3,
    fold: number,
    depth: number,
    options: { glue?: boolean; solid?: boolean; badge?: boolean } = {}
  ): Quad[] =>
    tunnelPanels(i, at, fold, depth, LAYER * 0.3).map((corners, k): Quad => {
      const panel = panelsOf(i)[k];
      return {
        ...panel,
        corners,
        ...(options.glue && panel.id.endsWith("tab") ? { tint: "lem" as const } : {}),
        ...(options.solid && k === 0 ? { tint: "buang" as const } : {}),
        ...(options.badge && k === 0
          ? { badge: { text: String(i + 1), at: (fold > 0.5
              ? // Sayapnya menutupi sudut kiri, jadi nomornya pindah ke tepi atas.
                [at[0] - HALF * 0.3, at[1] + 0.5, at[2]]
              : [at[0] - HALF * 0.9, at[1] + 0.4, at[2]]) as Vec3 } }
          : {}),
      };
    });
  /** Beberapa lapis berderet, digambar dari belakang; angka = jarak dari lapis paling depan. */
  const stack = (from: number, depth: number, options: { glue?: number; apart?: number } = {}): Quad[] =>
    Array.from({ length: TUNNEL_LAYERS - from }, (_, k) => TUNNEL_LAYERS - 1 - k).flatMap((i) => {
      const lifted = i === from ? (options.apart ?? 0) : 0;
      return layer(i, [0, 0, -(i - from) * depth + lifted], 1, depth, { glue: options.glue === i, badge: true });
    });
  const folds = [0, WALL / 2, WALL].flatMap((step, k) =>
    [-1, 1].map((side) => ({
      points: [[side * (HALF + step), 0.5, 0.01], [side * (HALF + step), -0.5, 0.01]] as Vec3[],
      mark: (k === 1 ? "gunung" : "lembah") as Mark,
    }))
  );
  const pushing = (from: number, to: number): NonNullable<Figure["lines"]> => [
    { points: [[HALF * 0.55, 0.62, from], [HALF * 0.55, 0.62, to]], mark: "arah" },
  ];
  const profile = wing(1, WALL * 0.75);
  const top = (side: number) => profile.map(([x, z]): Vec3 => [side * (HALF * 0.55 + x), 0, z]);

  return {
    note: "Paling lama di langkah 3, jadi jangan terburu-buru.",
    tools: "cutter tajam, alas potong, penggaris besi, bolpoin habis, lem kertas, pensil",
    steps: [
      {
        title: "Potong garis luar",
        column: true,
        text: "Pisahkan keenam lapis di garis luarnya. Lapis 1 (bingkai) tidak punya sayap; lapis 2 sampai 6 punya sayap di kiri dan kanan. Tulis nomornya dengan pensil di balik tiap lapis.",
        figures: [
          { quads: layer(0, [0, 0, 0], 0, 0, { solid: true, badge: true }), view: { x: 0, y: 0 } },
          { quads: layer(1, [0, 0, 0], 0, 0, { solid: true, badge: true }), view: { x: 0, y: 0 } },
        ],
      },
      {
        title: "Gores garis lipat sayap",
        text: "Tiap sayap punya tiga garis. Gores semuanya memakai penggaris dan bolpoin habis. Garis putus-putus (di gambar biru) nanti ditekuk ke arah gambar. Garis titik-strip (merah) sebaliknya.",
        figures: [{ quads: layer(3, [0, 0, 0], 0, 0, { solid: true, badge: true }), view: { x: 0, y: 0 }, lines: folds }],
      },
      {
        title: "Buang bagian lubang",
        column: true,
        text: "Potong di dalam garis lubang dengan cutter dan alas. Mulai dari lekukan kecil, garis panjang terakhir. Iris dua atau tiga kali dengan tekanan ringan. Lapis 6 tidak dilubangi.",
        figures: [
          { quads: layer(2, [0, 0, 0], 0, 0, { solid: true, badge: true }), view: { x: 0, y: 0 } },
          { quads: layer(2, [0, 0, 0], 0, 0, { badge: true }), view: { x: 0, y: 0 } },
        ],
      },
      {
        title: "Tekuk sayap ke depan",
        text: "Hadapkan gambar ke arahmu, lalu tekuk sayap mendekat ke arahmu, bukan ke belakang. Sisi yang berwarna harus jadi dinding bagian dalam. Kerjakan untuk lapis 2 sampai 6.",
        figures: [
          { quads: layer(1, [0, 0, 0], 0.35, WALL * 0.75, { badge: true }), view: ABOVE, ordered: true },
          { quads: layer(1, [0, 0, 0], 1, WALL * 0.75, { badge: true }), view: ABOVE, ordered: true },
        ],
      },
      {
        title: "Cocokkan bentuk sayapnya",
        text: "Dilihat dari atas, tiap sayap harus seperti ini: lipatan tengah menonjol ke dalam, dan tab lem di ujung juga mengarah ke dalam. Rapatkan sekali sampai rata, lalu buka lagi.",
        figures: [
          {
            quads: [],
            view: { x: Math.PI / 2, y: 0 },
            lines: [
              { points: [top(-1)[0], top(1)[0]], mark: "potong" },
              { points: top(-1), mark: "potong" },
              { points: top(1), mark: "potong" },
            ],
            labels: [
              { at: [0, 0, -0.06], text: "lapis, gambar menghadap ke bawah" },
              { at: [0, 0, WALL * 0.44], text: "lipatan tengah ke dalam" },
              { at: [0, 0, WALL * 0.82], text: "tab lem ke dalam" },
            ],
          },
        ],
      },
      {
        title: "Susun tanpa lem dulu",
        text: "Jajarkan dari 1 di depan sampai 6 di belakang, semua gambar menghadapmu. Intip dari depan. Kalau ada lapis yang tertukar atau terbalik, masih mudah dibetulkan sekarang.",
        figures: [{ quads: stack(0, WALL * 1.5), view: { x: 0.35, y: 0.62 }, ordered: true }],
      },
      {
        title: "Lem lapis 6 ke lapis 5",
        text: "Mulai dari paling belakang. Oleskan lem di sisi depan kedua tab lapis 6 (bagian merah muda). Tempelkan ke punggung lapis 5, rata di tepi kiri, kanan, atas, dan bawah. Tahan satu menit.",
        figures: [
          { quads: layer(5, [0, 0, 0], 1, WALL * 0.75, { glue: true, badge: true }), view: ABOVE, ordered: true },
          {
            quads: stack(4, WALL * 0.75, { glue: 5, apart: 0.55 }),
            view: ABOVE,
            ordered: true,
            lines: pushing(0.55, 0.08),
          },
        ],
      },
      {
        title: "Ulangi maju ke depan",
        text: "Dengan cara yang sama: tab lapis 5 ke punggung lapis 4, tab lapis 4 ke punggung lapis 3, lalu tab lapis 3 ke punggung lapis 2. Tunggu tiap sambungan kering sebelum lanjut.",
        figures: [
          { quads: stack(3, WALL * 0.75, { glue: 4, apart: 0.55 }), view: ABOVE, ordered: true, lines: pushing(0.55, 0.08) },
          { quads: stack(1, WALL * 0.75, { glue: 2, apart: 0.55 }), view: ABOVE, ordered: true, lines: pushing(0.55, 0.08) },
        ],
      },
      {
        title: "Tutup dengan bingkai",
        text: "Terakhir, oleskan lem di tab lapis 2 dan tempelkan punggung lapis 1. Periksa dari depan: tab lem harus tertutup pinggir bingkai, tidak mengintip di lubang.",
        figures: [
          { quads: stack(0, WALL * 0.75, { glue: 1, apart: 0.6 }), view: ABOVE, ordered: true, lines: pushing(0.6, 0.08) },
        ],
      },
      {
        title: "Rapatkan dan tindih",
        text: "Dorong bingkai dan layar belakang sampai rata. Lipatan tengah dinding harus masuk ke dalam. Tindih buku 15 menit supaya lemnya kuat dan lipatannya tajam.",
        figures: [{ quads: stack(0, WALL * 0.1).map((q) => ({ ...q, badge: undefined })), view: ABOVE, ordered: true, lines: pushing(0.7, 0.1) }],
      },
      {
        title: "Tarik jadi terowongan",
        text: "Pegang bingkai dengan satu tangan dan layar belakang dengan tangan lain, lalu tarik pelan sampai dindingnya tegang. Berdirikan di meja.",
        figures: [{ quads: stack(0, WALL * 0.95), view: { x: 0.35, y: 0.55 }, ordered: true }],
      },
      {
        title: "Intip dari depan",
        text: "Dekatkan mata ke lubang bingkai dan geser kepala sedikit ke kiri dan kanan. Taruh lampu atau senter di belakang atau di atasnya supaya lapis dalamnya terang.",
        figures: [{ quads: stack(0, WALL * 0.95).map((q) => ({ ...q, badge: undefined })), view: { x: 0, y: 0 }, ordered: true, camera: 5 }],
      },
    ],
    trouble: [
      ["Tidak bisa rata saat ditutup", "Lipatan tengah dinding menekuk ke luar. Dorong ke dalam dengan jari, lalu rapatkan lagi."],
      ["Terowongannya miring atau terpuntir", "Tab ditempel tidak rata. Selama lem basah, luruskan tepi atas dan bawah semua lapis di meja."],
      ["Siluetnya melengkung", "Kertasnya terlalu tipis. Pakai minimal 160 gsm, atau tempel dua lembar sebelum dipotong."],
      ["Potongan lubang tidak sengaja putus", "Sambung dengan selotip dari balik. Dari depan tidak terlihat."],
      ["Lapis belakang gelap", "Tarik sampai penuh dan beri cahaya dari atas. Sisi atasnya memang terbuka."],
    ],
  };
}

/** Tutorial bergambar untuk template yang tidak cukup dijelaskan dengan satu diagram. */
export function tutorialFor(template: ZineTemplateId): Tutorial | null {
  if (template === "flexagon") return flexTutorial();
  if (template === "tunnel-book") return tunnelTutorial();
  if (template === "desk-calendar") return deskTutorial();
  if (template === "ring-calendar") return ringTutorial();
  if (template === "diorama-calendar") return dioramaTutorial();
  if (template === "pocket-comic") return pocketTutorial();
  if (template === "stitch-card") return stitchTutorial();
  return null;
}
