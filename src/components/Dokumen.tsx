import Link from "next/link";

export interface DocSection {
  id: string;
  title: string;
  /** Satu paragraf per teks; daftar untuk yang berupa butir. */
  body: Array<React.ReactNode | { list: React.ReactNode[] }>;
}

const isList = (part: DocSection["body"][number]): part is { list: React.ReactNode[] } =>
  typeof part === "object" && part !== null && "list" in part;

/** Halaman aturan yang panjang: isi di kiri, daftar isi di kanan. */
export function Dokumen({
  title,
  intro,
  updated,
  sections,
}: {
  title: string;
  intro: string;
  updated: string;
  sections: DocSection[];
}) {
  return (
    <div className="lebar grid gap-x-16 gap-y-12 py-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:py-16">
      <article className="max-w-[44rem]">
        <h1 className="judul text-5xl sm:text-7xl">{title}</h1>
        <p className="mt-5 text-lg text-tinta-2">{intro}</p>
        <p className="mt-3 text-sm text-tinta-2">Berlaku sejak {updated}.</p>
        {sections.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-judul`} className="mt-12 scroll-mt-24">
            <h2 id={`${section.id}-judul`} className="judul text-3xl sm:text-4xl">
              {section.title}
            </h2>
            <div className="mt-4 space-y-4 text-lg">
              {section.body.map((part, i) =>
                isList(part) ? (
                  <ul key={i} className="list-disc space-y-2 pl-6">
                    {part.list.map((item, k) => (
                      <li key={k}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p key={i}>{part}</p>
                )
              )}
            </div>
          </section>
        ))}
      </article>
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <nav aria-label="Daftar isi" className="meja-kasir selalu-terang p-6 shadow-kertas">
          <p className="text-lg font-bold">Isi halaman ini</p>
          <ul className="mt-2">
            {sections.map((section) => (
              <li key={section.id}>
                <Link href={`#${section.id}`} className="block py-1.5 underline">
                  {section.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </div>
  );
}
