"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { FoldDemo } from "@/components/FoldDemo";
import { useMood } from "@/components/Suasana";
import { copierAt } from "@/lib/copier";
import { createProject } from "@/lib/starter";
import { ZINE_TEMPLATES } from "@/lib/templates";
import type { ZineTemplateId } from "@/types/zine";

/** Cukup dua contoh, supaya halaman depan tetap ringan. Sisanya ada di /maker. */
const EXAMPLES = [ZINE_TEMPLATES["mini-8"], ZINE_TEMPLATES.flexagon];

function MatNumbers() {
  return (
    <div aria-hidden="true" className="angka-alas pointer-events-none absolute inset-0 overflow-hidden font-mono text-[0.625rem] text-white/60 select-none">
      {Array.from({ length: 26 }, (_, i) => (
        <span key={`x${i}`} className="absolute top-1" style={{ left: i * 100 + 105 }}>
          {i + 1}
        </span>
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <span key={`y${i}`} className="absolute left-1.5" style={{ top: i * 100 + 103 }}>
          {i + 1}
        </span>
      ))}
    </div>
  );
}

export function HeroDesk() {
  const [template, setTemplate] = useState<ZineTemplateId>("mini-8");
  const project = useMemo(() => createProject(template), [template]);
  const night = useMood().mood === "malam";
  const section = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  // Lampu pemindai menyapu seluruh hero, lalu judulnya ikut tergandakan.
  const onProgress = useCallback((t: number | null) => {
    const root = section.current;
    if (!root || !title.current) return;
    if (t === null) {
      ["--sapu", "--sapu-judul", "--sapu-nyala", "--salin"].forEach((v) => root.style.removeProperty(v));
      return;
    }
    const s = copierAt(t);
    const beam = s.scan * root.clientWidth;
    const offset = title.current.getBoundingClientRect().left - root.getBoundingClientRect().left;
    root.style.setProperty("--sapu", `${beam}px`);
    root.style.setProperty("--sapu-judul", `${beam - offset}px`);
    root.style.setProperty("--sapu-nyala", s.light.toFixed(3));
    root.style.setProperty("--salin", s.copies(0).toFixed(3));
  }, []);

  return (
    <section ref={section} className="alas-potong relative overflow-hidden text-white">
      <MatNumbers />
      <div aria-hidden="true" className="sapuan" />
      <div className="lebar relative grid items-center gap-x-10 gap-y-8 py-10 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-8">
        <div>
          <h1 ref={title} className="judul judul-besar text-[clamp(3.4rem,8.2vw,6rem)] text-[#fffdf7] [text-shadow:0_2px_1px_rgb(0_0_0/0.35),0_10px_18px_rgb(0_0_0/0.3)]">
            Satu lembar kertas, jadi zine.
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg text-white/90">
            Pilih lipatannya, isi halamannya, lalu bawa PDF-nya ke fotokopian. Halaman pertamanya
            sudah menjelaskan semuanya ke tukang cetak.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/maker" className="tombol tombol-utama min-h-13 px-6 text-lg">
              Mulai bikin zine
            </Link>
            <Link href="/arsip" className="tombol tombol-kertas min-h-13 px-6 text-lg">
              Baca rak arsip
            </Link>
          </div>
          <p className="mt-4 text-sm text-white/85">Langsung pakai, tidak perlu akun.</p>
        </div>

        <div className="min-w-0">
          <fieldset className="mb-1 flex flex-wrap gap-2 lg:justify-end">
            <legend className="sr-only">Lihat contoh lipatan</legend>
            {EXAMPLES.map((item) => (
              <label
                key={item.id}
                className="selalu-terang cursor-pointer rounded-[3px] px-2.5 py-2 text-[0.9375rem] font-semibold sm:px-3.5 sm:text-base ring-1 ring-white/40 has-checked:bg-kertas-terang has-checked:text-tinta has-focus-visible:outline-3 has-focus-visible:outline-riso"
              >
                <input
                  type="radio"
                  name="contoh-lipatan"
                  value={item.id}
                  checked={template === item.id}
                  onChange={() => setTemplate(item.id)}
                  className="sr-only"
                />
                {item.name}
              </label>
            ))}
          </fieldset>
          <FoldDemo
            project={project}
            autoplay
            copier
            onProgress={onProgress}
            stageClassName={night ? "h-[min(88vw,28rem)] lg:h-[min(62dvh,38rem)]" : "h-[min(62vw,24rem)] lg:h-[min(54dvh,34rem)]"}
          />
          <p className="mt-2 text-white/90 lg:ml-16">{ZINE_TEMPLATES[template].tagline}</p>
        </div>
      </div>
    </section>
  );
}
