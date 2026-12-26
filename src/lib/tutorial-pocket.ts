/** Tutorial menjilid Komik Saku. Gambarnya memakai panel yang sama dengan simulator. */
import { createFoldModel, type Vec3 } from "./fold.ts";
import { pocketPanels, upright, type PocketMoment } from "./fold-pocket.ts";
import { PIERCE_MM, POCKET_ASPECT, POCKET_PAGE_MM } from "./pocket.ts";
import type { Figure, Quad, Tutorial } from "./tutorial.ts";

type Lines = NonNullable<Figure["lines"]>;

const TOTAL = 36;
const FOLDS = 8;
const H = 1 / POCKET_ASPECT;
const FRONT = { x: 0, y: 0 };
const BACK = { x: 0, y: Math.PI };
/** Punggung buku menghadap kita. */
const SPINE = { x: 0.28, y: 0.85 };

export function pocketTutorial(): Tutorial {
  const model = createFoldModel("pocket-comic", POCKET_ASPECT, TOTAL);
  const leaves = (k: number) => model.panels.slice(3 + k * 2, 5 + k * 2);

  /** Satu lembar isi dengan lipatan di (x, y, z); `open` 1 terbentang, 0 terlipat. */
  const sheet = (k: number, [x, y, z]: Vec3, open: number, badge = ""): Quad[] => {
    const a = Math.PI * open;
    const [left, right] = leaves(k);
    return [
      { ...right, corners: upright([x, z], [x + 1, z], H, y) },
      {
        ...left,
        corners: upright([x + Math.cos(a), z + Math.sin(a) + 0.012], [x, z + 0.012], H, y),
      },
    ].map((q, i) => (badge && i === 1 ? { ...q, badge: { text: badge, at: [x + Math.cos(a) * 0.5, y - H * 0.16, z + Math.sin(a) * 0.5 + 0.02] as Vec3 } } : q));
  };
  const book = (moment: PocketMoment, gap: number, parts: { cover?: boolean; pages?: boolean } = {}): Quad[] => {
    const corners = pocketPanels(FOLDS, H, moment, gap);
    const quad = (i: number): Quad => ({ ...model.panels[i], corners: corners[i] });
    const all = Array.from({ length: FOLDS * 2 }, (_, i) => i);
    // Dari yang paling jauh ke yang paling dekat: tumpukan kanan, lalu tumpukan kiri.
    const right = all.filter((i) => !moment.turned(i)).reverse();
    const left = all.filter((i) => moment.turned(i));
    const pages = parts.pages === false ? [] : [...right, ...left].map((i) => quad(i + 3));
    if (parts.cover === false) return pages;
    return moment.cover === 1 ? [quad(2), quad(1), quad(0), ...pages] : [quad(2), ...pages, quad(1), quad(0)];
  };
  const closed: PocketMoment = { cover: 0, turned: () => 0 };
  const flat: PocketMoment = { cover: 1, turned: () => 0 };
  const GAP = 0.0032;
  const THICK = GAP * (FOLDS * 2 + 1);
  const glue = (z = THICK): Quad => ({
    id: "lem-depan",
    front: { page: "punggung-dalam", uv: [[0, 1], [1, 1], [1, 0], [0, 0]] },
    back: { page: "punggung-dalam", uv: [[1, 1], [0, 1], [0, 0], [1, 0]] },
    tint: "lem",
    corners: upright([-0.004, 0], [-0.004, z], H),
  });
  /** Buku tebal polos yang melayang di atas komiknya: beban untuk menindih. */
  const weight = (z: number): Quad[] => {
    const [x0, x1, y0, y1, up] = [-0.12, 1.12, 0.1, -H - 0.1, z + 0.22];
    const plain = (id: string, corners: Quad["corners"]): Quad => ({
      id,
      front: { page: null, uv: glue().front.uv },
      back: { page: null, uv: glue().back.uv },
      corners,
    });
    return [
      plain("beban-kiri", [[x0, y0, up], [x0, y0, z], [x0, y1, z], [x0, y1, up]]),
      plain("beban-bawah", [[x0, y1, up], [x1, y1, up], [x1, y1, z], [x0, y1, z]]),
      plain("beban-atas", [[x0, y0, up], [x1, y0, up], [x1, y1, up], [x0, y1, up]]),
    ];
  };
  const mark = (kind: Lines[number]["mark"], points: Vec3[]): Lines[number] => ({ mark: kind, points });
  const arrow = (...points: Vec3[]) => mark("arah", points);
  /** Tusukan di lipatan, digambar jarang supaya tetap terbaca. */
  const holes = (x: number, z: number): Lines => {
    const count = Math.floor(POCKET_PAGE_MM.h / PIERCE_MM / 2);
    return Array.from({ length: count }, (_, i) => {
      const y = -((i + 0.5) / count) * H;
      return mark("tekan", [[x, y, z], [x, y - 0.012, z]]);
    });
  };
  const outline = ([x0, y0, x1, y1]: [number, number, number, number], z: number) =>
    mark("potong", [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, y0, z]]);
  const spread: PocketMoment = { cover: 1, turned: (i) => (i < 7 ? 1 : 0) };

  const tutorial: Tutorial = {
    note: `Contoh gambarnya buku ${TOTAL - 4} halaman, jadi ${FOLDS} lembar lipat. Yang lebih tipis atau lebih tebal langkahnya sama.`,
    tools: "cutter, penggaris besi, alas potong, jarum atau pin, alas busa atau kardus tebal, bolpoin habis, lem PVA, kuas, dua penjepit kertas, buku berat",
    steps: [
      {
        title: "Pisahkan sampul dan isi",
        text: "Lembar 1 adalah sampul, di kertas yang lebih tebal: sampul belakang di kiri, punggung sempit di tengah, sampul depan di kanan. Lembar berikutnya isi. Tiap lembar isi memuat empat halaman berurutan.",
        figures: [
          { quads: book(flat, GAP, { pages: false }), view: BACK },
          { quads: sheet(0, [0, 0, 0], 1), view: BACK },
        ],
      },
      {
        title: "Cek depan dan baliknya",
        text: "Pegang lembar isi pertama ke cahaya. Isi 4 dan Isi 1 ada di satu sisi, Isi 2 dan Isi 3 di sisi lainnya, semua tegak. Kalau baliknya terbalik kepala, printernya membalik di sisi panjang.",
        figures: [
          { quads: sheet(0, [0, 0, 0], 1), view: BACK },
          { quads: sheet(0, [0, 0, 0], 1), view: FRONT },
        ],
      },
      {
        title: "Potong lembar isi",
        text: "Potong tepat di garis luar dengan penggaris besi. Kerjakan dua atau tiga lembar sekaligus, jangan lebih, supaya ukurannya sama. Garis merah di tengah garis lipat, jangan ikut dipotong.",
        figures: [
          {
            quads: sheet(1, [0, 0, 0], 1),
            view: BACK,
            lines: [outline([-1, 0, 1, -H], -0.02), mark("gunung", [[0, 0, -0.02], [0, -H, -0.02]])],
          },
        ],
      },
      {
        title: "Lipat satu per satu",
        text: "Lipat dua tiap lembar SENDIRI-SENDIRI, nomor terkecil di luar menghadap kamu. Pertemukan dulu kedua sudutnya, baru tekan lipatannya dengan punggung kuku atau sendok sampai tajam.",
        figures: [
          { quads: sheet(0, [0, 0, 0], 0.62), view: { x: 0.25, y: -0.35 } },
          { quads: sheet(0, [0, 0, 0], 0.05), view: { x: 0.2, y: 0.3 } },
        ],
      },
      {
        title: "Tusuk lipatannya",
        text: "Buka lagi lembarnya di atas busa. Dari sisi dalam, tusuk tepat di garis lipat tiap 5 mm dari atas sampai bawah. Lewat lubang inilah lem mencapai halaman dalam. Tanpa tusukan, halaman tengahnya lepas.",
        figures: [
          { quads: sheet(0, [0, 0, 0], 1), view: FRONT, lines: holes(0, 0.02) },
          { quads: sheet(0, [0, 0, 0], 0.03), view: SPINE, lines: holes(-0.003, 0.006) },
        ],
      },
      {
        title: "Tumpuk, jangan diselipkan",
        text: "Letakkan lipatan berurutan: yang pertama paling atas, semua punggung di kiri. Lipatannya berdiri SEBELAHAN, bukan yang satu masuk ke dalam yang lain seperti booklet staples. Buka cepat dan baca nomornya.",
        figures: [
          {
            quads: Array.from({ length: 5 }, (_, i) => 4 - i).flatMap((k) =>
              sheet(k, [-k * 0.13, k * 0.17, -k * 0.16], 0, String(k + 1))
            ),
            view: { x: 0.18, y: 0.3 },
          },
        ],
      },
      {
        title: "Ratakan lalu jepit",
        text: "Ketukkan punggungnya ke meja, lalu tepi atasnya, sampai semua lipatan sejajar. Jepit di atas dan bawah dengan karton bekas sebagai alas. Punggungnya menonjol sekitar 2 mm dari jepitan.",
        figures: [
          {
            quads: book(closed, GAP * 1.6, { cover: false }),
            view: SPINE,
            lines: [0.16, 0.84].map((v) =>
              mark("potong", [[0.32, -v * H, THICK * 1.7], [0.05, -v * H, THICK * 1.7], [0.05, -v * H, -0.02]])
            ),
          },
        ],
      },
      {
        title: "Lem punggungnya",
        text: "Oleskan lem PVA tipis di punggung (merah muda) dan tekan dengan kuas supaya masuk ke lubang tusukan. Tunggu 15 menit, lalu oles lapis kedua. Dua lapis tipis lebih lentur daripada satu lapis tebal.",
        figures: [
          { quads: [...book(closed, GAP * 1.6, { cover: false }), glue(THICK * 1.6)], view: SPINE },
        ],
      },
      {
        title: "Potong dan gores sampul",
        text: "Potong sampul di garis luarnya. Balik ke sisi dalam, lalu gores dua garis biru dengan bolpoin habis dan penggaris. Jarak kedua garis itu lebar punggungnya. Cocokkan dulu dengan tebal tumpukanmu.",
        figures: [
          {
            quads: book(flat, GAP, { pages: false }),
            view: FRONT,
            lines: [0, -THICK].map((x) => mark("lembah", [[x, 0.03, 0.03], [x, -H - 0.03, 0.03]])),
          },
        ],
      },
      {
        title: "Bungkuskan sampulnya",
        text: "Selagi lapis lem kedua masih basah, letakkan punggung tumpukan di antara kedua garis gores. Naikkan sampul belakang dulu, lalu sampul depan. Tekan punggungnya dengan jari dari atas ke bawah.",
        figures: [
          { quads: [...book({ cover: 0.42, turned: () => 0 }, GAP * 1.4)], view: { x: 0.3, y: 0.12 } },
          { quads: book(closed, GAP * 1.4), view: SPINE },
        ],
      },
      {
        title: "Tindih semalam",
        text: "Selipkan kertas roti atau plastik di antara sampul dan halaman pertama supaya lem yang keluar tidak menempel. Tindih dengan buku berat minimal enam jam. Jangan dibuka untuk mengintip.",
        figures: [
          {
            quads: [...book(closed, GAP * 1.4), ...weight(0.62)],
            view: { x: -1, y: 0.35 },
            lines: [arrow([1.22, -H * 0.5, 0.75], [1.22, -H * 0.5, 0.45], [1.22, -H * 0.5, 0.12])],
          },
        ],
      },
      {
        title: "Rapikan tiga tepi",
        text: "Kalau ada halaman yang menonjol, iris tipis sisi atas, bawah, dan depannya dengan mata cutter baru. Tekan penggaris kuat-kuat, iris berkali-kali dengan ringan. Punggungnya jangan dipotong.",
        figures: [
          {
            quads: book(closed, GAP),
            view: FRONT,
            lines: [mark("potong", [[0, -0.03, 0.1], [0.97, -0.03, 0.1], [0.97, -H + 0.03, 0.1], [0, -H + 0.03, 0.1]])],
          },
        ],
      },
      {
        title: "Buka sampai rata",
        text: "Tekan tiap bentang pelan-pelan dari depan ke belakang supaya punggungnya lemas. Judul ada di kiri dan panelnya di kanan. Kalau pasangannya meleset, ada lipatan yang tertukar urutannya.",
        figures: [{ quads: book(spread, GAP * 0.7), view: { x: -0.3, y: 0.12 } }],
      },
    ],
    trouble: [
      ["Halaman tengah lipatan lepas", "Lemnya tidak masuk. Tusuk lagi lipatannya dari dalam, oles lem tipis dari punggung, tindih semalam."],
      ["Punggung sampulnya kebesaran atau sempit", "Kertasmu lebih tipis atau tebal dari perkiraan. Ukur tumpukannya, lalu gores ulang garis kedua sesuai ukuran itu."],
      ["Urutan halamannya loncat", "Ada lembar yang diselipkan atau tertukar. Tiap lipatan harus berisi empat nomor berurutan, misalnya Isi 5 sampai Isi 8."],
      ["Bukunya kaku dan tidak mau rata", "Lemnya terlalu tebal atau bukan PVA. Lem tembak dan lem super mengeras lalu patah saat dibuka."],
      ["Sampulnya retak di punggung", "Belum digores, atau digores di sisi luar. Gores dari sisi dalam sebelum ditekuk."],
    ],
  };
  // Halamannya bertumpuk rapat, jadi urutan gambarnya ditentukan di atas, bukan ditebak dari jaraknya.
  for (const { figures } of tutorial.steps) for (const figure of figures) figure.ordered = true;
  return tutorial;
}
