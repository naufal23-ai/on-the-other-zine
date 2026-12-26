"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { ReaderStop } from "@/lib/fold";
import type { PageSource } from "@/lib/render/page";
import type { ZineTemplateId } from "@/types/zine";

const FoldStage = dynamic(() => import("@/components/three/FoldStage"), { ssr: false });

const STEP_MS = 1700;
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Zine yang tidak dibuka seperti buku: lipatannya sendiri yang bergerak dari
 * satu perhentian ke perhentian lain. Yang tanpa ujung (`loopAt`) melewati
 * perhentian terakhir lalu menyambung ke yang pertama tanpa terlihat.
 */
export function FoldReader({
  template,
  pages,
  aspect,
  stops,
  loopAt,
  stop,
  className,
}: {
  template: ZineTemplateId;
  pages: PageSource[];
  aspect: number;
  stops: ReaderStop[];
  loopAt?: number;
  stop: number;
  className?: string;
}) {
  const [t, setT] = useState(stops[stop].at);
  const at = useRef(t);
  const previous = useRef(stop);

  useEffect(() => {
    const last = stops.length - 1;
    const wrapsForward = loopAt !== undefined && previous.current === last && stop === 0;
    const wrapsBack = loopAt !== undefined && previous.current === 0 && stop === last;
    previous.current = stop;
    // Kedua ujung lingkaran tampak sama, jadi boleh melompat di antaranya.
    if (wrapsBack && loopAt !== undefined) at.current = loopAt;
    const from = at.current;
    const to = wrapsForward && loopAt !== undefined ? loopAt : stops[stop].at;
    if (from === to) return;
    const finish = () => {
      at.current = stops[stop].at;
      setT(at.current);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / STEP_MS);
      if (k >= 1) {
        finish();
        return;
      }
      at.current = from + (to - from) * smooth(k);
      setT(at.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [stop, stops, loopAt]);

  return (
    <FoldStage template={template} pages={pages} aspect={aspect} t={t} label={stops[stop].label} className={className} />
  );
}
