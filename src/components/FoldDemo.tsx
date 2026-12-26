"use client";

import { Pause, Play } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useMood } from "@/components/Suasana";
import { COPIER_STAGES } from "@/lib/copier";
import { createFoldModel } from "@/lib/fold";
import { pageSizeMm } from "@/lib/imposition";
import { zinePageSource } from "@/lib/render/page";
import { ZINE_TEMPLATES, hasPosterPage } from "@/lib/templates";
import type { ZineProject } from "@/types/zine";

const FoldStage = dynamic(() => import("@/components/three/FoldStage"), {
  ssr: false,
});

const CopierStage = dynamic(() => import("@/components/three/CopierStage"), {
  ssr: false,
});

const DURATION = { lipat: 5200, fotokopi: 11000 };

interface Props {
  project: ZineProject;
  stageClassName?: string;
  autoplay?: boolean;
  /** Warna teks di sekitar penggaris. */
  tone?: "terang" | "gelap";
  /** Malam hari, lembarnya difotokopi dulu sebelum dilipat. */
  copier?: boolean;
  /** Dipanggil tiap kali animasinya maju; null bila mesin fotokopinya tidak tampil. */
  onProgress?: (t: number | null) => void;
}

/** Lembar 3D dan penggaris yang melipatnya. */
export function FoldDemo({ project, stageClassName = "", autoplay = false, tone = "terang", copier = false, onProgress }: Props) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const progress = useRef(0);
  const id = useId();
  const night = useMood().mood === "malam" && copier;
  const [run, setRun] = useState(0);

  const { templateId, paperSize, includeBleedMarks } = project;
  const pages = useMemo(() => project.pages.map(zinePageSource), [project.pages]);
  const poster = useMemo(
    () => (hasPosterPage(templateId) ? zinePageSource(project.posterBack) : undefined),
    [templateId, project.posterBack]
  );
  const size = pageSizeMm(templateId, paperSize, includeBleedMarks);
  const aspect = size.w / size.h;
  const model = useMemo(
    () => createFoldModel(templateId, aspect, project.pages.length),
    [templateId, aspect, project.pages.length]
  );
  const stages: Array<{ at: number; label: string; from?: number }> = night ? COPIER_STAGES : model.stages;
  const { still = 0.6 } = model;
  const duration = night ? DURATION.fotokopi : (model.duration ?? DURATION.lipat);

  const move = useCallback((value: number) => {
    progress.current = value;
    setT(value);
  }, []);

  useEffect(() => {
    move(0);
    setPlaying(false);
    setReady(false);
    setRun(0);
  }, [templateId, night, move]);

  useEffect(() => onProgress?.(night && ready ? t : null), [onProgress, night, ready, t]);

  const onReady = useCallback(() => {
    setReady(true);
    if (!autoplay || progress.current > 0) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Tanpa animasi: langsung tunjukkan lembar yang sedang terlipat.
      move(night ? 1 : still);
      return;
    }
    setPlaying(true);
  }, [autoplay, move, night, still]);

  useEffect(() => {
    if (!playing) return;
    if (progress.current >= 1) {
      move(0);
      setRun((n) => n + 1);
    }
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const next = Math.min(1, progress.current + Math.min(now - last, 60) / duration);
      last = now;
      move(next);
      if (next >= 1) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, move, duration]);

  const current = [...stages].reverse().find((s) => t >= (s.from ?? s.at - 0.02)) ?? stages[0];
  const name = ZINE_TEMPLATES[templateId].name;

  const stage = {
    template: templateId,
    pages,
    poster,
    aspect,
    t,
    className: `absolute inset-0 transition-opacity duration-500 ${ready ? "" : "opacity-0"}`,
    onReady,
  };

  return (
    <div className="flex w-full flex-col">
      <div className={`relative ${stageClassName}`}>
        {night ? (
          <CopierStage
            {...stage}
            label={`Mesin fotokopi 3D mencetak lalu melipat ${name}: ${current.label}`}
            run={run}
            onStart={() => {
              move(0);
              setRun((n) => n + 1);
              setPlaying(true);
            }}
          />
        ) : (
          <FoldStage {...stage} label={`${name} dalam 3D: ${current.label}`} />
        )}
        {!ready && (
          <p className="absolute inset-0 grid place-items-center text-sm opacity-80" role="status">
            {night ? "Memanaskan mesin…" : "Menyiapkan kertas…"}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          disabled={!ready}
          aria-label={playing ? "Jeda" : night ? "Fotokopi lagi" : "Putar lipatan"}
          className={`tombol size-13 shrink-0 px-0 ${night ? "tombol-utama rounded-full" : "tombol-kertas"}`}
        >
          {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
        </button>
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="sr-only">
            Geser untuk melipat
          </label>
          <input
            id={id}
            type="range"
            min={0}
            max={1000}
            value={Math.round(t * 1000)}
            aria-valuetext={current.label}
            onChange={(e) => {
              setPlaying(false);
              move(Number(e.target.value) / 1000);
            }}
            className="penggaris"
          />
        </div>
      </div>
      <ol
        className={`relative mt-3 ml-16 h-10 text-[0.8125rem] leading-tight ${tone === "terang" ? "text-white/85" : "text-tinta-2"}`}
      >
        {stages.map((stage) => (
          <li
            key={stage.label}
            className="absolute w-max max-w-[4.6rem] sm:max-w-none"
            style={{
              // Sejajar dengan titik tengah pegangan penggaris.
              left: `calc(${stage.at} * (100% - 2.75rem) + ${stage.at * 2.75}rem)`,
              translate: `${-stage.at * 100}% 0`,
              textAlign: stage.at === 0 ? "left" : stage.at === 1 ? "right" : "center",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                move(stage.at);
              }}
              className={`py-1 underline-offset-4 hover:underline ${
                stage === current ? (tone === "terang" ? "font-bold text-white" : "font-bold text-tinta") : ""
              }`}
              style={{ textAlign: "inherit" }}
            >
              {stage.label}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
