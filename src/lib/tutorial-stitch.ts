/** Tutorial Kartu Sulam. Kartu, pola, dan penutupnya memakai halaman pembuatnya sendiri. */
import { UPRIGHT, UPRIGHT_BEHIND, createFoldModel, type Vec3 } from "./fold.ts";
import { STITCH_COVER, STITCH_GUIDE, square } from "./fold-stitch.ts";
import type { Figure, Mark, Quad, Tutorial } from "./tutorial.ts";

type Lines = NonNullable<Figure["lines"]>;
type Labels = NonNullable<Figure["labels"]>;

const FRONT = { x: 0, y: 0 };
const BACK = { x: 0, y: Math.PI };
const TABLE = { x: -0.75, y: 0.25 };

const line = (mark: Mark, ...points: Vec3[]): Lines[number] => ({ mark, points });
const ring = (x: number, y: number, r: number): Lines[number] =>
  line("potong", ...Array.from({ length: 13 }, (_, i): Vec3 => [x + r * Math.cos((i / 12) * Math.PI * 2), y + r * Math.sin((i / 12) * Math.PI * 2), 0.02]));

/** Sepotong kartu diperbesar: lubang berjarak 1 satuan, titik nol di kiri atas. */
function closeup(cols: number, rows: number, extra: Lines, labels: Labels = []): Figure {
  const pad = 0.55;
  const page = { page: null, uv: UPRIGHT };
  return {
    quads: [
      {
        id: "potongan",
        front: page,
        back: page,
        corners: [[-pad, pad, 0], [cols + pad, pad, 0], [cols + pad, -rows - pad, 0], [-pad, -rows - pad, 0]],
      },
    ],
    view: FRONT,
    ordered: true,
    lines: [...Array.from({ length: (cols + 1) * (rows + 1) }, (_, i) => ring(i % (cols + 1), -Math.floor(i / (cols + 1)), 0.06)), ...extra],
    labels,
  };
}
/** Benang miring yang sudah jadi di kotak (c, r): naik "/" atau turun "\". */
const leg = (c: number, r: number, rising: boolean): Lines[number] =>
  rising ? line("potong", [c, -r - 1, 0.03], [c + 1, -r, 0.03]) : line("potong", [c, -r, 0.03], [c + 1, -r - 1, 0.03]);
const cross = (c: number, r: number) => [leg(c, r, true), leg(c, r, false)];
const move = (from: [number, number], to: [number, number]) => {
  // Ujung panah berhenti sedikit sebelum lubangnya.
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  return line("arah", [from[0], from[1], 0.04], [from[0] + dx * 0.45, from[1] + dy * 0.45, 0.04], [from[0] + dx * 0.86, from[1] + dy * 0.86, 0.04]);
};

export function stitchTutorial(): Tutorial {
  const { panels } = createFoldModel("stitch-card", 1, 3);
  const put = (index: number, at: Vec3): Quad => ({ ...panels[index], corners: square(at) });
  const card = (at: Vec3) => put(0, at);
  const punched = (at: Vec3) => [card(at), put(1, [at[0], at[1], at[2] + 0.002])];
  const guide = (at: Vec3) => put(STITCH_GUIDE, at);
  const cover = (at: Vec3) => put(STITCH_COVER, at);
  /** Kartu berlubang yang bagian atasnya sudah disulam; `part` 0 sampai 1. */
  const sewn = (at: Vec3, part: number): Quad[] => [
    ...punched(at),
    {
      ...panels[2],
      id: "sulaman",
      front: { page: 1, uv: [[0, 1], [1, 1], [1, 1 - part], [0, 1 - part]] },
      corners: square([at[0], at[1], at[2] + 0.004], 0, part),
    },
  ];
  const finished = (at: Vec3): Quad => ({ ...panels[0], id: "jadi", front: { page: 1, uv: UPRIGHT }, corners: square(at) });
  const behind: Quad = {
    id: "balik",
    front: { page: null, uv: UPRIGHT },
    back: { page: null, uv: UPRIGHT_BEHIND },
    corners: square([0, 0, 0]),
  };
  const tape = (x: number, y: number, w: number, h: number): Lines => [
    line("potong", [x, y, 0.03], [x + w, y, 0.03], [x + w, y - h, 0.03], [x, y - h, 0.03], [x, y, 0.03]),
  ];
  const corners: Lines = [[-0.56, 0.56], [0.4, 0.56], [-0.56, -0.44], [0.4, -0.44]].flatMap(([x, y]) => tape(x, y, 0.16, 0.12));

  const tutorial: Tutorial = {
    note: "Tidak ada yang dilipat. Yang menentukan hasilnya cuma lubang yang rapi dan benang yang tidak ditarik terlalu kencang.",
    tools: "cutter, penggaris besi, alas busa atau kardus tebal, jarum pentul berkepala atau pembolong runcing, selotip kertas, jarum sulam tumpul, benang sulam, gunting kecil, lem kertas",
    steps: [
      {
        title: "Cetak dan potong",
        text: "Lembar 1 di karton tebal, lembar 2 di kertas biasa. Potong kartu, pola, dan penutup tepat di garis luarnya. Ukur kartunya: harus 13,5 cm, kalau kurang cetak ulang di 100%. Kartu yang lebih jadi cadangan kalau ada yang sobek.",
        figures: [{ quads: [card([-1.1, 0, 0]), guide([0, 0, 0]), { ...cover([1.1, 0, 0]), front: { page: 2, uv: UPRIGHT } }], view: FRONT }],
      },
      {
        title: "Tempel polanya",
        text: "Letakkan pola di atas kartu, keempat tepinya berimpit, lalu tahan sudutnya dengan selotip kertas. Selotip bening merobek permukaan karton. Taruh semuanya di atas busa atau kardus berlapis.",
        figures: [
          { quads: [card([0, 0, 0]), guide([0.1, 0.12, 0.16])], view: TABLE },
          { quads: [guide([0, 0, 0])], view: FRONT, lines: corners },
        ],
      },
      {
        title: "Tusuk semua titik",
        text: "Pegang jarum tegak lurus dan tusuk tepat di tiap titik hitam sampai tembus. Kerjakan baris demi baris supaya tidak ada yang terlewat. Lubang cukup selebar jarum sulammu, sekitar 0,7 mm.",
        figures: [
          {
            quads: [guide([0, 0, 0])],
            view: TABLE,
            lines: [line("potong", [0, 0, 0.42], [0, 0, 0.02]), line("arah", [0.12, 0, 0.42], [0.12, 0, 0.3], [0.12, 0, 0.16])],
          },
        ],
      },
      {
        title: "Lepas dan terawang",
        text: "Buka satu selotip dulu, angkat polanya, dan terawang ke lampu. Bandingkan dengan pola: titik yang belum tembus lebih gampang ditusuk sekarang daripada saat benangnya sudah jalan.",
        figures: [{ quads: punched([0, 0, 0]), view: FRONT }],
      },
      {
        title: "Siapkan benang",
        text: "Potong benang sekitar 50 cm. Benang sulam terdiri dari enam helai: pisahkan tiga helai saja dan masukkan ke jarum tumpul. Benang yang lebih panjang mudah kusut dan berbulu.",
        figures: [
          {
            quads: [],
            view: FRONT,
            lines: [
              line("potong", [0, 0, 0], [0.5, 0.05, 0], [1, 0, 0], [1.5, -0.05, 0], [2, 0, 0], [2.5, 0.05, 0], [3, 0, 0]),
              line("potong", [3, 0, 0], [3.16, 0.05, 0], [3.7, 0, 0], [3.16, -0.05, 0], [3, 0, 0]),
              line("tekan", [0, -0.28, 0], [0, -0.42, 0]),
              line("tekan", [3, -0.28, 0], [3, -0.42, 0]),
            ],
            labels: [{ at: [1.5, -0.35, 0], text: "50 cm, tiga helai" }],
          },
        ],
      },
      {
        title: "Silang pertama",
        text: "Naik dari balik kartu di lubang 1, turun di 2. Sisakan ekor 3 cm di belakang. Naik lagi di 3, turun di 4. Jadilah satu silang. Garis yang di atas harus selalu searah di seluruh kartu.",
        figures: [
          closeup(1, 1, [move([0, -1], [1, 0])], [{ at: [-0.3, -1, 0.05], text: "1" }, { at: [1.3, 0, 0.05], text: "2" }]),
          closeup(1, 1, [leg(0, 0, true), move([1, -1], [0, 0])], [{ at: [1.3, -1, 0.05], text: "3" }, { at: [-0.3, 0, 0.05], text: "4" }]),
        ],
      },
      {
        title: "Lanjut ke sebelahnya",
        text: "Selesaikan satu silang sebelum pindah. Silang berikutnya memakai dua lubang yang sama dengan tetangganya, jadi satu lubang bisa dilewati empat kali. Tarik sampai rata saja, jangan sampai kartunya melengkung.",
        figures: [closeup(4, 2, [...cross(0, 0), ...cross(1, 0), ...cross(2, 0), leg(3, 0, true), move([4, -1], [3, 0])])],
      },
      {
        title: "Kerjakan per bagian",
        text: "Mulai dari ujung atas motif lalu turun. Putar kartunya, bukan tanganmu. Selesaikan satu warna dulu, baru ganti benang. Coret bagian yang sudah jadi di lembar pola supaya tidak salah hitung.",
        figures: [{ quads: sewn([0, 0, 0], 0.6), view: FRONT, ordered: true }],
      },
      {
        title: "Jangan melompat jauh",
        text: "Pindah ke bagian lain lewat balik kartu hanya kalau jaraknya kurang dari tiga kotak. Lebih jauh dari itu, matikan benangnya dan mulai lagi. Lompatan panjang mudah tersangkut dan menarik lubang.",
        figures: [closeup(6, 1, [...cross(0, 0), ...cross(1, 0), ...cross(4, 0), ...cross(5, 0), move([2, -0.5], [4, -0.5])])],
      },
      {
        title: "Matikan benangnya",
        text: "Di balik kartu, selipkan ujung benang ke bawah tiga jahitan terakhir, potong sisa 1 cm, lalu rebahkan dengan selotip kertas. Jangan disimpul: simpul membuat kartunya tidak rata.",
        figures: [
          // Sisi balik: tiap silang meninggalkan satu jahitan tegak.
          closeup(5, 1, [...[1, 2, 3, 4].map((c) => line("potong", [c, 0, 0.03], [c, -1, 0.03])), move([4, -0.5], [0.4, -0.5])], [{ at: [-0.05, -0.5, 0.05], text: "ujung" }]),
        ],
      },
      {
        title: "Tempel penutup",
        text: "Oleskan lem tipis hanya di keempat tepi balik kartu, lalu tempel penutupnya dengan tulisan menghadap ke luar. Tindih dengan buku satu jam. Benangnya tersembunyi dan ada tempat menulis pesan.",
        figures: [
          { quads: [behind], view: BACK, ordered: true, lines: [line("tekan", [-0.46, 0.46, -0.02], [0.46, 0.46, -0.02], [0.46, -0.46, -0.02], [-0.46, -0.46, -0.02], [-0.46, 0.46, -0.02])] },
          { quads: [cover([0, 0, 0])], view: BACK },
        ],
      },
      {
        title: "Kirim atau jual",
        text: "Masukkan ke amplop 14 × 14 cm bersama karton tipis supaya tidak tertekuk. Kalau dijual sebagai paket rakit, isinya kartu yang sudah dilubangi, lembar pola, benang secukupnya, dan satu jarum tumpul.",
        figures: [{ quads: [finished([0, 0, 0])], view: { x: -0.25, y: 0.35 } }],
      },
    ],
    trouble: [
      ["Kertas di antara lubang sobek", "Benangnya ditarik terlalu kencang atau kartonnya di bawah 210 gsm. Tambal dari balik dengan selotip kertas, tusuk ulang, lanjutkan pelan."],
      ["Lubangnya tidak sejajar", "Polanya bergeser. Tempel keempat sudutnya dan jangan melepasnya sebelum semua titik selesai."],
      ["Benang tidak mau masuk lubang", "Lubangnya terlalu kecil. Tusuk ulang dari depan, atau kurangi jadi dua helai benang."],
      ["Silangnya kelihatan acak", "Garis atasnya berganti arah. Selalu mulai dari kiri bawah ke kanan atas, lalu tutup dengan arah sebaliknya."],
      ["Salah satu bagian terlewat", "Tidak perlu dibongkar. Mulai benang baru dari balik dan isi kotak yang kosong."],
    ],
  };
  return tutorial;
}
