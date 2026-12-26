"use client";

import { useEffect, useRef, useState } from "react";
import { NO_BLEED, type PageSource } from "@/lib/render/page";
import { context2d } from "@/lib/render/images";

interface Props {
  source: PageSource;
  /** Lebar dibagi tinggi. */
  aspect: number;
  label: string;
  background?: string;
  className?: string;
  /** Bentuk halaman (`clip-path`) bila bukan persegi panjang. */
  clip?: string;
}

/** Halaman digambar dengan mesin yang sama dengan PDF cetak. */
export function PageCanvas({ source, aspect, label, background, className = "", clip }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // Baru digambar ketika mendekati layar.
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          resize.observe(canvas);
          seen.disconnect();
        }
      },
      { rootMargin: "300px" }
    );
    const resize = new ResizeObserver(([entry]) => {
      setSize(Math.round(entry.contentRect.width));
    });
    seen.observe(canvas);
    return () => {
      seen.disconnect();
      resize.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!size) return;
    let alive = true;
    source.prepare().then(() => {
      const canvas = ref.current;
      if (!alive || !canvas) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(size * ratio);
      const h = Math.round(w / aspect);
      canvas.width = w;
      canvas.height = h;
      source.draw(context2d(canvas), w, h, NO_BLEED);
    });
    return () => {
      alive = false;
    };
  }, [source, size, aspect]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className={`block w-full ${className}`}
      style={{ aspectRatio: aspect, background, clipPath: clip }}
    />
  );
}
