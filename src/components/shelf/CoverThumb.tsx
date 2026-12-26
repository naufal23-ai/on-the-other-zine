"use client";

import { useLayoutEffect, useRef } from "react";
import { context2d } from "@/lib/render/images";
import { orderThumb } from "@/lib/render/thumbs";
import type { CatalogPage } from "@/types/zine";

export function CoverThumb({ page, aspect, facing }: { page: CatalogPage; aspect: number; facing: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shown = useRef<CatalogPage | null>(null);

  // Sampul yang sudah pernah digambar langsung tampil, tanpa berkedip.
  useLayoutEffect(() => {
    if (shown.current === page) return;
    return orderThumb(page, aspect, facing, (thumb) => {
      const canvas = ref.current;
      if (!canvas) return;
      canvas.width = thumb.width;
      canvas.height = thumb.height;
      context2d(canvas).drawImage(thumb, 0, 0);
      shown.current = page;
    });
  }, [page, aspect, facing]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 block size-full"
      style={{ background: page.bgColor }}
    />
  );
}
