"use client";

import { ErrorView } from "@/components/ErrorView";

/** Menangkap galat di studio dan halaman lain di luar toko. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="isi">
      <ErrorView
        error={error}
        retry={retry}
        note="Studio menyimpan drafmu otomatis di browser ini setiap kali kamu berhenti mengubah."
      />
    </main>
  );
}
