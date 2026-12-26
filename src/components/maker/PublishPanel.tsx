"use client";

import { useState } from "react";
import { ItemForm } from "@/components/ItemForm";
import { publishedPages, snapshotProject } from "@/lib/publish";
import { ZINE_TEMPLATES, describeJob, hasPosterPage } from "@/lib/templates";
import type { CatalogItemKind, ZineProject } from "@/types/zine";

const KINDS: Array<{ id: CatalogItemKind; label: string; note: string }> = [
  { id: "archive-zine", label: "Arsip gratis", note: "Dibaca penuh oleh siapa saja." },
  { id: "shop-zine-print", label: "Jual cetakan", note: "Kamu yang mencetak dan mengirim." },
  { id: "shop-zine-pdf", label: "Jual PDF", note: "Kamu yang mengirim berkasnya." },
];

export function PublishPanel({ project, onDone }: { project: ZineProject; onDone: () => void }) {
  // Barang dari template merch selalu masuk lapak sebagai merch, tidak perlu dipilih lagi.
  const isMerch = ZINE_TEMPLATES[project.templateId].category === "merch";
  const [kind, setKind] = useState<CatalogItemKind>(isMerch ? "merch" : "archive-zine");
  const info = describeJob({
    templateId: project.templateId,
    paperSize: project.paperSize,
    withMarks: project.includeBleedMarks,
    pageCount: project.pages.length,
  });
  return (
    <div className="space-y-6 p-5 sm:p-7">
      {isMerch ? (
        <p>
          Dipasang di <strong>Lapak</strong> sebagai <strong>merch</strong>. Yang tampil kartunya yang sudah disulam dan
          penutup belakangnya. Pola tusuknya tidak ikut ditampilkan.
        </p>
      ) : (
        <fieldset>
          <legend className="label">Dipasang sebagai</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {KINDS.map((k) => (
              <label
                key={k.id}
                className="cursor-pointer rounded-[3px] border-[1.5px] border-garis-tegas p-3 has-checked:border-tinta has-checked:bg-kasir has-checked:text-pekat has-focus-visible:outline-3 has-focus-visible:outline-riso"
              >
                <input
                  type="radio"
                  name="jenis-pasang"
                  checked={kind === k.id}
                  onChange={() => setKind(k.id)}
                  className="sr-only"
                />
                <span className="block font-bold">{k.label}</span>
                <span className="block text-sm">{k.note}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <ItemForm
        kind={kind}
        getPages={() => snapshotProject(project)}
        pageCount={publishedPages(project).length + (hasPosterPage(project.templateId) ? 1 : 0)}
        initial={{
          title: project.title,
          tagline: project.subtitle,
          templateId: project.templateId,
          paperSpec: isMerch
            ? `${ZINE_TEMPLATES[project.templateId].name}, ${info.finished}, ${project.paperStock}`
            : `${ZINE_TEMPLATES[project.templateId].name}, ${info.paper}, ${project.paperStock}`,
        }}
        onPublished={onDone}
      />
    </div>
  );
}
