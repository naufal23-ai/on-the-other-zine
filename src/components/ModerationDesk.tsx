"use client";

import { EyeOff, Eye, RotateCcw, Check } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { ItemCover } from "@/components/ItemCover";
import { KIND_LABELS, formatDate } from "@/lib/format";
import { countByStatus, groupReports, type ReportGroup } from "@/lib/moderation";
import { useZineStore, type ModerationData } from "@/lib/store";
import type { ModerationAction, ReportStatus } from "@/types/zine";

const FILTERS: Array<{ id: ReportStatus | "semua"; label: string }> = [
  { id: "baru", label: "Baru" },
  { id: "ditindak", label: "Ditindak" },
  { id: "diabaikan", label: "Diabaikan" },
  { id: "semua", label: "Semua" },
];

const ACTION_LABELS: Record<ModerationAction["action"], string> = {
  sembunyikan: "Disembunyikan",
  tampilkan: "Ditampilkan lagi",
  ditindak: "Laporan ditindak",
  diabaikan: "Laporan diabaikan",
  "dibuka-lagi": "Laporan dibuka lagi",
};

export function ModerationDesk() {
  const { user, ready, online, isModerator, setAuthOpen } = useZineStore();

  if (!ready) {
    return <Shell><p role="status">Membuka meja moderasi…</p></Shell>;
  }
  if (!online) {
    return (
      <Shell>
        <h1 className="judul text-5xl sm:text-6xl">Moderasi butuh server.</h1>
        <p className="mt-4 max-w-[40rem] text-lg text-tinta-2">
          Situs ini sedang berjalan di mode perangkat, jadi laporan hanya tersimpan di browser
          pelapor. Hubungkan Supabase (lihat README), lalu tambahkan akun moderator lewat SQL Editor.
        </p>
      </Shell>
    );
  }
  if (!user) {
    return (
      <Shell>
        <h1 className="judul text-5xl sm:text-6xl">Masuk dulu.</h1>
        <p className="mt-4 text-lg text-tinta-2">Meja moderasi hanya untuk akun moderator.</p>
        <button type="button" onClick={() => setAuthOpen(true)} className="tombol tombol-utama mt-6 w-max">
          Masuk
        </button>
      </Shell>
    );
  }
  if (!isModerator) {
    return (
      <Shell>
        <h1 className="judul text-5xl sm:text-6xl">Halaman ini khusus moderator.</h1>
        <p className="mt-4 max-w-[40rem] text-lg text-tinta-2">
          Kalau kamu pengelola situs ini, tambahkan akunmu sebagai moderator lewat SQL Editor Supabase:
        </p>
        <pre className="mt-4 max-w-full overflow-x-auto rounded-[3px] bg-kertas-redup p-4 font-mono text-[0.8125rem]">
          {`insert into public.moderators (user_id)\nvalues ('${user.id}');`}
        </pre>
        <p className="mt-3 text-sm text-tinta-2">Setelah itu muat ulang halaman ini.</p>
      </Shell>
    );
  }
  return <Desk />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="lebar grid min-h-[60dvh] content-center py-20">{children}</div>;
}

function Desk() {
  const { loadModeration } = useZineStore();
  const [data, setData] = useState<ModerationData | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<ReportStatus | "semua">("baru");

  const reload = useCallback(async () => {
    const result = await loadModeration();
    if (result.ok && result.data) {
      setData(result.data);
      setError("");
    } else if (!result.ok) {
      setError(result.message);
    }
  }, [loadModeration]);

  useEffect(() => {
    void reload();
    // Cukup dimuat sekali saat dibuka; loadModeration berganti identitas tiap render.
  }, []);

  const counts = data ? countByStatus(data.reports) : null;
  const groups = data ? groupReports(data.reports, data.items, filter) : [];

  return (
    <div className="lebar py-12 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="judul text-5xl sm:text-7xl">Meja moderasi</h1>
        <button type="button" onClick={() => void reload()} className="tombol tombol-garis">
          <RotateCcw className="size-4" /> Muat ulang
        </button>
      </div>
      <p className="mt-4 max-w-[42rem] text-lg text-tinta-2">
        Karya yang disembunyikan hilang dari rak dan lapak, tapi tetap terlihat oleh pemiliknya
        beserta alasanmu. Semua tindakan dicatat.
      </p>

      <div role="radiogroup" aria-label="Saring laporan" className="mt-8 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={filter === f.id}
            onClick={() => setFilter(f.id)}
            className="tombol tombol-garis aria-checked:border-tinta aria-checked:bg-tinta aria-checked:text-kertas-terang"
          >
            {f.label}
            {counts && <span className="font-mono text-[0.8125rem] tabular-nums">{counts[f.id]}</span>}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-6 font-medium text-merah">
          {error}
        </p>
      )}

      {!data && !error && (
        <p role="status" className="mt-10">
          Mengambil laporan…
        </p>
      )}

      {data && groups.length === 0 && (
        <p className="mt-10 text-lg text-tinta-2">
          {filter === "baru" ? "Tidak ada laporan baru. Rak sedang tenang." : "Belum ada laporan di sini."}
        </p>
      )}

      <ul className="mt-8">
        {groups.map((group) => (
          <li key={group.itemId}>
            <Case group={group} onChanged={reload} />
          </li>
        ))}
      </ul>

      {data && data.actions.length > 0 && <History actions={data.actions} items={data.items} />}
    </div>
  );
}

function Case({ group, onChanged }: { group: ReportGroup; onChanged: () => Promise<void> }) {
  const { hideItem, showItem, markReport } = useZineStore();
  const id = useId();
  const { item } = group;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = group.reports.filter((r) => r.status === "baru");

  const run = async (task: () => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(true);
    setError("");
    const result = await task();
    setBusy(false);
    if (result.ok) await onChanged();
    else setError(result.message ?? "Gagal.");
  };

  const markAll = (status: ReportStatus, note?: string, reports = open) =>
    run(async () => {
      const results = await Promise.all(reports.map((r) => markReport(r.id, status, note)));
      return results.find((r) => !r.ok) ?? { ok: true };
    });

  return (
    <article className="grid gap-6 border-t border-garis py-8 md:grid-cols-[6rem_minmax(0,1fr)] lg:grid-cols-[6rem_minmax(0,1fr)_20rem]">
      <div className="w-24">
        {item ? (
          <Link href={`/karya/${item.slug}`} className="block shadow-kertas" tabIndex={-1} aria-hidden="true">
            <ItemCover item={item} />
          </Link>
        ) : (
          <div className="grid aspect-[1/1.414] place-items-center bg-kertas-redup p-2 text-center text-xs text-tinta-2">
            Tidak ada
          </div>
        )}
      </div>

      <div className="min-w-0">
        {item ? (
          <>
            <h2 className="text-xl leading-tight font-bold">
              <Link href={`/karya/${item.slug}`} className="hover:underline">
                {item.title}
              </Link>
            </h2>
            <p className="mt-1 text-tinta-2">
              {KIND_LABELS[item.kind]} oleh{" "}
              <Link href={`/kreator/${item.creatorHandle}`} className="underline">
                {item.creatorName}
              </Link>
            </p>
            {item.hiddenAt && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-[3px] bg-tinta px-2.5 py-1 text-sm font-semibold text-kertas-terang">
                <EyeOff className="size-4" /> Disembunyikan: {item.hiddenReason}
              </p>
            )}
          </>
        ) : (
          <>
            <h2 className="text-xl leading-tight font-bold">Karya sudah tidak ada</h2>
            <p className="mt-1 text-tinta-2">
              Sudah diturunkan pemiliknya, atau laporan untuk karya contoh. ID: <span className="font-mono text-sm">{group.itemId}</span>
            </p>
          </>
        )}

        <ul className="mt-5 space-y-3">
          {group.reports.map((r) => (
            <li key={r.id} className="rounded-[3px] bg-kertas-redup px-3.5 py-2.5">
              <p className="font-semibold">{r.reason}</p>
              {r.notes && <p className="mt-0.5 whitespace-pre-line text-tinta-2">{r.notes}</p>}
              <p className="mt-1 text-sm text-tinta-3">
                {formatDate(r.createdAt)} · {r.status === "baru" ? "belum ditangani" : r.status}
                {r.handledNote && ` · catatan: ${r.handledNote}`}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-4 md:col-start-2 lg:col-start-auto">
        {item && !item.hiddenAt && (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const reason = String(new FormData(e.currentTarget).get("alasan") ?? "").trim();
              if (!reason) {
                setError("Tulis alasannya dulu; pemilik karya akan membacanya.");
                return;
              }
              void run(() => hideItem(item.id, reason));
            }}
          >
            <label htmlFor={`${id}-alasan`} className="label">
              Alasan untuk pemilik karya
            </label>
            <textarea
              id={`${id}-alasan`}
              name="alasan"
              rows={2}
              maxLength={300}
              defaultValue={open[0]?.reason ?? ""}
              className="isian"
            />
            <button type="submit" disabled={busy} className="tombol tombol-tinta w-full">
              <EyeOff className="size-5" /> Sembunyikan dari rak
            </button>
          </form>
        )}
        {item?.hiddenAt && (
          <button type="button" disabled={busy} onClick={() => void run(() => showItem(item.id))} className="tombol tombol-kertas w-full">
            <Eye className="size-5" /> Tampilkan lagi
          </button>
        )}
        {open.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void markAll(item ? "diabaikan" : "ditindak", item ? "Tidak melanggar" : "Karya sudah tidak ada")}
            className="tombol tombol-garis w-full"
          >
            <Check className="size-5" />
            {item ? `Abaikan ${open.length > 1 ? `${open.length} laporan` : "laporan"}` : "Tutup laporan"}
          </button>
        )}
        {open.length === 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void markAll("baru", undefined, group.reports)}
            className="tombol tombol-garis w-full"
          >
            <RotateCcw className="size-4" /> Buka lagi
          </button>
        )}
        {busy && (
          <p role="status" className="text-sm">
            Menyimpan…
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-medium text-merah">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}

function History({ actions, items }: { actions: ModerationAction[]; items: ModerationData["items"] }) {
  const title = (itemId?: string) => items.find((i) => i.id === itemId)?.title;
  return (
    <section className="mt-16 max-w-[48rem]" aria-labelledby="catatan-tindakan">
      <h2 id="catatan-tindakan" className="judul text-3xl">
        Tindakan terakhir
      </h2>
      <ol className="mt-4">
        {actions.map((a) => (
          <li key={a.id} className="grid gap-x-4 border-t border-garis py-2.5 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <span className="text-sm text-tinta-2 tabular-nums">{formatDate(a.createdAt)}</span>
            <span>
              <span className="font-semibold">{ACTION_LABELS[a.action]}</span>
              {title(a.itemId) && <> · {title(a.itemId)}</>}
              {a.note && <span className="text-tinta-2"> · {a.note}</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
