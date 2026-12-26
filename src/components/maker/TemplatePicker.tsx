"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PageCanvas } from "@/components/PageCanvas";
import { SheetPreview } from "@/components/SheetPreview";
import { formatDate } from "@/lib/format";
import { zinePageSource } from "@/lib/render/page";
import { createProject } from "@/lib/starter";
import { useZineStore } from "@/lib/store";
import { TEMPLATE_LIST, ZINE_TEMPLATES, describeJob } from "@/lib/templates";
import type { TemplateSpec, ZineProject } from "@/types/zine";

function TemplateRow({ template }: { template: TemplateSpec }) {
  const router = useRouter();
  const { saveDraft, ready } = useZineStore();
  const [error, setError] = useState("");
  const sample = useMemo(() => createProject(template.id), [template.id]);
  const info = describeJob({
    templateId: template.id,
    paperSize: template.defaultSize,
    withMarks: false,
    // Jumlah halaman contohnya sendiri: Folder Tab tidak bisa 8 halaman.
    pageCount: sample.pages.length,
  });

  const start = async (mode: "contoh" | "kosong") => {
    const project = createProject(template.id, mode);
    const result = await saveDraft(project);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.push(`/maker/${project.id}`);
  };

  return (
    <li className="grid items-center gap-x-12 gap-y-6 border-t border-white/30 py-10 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="shadow-angkat">
        <SheetPreview project={sample} />
      </div>
      <div>
        <h2 className="judul text-4xl sm:text-5xl">{template.name}</h2>
        <p className="mt-3 max-w-[34rem] text-lg text-white/90">{template.description}</p>
        <dl className="mt-5 grid max-w-[34rem] grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-[0.9375rem]">
          <dt className="text-white/80">Cetak</dt>
          <dd className="font-semibold">
            {info.sheetCount} lembar {template.defaultSize}, {info.sides.toLowerCase()}
          </dd>
          <dt className="text-white/80">Jadinya</dt>
          <dd className="font-semibold">
            {info.finished}
            {info.poster &&
              `, dibuka jadi ${(template.poster?.label ?? "poster").toLowerCase()} ${info.poster}`}
          </dd>
          <dt className="text-white/80">Alat</dt>
          <dd className="font-semibold">
            {template.id === "folder-tabs"
              ? "Gunting, staples, lem"
              : template.needsCut
                ? "Gunting"
                : template.id === "saddle-stitch"
                  ? "Staples"
                  : "Tangan saja"}
          </dd>
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" disabled={!ready} onClick={() => start("contoh")} className="tombol tombol-utama">
            Mulai dari contoh
          </button>
          <button type="button" disabled={!ready} onClick={() => start("kosong")} className="tombol tombol-kertas">
            Mulai kosong
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 font-medium text-kasir">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}

function DraftCard({ draft }: { draft: ZineProject }) {
  const { deleteDraft } = useZineStore();
  const [asking, setAsking] = useState(false);
  const cover = draft.pages[0];
  const source = useMemo(() => zinePageSource(cover), [cover]);
  return (
    <li className="w-36 shrink-0">
      <Link href={`/maker/${draft.id}`} className="block">
        <span className="buku">
          <span className="sampul block">
            <PageCanvas source={source} aspect={1 / Math.SQRT2} label={`Sampul ${draft.title}`} background={cover.backgroundColor} />
          </span>
        </span>
        <span className="mt-3 block leading-tight font-semibold">{draft.title || "Tanpa judul"}</span>
      </Link>
      <p className="text-sm text-tinta-2">{ZINE_TEMPLATES[draft.templateId].name}</p>
      <p className="text-sm text-tinta-2">{formatDate(draft.updatedAt)}</p>
      {asking ? (
        <div className="mt-1 flex gap-3 text-sm font-semibold">
          <button type="button" className="py-2 text-merah underline" onClick={() => deleteDraft(draft.id)}>
            Ya, hapus
          </button>
          <button type="button" className="py-2 underline" onClick={() => setAsking(false)}>
            Batal
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAsking(true)}
          aria-label={`Hapus draf ${draft.title}`}
          className="mt-1 -ml-2 grid size-9 place-items-center text-tinta-2 hover:text-merah"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </li>
  );
}

export function TemplatePicker() {
  const { drafts } = useZineStore();
  return (
    <>
      {drafts.length > 0 && (
        <section className="lebar py-10">
          <h2 className="judul text-3xl">Lanjutkan yang kemarin</h2>
          <ul className="mt-4 flex gap-7 overflow-x-auto pt-4 pb-3 pl-1">
            {drafts.map((draft) => (
              <DraftCard key={draft.id} draft={draft} />
            ))}
          </ul>
        </section>
      )}
      <section className="alas-potong text-white">
        <div className="lebar py-14 lg:py-16">
          <h1 className="judul text-5xl sm:text-7xl">Pilih lipatannya.</h1>
          <p className="mt-4 mb-10 max-w-[38rem] text-lg text-white/90">
            Yang kamu lihat ini lembar cetaknya. Halaman yang terbalik memang harus terbalik.
          </p>
          <ul>
            {TEMPLATE_LIST.map((template) => (
              <TemplateRow key={template.id} template={template} />
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
