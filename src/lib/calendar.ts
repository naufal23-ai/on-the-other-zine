/**
 * Mesin tanggal untuk semua template kalender: kotak bulan yang mulai Senin,
 * tanggal merah Indonesia, dan cara mengganti tahun satu proyek sekaligus.
 */
import type { CanvasElement, ZinePage, ZineTemplateId } from "@/types/zine";

export const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;

/** Template yang isinya setahun penuh, jadi punya pilihan tahun di editor. */
export function isCalendar(template: ZineTemplateId): boolean {
  return template === "desk-calendar" || template === "ring-calendar" || template === "diorama-calendar";
}

/** Mulai Juli orang sudah menyiapkan kalender tahun depan. */
export function defaultYear(now = new Date()): number {
  return now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Kolom tanggal 1 (0 = Senin). */
export function firstColumn(year: number, month: number): number {
  return (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
}

/** Letak tiap tanggal di kotak bulan: 7 kolom, paling banyak 6 baris. */
export function monthCells(year: number, month: number): Array<{ day: number; col: number; row: number }> {
  const start = firstColumn(year, month);
  return Array.from({ length: daysInMonth(year, month) }, (_, i) => ({
    day: i + 1,
    col: (start + i) % 7,
    row: Math.floor((start + i) / 7),
  }));
}

export interface Holiday {
  month: number;
  day: number;
  name: string;
  /** Cuti bersama, bukan libur nasional. */
  leave?: boolean;
}

/** Tanggalnya sama tiap tahun. */
const FIXED: Holiday[] = [
  { month: 1, day: 1, name: "Tahun Baru" },
  { month: 5, day: 1, name: "Hari Buruh" },
  { month: 6, day: 1, name: "Hari Lahir Pancasila" },
  { month: 8, day: 17, name: "Hari Kemerdekaan" },
  { month: 12, day: 25, name: "Natal" },
];

/**
 * Tanggal yang berpindah hanya diisi dari SKB 3 Menteri tahun itu, tidak
 * dihitung sendiri. 2027: SKB No. 1205, 3, dan 2 Tahun 2026 (15 September
 * 2026), dicocokkan di setneg.go.id dan kemenkopmk.go.id.
 */
const MOVING: Record<number, Holiday[]> = {
  2027: [
    { month: 1, day: 5, name: "Isra Mikraj" },
    { month: 2, day: 5, name: "Imlek", leave: true },
    { month: 2, day: 6, name: "Tahun Baru Imlek" },
    { month: 3, day: 8, name: "Nyepi" },
    { month: 3, day: 9, name: "Idulfitri", leave: true },
    { month: 3, day: 10, name: "Idulfitri" },
    { month: 3, day: 11, name: "Idulfitri" },
    { month: 3, day: 12, name: "Idulfitri", leave: true },
    { month: 3, day: 15, name: "Idulfitri", leave: true },
    { month: 3, day: 25, name: "Wafat Yesus Kristus", leave: true },
    { month: 3, day: 26, name: "Wafat Yesus Kristus" },
    { month: 3, day: 28, name: "Paskah" },
    { month: 5, day: 6, name: "Kenaikan Yesus Kristus" },
    { month: 5, day: 17, name: "Iduladha" },
    { month: 5, day: 18, name: "Iduladha", leave: true },
    { month: 5, day: 19, name: "Waisak", leave: true },
    { month: 5, day: 20, name: "Waisak" },
    { month: 6, day: 6, name: "Tahun Baru Islam" },
    { month: 8, day: 15, name: "Maulid Nabi" },
    { month: 12, day: 24, name: "Natal", leave: true },
    { month: 12, day: 26, name: "Isra Mikraj" },
  ],
};

/** Apakah daftar tanggal merahnya lengkap, atau baru yang tanggalnya tetap? */
export function holidaysComplete(year: number): boolean {
  return year in MOVING;
}

export function holidaysIn(year: number, month: number): Holiday[] {
  return [...FIXED, ...(MOVING[year] ?? [])]
    .filter((h) => h.month === month)
    .sort((a, b) => a.day - b.day);
}

/** "8 Nyepi", "10-11 Idulfitri", lalu "Cuti bersama 9, 12, 15". */
export function holidayNames(year: number, month: number): string[] {
  const all = holidaysIn(year, month);
  const names: Array<{ from: number; to: number; name: string }> = [];
  for (const { day, name, leave } of all) {
    if (leave) continue;
    const last = names[names.length - 1];
    if (last && last.name === name && last.to === day - 1) last.to = day;
    else names.push({ from: day, to: day, name });
  }
  const leave = all.filter((h) => h.leave).map((h) => h.day);
  return [
    ...names.map((n) => `${n.from}${n.to > n.from ? `-${n.to}` : ""} ${n.name}`),
    ...(leave.length ? [`Cuti bersama ${leave.join(", ")}`] : []),
  ];
}

/** "3, 17 dan 21" jadi [3, 17, 21]; yang bukan tanggal dibuang. */
export function parseDays(value: string): number[] {
  const days = (value.match(/\d+/g) ?? []).map(Number).filter((d) => d >= 1 && d <= 31);
  return [...new Set(days)].sort((a, b) => a - b);
}

/** Tahun yang dipakai proyek ini, dari kotak tanggal pertamanya. */
export function projectYear(pages: ZinePage[]): number | null {
  for (const page of pages) {
    for (const el of page.elements) if (el.type === "calendar") return el.year;
  }
  return null;
}

/**
 * Ganti tahun di semua kotak tanggal, juga di teks yang menyebut tahun lama:
 * "2027", atau dua baris "20 / 27" seperti di sampul. Tanggal yang dilingkari
 * sendiri tetap.
 */
export function changeYear(pages: ZinePage[], to: number): ZinePage[] {
  const from = projectYear(pages);
  if (from === null || from === to) return pages;
  const [old, next] = [String(from), String(to)];
  const split = (year: string) => `${year.slice(0, 2)}\n${year.slice(2)}`;
  const swap = (el: CanvasElement): CanvasElement => {
    if (el.type === "calendar") return { ...el, year: to };
    if (el.type === "text") {
      return { ...el, text: el.text.replaceAll(old, next).replace(split(old), split(next)) };
    }
    return el;
  };
  return pages.map((page) => ({ ...page, elements: page.elements.map(swap) }));
}
