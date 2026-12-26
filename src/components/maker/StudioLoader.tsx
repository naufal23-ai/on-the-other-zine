"use client";

import Link from "next/link";
import { useRef } from "react";
import { useZineStore } from "@/lib/store";
import type { ZineProject } from "@/types/zine";
import { Studio } from "./Studio";

export function StudioLoader({ id }: { id: string }) {
  const { ready, drafts } = useZineStore();
  // Studio memegang salinannya sendiri; simpan otomatis tidak boleh memuat ulang.
  const opened = useRef<ZineProject | null>(null);
  if (ready && opened.current?.id !== id) {
    opened.current = drafts.find((d) => d.id === id) ?? null;
  }

  if (!ready) {
    return (
      <p role="status" className="alas-potong grid h-dvh place-items-center text-white">
        Membuka meja kerja…
      </p>
    );
  }
  if (!opened.current) {
    return (
      <main className="alas-potong grid h-dvh place-items-center p-6 text-white">
        <div className="max-w-md">
          <h1 className="judul text-5xl">Draf ini tidak ada di sini.</h1>
          <p className="mt-4">
            Draf disimpan di browser tempat kamu membuatnya. Buka dari perangkat yang sama, atau
            mulai yang baru.
          </p>
          <Link href="/maker" className="tombol tombol-utama mt-6">
            Pilih template
          </Link>
        </div>
      </main>
    );
  }
  return <Studio key={id} initial={opened.current} />;
}
