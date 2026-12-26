"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ShelfBook } from "@/components/shelf/ShelfBook";
import type { Bay } from "@/lib/shelf";
import type { CatalogItem } from "@/types/zine";

/** Dinding dan lantai 3D; bilik yang jauh dari layar cukup warna dasarnya. */
function Room({ solid = true }: { solid?: boolean }) {
  return (
    <div className="ruang" aria-hidden="true">
      {solid && (
        <>
          <span className="belakang" />
          <span className="kiri" />
          <span className="kanan" />
          <span className="lantai" />
        </>
      )}
    </div>
  );
}

const NEAR = 250;

function useNear(ref: React.RefObject<HTMLElement | null>): boolean {
  const [near, setNear] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Dihitung langsung supaya bilik baru tidak sempat tampil kosong.
    const box = el.getBoundingClientRect();
    setNear(box.bottom > -NEAR && box.top < window.innerHeight + NEAR);
    const seen = new IntersectionObserver((entries) => setNear(entries.at(-1)?.isIntersecting ?? false), {
      rootMargin: `${NEAR}px`,
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [ref]);
  return near;
}

export const ShelfBay = memo(function ShelfBay({
  bay,
  order,
  taken,
  onTake,
}: {
  bay: Bay;
  order: number;
  taken: string | null;
  onTake: (item: CatalogItem) => void;
}) {
  const root = useRef<HTMLElement>(null);
  const near = useNear(root);
  const [awake, setAwake] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const trail = useRef<{ x: number; y: number } | null>(null);
  const reach = useCallback((id: string) => setOpenId(id), []);

  // Zine terdepan berputar menghadap pengunjung begitu biliknya terlihat.
  useEffect(() => {
    if (!near || awake) return;
    const timer = setTimeout(() => setAwake(true), 140 + (order % 4) * 120);
    return () => clearTimeout(timer);
  }, [near, awake, order]);

  const chosen = bay.zines.find((z) => z.id === openId) ?? (awake ? bay.zines[0] : undefined);

  // Jari yang digeser mendatar menyusuri punggung buku satu per satu.
  const riffle = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" || !trail.current) return;
    if (Math.abs(e.clientX - trail.current.x) < 8) return;
    const box = e.currentTarget.getBoundingClientRect();
    const under = document
      .elementFromPoint(e.clientX, Math.min(box.bottom - 12, Math.max(box.top + 12, e.clientY)))
      ?.closest<HTMLElement>("[data-zine]");
    if (under && e.currentTarget.contains(under)) setOpenId(under.dataset.zine ?? null);
  };

  return (
    <section
      ref={root}
      className="bilik"
      data-jauh={!near || undefined}
      aria-label={bay.continued ? `${bay.group}, lanjutan` : undefined}
    >
      <Room solid={near} />
      {!bay.continued && <h2 className="papan-nama">
          <span className="judul block truncate leading-[1.15]">{bay.group}</span>
        </h2>}
      <ul
        className="deret"
        onPointerDown={(e) => (trail.current = { x: e.clientX, y: e.clientY })}
        onPointerMove={riffle}
        onPointerUp={() => (trail.current = null)}
        onPointerCancel={() => (trail.current = null)}
      >
        {bay.zines.map((item, i) => (
          <ShelfBook
            key={item.id}
            item={item}
            open={item === chosen}
            leaning={bay.leaning && i === bay.zines.length - 1}
            taken={taken === item.id}
            solid={near}
            onReach={reach}
            onTake={onTake}
          />
        ))}
      </ul>
      <div className="bibir" />
    </section>
  );
});

/** Bilik kosong: satu undangan menitip karya, sisanya peralatan toko. */
export function EmptyBay({ kind, className = "" }: { kind: number; className?: string }) {
  if (kind === 0) {
    return (
      <section className={`bilik ${className}`} aria-label="Tempat kosong untuk zinemu">
        <Room />
        <div className="deret">
          <div className="selot" data-buka style={BLANK}>
            <Link href="/upload" aria-label="Titip zinemu di rak ini">
              <span className="badan">
                <span className="punggung" />
                <span className="muka-depan grid place-items-center">
                  <span className="grid h-[86%] w-[82%] place-items-center border-2 border-dashed border-[#161513]/45 text-center font-spidol text-[1.75rem] leading-[1.05] text-[#161513]">
                    zinemu
                    <br />
                    di sini?
                  </span>
                </span>
                <span className="muka-atas" />
              </span>
            </Link>
          </div>
        </div>
        <div className="bibir" />
      </section>
    );
  }
  const Prop = PROPS[(kind - 1) % PROPS.length];
  return (
    <div aria-hidden="true" className={`bilik ${className}`}>
      <Room />
      <div className="deret" />
      {Prop && <Prop />}
      <div className="bibir" />
    </div>
  );
}

const BLANK = {
  "--sampul": "#fffdf7",
  "--h": "calc(var(--tb) * 0.82)",
  "--l": "calc(var(--tb) * 0.5798)",
  "--t": "calc(var(--tb) * 0.08)",
} as React.CSSProperties;

/** Rim kertas HVS dan stapler. */
function PaperReams() {
  return (
    <svg viewBox="0 0 220 150" className="ganjal left-[12%] w-[62%]">
      <path d="M8 104h176v44H8z" fill="#fffdf7" />
      <path d="M8 104h176v44H8z" fill="none" stroke="#161513" strokeOpacity=".18" />
      <path d="M70 104h52v44H70z" fill="#1d4fb8" />
      <path d="M8 110h62M8 116h62M8 122h62M8 128h62M8 134h62M8 140h62M122 110h62M122 116h62M122 122h62M122 128h62M122 134h62M122 140h62" stroke="#161513" strokeOpacity=".14" />
      <path d="M20 62h170v42H20z" fill="#f6f1e4" />
      <path d="M84 62h48v42H84z" fill="#e2402b" />
      <path d="M20 68h64M20 74h64M20 80h64M20 86h64M20 92h64M20 98h64M132 68h58M132 74h58M132 80h58M132 86h58M132 92h58M132 98h58" stroke="#161513" strokeOpacity=".14" />
      <path d="M62 54h92c4 0 6 2 6 5v3H56v-3c0-3 2-5 6-5z" fill="#2b2926" />
      <path d="M66 50 152 22c8-3 14 1 14 8v8L72 56z" fill="#ff4f9a" />
      <path d="M66 50 152 22c5-2 9-1 11 2L70 56z" fill="#fff" fillOpacity=".3" />
      <circle cx="158" cy="42" r="6" fill="#161513" />
    </svg>
  );
}

/** Gelas alat tulis dan gulungan lakban. */
function ToolCup() {
  return (
    <svg viewBox="0 0 220 180" className="ganjal left-[16%] w-[56%]">
      <path d="M44 84 30 14l10-3 16 72zM62 82l4-74h10l-2 74z" fill="#ffd02e" />
      <path d="m30 14 3-10 7 7zM66 8l5-8 5 8z" fill="#161513" />
      <path d="M86 84 104 30l8 3-14 52z" fill="#1d4fb8" />
      <circle cx="112" cy="22" r="12" fill="none" stroke="#e2402b" strokeWidth="7" />
      <path d="M26 80h84l-7 98H33z" fill="#0f6b52" />
      <path d="M28 104h80l-2 26H30z" fill="#f6f1e4" />
      <ellipse cx="68" cy="80" rx="42" ry="7" fill="#0a3d2f" />
      <g fill="none">
        <circle cx="168" cy="140" r="27" stroke="#161513" strokeWidth="20" />
        <circle cx="168" cy="140" r="17" stroke="#c9a877" strokeWidth="5" />
        <circle cx="168" cy="140" r="33" stroke="#fff" strokeOpacity=".16" strokeWidth="2" />
      </g>
    </svg>
  );
}

/** Kardus titipan yang belum dibongkar. */
function Carton() {
  return (
    <svg viewBox="0 0 220 150" className="ganjal left-[14%] w-[66%]">
      <path d="M6 40h208v108H6z" fill="#c79a63" />
      <path d="M6 40h208v12H6z" fill="#a87b48" />
      <path d="M6 40 26 18h168l20 22z" fill="#dbb27d" />
      <path d="M96 18h28l6 22v46H90V40z" fill="#f0dfb9" fillOpacity=".85" />
      <path d="M24 118h54M24 128h36" stroke="#161513" strokeWidth="5" />
      <path d="m178 92-14 18h9v22h10v-22h9z" fill="#e2402b" />
    </svg>
  );
}

const PROPS = [PaperReams, null, ToolCup, Carton, null];
