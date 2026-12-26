/** Tutorial merakit ketiga kalender. Gambarnya memakai gerak yang sama dengan simulator. */
import { DESK_ASPECT, DESK_HOLES, DESK_LEAVES, LEAN, NET, NET_FOLDS, PANEL } from "./desk.ts";
import { DIORAMA_ASPECT, DIORAMA_CARDS, STAND_FOLDS, STAND_NET, STAND_WIDTH } from "./diorama.ts";
import {
  DESK_RING_RADIUS,
  RING_RADIUS,
  deskLeaf,
  deskRings,
  deskStand,
  dioramaCard,
  dioramaStand,
  hang,
  ringCard,
  ringCenters,
} from "./fold-calendars.ts";
import { createFoldModel, type Vec3 } from "./fold.ts";
import { RING_ASPECT, RING_HOLES } from "./ring.ts";
import type { Figure, Mark, Quad, Tutorial } from "./tutorial.ts";

type Lines = NonNullable<Figure["lines"]>;

/** Lingkaran kawat atau lubang; `flat` rebah di bidang kertas, bukan melingkari sumbu x. */
const circle = ([x, y, z]: Vec3, r: number, flat = false, mark: Mark = "potong"): Lines[number] => ({
  mark,
  points: Array.from({ length: 25 }, (_, i): Vec3 => {
    const a = (i / 24) * Math.PI * 2;
    return flat ? [x + r * Math.cos(a), y + r * Math.sin(a), z] : [x, y + r * Math.cos(a), z + r * Math.sin(a)];
  }),
});

const arrow = (points: Vec3[]): Lines[number] => ({ mark: "arah", points });
/** Panah melengkung melewati puncak jilid, dari depan ke belakang. */
const over = (x: number, r: number, from: number, to: number): Lines[number] =>
  arrow(
    Array.from({ length: 15 }, (_, i) => {
      const a = from + ((to - from) * i) / 14;
      return [x, -r * Math.cos(a), r * Math.sin(a)] as Vec3;
    })
  );

const FRONT = { x: 0, y: 0 };

/* ---------------------------------------------------- Kalender Meja Spiral */

export function deskTutorial(): Tutorial {
  const model = createFoldModel("desk-calendar", DESK_ASPECT, 28);
  const w = DESK_ASPECT;
  const apex: Vec3 = [0, 0, 0];
  const leaf = (i: number, corners: Quad["corners"], badge?: string): Quad => ({
    ...model.panels[i],
    corners,
    ...(badge ? { badge: { text: badge, at: corners[3].map((v, k) => v + (corners[1][k] - v) * 0.1) as Vec3 } } : {}),
  });
  const stand = (fold: number, glue = false, at: Vec3 = apex): Quad[] =>
    deskStand(at, fold).map((corners, k): Quad => {
      const panel = model.panels[DESK_LEAVES + k];
      return { ...panel, corners, ...(glue && k === 3 ? { id: "tab-depan", tint: "lem" as const } : {}) };
    });
  /** Kalender yang berdiri, digambar dari belakang; `flips` daun sudah di sisi seberang. */
  const standing = (flips: number, only = DESK_LEAVES): Quad[] => {
    const [front, back, base] = stand(1);
    const behind = Array.from({ length: flips }, (_, i) => flips - 1 - i).map((i) => leaf(i, deskLeaf(i, apex, 1)));
    const before = Array.from({ length: only - flips }, (_, k) => only - 1 - k).map((i) => leaf(i, deskLeaf(i, apex, 0)));
    return [...behind, back, base, front, ...before];
  };
  const fromBehind = (flips: number): Quad[] => {
    const quads = standing(flips);
    const [back, base, front] = quads.slice(flips, flips + 3);
    return [...quads.slice(flips + 3).reverse(), front, base, back, ...quads.slice(0, flips).reverse()];
  };
  const spiral = deskRings(apex).map((c) => circle(c, DESK_RING_RADIUS));
  const loose = deskRings(apex, true).map((c) => circle(c, DESK_RING_RADIUS));
  const ABOVE = { x: 0.3, y: 0.55 };
  const BEHIND = { x: 0.3, y: Math.PI + 0.45 };
  const net: Vec3 = [0, PANEL - NET / 2, 0];
  const folds: Lines = NET_FOLDS.map((v) => ({
    mark: "gunung" as const,
    points: [[-w / 2, v * NET - NET / 2, 0.02], [w / 2, v * NET - NET / 2, 0.02]] as Vec3[],
  }));

  return {
    note: "Jilid spiralnya paling gampang dititipkan ke fotokopian. Kalau mau sendiri, pakai dua ring.",
    tools: "cutter, penggaris besi, alas potong, bolpoin habis, lem kertas, lalu jilid spiral kawat atau pembolong dan dua ring 25 mm",
    steps: [
      {
        title: "Potong ketiga belas daun",
        text: "Potong tepat di garis luarnya, bukan di tepi warnanya: ada 3 mm warna lebih di sekeliling tiap daun. Tiga kotak terakhir di lembar 4 bukan daun, itu stiker penanda. Simpan dulu.",
        figures: [
          {
            quads: [0, 1, 2, 3].map((i) =>
              leaf(i, hang([((i % 2) - 0.5) * (w + 0.12), i < 2 ? 1.06 : -0.06, 0], 0, w), String(i + 1))
            ),
            view: FRONT,
          },
        ],
      },
      {
        title: "Cek balik daunnya",
        text: "Daun pertama: depannya sampul, baliknya gambar Januari. Daun kedua: depannya tanggal Januari, baliknya gambar Februari. Begitu seterusnya. Kedua sisi harus sama-sama tegak bila dibalik seperti buku.",
        figures: [
          { quads: [leaf(0, hang([0, 0.5, 0], 0, w))], view: FRONT },
          { quads: [leaf(0, hang([0, 0.5, 0], 0, w))], view: { x: 0, y: Math.PI } },
        ],
      },
      {
        title: "Potong dan gores dudukan",
        text: "Potong lembar dudukan di garis luarnya. Tempelkan penggaris di ketiga garis lipat (merah), lalu gores dengan bolpoin habis. Karton tebal yang tidak digores akan pecah di lipatannya.",
        figures: [{ quads: stand(0, false, net), view: FRONT, lines: folds }],
      },
      {
        title: "Tekuk jadi segitiga",
        text: "Tekuk ketiga garis menjauhi sisi yang berwarna. Dua panel panjang jadi depan dan belakang, bagian pendek jadi alas. Oleskan lem di tab (merah muda), di sisi yang berwarna.",
        figures: [
          { quads: stand(0.5, true), view: { x: 0.2, y: 0.9 } },
          { quads: stand(0.86, true), view: { x: -0.35, y: 1.05 } },
        ],
      },
      {
        title: "Lem tabnya di dalam",
        text: "Selipkan tab ke balik panel depan, rata dengan tepi bawahnya. Tahan satu menit. Berdirikan di meja: kedua sisi panjangnya harus sama tegak dan puncaknya lurus.",
        figures: [{ quads: [1, 2, 0].map((k) => stand(1)[k]), view: ABOVE, ordered: true }],
      },
      {
        title: "Susun urut",
        text: "Tumpuk daun dari sampul di atas sampai tanggal Desember di bawah, semua tepi atasnya rata. Bolak-balik sekali dari awal sampai akhir. Kalau ada bulan yang tertukar, sekarang saatnya membetulkan.",
        figures: [
          {
            quads: Array.from({ length: 6 }, (_, k) => 5 - k).map((i) =>
              leaf(i, hang([i * 0.09, 0.5 + i * 0.09, -i * 0.05], 0, w))
            ),
            view: { x: -0.35, y: 0.2 },
            ordered: true,
          },
        ],
      },
      {
        title: "Pilihan 1: jilid spiral",
        text: "Bawa daun dan dudukannya ke fotokopian. Minta jilid spiral kawat di tepi PANJANG atas, dengan puncak dudukan ikut dilubangi. Dudukan diletakkan paling belakang, dilipat rata di puncaknya.",
        figures: [{ quads: standing(0), view: ABOVE, ordered: true, lines: spiral }],
      },
      {
        title: "Pilihan 2: dua ring",
        text: "Lubangi sampul di kedua tandanya. Pakai sampul itu sebagai mal untuk daun lain, empat daun sekali tekan. Lubangi juga dudukan di keempat tandanya, lalu pasang dua ring 25 mm.",
        figures: [
          {
            quads: [leaf(0, hang([0, 0.5, 0], 0, w))],
            view: FRONT,
            lines: DESK_HOLES.map((f) => circle([(f - 0.5) * w, 0.5 - 0.0745, 0.02], 0.045, true, "tekan")),
          },
          { quads: standing(0), view: ABOVE, ordered: true, lines: loose },
        ],
      },
      {
        title: "Balik ke seberang",
        text: "Angkat daun paling depan, putar melewati puncak, dan turunkan di sisi belakang. Itu cara ganti bulan. Kalau tersangkut, renggangkan sedikit kawatnya atau rapikan lubangnya.",
        figures: [
          {
            quads: [...standing(0).slice(0, -1), leaf(0, deskLeaf(0, apex, 0.34))],
            view: ABOVE,
            ordered: true,
            lines: [...spiral, over(-w * 0.6, 1.05, 2.1, 2 * Math.PI - LEAN - 0.55)],
          },
        ],
      },
      {
        title: "Satu bulan, dua muka",
        text: "Taruh di tengah meja. Kamu melihat tanggal Januari (kiri), orang di seberang melihat gambar Januari (kanan). Kalau gambarnya beda bulan, ada daun yang terbalik urutannya.",
        figures: [
          { quads: standing(1), view: { x: 0.28, y: 0.4 }, ordered: true, lines: spiral },
          { quads: fromBehind(1), view: BEHIND, ordered: true, lines: spiral },
        ],
      },
      {
        title: "Tandai hari penting",
        text: "Gunting stiker penanda dari sisa lembar 4 dan tempel dengan lem kertas di tanggalnya. Atau cetak lembar 4 sekali lagi di kertas stiker, supaya bisa dipakai tiap bulan.",
        figures: [{ quads: standing(3), view: { x: 0.12, y: 0.12 }, ordered: true, lines: spiral }],
      },
    ],
    trouble: [
      ["Gambar di balik daun terbalik kepala", "Printernya membalik di sisi panjang. Ganti ke balik di sisi pendek, lalu cetak ulang."],
      ["Gambar dan tanggalnya beda bulan", "Ada daun yang tertukar urutannya. Buka jilidnya dan urutkan menurut nama bulan di sisi depan."],
      ["Dudukannya melorot atau merebah", "Kertasnya terlalu tipis. Cetak lembar 5 di art carton 260 gsm, atau tempel karton bekas di dalamnya."],
      ["Daun susah dibalik", "Lubangnya terlalu sempit atau tidak sejajar. Lebarkan sedikit dengan pembolong."],
      ["Ada tepi putih setelah dipotong", "Potongannya di luar garis. Potong sedikit lebih ke dalam, warnanya memang dilebihkan 3 mm."],
    ],
  };
}

/* -------------------------------------------------- Kalender Kartu Cincin */

export function ringTutorial(): Tutorial {
  const model = createFoldModel("ring-calendar", RING_ASPECT, 13);
  const w = RING_ASPECT;
  const card = (i: number, corners: Quad["corners"]): Quad => ({ ...model.panels[i], corners });
  const hung = (flips: number): Quad[] => [
    ...Array.from({ length: flips }, (_, i) => flips - 1 - i).map((i) => card(i, ringCard(i, 1))),
    ...Array.from({ length: 13 - flips }, (_, k) => 12 - k).map((i) => card(i, ringCard(i, 0))),
  ];
  const holes = (x: number, y: number, mark: Mark = "potong") =>
    RING_HOLES.map(([u, v]) => circle([x + (u - 0.5) * w, y - v, 0.02], 0.02, true, mark));
  const rings = ringCenters().map((c) => circle(c, RING_RADIUS));
  const VIEW = { x: 0.1, y: 0.5 };
  const row = (from: number) => [0, 1, 2].map((k) => card(from + k, hang([(k - 1) * (w + 0.06), 0.5, 0], 0, w)));

  return {
    note: "Tidak ada lipatan dan tidak ada lem. Yang menentukan rapinya hanya potongan lurus dan lubang yang sejajar.",
    tools: "cutter, penggaris besi, alas potong, pembolong satu lubang, dua ring buku 25 mm",
    steps: [
      {
        title: "Potong tiap kartu",
        text: "Satu lembar berisi tiga kartu. Potong di garis luarnya dengan penggaris besi, garis panjang dulu, baru yang pendek. Warnanya dilebihkan 3 mm, jadi jangan potong di tepi warna.",
        figures: [{ quads: row(1), view: FRONT, lines: [-1, 0, 1].flatMap((k) => holes(k * (w + 0.06), 0.5)) }],
      },
      {
        title: "Siapkan sampul kalkir",
        text: "Lembar terakhir berisi tiga sampul kembar. Tunggu tintanya benar-benar kering, baru dipotong. Pakai yang paling bersih; dua lainnya cadangan bila tergores. Kertas biasa juga boleh.",
        figures: [{ quads: [1, 0].map((i) => card(i, hang([i === 0 ? 0.12 : -0.1, i === 0 ? 0.46 : 0.5, i === 0 ? 0.05 : 0], 0, w))), view: { x: 0, y: 0.15 }, ordered: true }],
      },
      {
        title: "Buat satu mal lubang",
        text: "Lubangi satu kartu tepat di kedua tandanya. Jepit kartu itu di atas tiga kartu lain, rata di tepi atas dan kiri, lalu lubangi menembus lubang yang sudah ada. Ulangi sampai semua kartu selesai.",
        figures: [{ quads: [card(1, hang([0, 0.5, 0], 0, w))], view: FRONT, lines: holes(0, 0.5, "tekan") }],
      },
      {
        title: "Susun dan pasang ring",
        text: "Urutkan: sampul, Januari, sampai Desember paling belakang. Buka kedua ring, masukkan lewat lubang semua kartu sekaligus, lalu katupkan sampai berbunyi. Ring 25 mm sudah cukup longgar.",
        figures: [{ quads: hung(0), view: VIEW, ordered: true, lines: rings }],
      },
      {
        title: "Gantung atau taruh",
        text: "Gantungkan kedua ringnya di dua paku kecil atau satu gantungan baju. Di meja, sandarkan ke dinding. Di balik sampul kalkir, kartu Januari harus kelihatan membayang.",
        figures: [{ quads: hung(0), view: { x: 0, y: 0.12 }, ordered: true, lines: rings }],
      },
      {
        title: "Ganti bulan",
        text: "Pegang kartu paling depan di tepi bawahnya, putar ke atas melewati ring, dan turunkan di belakang. Tidak ada yang disobek, jadi akhir tahun tinggal dibuka ringnya dan kartunya disimpan.",
        figures: [
          {
            quads: [...hung(1).slice(0, -1), card(1, ringCard(1, 0.32))],
            view: VIEW,
            ordered: true,
            lines: [...rings, over(-w * 0.85, 0.75, 2.1, 5.5)],
          },
          { quads: hung(2), view: VIEW, ordered: true, lines: rings },
        ],
      },
    ],
    trouble: [
      ["Kartunya miring saat digantung", "Kedua lubang tidak sama tinggi. Pakai satu kartu sebagai mal, jangan mengira-ngira."],
      ["Kartu tersangkut saat diputar", "Ringnya terlalu kecil. Pakai 25 mm ke atas, atau lebarkan lubangnya sedikit."],
      ["Tinta di kalkir luntur", "Belum kering. Diamkan satu jam, jangan ditumpuk, atau pakai mesin laser."],
      ["Lubangnya sobek", "Tempel selotip bening di balik tepi atas sebelum dilubangi, atau pakai kertas lebih tebal."],
    ],
  };
}

/* ------------------------------------------------------- Kalender Diorama */

export function dioramaTutorial(): Tutorial {
  const model = createFoldModel("diorama-calendar", DIORAMA_ASPECT, 14);
  const w = DIORAMA_ASPECT;
  const flat = (i: number, x: number, solid: boolean, badge = ""): Quad => ({
    ...model.panels[i],
    corners: hang([x, 0.5, 0], 0, w),
    ...(solid ? { tint: "buang" as const } : {}),
    ...(badge ? { badge: { text: badge, at: [x - w * 0.4, 0.45, 0] as Vec3 } } : {}),
  });
  const stand = (fold: number, glue = false, at: Vec3 = [0, 0, 0]): Quad[] =>
    dioramaStand(at, fold).map((corners, k): Quad => ({
      ...model.panels[DIORAMA_CARDS + k],
      corners,
      ...(glue && k === 8 ? { id: "tab-depan", tint: "lem" as const } : {}),
    }));
  const block = stand(1);
  /** Balok digambar dari belakang; kartunya menancap di antara dinding alur. */
  const [base, wall, topBack, slotBack, floor, slotFront, topFront, front] = block;
  const loaded = (cards: Array<{ i: number; slot: number; lift?: number }>): Quad[] => [
    base,
    wall,
    floor,
    topBack,
    slotBack,
    ...[...cards]
      .sort((a, b) => b.slot - a.slot)
      .map(({ i, slot, lift = 0 }): Quad => ({ ...model.panels[i], corners: dioramaCard(slot, lift) })),
    slotFront,
    topFront,
    front,
  ];
  const all = Array.from({ length: DIORAMA_CARDS }, (_, i) => i);
  const seated = (from: number) => all.slice(from).map((i) => ({ i, slot: i }));
  const net: Vec3 = [0, 0, 0];
  // Dasar alur ada di pusat gerak; jaring datarnya digeser supaya garisnya pas.
  const before = 0.25 + 0.17 + 0.1 + 0.08 + 0.025;
  const folds: Lines = STAND_FOLDS.map(({ at, crease }) => {
    const y = before - at * STAND_NET;
    const half = (w * STAND_WIDTH) / 2;
    return { mark: crease, points: [[-half, y, 0.02], [half, y, 0.02]] as Vec3[] };
  });
  const ABOVE = { x: 0.42, y: 0.5 };
  const FACE = { x: 0.14, y: 0.28 };
  const down = (from: number, to: number) => arrow([[w * 0.62, from, 0], [w * 0.62, (from + to) / 2, 0], [w * 0.62, to, 0]]);

  return {
    note: "Jendelanya paling makan waktu. Kerjakan tiga kartu sekali duduk, tidak perlu buru-buru.",
    tools: "cutter dengan mata baru, alas potong, penggaris besi, bolpoin habis, lem kertas, karton bekas",
    steps: [
      {
        title: "Potong garis luar kartu",
        text: "Potong ketiga belas kartu di garis luarnya, lalu bulatkan sedikit keempat sudutnya. Tulis urutannya dengan pensil di balik kartu: sampul 1, Januari 2, sampai Desember 13.",
        figures: [{ quads: [flat(0, -0.95, true, "1"), flat(1, 0, true, "2"), flat(12, 0.95, true, "13")], view: FRONT }],
      },
      {
        title: "Buang isi jendela",
        text: "Potong tepat di garis jendela dan buang bagian dalamnya. Iris dua tiga kali dengan tekanan ringan, dan putar kertasnya, bukan cutternya. Lekukan kecil duluan, garis panjang terakhir.",
        figures: [
          { quads: [flat(6, 0, true)], view: FRONT },
          { quads: [flat(6, 0, false)], view: FRONT },
        ],
      },
      {
        title: "Lamun dan sudut sempit",
        text: "Untuk ujung-ujung lamun di sampul dan Januari, tusuk dulu di dasar lekukannya lalu tarik ke luar. Tidak harus persis: gambarnya dilebihkan sedikit melewati garis, jadi meleset 1 mm tidak kelihatan.",
        figures: [{ quads: [flat(0, -0.48, false), flat(1, 0.48, false)], view: FRONT }],
      },
      {
        title: "Gores jaring dudukan",
        text: "Potong jaring dudukan, lalu gores kedelapan garisnya memakai penggaris dan bolpoin habis. Garis titik-strip (di gambar merah) ditekuk menjauhi sisi berwarna. Garis putus-putus (biru) sebaliknya, untuk dasar alur.",
        figures: [{ quads: stand(0, false, net), view: FRONT, lines: folds }],
      },
      {
        title: "Tekuk jadi balok beralur",
        text: "Tekuk semua garis satu per satu sampai tajam. Bagian tengahnya turun membentuk alur, dua sisi luarnya turun jadi dinding. Oleskan lem di tab ujungnya, di sisi yang berwarna.",
        figures: [
          { quads: stand(0.4, true), view: { x: 0.35, y: 0.9 } },
          { quads: stand(0.8, true), view: { x: 0.35, y: 0.9 } },
        ],
      },
      {
        title: "Beri pemberat, lalu lem",
        text: "Isi rongga depan dan belakang dengan gulungan karton bekas atau beberapa koin, supaya baloknya tidak terguling. Tutup alasnya di atas tab, rata di tepi, dan tahan satu menit.",
        figures: [{ quads: block.filter((_, k) => k !== 8), view: ABOVE }],
      },
      {
        title: "Desember masuk duluan",
        text: "Pegang kartu Desember tegak di atas alur dan turunkan sampai menyentuh dasar. Sekitar satu sentimeter bagian bawahnya memang tenggelam. Kedua sudutnya menjulur keluar balok, itu benar.",
        figures: [
          { quads: loaded([{ i: 12, slot: 12, lift: 0.45 }]), view: FACE, ordered: true, lines: [down(0.95, 0.5)] },
          { quads: loaded(seated(12)), view: FACE, ordered: true },
        ],
      },
      {
        title: "Lanjut maju ke depan",
        text: "Di depannya November, lalu Oktober, dan seterusnya sampai Januari. Tiap kartu menambah satu lapis karang di jendelanya. Kalau pemandangannya terpotong aneh, cek nomor di baliknya.",
        figures: [
          { quads: loaded(seated(9)), view: FACE, ordered: true },
          { quads: loaded(seated(5)), view: FACE, ordered: true },
        ],
      },
      {
        title: "Tutup dengan sampul",
        text: "Sampul masuk paling depan. Ratakan tepi atas dan samping semua kartu dengan telapak tangan. Taruh di dekat jendela atau lampu: cahaya dari belakang membuat lapis terjauh ikut menyala.",
        figures: [{ quads: loaded(seated(0)), view: { x: 0.08, y: 0.16 }, ordered: true }],
      },
      {
        title: "Ganti bulan",
        text: "Cabut kartu paling depan lurus ke atas, lalu masukkan lagi di paling belakang. Kartu yang sudah lewat tetap ikut jadi latar, jadi tidak ada yang hilang sampai akhir tahun.",
        figures: [
          { quads: loaded([{ i: 0, slot: 0, lift: 0.5 }, ...seated(1)]), view: FACE, ordered: true, lines: [down(0.75, 1.3)] },
          { quads: loaded(all.slice(1).map((i) => ({ i, slot: i - 1 })).concat({ i: 0, slot: 12 })), view: FACE, ordered: true },
        ],
      },
    ],
    trouble: [
      ["Kartunya tidak muat di alur", "Kertasnya lebih tebal dari 300 gsm. Lebarkan alur sedikit dengan menekan dindingnya, atau simpan kartu yang sudah lewat."],
      ["Baloknya terguling", "Kurang berat. Tambah koin atau batu kecil di rongga belakangnya, lalu tutup lagi."],
      ["Kartunya merebah ke depan", "Alurnya terlalu longgar. Selipkan potongan karton sempit di belakang kartu terakhir."],
      ["Ada siluet yang putus", "Sambung dengan selotip dari balik. Kartu di belakangnya menutupi bekasnya."],
      ["Kedalamannya kurang terasa", "Selipkan strip karton 1 sentimeter di dasar alur, di antara beberapa kartu, supaya jaraknya renggang."],
    ],
  };
}
