"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { PageCanvas } from "@/components/PageCanvas";
import { SheetPreview } from "@/components/SheetPreview";
import { pageSizeMm } from "@/lib/imposition";
import { formatDate } from "@/lib/format";
import { zinePageSource } from "@/lib/render/page";
import { createProject } from "@/lib/starter";
import { useZineStore } from "@/lib/store";
import { TEMPLATE_CATEGORIES, TEMPLATE_LIST, ZINE_TEMPLATES, describeJob } from "@/lib/templates";
import type { TemplateCategory, TemplateSpec, ZineProject } from "@/types/zine";

const chip =
  "tombol min-h-11 px-3.5 ring-1 ring-current/40 aria-pressed:bg-kasir aria-pressed:text-pekat aria-pressed:ring-kasir";
const CATEGORIES = Object.keys(TEMPLATE_CATEGORIES) as TemplateCategory[];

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
            {info.paper}, {info.sides.toLowerCase()}
          </dd>
          <dt className="text-white/80">Jadinya</dt>
          <dd className="font-semibold">
            {info.finished}
            {info.poster &&
              `, dibuka jadi ${(template.poster?.label ?? "poster").toLowerCase()} ${info.poster}`}
          </dd>
          <dt className="text-white/80">Alat</dt>
          <dd className="font-semibold">{template.tools}</dd>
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
  const size = pageSizeMm(draft.templateId, draft.paperSize, draft.includeBleedMarks);
  const aspect = size.w / size.h;
  return (
    <li className={`shrink-0 ${aspect > 1 ? "w-52" : "w-36"}`}>
      <Link href={`/maker/${draft.id}`} className="block">
        <span className="buku">
          <span className="sampul block">
            <PageCanvas source={source} aspect={aspect} label={`Sampul ${draft.title}`} background={cover.backgroundColor} />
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

function TemplateList({
  category,
  onPick,
}: {
  category: TemplateCategory | null;
  onPick?: (next: TemplateCategory | null) => void;
}) {
  const shown = TEMPLATE_LIST.filter((t) => !category || t.category === category);
  return (
    <>
      <div role="group" aria-label="Jenis template" className="mt-8 mb-10 flex flex-wrap gap-2">
        <button type="button" aria-pressed={!category} onClick={() => onPick?.(null)} className={chip}>
          Semua
        </button>
        {CATEGORIES.map((c) => (
          <button key={c} type="button" aria-pressed={category === c} onClick={() => onPick?.(c)} className={chip}>
            {TEMPLATE_CATEGORIES[c]}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="border-t border-white/30 py-14">
          <p className="judul text-4xl">Belum ada template di sini.</p>
          <p className="mt-3 max-w-[34rem] text-white/90">
            Merch yang sudah jadi, seperti stiker, totebag, atau pin, bisa langsung kamu gelar di Lapak.
          </p>
          <Link href="/upload" className="tombol tombol-utama mt-5">
            Gelar merch
          </Link>
        </div>
      ) : (
        <ul>
          {shown.map((template) => (
            <TemplateRow key={template.id} template={template} />
          ))}
        </ul>
      )}
    </>
  );
}

function FilteredTemplates() {
  const router = useRouter();
  const pathname = usePathname();
  const asked = useSearchParams().get("jenis") as TemplateCategory | null;
  return (
    <TemplateList
      category={asked && CATEGORIES.includes(asked) ? asked : null}
      onPick={(next) => router.replace(next ? `${pathname}?jenis=${next}` : pathname, { scroll: false })}
    />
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
          <p className="mt-4 max-w-[38rem] text-lg text-white/90">
            Yang kamu lihat ini lembar cetaknya. Halaman yang terbalik memang harus terbalik.
          </p>
          {/* HTML awalnya memuat semua template; penyaringnya menyusul dari alamat. */}
          <Suspense fallback={<TemplateList category={null} />}>
            <FilteredTemplates />
          </Suspense>
        </div>
      </section>
    </>
  );
}
