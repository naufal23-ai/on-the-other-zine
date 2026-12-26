/**
 * Folder Tab Bertingkat: map berpunggung datar berisi lima booklet staples.
 * Sampul depan tiap booklet melebar jadi tab indeks di tepi kanan yang
 * membagi penuh tinggi halaman dari atas sampai bawah (lima tingkat),
 * menjorok melampaui tepi map. Sampul depan map selebar badan booklet dengan
 * coakan membulat di bagian tengah (sejajar tab (1)–(3)) supaya tepi sampul
 * booklet pertama ikut mengintip dan keseluruhan tab mudah dipegang.
 *
 * Bentuk tiap halaman hanya ditentukan di sini (`pageOutline`); editor, garis
 * gunting, simulator lipat, dan pembaca 3D semuanya membaca garis yang sama.
 *
 * Urutan halaman proyek (indeks mulai 0, total = 4 + 5 × S):
 *   0              sampul depan folder (luar)
 *   1              dalam sampul depan
 *   2 .. 1 + 5S    lima booklet berurutan, masing-masing S halaman
 *   total - 2      dalam sampul belakang
 *   total - 1      sampul belakang folder (luar)
 *
 * Hanya lembar sampul tiap booklet (halaman 1 dan 2 booklet) yang "lebar"
 * (selebar badan booklet ditambah kedalaman tab). Keempat halaman map
 * selebar badan booklet; hanya sampul depan map yang memiliki coakan
 * masuk ke dalam pada tepi depannya.
 */
import type { EditorGuide, Pt } from "./twist.ts";

export const FOLDER_SECTIONS = 5;
/** Pilihan jumlah halaman per booklet: satu sampai tiga lembar staples. */
export const FOLDER_SECTION_PAGES = [4, 8, 12];
/** Kedalaman tab yang menjorok di luar badan booklet, pecahan lebar halaman. */
export const TAB_DEPTH = 0.065;
/** Kedalaman coakan pada sampul depan map, pecahan lebar halaman. */
export const NOTCH_DEPTH = 0.04;
/** Lebar punggung datar folder; muat lima booklet 12 halaman kertas ±0,12 mm. */
export const SPINE_MM = 6;
/** Bleed tepi potong di dalam lembar cetak. */
export const FORE_BLEED_MM = 3;

/**
 * Tinggi lengkung bahu tab, pecahan tinggi halaman. Kira-kira 0,8 kali
 * kedalaman tab, jadi bahunya tampak membulat dan bukan runcing.
 */
const TAB_SHOULDER = 0.034;
/** Sudut bulat di ujung atas tab (0) dan ujung bawah tab (4). */
const TAB_CORNER = { u: 0.5, v: 0.021 };

/** Coakan sampul depan map sejajar dengan tiga tab tengah: (1), (2), dan (3). */
const NOTCH_TOP = 1 / FOLDER_SECTIONS;
const NOTCH_BOTTOM = 1 - 1 / FOLDER_SECTIONS;
const NOTCH_SHOULDER = 0.024;
/** Jumlah ruas garis lurus untuk satu lengkungan. */
const CURVE_STEPS = 10;

export const folderTotal = (perSection: number) => 4 + FOLDER_SECTIONS * perSection;
export const sectionPageCount = (total: number) => (total - 4) / FOLDER_SECTIONS;

export function isFolderTotal(total: number): boolean {
  const s = sectionPageCount(total);
  return Number.isInteger(s) && s >= 4 && s % 4 === 0;
}

export type FolderPart = "sampul-depan" | "dalam-depan" | "dalam-belakang" | "sampul-belakang";

export type FolderSlot =
  | { kind: "folder"; part: FolderPart }
  /** page mulai 1 di dalam booklet; pages = jumlah halaman booklet. */
  | { kind: "booklet"; section: number; page: number; pages: number };

export function folderSlot(index: number, total: number): FolderSlot {
  if (index === 0) return { kind: "folder", part: "sampul-depan" };
  if (index === 1) return { kind: "folder", part: "dalam-depan" };
  if (index === total - 2) return { kind: "folder", part: "dalam-belakang" };
  if (index === total - 1) return { kind: "folder", part: "sampul-belakang" };
  const pages = sectionPageCount(total);
  const k = index - 2;
  return { kind: "booklet", section: Math.floor(k / pages), page: (k % pages) + 1, pages };
}

/** Halaman selebar booklet ditambah tab: hanya lembar sampul tiap booklet. */
export function isWidePage(index: number, total: number): boolean {
  const slot = folderSlot(index, total);
  return slot.kind === "booklet" && slot.page <= 2;
}

const FOLDER_LABELS: Record<FolderPart, string> = {
  "sampul-depan": "Sampul depan folder",
  "dalam-depan": "Dalam sampul depan",
  "dalam-belakang": "Dalam sampul belakang",
  "sampul-belakang": "Sampul belakang folder",
};

export function folderLabel(index: number, total: number): string {
  const slot = folderSlot(index, total);
  if (slot.kind === "folder") return FOLDER_LABELS[slot.part];
  const tag = `(${slot.section})`;
  if (slot.page === 1) return `${tag} Sampul`;
  if (slot.page === slot.pages) return `${tag} Sampul belakang`;
  return `${tag} Halaman ${slot.page}`;
}

/** Rentang tegak tab booklet ke-section, membagi penuh tinggi 0..1. */
export function tabSpan(section: number): [number, number] {
  return [section / FOLDER_SECTIONS, (section + 1) / FOLDER_SECTIONS];
}

/** Rentang tegak coakan sampul depan map, sejajar tab (1)–(3). */
export function notchSpan(): [number, number] {
  return [NOTCH_TOP, NOTCH_BOTTOM];
}

/** Bahu berbentuk S: menyinggung tepi halaman di pangkal dan sejajar tepi di ujung. */
function shoulder(from: number, height: number): Pt[] {
  return Array.from({ length: CURVE_STEPS + 1 }, (_, i): Pt => {
    const w = i / CURVE_STEPS;
    return [w * w * (3 - 2 * w), from + w * height];
  });
}

/** Sudut luar tab yang rata dengan tepi atas halaman. */
function corner(): Pt[] {
  // Titiknya sebanyak `shoulder`, jadi garis tab selalu terbelah dua sama panjang.
  const arc = Array.from({ length: CURVE_STEPS }, (_, i): Pt => {
    const a = (i / (CURVE_STEPS - 1)) * (Math.PI / 2);
    return [1 - TAB_CORNER.u * (1 - Math.sin(a)), TAB_CORNER.v * (1 - Math.cos(a))];
  });
  return [[0, 0], ...arc];
}

const flipV = (pts: Pt[]): Pt[] => pts.map(([u, v]): Pt => [u, 1 - v]).reverse();

/**
 * Garis potong tab dalam pecahan, dari atas ke bawah: u = 0 di tepi badan
 * booklet, u = 1 di ujung tab; v pecahan tinggi. Bahunya membulat; sisi atas
 * tab (0) dan sisi bawah tab (4) rata dengan tepi kertas.
 */
export function tabOutline(section: number): Pt[] {
  const [a, b] = tabSpan(section);
  const top = section === 0 ? corner() : shoulder(a, TAB_SHOULDER);
  const bottom = section === FOLDER_SECTIONS - 1 ? flipV(corner()) : flipV(shoulder(1 - b, TAB_SHOULDER));
  return [...top, ...bottom];
}

/** Batas atas dan bawah tab pada kedalaman u (0 di pangkal, 1 di ujung). */
export function tabExtent(section: number, u: number): [number, number] {
  const line = tabOutline(section);
  const half = line.length / 2;
  const at = (pts: Pt[]) => {
    // Titik terluar yang masih di bawah u; ruasnya naik dari pangkal ke ujung.
    let i = 0;
    while (i < pts.length - 2 && pts[i + 1][0] < u) i++;
    const [[u0, v0], [u1, v1]] = [pts[i], pts[i + 1]];
    return u1 === u0 ? v1 : v0 + ((v1 - v0) * (u - u0)) / (u1 - u0);
  };
  return [at(line.slice(0, half)), at(line.slice(half).reverse())];
}

/**
 * Garis potong coakan sampul depan map: u = 0 di tepi depan map, u = 1 di
 * dasar coakan (masuk ke dalam selebar NOTCH_DEPTH); v pecahan tinggi.
 */
export function notchOutline(): Pt[] {
  return [
    ...shoulder(NOTCH_TOP, NOTCH_SHOULDER),
    ...flipV(shoulder(1 - NOTCH_BOTTOM, NOTCH_SHOULDER)),
  ];
}

export interface FolderLayout {
  /** Lebar badan halaman booklet, sekaligus lebar satu panel map. */
  page: number;
  /** Kedalaman tab yang menjorok di luar tepi map. */
  tab: number;
  /** Kedalaman coakan yang masuk ke dalam sampul depan map. */
  notch: number;
  /** Lebar halaman booklet ditambah tab (ukuran total tertutup termasuk tab). */
  panel: number;
  spine: number;
  height: number;
}

/**
 * Ukuran dalam mm: dua panel bertab + punggung pas selebar area potong,
 * sehingga seluruh lembar booklet beserta tab dan bleed-nya muat di kertas.
 */
export function folderLayout(trimW: number, trimH: number): FolderLayout {
  const panel = (trimW - SPINE_MM) / 2;
  const page = panel / (1 + TAB_DEPTH);
  return {
    page,
    tab: page * TAB_DEPTH,
    notch: page * NOTCH_DEPTH,
    panel,
    spine: SPINE_MM,
    height: trimH,
  };
}

/** Di sisi mana tepi depan (tempat tab atau coakan) jatuh, dilihat dari muka halaman. */
function foreEdge(index: number, total: number): "kanan" | "kiri" {
  const slot = folderSlot(index, total);
  if (slot.kind === "folder") {
    return slot.part === "sampul-depan" || slot.part === "dalam-belakang" ? "kanan" : "kiri";
  }
  return slot.page % 2 === 1 ? "kanan" : "kiri";
}

/** Lebar badan halaman bertab dalam persen; sisanya jalur tab. */
const BODY = 100 / (1 + TAB_DEPTH);

/** Halaman yang tepi depannya dicoak: kedua sisi sampul depan map. */
const isNotched = (slot: FolderSlot) =>
  slot.kind === "folder" && (slot.part === "sampul-depan" || slot.part === "dalam-depan");

/**
 * Bentuk halaman setelah digunting, dalam persen halaman (x ke kanan, y ke
 * bawah), atau null bila halamannya persegi panjang biasa.
 */
export function pageOutline(index: number, total: number): Pt[] | null {
  const slot = folderSlot(index, total);
  let edge: Pt[];
  if (slot.kind === "booklet" && slot.page <= 2) {
    edge = tabOutline(slot.section).map(([u, v]): Pt => [BODY + u * (100 - BODY), v * 100]);
    if (slot.section > 0) edge.unshift([BODY, 0]);
    if (slot.section < FOLDER_SECTIONS - 1) edge.push([BODY, 100]);
  } else if (isNotched(slot)) {
    edge = notchOutline().map(([u, v]): Pt => [100 - u * NOTCH_DEPTH * 100, v * 100]);
    edge = [[100, 0], ...edge, [100, 100]];
  } else {
    return null;
  }
  const shape: Pt[] = [[0, 0], ...edge, [0, 100]];
  return foreEdge(index, total) === "kanan" ? shape : shape.map(([x, y]): Pt => [100 - x, y]);
}

/** Bentuk halaman sebagai nilai `clip-path` CSS. */
export function outlineClip(outline: Pt[] | null): string | undefined {
  return outline
    ? `polygon(${outline.map(([x, y]) => `${x.toFixed(3)}% ${y.toFixed(3)}%`).join(", ")})`
    : undefined;
}

/**
 * Lebar jalur tepi depan yang sebagian besar digunting, dalam pecahan lebar
 * halaman. Isi penting tidak boleh masuk ke sini.
 */
export function edgeInsets(index: number, total: number): { left: number; right: number } {
  const slot = folderSlot(index, total);
  const strip =
    slot.kind === "booklet" && slot.page <= 2 ? 1 - BODY / 100 : isNotched(slot) ? NOTCH_DEPTH : 0;
  return foreEdge(index, total) === "kanan" ? { left: 0, right: strip } : { left: strip, right: 0 };
}

/**
 * Bagian halaman yang terbuang saat dipotong, dalam persen halaman:
 * - sampul depan & dalam depan map: coakan di tengah tepi depan
 * - halaman sampul & balik sampul booklet: sisa kertas di atas dan bawah tab
 * - sampul belakang map & halaman isi booklet: tidak ada bagian terbuang
 */
export function folderCutaways(index: number, total: number): Pt[][] {
  const slot = folderSlot(index, total);
  let shapes: Pt[][];
  if (isNotched(slot)) {
    shapes = [notchOutline().map(([u, v]): Pt => [100 - u * NOTCH_DEPTH * 100, v * 100])];
  } else if (slot.kind === "booklet" && slot.page <= 2) {
    const line = tabOutline(slot.section).map(([u, v]): Pt => [BODY + u * (100 - BODY), v * 100]);
    const half = line.length / 2;
    shapes = [
      [[BODY, 0], [100, 0], ...line.slice(0, half).reverse()],
      [[BODY, 100], [100, 100], ...line.slice(half)],
    ];
  } else {
    return [];
  }
  if (foreEdge(index, total) === "kanan") return shapes;
  return shapes.map((shape) => shape.map(([x, y]): Pt => [100 - x, y]));
}

/** Garis bantu editor: jejak kertas yang digunting, dan pangkal tab. */
export function folderGuides(index: number, total: number): EditorGuide[] {
  const guides: EditorGuide[] = folderCutaways(index, total).map((points) => ({
    points,
    closed: true,
    style: "terbuang",
  }));
  const slot = folderSlot(index, total);
  if (slot.kind === "booklet" && slot.page <= 2) {
    const x = foreEdge(index, total) === "kanan" ? BODY : 100 - BODY;
    const [a, b] = tabSpan(slot.section);
    guides.push({ points: [[x, a * 100], [x, b * 100]], style: "sambungan" });
  }
  return guides;
}

/** Hanya halaman isi booklet yang boleh bertukar tempat; map dan lembar bertab terikat bentuknya. */
export function canSwapFolderPages(a: number, b: number, total: number): boolean {
  const sa = folderSlot(a, total);
  const sb = folderSlot(b, total);
  return sa.kind === "booklet" && sb.kind === "booklet" && sa.page > 2 && sb.page > 2;
}

/**
 * Ubah jumlah halaman tiap booklet. Halaman ditambah atau dibuang tepat
 * sebelum sampul belakang booklet; halaman folder tidak tersentuh.
 */
export function resizeFolderPages<T>(pages: T[], perSection: number, blank: () => T): T[] {
  const total = pages.length;
  const old = sectionPageCount(total);
  const sections = Array.from({ length: FOLDER_SECTIONS }, (_, s) => {
    const own = pages.slice(2 + s * old, 2 + (s + 1) * old);
    const body = own.slice(0, -1);
    while (body.length < perSection - 1) body.push(blank());
    return [...body.slice(0, perSection - 1), own[own.length - 1]];
  });
  return [pages[0], pages[1], ...sections.flat(), pages[total - 2], pages[total - 1]];
}
