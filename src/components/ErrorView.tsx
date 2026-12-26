"use client";

import { RotateCcw } from "lucide-react";
import { useEffect } from "react";

interface Props {
  error: unknown;
  retry: () => void;
  /** Kalimat tambahan sesuai tempat galatnya. */
  note?: string;
}

/** Tampilan galat bersama untuk error.tsx dan global-error.tsx. */
export function ErrorView({ error, retry, note }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <div className="lebar grid min-h-[60dvh] content-center py-20">
      <h1 className="judul text-5xl sm:text-6xl">Kertasnya macet.</h1>
      <p className="mt-4 max-w-[38rem] text-lg text-tinta-2">
        Ada yang gagal saat menyiapkan halaman ini. Coba sekali lagi; kalau masih macet, muat ulang
        halaman.{note ? ` ${note}` : ""}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className="tombol tombol-utama">
          <RotateCcw className="size-5" /> Coba lagi
        </button>
        <a href="/" className="tombol tombol-garis">
          Kembali ke toko
        </a>
      </div>
      {digest && (
        <p className="mt-8 text-sm text-tinta-3">
          Kode galat: <span className="font-mono">{digest}</span>
        </p>
      )}
    </div>
  );
}
