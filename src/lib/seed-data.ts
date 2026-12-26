import type {
  CatalogItem,
  CatalogPage,
  CreatorProfile,
} from "@/types/zine";

/**
 * Isi contoh supaya rak tidak kosong. Semua nama, karya, dan harga di sini
 * rekaan: `isDemo` mematikan tombol kontak dan menampilkan tanda contoh.
 */

const PAPER = "#f6f1e4";
const INK = "#161513";
const PINK = "#ff4f9a";
const BLUE = "#1d4fb8";
const YELLOW = "#ffd02e";
const GREEN = "#0f6b52";
const RED = "#d93a22";

export const SEED_CREATORS: CreatorProfile[] = [
  {
    handle: "ruang-cetak-selatan",
    displayName: "Ruang Cetak Selatan",
    city: "Yogyakarta",
    bio: "Kolektif riso dan penerbit zine pinggiran di Bantul. Mengarsipkan catatan kota, komik bisu, dan obrolan ruang tamu.",
    avatarAccent: PINK,
    joinedAt: "2026-08-12",
    specialty: "Riso dan poster lipat",
    isDemo: true,
  },
  {
    handle: "fotokopi-malam",
    displayName: "Dina & Mesin Fotokopi",
    city: "Bandung",
    bio: "Bikin zine puisi delapan halaman di sela antrean fotokopi Dipatiukur. Suka melepas buku sastra lama dan stiker potongan tangan.",
    avatarAccent: BLUE,
    joinedAt: "2026-09-03",
    specialty: "Mini zine dan buku preloved",
    isDemo: true,
  },
  {
    handle: "kertas-pantai",
    displayName: "Kolektif Kertas Pantai",
    city: "Surabaya",
    bio: "Eksperimen lipatan, arsip foto analog pelabuhan, dan poster sablon tangan.",
    avatarAccent: GREEN,
    joinedAt: "2026-09-19",
    specialty: "Foto zine dan poster sablon",
    isDemo: true,
  },
  {
    handle: "lemari-kertas",
    displayName: "Lemari Kertas",
    city: "Jakarta Selatan",
    bio: "Buku seni dan desain preloved yang masih terawat, plus barang kecil hasil kolaborasi ilustrator.",
    avatarAccent: RED,
    joinedAt: "2026-10-08",
    specialty: "Buku preloved dan merch",
    isDemo: true,
  },
  {
    handle: "kertas-losari",
    displayName: "Kertas Losari",
    city: "Makassar",
    bio: "Bikin kamus, aturan main, dan daftar hal kecil yang tidak pernah ditulis orang.",
    avatarAccent: RED,
    joinedAt: "2026-10-21",
    specialty: "Mini zine dan zine satu lembar",
    isDemo: true,
  },
  {
    handle: "loteng-cetak",
    displayName: "Loteng Cetak",
    city: "Malang",
    bio: "Mencetak ingatan orang lain di loteng yang panas kalau siang.",
    avatarAccent: YELLOW,
    joinedAt: "2026-11-01",
    specialty: "Ilustrasi dan booklet staples",
    isDemo: true,
  },
];

type Palette = [bg: string, ink: string, accent: string];
type PageInput = Pick<CatalogPage, "heading" | "body" | "caption" | "art">;

function page(
  layout: NonNullable<CatalogPage["layout"]>,
  [bgColor, inkColor, accentColor]: Palette,
  input: PageInput = {}
): Omit<CatalogPage, "id" | "label"> {
  return { layout, bgColor, inkColor, accentColor, ...input };
}

function bind(
  id: string,
  pages: Array<Omit<CatalogPage, "id" | "label">>
): CatalogPage[] {
  return pages.map((p, i) => ({
    ...p,
    id: `${id}-${i + 1}`,
    label: i === 0 ? "Sampul depan" : `Halaman ${i + 1}`,
  }));
}

const makers = Object.fromEntries(SEED_CREATORS.map((c) => [c.handle, c]));

type SeedInput = Omit<
  CatalogItem,
  | "creatorName"
  | "city"
  | "isDemo"
  | "contact"
  | "pageCount"
  | "coverAccent"
  | "coverPaper"
  | "coverInk"
> & { pageCount?: number };

function item(input: SeedInput): CatalogItem {
  const maker = makers[input.creatorHandle];
  const [cover] = input.pages;
  return {
    ...input,
    creatorName: maker.displayName,
    city: maker.city,
    coverPaper: cover.bgColor,
    coverInk: cover.inkColor,
    coverAccent: cover.accentColor,
    pageCount: input.pageCount ?? input.pages.length,
    contact: {},
    isDemo: true,
  };
}

export const SEED_CATALOG: CatalogItem[] = [
  item({
    id: "zine-kopi",
    slug: "catatan-warung-kopi-jam-2-pagi",
    kind: "archive-zine",
    title: "Catatan Warung Kopi Jam 2 Pagi",
    tagline: "Obrolan yang tidak selesai di pinggir rel.",
    description:
      "Dicetak pertama kali 60 eksemplar dengan satu warna hitam. Diarsipkan gratis supaya siapa pun bisa membaca, mengunduh, dan memperbanyaknya sendiri.",
    creatorHandle: "ruang-cetak-selatan",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "mini-8",
    paperSpec: "1 lembar A4, HVS 80gsm",
    editionNote: "Edisi 01, 60 eksemplar",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 3,
    tags: ["esai", "kota", "malam"],
    createdAt: "2026-12-14",
    pages: bind("kopi", [
      page("cover", [BLUE, PAPER, PINK], {
        heading: "Catatan Warung Kopi Jam 2 Pagi",
        art: "/art/kopi.svg",
      }),
      page("editorial", [PAPER, INK, BLUE], {
        heading: "Kursi plastik merah",
        body: "Di dekat palang pintu kereta, kursi plastik selalu punya satu kaki yang lebih pendek. Kami ganjal pakai tiket parkir dilipat empat, lalu mulai bicara soal zine yang tidak pernah sempat dicetak.",
        caption: "Sketsa lapangan, 02.14",
      }),
      page("poem", [YELLOW, INK, RED], {
        heading: "Kopi tubruk tengah malam",
        body: "Dua sendok robusta giling sedang.\nAir mendidih, diamkan 30 detik.\nSatu obrolan tentang mesin riso bekas.\nJangan diaduk sebelum ampasnya turun.",
        caption: "Resep warung",
      }),
      page("collage", [INK, PAPER, PINK], {
        heading: "Kereta malam lewat",
        body: "Lonceng palang memotong kalimat tepat di kata percetakan. Semua diam 45 detik, menghitung gerbong yang lampunya mati.",
      }),
      page("editorial", [PAPER, INK, RED], {
        heading: "Fotokopian yang buka sampai pagi",
        body: "Tanya dulu apakah mesinnya bisa bolak-balik.\nBawa kertas sendiri kalau mau bookpaper.\nCetak satu, lipat, periksa, baru perbanyak.",
        caption: "Catatan pinggir",
      }),
      page("poem", [PINK, INK, INK], {
        heading: "Potong, lipat, bagi",
        body: "Tidak perlu izin penerbit besar\nuntuk membuat buku kecil\nyang muat di saku jaket.\n\nYang penting kertasnya hangat\nsaat baru keluar dari mesin.",
      }),
      page("editorial", [PAPER, INK, BLUE], {
        heading: "Kolofon",
        body: "Disusun di atas alas potong hijau jam tiga pagi. Terima kasih untuk teh tawar hangat dan gunting tumpul yang tetap bekerja keras.",
        caption: "Halaman 7",
      }),
      page("back", [PAPER, INK, BLUE], {
        heading: "Boleh difotokopi, boleh dibagikan.",
        body: "Asal tidak dijual ulang.",
        caption: "Ruang Cetak Selatan, 2026",
      }),
    ]),
  }),
  item({
    id: "zine-pintu",
    slug: "gambar-pintu-rumah-orang",
    kind: "archive-zine",
    title: "Gambar Pintu Rumah Orang",
    tagline: "Tiga puluh pintu dari satu gang.",
    description:
      "Setiap sore penulisnya menggambar satu pintu di gang yang sama, lalu menebak siapa yang tinggal di baliknya. Tebakannya hampir selalu salah.",
    creatorHandle: "fotokopi-malam",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "mini-8",
    paperSpec: "1 lembar A4, Bookpaper 72gsm",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 3,
    tags: ["ilustrasi", "gang", "bandung"],
    createdAt: "2026-12-08",
    pages: bind("pintu", [
      page("cover", ["#f08c2e", INK, BLUE], {
        heading: "Gambar Pintu Rumah Orang",
        art: "/art/pintu.svg",
      }),
      page("editorial", [PAPER, INK, RED], {
        heading: "Aturannya cuma satu",
        body: "Satu pintu, satu sore, tidak boleh mengetuk. Kalau yang punya rumah keluar, gambarnya harus selesai di situ juga.",
      }),
      page("collage", [BLUE, PAPER, PINK], {
        heading: "Pintu krepyak nomor 14",
        body: "Kutebak pensiunan guru. Ternyata tempat les gitar.",
      }),
      page("collage", [PINK, INK, YELLOW], {
        heading: "Pintu merah muda nomor 9",
        body: "Kutebak anak kembar. Ternyata bapak-bapak pemelihara burung.",
      }),
      page("collage", [GREEN, PAPER, YELLOW], {
        heading: "Pintu kaca nomor 22",
        body: "Kutebak kosong. Ternyata ada yang melambaikan tangan.",
      }),
      page("poem", [PAPER, INK, GREEN], {
        heading: "Yang tidak digambar",
        body: "Pintu seng di ujung gang\nselalu terbuka,\njadi tidak ada pintunya\nuntuk digambar.",
      }),
      page("editorial", ["#f08c2e", INK, INK], {
        heading: "Coba di gangmu",
        body: "Bawa pulpen, kertas dilipat, dan alasan yang sopan kalau ditanya.",
      }),
      page("back", [PAPER, INK, "#f08c2e"], {
        heading: "Pintu nomor 31 ada di rumahmu.",
        body: "Gambar sendiri.",
        caption: "Dina & Mesin Fotokopi",
      }),
    ]),
  }),
  item({
    id: "zine-kalimas",
    slug: "pelabuhan-kalimas-roll-film-04",
    kind: "archive-zine",
    title: "Pelabuhan Kalimas, Rol 04",
    tagline: "Satu rol film, satu subuh, satu dermaga.",
    description:
      "Foto analog hitam-putih dicetak satu warna di atas kertas merah muda. Bisa dibaca penuh di sini, tapi pembuatnya memilih tidak membuka unduhan.",
    creatorHandle: "kertas-pantai",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "saddle-stitch",
    paperSpec: "2 lembar A4, Bookpaper 90gsm",
    allowFreeDownload: false,
    previewPageLimit: 8,
    spineThicknessMm: 4,
    tags: ["foto", "analog", "surabaya"],
    createdAt: "2026-12-01",
    pages: bind("kalimas", [
      page("cover", ["#f3b8a4", INK, RED], {
        heading: "Pelabuhan Kalimas, Rol 04",
        art: "/art/kalimas.svg",
      }),
      page("editorial", [INK, "#f3b8a4", "#f3b8a4"], {
        heading: "Subuh",
        body: "Air masih hitam waktu kapal pertama menyalakan mesin. Kamera kubuka selebar mungkin dan berharap tanganku tidak gemetar.",
        caption: "Bingkai 1 sampai 6",
      }),
      page("poster", ["#f3b8a4", INK, RED], { art: "/art/kalimas.svg" }),
      page("poem", ["#f3b8a4", INK, INK], {
        heading: "Muatan hari itu",
        body: "Semen.\nMi instan.\nKipas angin.\nSatu motor dibungkus kardus.\nBerita dari rumah.",
      }),
      page("collage", [INK, "#f3b8a4", RED], {
        heading: "Bingkai yang terbakar",
        body: "Bingkai 17 kena cahaya. Kami tetap mencetaknya karena kebetulan bagus.",
      }),
      page("editorial", ["#f3b8a4", INK, RED], {
        heading: "Nama kapal",
        body: "Tidak ada yang mau difoto dekat, tapi semua mau menyebut nama kapalnya. Kami tulis di sampul dalam.",
      }),
      page("poem", [INK, "#f3b8a4", "#f3b8a4"], {
        heading: "Bingkai 36",
        body: "Film habis\ntepat waktu matahari\nmulai terlalu terang.",
      }),
      page("back", ["#f3b8a4", INK, INK], {
        heading: "Rol 05 masih di kulkas.",
        caption: "Kolektif Kertas Pantai",
      }),
    ]),
  }),
  item({
    id: "zine-kompor",
    slug: "resep-satu-panci-anak-kos",
    kind: "archive-zine",
    title: "Resep Satu Panci",
    tagline: "Masak di kamar tiga kali tiga meter.",
    description:
      "Enam resep yang bisa dimasak dengan satu panci, satu kompor listrik, dan izin setengah hati dari ibu kos.",
    creatorHandle: "fotokopi-malam",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "mini-8",
    paperSpec: "1 lembar A4, HVS 80gsm",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 3,
    tags: ["resep", "anak kos"],
    createdAt: "2026-11-22",
    pages: bind("kompor", [
      page("cover", ["#fbd9e4", INK, RED], {
        heading: "Resep Satu Panci",
        art: "/art/kompor.svg",
      }),
      page("editorial", [GREEN, PAPER, YELLOW], {
        heading: "Sebelum mulai",
        body: "Cabut dulu dispenser. Listrik kos tidak pernah kuat untuk dua cita-cita sekaligus.",
      }),
      page("poem", [YELLOW, INK, RED], {
        heading: "Mi telur kuah susu",
        body: "Rebus mi setengah matang.\nBuang separuh air.\nTuang susu, bumbu, satu telur.\nTutup dua menit.\nMakan dari pancinya.",
      }),
      page("poem", [PAPER, INK, GREEN], {
        heading: "Nasi liwet darurat",
        body: "Beras, air, daun salam.\nTeri dari warung depan.\nJangan dibuka-buka,\nnanti nasinya tersinggung.",
      }),
      page("collage", [RED, PAPER, YELLOW], {
        heading: "Kalau gosong",
        body: "Rendam air panas dan garam semalam. Sementara itu beli gorengan.",
      }),
      page("poem", ["#fbd9e4", INK, RED], {
        heading: "Sup sisa",
        body: "Semua yang hampir layu,\nsatu siung bawang,\ndan merica lebih banyak\ndari yang kamu kira.",
      }),
      page("editorial", [PAPER, INK, GREEN], {
        heading: "Cuci segera",
        body: "Panci kotor adalah alasan nomor satu orang pindah ke pesan antar.",
      }),
      page("back", [GREEN, PAPER, YELLOW], {
        heading: "Tempel di balik pintu kos.",
        caption: "Boleh difotokopi",
      }),
    ]),
  }),
  item({
    id: "zine-kucing",
    slug: "kucing-pasar-punya-jadwal",
    kind: "archive-zine",
    title: "Kucing Pasar Punya Jadwal",
    tagline: "Pengamatan serius selama dua minggu.",
    description:
      "Catatan jam kerja lima kucing pasar: siapa yang jaga kios ikan, siapa yang tidur di timbangan, dan siapa yang sebenarnya memimpin.",
    creatorHandle: "ruang-cetak-selatan",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "mini-8",
    paperSpec: "1 lembar A4, HVS 80gsm",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 3,
    tags: ["komik", "pasar", "kucing"],
    createdAt: "2026-11-15",
    pages: bind("kucing", [
      page("cover", [PAPER, INK, PINK], {
        heading: "Kucing Pasar Punya Jadwal",
        art: "/art/kucing.svg",
      }),
      page("poem", [BLUE, PAPER, YELLOW], {
        heading: "04.30",
        body: "Si Hitam membuka pasar.\nTidak membantu apa-apa,\ntapi tidak ada yang berani\nmulai sebelum dia duduk.",
      }),
      page("poem", [PINK, INK, INK], {
        heading: "07.00",
        body: "Belang jaga kios ikan.\nBayarannya kepala tongkol,\ndibayar di muka.",
      }),
      page("collage", [YELLOW, INK, BLUE], {
        heading: "10.15",
        body: "Oyen tidur di timbangan. Empat koma dua kilo, naik dua ons dari minggu lalu.",
      }),
      page("poem", [PAPER, INK, RED], {
        heading: "13.00",
        body: "Rapat di bawah lapak sayur.\nAgenda: tidak diketahui.\nHasil: semua pindah tempat tidur.",
      }),
      page("collage", [INK, PAPER, PINK], {
        heading: "17.40",
        body: "Pasar tutup. Si Hitam keliling sekali lagi, memeriksa gembok.",
      }),
      page("editorial", [PAPER, INK, BLUE], {
        heading: "Metode",
        body: "Duduk, diam, catat. Kalau kucingnya balik menatap, berarti kamu yang sedang diamati.",
      }),
      page("back", [PINK, INK, INK], {
        heading: "Belum ada kucing yang memberi izin.",
        caption: "Ruang Cetak Selatan",
      }),
    ]),
  }),
  item({
    id: "zine-angkot",
    slug: "angkot-terakhir-jam-sembilan",
    kind: "archive-zine",
    title: "Angkot Terakhir Jam Sembilan",
    tagline: "Rute yang makin pendek tiap tahun.",
    description:
      "Wawancara pendek dengan sopir dan penumpang di trayek yang pelan-pelan hilang, disusun sebagai satu perjalanan pulang.",
    creatorHandle: "kertas-pantai",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "saddle-stitch",
    paperSpec: "2 lembar A4, Kertas koran",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 4,
    tags: ["wawancara", "kota", "transportasi"],
    createdAt: "2026-11-02",
    pages: bind("angkot", [
      page("cover", ["#e8542f", PAPER, YELLOW], {
        heading: "Angkot Terakhir Jam Sembilan",
        art: "/art/angkot.svg",
      }),
      page("editorial", [PAPER, INK, GREEN], {
        heading: "Ngetem",
        body: "Mesin dimatikan supaya hemat. Lampu dalam tetap menyala supaya kelihatan masih ada harapan.",
      }),
      page("poem", [GREEN, PAPER, YELLOW], {
        heading: "Sopir",
        body: "Dulu dua belas kali bolak-balik.\nSekarang empat.\nYang penting anak sekolah\nmasih ada yang antar.",
      }),
      page("poem", [YELLOW, INK, RED], {
        heading: "Penumpang depan",
        body: "Saya turun paling akhir.\nBiar ada temannya.",
      }),
      page("collage", [INK, YELLOW, GREEN], {
        heading: "Kiri, Bang",
        body: "Dua kata yang mungkin tidak akan dipahami adik-adik kita.",
      }),
      page("editorial", [PAPER, INK, RED], {
        heading: "Peta yang menyusut",
        body: "Tahun ini trayeknya berhenti di jembatan. Dari sana orang jalan kaki, atau menyerah dan membeli motor.",
      }),
      page("poem", ["#e8542f", PAPER, YELLOW], {
        heading: "21.07",
        body: "Lampu dalam dimatikan.\nTidak ada yang bilang sampai besok,\ntapi semua melambaikan tangan.",
      }),
      page("back", [PAPER, INK, GREEN], {
        heading: "Kalau masih ada angkot di kotamu, naiklah.",
        caption: "Kolektif Kertas Pantai",
      }),
    ]),
  }),
  item({
    id: "zine-tambal",
    slug: "tambal-ban-24-jam",
    kind: "archive-zine",
    title: "Tambal Ban 24 Jam",
    tagline: "Orang-orang yang tidak pernah mematikan kompresor.",
    description:
      "Tujuh malam duduk di bangku tambal ban, mencatat siapa yang datang, jam berapa, dan alasan mereka belum pulang.",
    creatorHandle: "ruang-cetak-selatan",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "saddle-stitch",
    paperSpec: "2 lembar A4, Kertas koran",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 4,
    tags: ["kota", "malam", "reportase"],
    createdAt: "2026-10-28",
    pages: bind("tambal", [
      page("cover", [YELLOW, INK, RED], { heading: "Tambal Ban 24 Jam", art: "/art/tambal.svg" }),
      page("editorial", [PAPER, INK, RED], {
        heading: "Malam pertama",
        body: "Lampunya satu, bangkunya dua, radionya tidak pernah pas di gelombang. Tidak ada yang bertanya kenapa aku membawa buku catatan.",
      }),
      page("poem", [BLUE, PAPER, YELLOW], {
        heading: "23.40",
        body: "Paku payung.\nBan belakang.\nKurir makanan, pesanan terakhir,\nyang pesan sudah tidur.",
      }),
      page("collage", [YELLOW, INK, BLUE], {
        heading: "Harga tetap",
        body: "Siang dan malam sama. Katanya ban tidak tahu jam berapa ia bocor.",
      }),
      page("poem", [INK, YELLOW, PINK], {
        heading: "02.15",
        body: "Tidak ada yang datang.\nKompresor dinyalakan sebentar\nsupaya tidak lupa caranya.",
      }),
      page("editorial", [PAPER, INK, GREEN], {
        heading: "Alat",
        body: "Ember air, sikat kawat, lem merah, satu sendok yang pernah jadi sendok makan. Semua disusun menurut jauhnya tangan.",
      }),
      page("poem", [RED, PAPER, YELLOW], {
        heading: "05.00",
        body: "Yang jaga pagi datang\nmembawa dua gelas teh.\nTidak ada serah terima,\nhanya pindah bangku.",
      }),
      page("back", [PAPER, INK, YELLOW], {
        heading: "Simpan nomornya sebelum bocor.",
        caption: "Ruang Cetak Selatan, 2026",
      }),
    ]),
  }),
  item({
    id: "zine-hujan",
    slug: "hujan-jam-tiga",
    kind: "archive-zine",
    title: "Hujan Jam Tiga",
    tagline: "Puisi pendek untuk orang yang salah bawa jaket.",
    description:
      "Ditulis di emperan toko selama satu musim hujan. Satu puisi untuk satu kali berteduh, tidak boleh diperpanjang.",
    creatorHandle: "fotokopi-malam",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "mini-8",
    paperSpec: "1 lembar A4, HVS 80gsm",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 3,
    tags: ["puisi", "hujan", "bandung"],
    createdAt: "2026-10-19",
    pages: bind("hujan", [
      page("cover", ["#8cc7e8", INK, PINK], { heading: "Hujan Jam Tiga", art: "/art/hujan.svg" }),
      page("poem", [PAPER, INK, BLUE], {
        heading: "Emperan pertama",
        body: "Kita bersepuluh\ndi bawah atap untuk empat orang,\nsemua pura-pura\nmelihat jalan.",
      }),
      page("poem", [BLUE, PAPER, YELLOW], {
        heading: "Payung",
        body: "Yang membawa payung\nselalu pulang lebih dulu\ndan tidak pernah punya cerita.",
      }),
      page("poem", [PINK, INK, INK], {
        heading: "Sepatu",
        body: "Dilepas,\nditenteng,\ntetap basah.",
      }),
      page("poem", ["#8cc7e8", INK, RED], {
        heading: "Gorengan",
        body: "Penjualnya bilang\nhujan itu rezeki.\nKami beli lima\nsupaya ia benar.",
      }),
      page("collage", [GREEN, PAPER, YELLOW], {
        heading: "Reda",
        body: "Tidak ada yang mau jadi orang pertama yang percaya.",
      }),
      page("poem", [YELLOW, INK, BLUE], {
        heading: "Jalan pulang",
        body: "Genangannya menyimpan\nlampu yang lebih banyak\ndaripada kotanya.",
      }),
      page("back", [PAPER, INK, "#8cc7e8"], {
        heading: "Kalau basah, jemur di antara dua buku.",
        caption: "Dina & Mesin Fotokopi",
      }),
    ]),
  }),
  item({
    id: "zine-kipas",
    slug: "kipas-angin-tetangga",
    kind: "archive-zine",
    title: "Kipas Angin Tetangga",
    tagline: "Suara yang menembus tembok kos.",
    description:
      "Katalog bunyi dari kamar sebelah: kipas, sandal, sendok, dan satu lagu yang diputar terus. Dijilid lakban hitam di fotokopian dekat kampus.",
    creatorHandle: "kertas-pantai",
    priceIdr: null,
    stockStatus: "arsip",
    paperSpec: "A5, HVS 80gsm, jilid lakban",
    allowFreeDownload: true,
    previewPageLimit: 6,
    spineThicknessMm: 7,
    tags: ["bunyi", "anak kos", "catatan"],
    createdAt: "2026-10-05",
    pages: bind("kipas", [
      page("cover", [INK, PAPER, RED], { heading: "Kipas Angin Tetangga", art: "/art/kipas.svg" }),
      page("editorial", [PAPER, INK, BLUE], {
        heading: "Cara membaca",
        body: "Tempelkan telinga ke halaman kiri. Kalau terdengar dengung, berarti kamu juga tinggal di kamar tengah.",
      }),
      page("poem", [YELLOW, INK, RED], {
        heading: "Kecepatan dua",
        body: "Tik, tik, tik.\nAda sesuatu yang menyentuh\nbaling-balingnya.\nTidak ada yang mau bangun\nuntuk melihat apa.",
      }),
      page("collage", [PINK, INK, BLUE], {
        heading: "Sandal, 22.10",
        body: "Lima langkah ke kamar mandi, tujuh langkah kembali. Kami menebak ia sedang berpikir.",
      }),
      page("editorial", [INK, PAPER, YELLOW], {
        heading: "Lagu yang sama",
        body: "Diputar tiga belas kali sejak Selasa. Hari Jumat berhenti di tengah, dan seluruh lantai dua ikut menunggu sambungannya.",
      }),
      page("back", [PAPER, INK, RED], {
        heading: "Untuk kamar nomor 6: kami baik-baik saja.",
        caption: "Kolektif Kertas Pantai",
      }),
    ]),
  }),
  item({
    id: "zine-halte",
    slug: "halte-yang-dihapus",
    kind: "archive-zine",
    title: "Halte yang Dihapus",
    tagline: "Empat halaman untuk satu halte.",
    description:
      "Halte di depan kantor pos hilang dalam satu akhir pekan. Zine satu lembar ini menggantikan papan namanya.",
    creatorHandle: "lemari-kertas",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "saddle-stitch",
    paperSpec: "1 lembar A4 dilipat dua",
    allowFreeDownload: true,
    previewPageLimit: 4,
    spineThicknessMm: 2,
    tags: ["reportase", "kota", "transportasi"],
    createdAt: "2026-11-30",
    pages: bind("halte", [
      page("cover", [GREEN, PAPER, YELLOW], { heading: "Halte yang Dihapus", art: "/art/halte.svg" }),
      page("editorial", [PAPER, INK, GREEN], {
        heading: "Jumat masih ada",
        body: "Bangkunya merah muda, catnya mengelupas di tempat orang biasa menaruh tas. Seninnya tinggal empat lubang baut di trotoar.",
      }),
      page("poem", [YELLOW, INK, RED], {
        heading: "Yang masih menunggu",
        body: "Seorang ibu berdiri\ntepat di antara empat lubang itu.\nBusnya berhenti juga.\nSopirnya hafal.",
      }),
      page("back", [PAPER, INK, GREEN], {
        heading: "Tempel di tiang terdekat.",
        body: "Kalau dicabut, tempel lagi.",
        caption: "Lemari Kertas",
      }),
    ]),
  }),
  item({
    id: "zine-kaleng",
    slug: "tanaman-kaleng-cat",
    kind: "archive-zine",
    title: "Tanaman Kaleng Cat",
    tagline: "Panduan berkebun untuk yang tidak punya tanah.",
    description:
      "Catatan merawat tanaman di kaleng cat bekas, di gang yang lebarnya satu motor.",
    creatorHandle: "lemari-kertas",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "mini-8",
    paperSpec: "1 lembar A4, Bookpaper 72gsm",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 3,
    tags: ["ilustrasi", "gang", "panduan"],
    createdAt: "2026-10-11",
    pages: bind("kaleng", [
      page("cover", ["#cfe3b4", INK, RED], { heading: "Tanaman Kaleng Cat", art: "/art/kaleng.svg" }),
      page("editorial", [PAPER, INK, GREEN], {
        heading: "Lubangi dulu",
        body: "Tiga lubang di dasar kaleng, pakai paku dan batu. Kalau tetangga keluar, bilang sebentar lagi selesai.",
      }),
      page("poem", [GREEN, PAPER, YELLOW], {
        heading: "Lidah mertua",
        body: "Tahan panas.\nTahan lupa.\nTahan ditanya\nkapan panennya.",
      }),
      page("poem", [YELLOW, INK, GREEN], {
        heading: "Cabai",
        body: "Buah pertama tidak dimakan.\nDifoto dulu,\nlalu dikirim ke ibu.",
      }),
      page("collage", [BLUE, PAPER, PINK], {
        heading: "Hama",
        body: "Kucing gang memakai kaleng nomor tiga sebagai tempat tidur. Tanamannya kami pindahkan.",
      }),
      page("editorial", ["#cfe3b4", INK, RED], {
        heading: "Air",
        body: "Bekas cucian beras, sore hari. Jangan siang, daunnya kaget.",
      }),
      page("poem", [PINK, INK, INK], {
        heading: "Pindah kontrakan",
        body: "Kalengnya dibawa,\ntemboknya ditinggal\ndengan bekas lingkaran\nberwarna biru.",
      }),
      page("back", [PAPER, INK, "#cfe3b4"], {
        heading: "Sisakan satu kaleng untuk zine berikutnya.",
        caption: "Lemari Kertas",
      }),
    ]),
  }),
  item({
    id: "zine-klakson",
    slug: "kamus-klakson",
    kind: "archive-zine",
    title: "Kamus Klakson",
    tagline: "Terjemahan dari bahasa perempatan.",
    description:
      "Arti klakson pendek, klakson panjang, dan klakson yang disusul lambaian tangan, dikumpulkan dari satu lampu merah.",
    creatorHandle: "kertas-losari",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "mini-8",
    paperSpec: "1 lembar A4, HVS 80gsm",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 3,
    tags: ["humor", "bunyi", "kota"],
    createdAt: "2026-12-11",
    pages: bind("klakson", [
      page("cover", ["#d93a22", PAPER, YELLOW], { heading: "Kamus Klakson", art: "/art/klakson.svg" }),
      page("editorial", [PAPER, INK, RED], {
        heading: "Tin",
        body: "Kata sapaan. Diucapkan kepada tukang parkir, teman SMP, dan kambing.",
      }),
      page("editorial", [YELLOW, INK, BLUE], {
        heading: "Tin, tin",
        body: "Aku di belakangmu. Belum marah.",
      }),
      page("collage", [BLUE, PAPER, YELLOW], {
        heading: "Tiiin",
        body: "Lampunya sudah hijau sejak setengah detik yang lalu.",
      }),
      page("editorial", [INK, YELLOW, PINK], {
        heading: "Telolet",
        body: "Tidak ada terjemahannya. Semua orang tersenyum.",
      }),
      page("poem", [PINK, INK, INK], {
        heading: "Tidak berbunyi",
        body: "Klaksonnya rusak.\nIa membuka jendela\ndan berkata permisi.",
      }),
      page("editorial", [GREEN, PAPER, YELLOW], {
        heading: "Tata bahasa",
        body: "Lambaian tangan mengubah semua klakson menjadi terima kasih.",
      }),
      page("back", [PAPER, INK, RED], {
        heading: "Dilarang dibaca sambil menyetir.",
        caption: "Kertas Losari",
      }),
    ]),
  }),
  item({
    id: "zine-layangan",
    slug: "layangan-putus",
    kind: "archive-zine",
    title: "Layangan Putus",
    tagline: "Siapa pun yang menemukan, boleh memiliki.",
    description:
      "Aturan tidak tertulis tentang layangan putus di lapangan belakang, disusun oleh anak-anak yang paling cepat larinya.",
    creatorHandle: "kertas-losari",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "saddle-stitch",
    paperSpec: "1 lembar A4 dilipat dua",
    allowFreeDownload: true,
    previewPageLimit: 4,
    spineThicknessMm: 2,
    tags: ["humor", "masa kecil", "permainan"],
    createdAt: "2026-11-09",
    pages: bind("layangan", [
      page("cover", ["#b9a5e3", INK, YELLOW], { heading: "Layangan Putus", art: "/art/layangan.svg" }),
      page("editorial", [PAPER, INK, BLUE], {
        heading: "Pasal satu",
        body: "Layangan putus milik siapa saja yang memegang benangnya lebih dulu. Memegang kertasnya tidak dihitung.",
      }),
      page("poem", [YELLOW, INK, RED], {
        heading: "Pasal dua",
        body: "Kalau tersangkut di atap,\nharus minta izin.\nKalau yang punya rumah galak,\nlayangannya jadi milik atap.",
      }),
      page("back", [PAPER, INK, "#b9a5e3"], {
        heading: "Pasal tiga: pulang sebelum magrib.",
        caption: "Kertas Losari",
      }),
    ]),
  }),
  item({
    id: "zine-jajanan",
    slug: "jajanan-yang-hilang",
    kind: "archive-zine",
    title: "Jajanan yang Hilang",
    tagline: "Diingat dari rasanya, bukan mereknya.",
    description:
      "Daftar jajanan depan sekolah yang sudah tidak ada penjualnya, digambar dari ingatan beberapa orang yang tidak sepakat soal warnanya.",
    creatorHandle: "loteng-cetak",
    priceIdr: null,
    stockStatus: "arsip",
    templateId: "saddle-stitch",
    paperSpec: "2 lembar A4, Bookpaper 90gsm",
    allowFreeDownload: true,
    previewPageLimit: 8,
    spineThicknessMm: 4,
    tags: ["makanan", "masa kecil", "ilustrasi"],
    createdAt: "2026-12-06",
    pages: bind("jajanan", [
      page("cover", [PINK, INK, YELLOW], { heading: "Jajanan yang Hilang", art: "/art/jajanan.svg" }),
      page("editorial", [PAPER, INK, RED], {
        heading: "Es dua warna",
        body: "Hijau di atas, kuning di bawah. Yang kuning selalu lebih cepat habis, jadi kami makan terbalik.",
      }),
      page("poem", [BLUE, PAPER, YELLOW], {
        heading: "Brondong",
        body: "Satu kantong isi tiga puluh.\nDibagi enam orang.\nSisanya nol,\ntapi semua merasa kurang satu.",
      }),
      page("collage", [YELLOW, INK, RED], {
        heading: "Permen putar",
        body: "Warnanya pindah ke lidah. Itu bukti kamu jajan.",
      }),
      page("editorial", [GREEN, PAPER, PINK], {
        heading: "Penjualnya",
        body: "Tidak ada yang tahu namanya. Kami memanggilnya dengan nama jajanannya, dan ia selalu menoleh.",
      }),
      page("poem", [PINK, INK, INK], {
        heading: "Harga",
        body: "Dua keping logam.\nTiga kalau pakai cokelat.\nKadang boleh besok.",
      }),
      page("editorial", [PAPER, INK, BLUE], {
        heading: "Tambahkan punyamu",
        body: "Halaman ini sengaja longgar. Gambar satu jajanan yang kamu ingat, lalu tulis di depan sekolah mana.",
      }),
      page("back", [PAPER, INK, PINK], {
        heading: "Kembaliannya permen.",
        caption: "Loteng Cetak",
      }),
    ]),
  }),
  item({
    id: "lapak-bunyi",
    slug: "peta-bunyi-bandung-utara",
    kind: "shop-zine-print",
    title: "Peta Bunyi Bandung Utara",
    tagline: "Buku saku yang kalau dibuka jadi poster A3.",
    description:
      "Rekaman hujan, angkot, dan penjual bandrek dari Dago sampai Ciumbuleuit, digambar jadi garis kontur. Sisi belakangnya poster utuh tanpa guntingan.",
    creatorHandle: "ruang-cetak-selatan",
    priceIdr: 45000,
    stockStatus: "edisi-terbatas",
    stockCount: 14,
    templateId: "poster-fold",
    paperSpec: "1 lembar A3, Art Paper 120gsm, riso 2 warna",
    editionNote: "Bernomor tangan 1 sampai 100",
    previewPageLimit: 3,
    pageCount: 8,
    spineThicknessMm: 4,
    tags: ["poster lipat", "riso", "bandung"],
    createdAt: "2026-12-10",
    pages: bind("bunyi", [
      page("cover", [BLUE, PAPER, PINK], {
        heading: "Peta Bunyi Bandung Utara",
        art: "/art/bunyi.svg",
      }),
      page("editorial", [PAPER, INK, BLUE], {
        heading: "Hujan di atap seng",
        body: "Pukul 16.05. Rintik pertama terdengar seperti beras jatuh ke panci, lalu berubah jadi gemuruh penuh.",
        caption: "Rekaman 04.12",
      }),
      page("poem", [PINK, INK, INK], {
        heading: "Indeks suara",
        body: "Klakson pendek di tikungan.\nSendok beradu gelas bandrek.\nBan sepeda di aspal basah.\nRadio AM dari bengkel tambal ban.",
      }),
    ]),
  }),
  item({
    id: "lapak-struk",
    slug: "puisi-di-balik-struk-belanja",
    kind: "shop-zine-pdf",
    title: "Puisi di Balik Struk Belanja",
    tagline: "Dua belas puisi yang ditulis di antrean kasir.",
    description:
      "Setiap puisi sepanjang satu struk. Dikirim sebagai PDF siap cetak, jadi kamu bisa menstaplesnya sendiri di rumah.",
    creatorHandle: "fotokopi-malam",
    priceIdr: 20000,
    stockStatus: "tersedia",
    templateId: "saddle-stitch",
    paperSpec: "PDF siap cetak A4, 12 halaman",
    previewPageLimit: 3,
    pageCount: 12,
    spineThicknessMm: 4,
    tags: ["puisi", "pdf"],
    createdAt: "2026-12-05",
    pages: bind("struk", [
      page("cover", [GREEN, PAPER, YELLOW], {
        heading: "Puisi di Balik Struk Belanja",
        art: "/art/struk.svg",
      }),
      page("poem", [PAPER, INK, GREEN], {
        heading: "Kembalian",
        body: "Dua ratus rupiah\ndiganti permen.\nAku simpan permennya,\nkalau-kalau besok\nharus membayar sesuatu.",
      }),
      page("poem", [YELLOW, INK, RED], {
        heading: "Antrean",
        body: "Orang di depanku\nmembeli satu telur.\nKasir membungkusnya\nseperti kabar baik.",
      }),
    ]),
  }),
  item({
    id: "lapak-mesin",
    slug: "poster-mesin-cetak-tidak-tidur",
    kind: "poster",
    title: "Mesin Cetak Tidak Tidur",
    tagline: "Poster sablon tangan, tiga warna.",
    description:
      "Untuk ditempel di atas meja kerja, dekat mesin yang juga tidak pernah istirahat. Dikirim dalam tabung karton.",
    creatorHandle: "kertas-pantai",
    priceIdr: 85000,
    stockStatus: "edisi-terbatas",
    stockCount: 9,
    paperSpec: "A3, Art Carton 210gsm, sablon 3 warna",
    editionNote: "Edisi 40, ditandatangani",
    previewPageLimit: 1,
    pageCount: 1,
    spineThicknessMm: 1,
    tags: ["poster", "sablon"],
    createdAt: "2026-12-03",
    pages: bind("mesin", [
      page("poster", [PAPER, INK, RED], {
        heading: "Mesin Cetak Tidak Tidur",
        art: "/art/mesin.svg",
      }),
    ]),
  }),
  item({
    id: "lapak-tipografi",
    slug: "preloved-tata-letak-editorial",
    kind: "preloved-book",
    title: "Tata Letak Editorial",
    tagline: "Buku desain yang sudah pernah dipakai dengan baik.",
    description:
      "Sampul sedikit pudar di punggung, isi bersih tanpa coretan. Cocok untuk yang sedang menata zine pertamanya.",
    creatorHandle: "lemari-kertas",
    priceIdr: 115000,
    stockStatus: "tersedia",
    stockCount: 1,
    condition: "Bagus (Terawat)",
    paperSpec: "144 halaman, sampul lunak",
    previewPageLimit: 1,
    pageCount: 144,
    spineThicknessMm: 14,
    tags: ["desain", "tipografi", "preloved"],
    createdAt: "2026-11-28",
    pages: bind("tipografi", [
      page("cover", ["#ece6d8", INK, RED], {
        heading: "Tata Letak Editorial",
        art: "/art/tipografi.svg",
      }),
    ]),
  }),
  item({
    id: "lapak-cerpen",
    slug: "preloved-antologi-cerpen-kaset-kusut",
    kind: "preloved-book",
    title: "Kaset Kusut: Antologi Cerpen",
    tagline: "Cerpen pendek dari zaman pita masih diputar pakai pensil.",
    description:
      "Halaman menguning merata dan ada nama pemilik pertama di sampul dalam. Punggungnya masih kuat.",
    creatorHandle: "fotokopi-malam",
    priceIdr: 68000,
    stockStatus: "tersedia",
    stockCount: 1,
    condition: "Ada Jejak Baca",
    paperSpec: "212 halaman, sampul lunak",
    previewPageLimit: 1,
    pageCount: 212,
    spineThicknessMm: 18,
    tags: ["cerpen", "preloved"],
    createdAt: "2026-11-20",
    pages: bind("cerpen", [
      page("cover", [YELLOW, INK, RED], {
        heading: "Kaset Kusut",
        caption: "Antologi cerpen",
        art: "/art/cerpen.svg",
      }),
    ]),
  }),
  item({
    id: "lapak-totebag",
    slug: "totebag-bawa-zine-pulang",
    kind: "merch",
    title: "Totebag Bawa Zine Pulang",
    tagline: "Muat dua puluh zine, atau satu laptop dan rasa bersalah.",
    description:
      "Kanvas tebal, sablon dua warna, tali panjang. Tanpa kancing karena tidak pernah ada yang mengancingkannya.",
    creatorHandle: "lemari-kertas",
    priceIdr: 95000,
    stockStatus: "tersedia",
    stockCount: 22,
    paperSpec: "Kanvas 12 oz, 38 × 42 cm",
    previewPageLimit: 1,
    pageCount: 1,
    spineThicknessMm: 1,
    tags: ["totebag", "sablon"],
    createdAt: "2026-11-12",
    pages: bind("totebag", [
      page("object", ["#dfe6ef", INK, BLUE], { art: "/art/totebag.svg" }),
    ]),
  }),
  item({
    id: "lapak-stiker",
    slug: "stiker-rambu-fotokopian",
    kind: "merch",
    title: "Stiker Rambu Fotokopian",
    tagline: "Isi tiga. Awas kertas macet.",
    description:
      "Stiker vinil tahan air untuk laptop, botol minum, atau mesin fotokopi langganan (izin dulu).",
    creatorHandle: "ruang-cetak-selatan",
    priceIdr: 15000,
    stockStatus: "tersedia",
    stockCount: 60,
    paperSpec: "Vinil potong, 6 sampai 8 cm",
    previewPageLimit: 1,
    pageCount: 1,
    spineThicknessMm: 1,
    tags: ["stiker"],
    createdAt: "2026-11-06",
    pages: bind("stiker", [
      page("object", ["#fbd9e4", INK, PINK], { art: "/art/stiker.svg" }),
    ]),
  }),
  item({
    id: "lapak-pos",
    slug: "preloved-surat-untuk-tukang-pos",
    kind: "preloved-book",
    title: "Surat untuk Tukang Pos",
    tagline: "Enam puluh puisi yang salah alamat.",
    description:
      "Ada bekas lipatan di halaman 31, sepertinya halaman kesukaan pemilik lamanya. Sisanya mulus.",
    creatorHandle: "fotokopi-malam",
    priceIdr: 52000,
    stockStatus: "tersedia",
    stockCount: 1,
    condition: "Ada Jejak Baca",
    paperSpec: "96 halaman, sampul lunak",
    previewPageLimit: 1,
    pageCount: 96,
    spineThicknessMm: 9,
    tags: ["puisi", "preloved"],
    createdAt: "2026-10-17",
    pages: bind("pos", [
      page("cover", ["#24407c", PAPER, YELLOW], {
        heading: "Surat untuk Tukang Pos",
        art: "/art/pos.svg",
      }),
    ]),
  }),
  item({
    id: "lapak-sambal",
    slug: "preloved-kitab-sambal-sebelas-jari",
    kind: "preloved-book",
    title: "Kitab Sambal Sebelas Jari",
    tagline: "Tujuh puluh sambal, disusun dari yang masih bisa bicara.",
    description:
      "Sudut bawahnya terkena minyak, tanda resepnya benar-benar dicoba. Semua halaman lengkap.",
    creatorHandle: "loteng-cetak",
    priceIdr: 74000,
    stockStatus: "tersedia",
    stockCount: 1,
    condition: "Ada Jejak Baca",
    paperSpec: "168 halaman, sampul keras",
    previewPageLimit: 1,
    pageCount: 168,
    spineThicknessMm: 17,
    tags: ["resep", "preloved"],
    createdAt: "2026-11-15",
    pages: bind("sambal", [
      page("cover", ["#8f1d1a", PAPER, YELLOW], {
        heading: "Kitab Sambal Sebelas Jari",
        art: "/art/sambal.svg",
      }),
    ]),
  }),
  item({
    id: "lapak-becak",
    slug: "preloved-detektif-becak-jilid-2",
    kind: "preloved-book",
    title: "Detektif Becak, Jilid 2",
    tagline: "Komik misteri yang kecepatannya dua belas kilometer per jam.",
    description:
      "Jilid satunya entah di mana. Ceritanya tetap bisa diikuti, pelakunya tetap tidak tertebak.",
    creatorHandle: "ruang-cetak-selatan",
    priceIdr: 38000,
    stockStatus: "tersedia",
    stockCount: 1,
    condition: "Bagus (Terawat)",
    paperSpec: "120 halaman, sampul lunak",
    previewPageLimit: 1,
    pageCount: 120,
    spineThicknessMm: 11,
    tags: ["komik", "misteri", "preloved"],
    createdAt: "2026-12-06",
    pages: bind("becak", [
      page("cover", ["#1d8a86", PAPER, YELLOW], {
        heading: "Detektif Becak",
        caption: "Jilid 2: Hilangnya Bel Kuningan",
        art: "/art/becak.svg",
      }),
    ]),
  }),
  item({
    id: "lapak-panggung",
    slug: "preloved-panggung-belakang-gudang",
    kind: "preloved-book",
    title: "Panggung Belakang Gudang",
    tagline: "Cerita gigs kecil yang listriknya menumpang tetangga.",
    description:
      "Kumpulan obrolan dengan orang-orang yang menggulung kabel setelah semua orang pulang. Isi bersih, plastiknya sudah dibuka.",
    creatorHandle: "kertas-pantai",
    priceIdr: 89000,
    stockStatus: "tersedia",
    stockCount: 1,
    condition: "Seperti Baru",
    paperSpec: "184 halaman, sampul lunak",
    previewPageLimit: 1,
    pageCount: 184,
    spineThicknessMm: 15,
    tags: ["musik", "wawancara", "preloved"],
    createdAt: "2026-12-14",
    pages: bind("panggung", [
      page("cover", ["#35245e", PAPER, PINK], {
        heading: "Panggung Belakang Gudang",
        art: "/art/panggung.svg",
      }),
    ]),
  }),
];

export const SEED_IDS = new Set(SEED_CATALOG.map((i) => i.id));
