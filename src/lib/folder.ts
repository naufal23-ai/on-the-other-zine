/**
 * Folder Tab Bertingkat: map berpunggung datar berisi lima booklet staples.
 * Sampul depan tiap booklet melebar jadi tab indeks di tepi kanan yang
 * membagi penuh tinggi halaman dari atas sampai bawah (lima tingkat),
 * menjorok melampaui tepi map. Sampul depan map selebar badan booklet dengan
 * coakan miring di bagian tengah (sejajar tab (1)–(3)) supaya tepi sampul
 * booklet pertama ikut mengintip dan keseluruhan tab mudah dipegang.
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
 * selebar badan booklet; hanya sampul depan map yang memiliki coakan miring
 * masuk ke dalam pada tepi depannya.
 */
import type { EditorGuide, Pt } from "./twist.ts";

export const FOLDER_SECTIONS = 5;
/** Pilihan jumlah halaman per booklet: satu sampai tiga lembar staples. */
export const FOLDER_SECTION_PAGES = [4, 8, 12];
/** Kedalaman tab yang menjorok di luar badan booklet, pecahan lebar halaman. */
export const TAB_DEPTH = 0.065;
/** Kedalaman coakan miring pada sampul depan map, pecahan lebar halaman. */
export const NOTCH_DEPTH = 0.04;
/** Lebar punggung datar folder; muat lima booklet 12 halaman kertas ±0,12 mm. */
export const SPINE_MM = 6;
/** Bleed tepi potong di dalam lembar cetak. */
export const FORE_BLEED_MM = 3;

/** Kelima tab membagi penuh tinggi halaman (0 sampai 1). */
const TAB_GAP = 0.006;
const TAB_CHAMFER = 0.016;
const TAB_END_CHAMFER = 0.006;

/** Coakan sampul depan map sejajar dengan tiga tab tengah: (1), (2), dan (3). */
const NOTCH_TOP = 1 / FOLDER_SECTIONS;
const NOTCH_BOTTOM = 1 - 1 / FOLDER_SECTIONS;
const NOTCH_CHAMFER = 0.022;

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
  const band = 1 / FOLDER_SECTIONS;
  const top = section === 0 ? 0 : section * band + TAB_GAP / 2;
  const bottom = section === FOLDER_SECTIONS - 1 ? 1 : (section + 1) * band - TAB_GAP / 2;
  return [top, bottom];
}

/** Rentang tegak coakan miring sampul depan map, sejajar tab (1)–(3). */
export function notchSpan(): [number, number] {
  return [NOTCH_TOP, NOTCH_BOTTOM];
}

/**
 * Garis potong tab dalam pecahan: u = 0 di tepi badan booklet, u = 1 di
 * ujung tab; v pecahan tinggi. Bahunya miring supaya tidak mudah sobek;
 * ujung paling atas (0) dan paling bawah (4) rata dengan tepi kertas.
 */
export function tabOutline(section: number): Pt[] {
  const [a, b] = tabSpan(section);
  const topC = section === 0 ? TAB_END_CHAMFER : TAB_CHAMFER;
  const botC = section === FOLDER_SECTIONS - 1 ? TAB_END_CHAMFER : TAB_CHAMFER;
  return [
    [0, a],
    [1, a + topC],
    [1, b - botC],
    [0, b],
  ];
}

/**
 * Garis potong coakan sampul depan map: u = 0 di tepi depan map, u = 1 di
 * dasar coakan (masuk ke dalam selebar NOTCH_DEPTH); v pecahan tinggi.
 */
export function notchOutline(): Pt[] {
  return [
    [0, NOTCH_TOP],
    [1, NOTCH_TOP + NOTCH_CHAMFER],
    [1, NOTCH_BOTTOM - NOTCH_CHAMFER],
    [0, NOTCH_BOTTOM],
  ];
}

export interface FolderLayout {
  /** Lebar badan halaman booklet, sekaligus lebar satu panel map. */
  page: number;
  /** Kedalaman tab yang menjorok di luar tepi map. */
  tab: number;
  /** Kedalaman coakan miring yang masuk ke dalam sampul depan map. */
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

/**
 * Bagian halaman yang terbuang saat dipotong, dalam persen halaman
 * (x ke kanan, y ke bawah):
 * - sampul depan & dalam depan map: trapesium coakan miring di tengah tepi depan
 * - halaman sampul & balik sampul booklet: sisa kertas di atas dan bawah tab
 * - sampul belakang map & halaman isi booklet: tidak ada bagian terbuang
 */
export function folderCutaways(index: number, total: number): Pt[][] {
  const slot = folderSlot(index, total);
  let shapes: Pt[][];
  if (slot.kind === "folder") {
    if (slot.part !== "sampul-depan" && slot.part !== "dalam-depan") return [];
    const depth = NOTCH_DEPTH * 100;
    const pts = notchOutline().map(([u, v]): Pt => [100 - u * depth, v * 100]);
    shapes = [pts];
  } else {
    if (slot.page > 2) return [];
    const edge = 100 / (1 + TAB_DEPTH);
    const [p0, p1, p2, p3] = tabOutline(slot.section).map(([u, v]): Pt => [edge + u * (100 - edge), v * 100]);
    const topPoly: Pt[] = slot.section === 0 ? [[edge, 0], [100, 0], p1] : [[edge, 0], [100, 0], p1, p0];
    const botPoly: Pt[] =
      slot.section === FOLDER_SECTIONS - 1
        ? [p2, [100, 100], [edge, 100]]
        : [p3, p2, [100, 100], [edge, 100]];
    shapes = [topPoly, botPoly];
  }
  if (foreEdge(index, total) === "kanan") return shapes;
  return shapes.map((shape) => shape.map(([x, y]): Pt => [100 - x, y]));
}

/** Garis bantu editor: bagian terbuang diarsir, tepi booklet di halaman bertab ditandai. */
export function folderGuides(index: number, total: number): EditorGuide[] {
  const guides: EditorGuide[] = folderCutaways(index, total).map((points) => ({
    points,
    closed: true,
    style: "terbuang",
  }));
  const slot = folderSlot(index, total);
  if (slot.kind === "booklet" && slot.page <= 2) {
    const edge = 100 / (1 + TAB_DEPTH);
    const x = foreEdge(index, total) === "kanan" ? edge : 100 - edge;
    guides.push({ points: [[x, 0], [x, 100]], style: "sambungan" });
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
