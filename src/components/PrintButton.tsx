"use client";

import { Printer } from "lucide-react";
import { useState } from "react";
import { PdfReady, type ReadyPdf } from "@/components/PdfReady";
import { buildPrintPdf, downloadPdf, jobFromProject, printFileName, printHint } from "@/lib/print-pdf";
import type { ZineProject } from "@/types/zine";

export function PrintButton({
  project,
  className = "tombol tombol-utama",
  children,
}: {
  project: ZineProject;
  className?: string;
  children: React.ReactNode;
}) {
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState<ReadyPdf | null>(null);

  return (
    <div>
      <button
        type="button"
        disabled={progress !== null}
        className={className}
        onClick={async () => {
          setError("");
          setReady(null);
          setProgress("Menyusun halaman…");
          try {
            const job = jobFromProject(project);
            const bytes = await buildPrintPdf(job, (done, total) =>
              setProgress(`Menyusun lembar ${done} dari ${total}…`)
            );
            const fileName = printFileName(job);
            setReady({ url: downloadPdf(bytes, fileName), fileName, hint: printHint(job) });
          } catch (e) {
            console.error(e);
            setError(
              e instanceof Error && e.message.includes("Memori")
                ? `${e.message} Coba kertas A4.`
                : "PDF gagal dibuat. Muat ulang halaman, lalu coba lagi."
            );
          } finally {
            setProgress(null);
          }
        }}
      >
        <Printer className="size-5" />
        <span aria-live="polite">{progress ?? children}</span>
      </button>
      {ready && <PdfReady pdf={ready} />}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-merah">
          {error}
        </p>
      )}
    </div>
  );
}
