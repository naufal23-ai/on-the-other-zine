import type { CatalogItem, ContentReport, ReportStatus } from "../types/zine";

/** Laporan untuk satu karya, dikelompokkan supaya moderator memutuskan sekali per karya. */
export interface ReportGroup {
  itemId: string;
  item?: CatalogItem;
  reports: ContentReport[];
  /** Laporan terbaru di kelompok ini. */
  latest: string;
  open: number;
}

export function groupReports(
  reports: ContentReport[],
  items: CatalogItem[],
  filter: ReportStatus | "semua"
): ReportGroup[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const groups = new Map<string, ReportGroup>();
  for (const report of reports) {
    if (filter !== "semua" && report.status !== filter) continue;
    const group = groups.get(report.itemId) ?? {
      itemId: report.itemId,
      item: byId.get(report.itemId),
      reports: [],
      latest: report.createdAt,
      open: 0,
    };
    group.reports.push(report);
    if (report.createdAt > group.latest) group.latest = report.createdAt;
    if (report.status === "baru") group.open += 1;
    groups.set(report.itemId, group);
  }
  for (const group of groups.values()) group.reports.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  // Yang paling banyak laporan terbukanya di atas, lalu yang paling baru.
  return [...groups.values()].sort((a, b) => b.open - a.open || b.latest.localeCompare(a.latest));
}

export function countByStatus(reports: ContentReport[]): Record<ReportStatus | "semua", number> {
  const counts = { baru: 0, ditindak: 0, diabaikan: 0, semua: reports.length };
  for (const report of reports) counts[report.status] += 1;
  return counts;
}

/** Galat Supabase/Postgres jadi kalimat yang bisa dibaca pengguna. */
export function friendlyError(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === "23505") {
    return /handle/.test(e.message ?? "")
      ? "Handle ini sudah dipakai kreator lain."
      : "Judul ini bentrok dengan karya lain. Ubah sedikit, lalu coba lagi.";
  }
  if (e?.code === "42501") return "Akunmu tidak punya izin untuk ini.";
  if (e?.message) return e.message;
  return "Sambungan ke server terputus.";
}

/** Galat masuk akun, dari Supabase Auth atau dari alamat tautan masuk, jadi kalimat yang jelas. */
export function signInProblem(code: string | null | undefined): string {
  if (code === "otp_expired") return "Tautan masuknya sudah kedaluwarsa atau pernah dipakai. Minta yang baru di bawah ini.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
    return "Terlalu sering meminta tautan. Tunggu beberapa menit, lalu coba lagi.";
  }
  if (code === "email_address_invalid" || code === "validation_failed") return "Alamat emailnya tidak dikenali. Periksa lagi ejaannya.";
  if (code === "access_denied") return "Masuknya dibatalkan. Coba lagi kalau masih mau masuk.";
  return "Belum bisa masuk. Coba lagi sebentar lagi.";
}
