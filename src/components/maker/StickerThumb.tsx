"use client";

import { useEffect, useRef } from "react";
import { ensureFonts } from "@/lib/render/fonts";
import { context2d } from "@/lib/render/images";
import { STICKERS, drawSticker } from "@/lib/render/stickers";
import type { StickerKind } from "@/types/zine";

const SIZE = 128;

export function StickerThumb({ kind }: { kind: StickerKind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true;
    ensureFonts().then(() => {
      if (!alive || !ref.current) return;
      const ctx = context2d(ref.current);
      const spec = STICKERS[kind];
      const room = SIZE * 0.86;
      const w = spec.ratio > 1 ? room / spec.ratio : room;
      const h = w * spec.ratio;
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.save();
      ctx.translate((SIZE - w) / 2, (SIZE - h) / 2);
      drawSticker(ctx, { sticker: kind, color: spec.color, label: spec.text }, w, h);
      ctx.restore();
    });
    return () => {
      alive = false;
    };
  }, [kind]);
  return <canvas ref={ref} width={SIZE} height={SIZE} aria-hidden="true" className="mx-auto mb-1 block size-14" />;
}
