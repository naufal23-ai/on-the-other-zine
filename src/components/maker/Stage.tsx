"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SAFE_MM } from "@/lib/preflight";
import { EDITOR_FONTS } from "@/lib/render/fonts";
import { context2d } from "@/lib/render/images";
import { NO_BLEED, drawZinePage, elementHeight, preparePage } from "@/lib/render/page";
import { layoutText } from "@/lib/render/text";
import type { EditorGuide } from "@/lib/twist";
import { STITCH_CELLS, STITCH_EDGE, hasCell, placeRows, type Cell } from "@/lib/stitch";
import type { CanvasElement, DoodleCanvasElement, StitchCanvasElement, ZinePage } from "@/types/zine";

export interface Pen {
  color: string;
  width: number;
}

interface Props {
  page: ZinePage;
  sizeMm: { w: number; h: number };
  /** Garis lipat dan area tertimpa, hanya tampil di editor. */
  guides?: EditorGuide[];
  /** Bentuk halaman setelah digunting (`clip-path`), bila bukan persegi panjang. */
  clip?: string;
  /** Jalur tepi yang digunting atau tertutup jilid, pecahan lebar dan tinggi halaman. */
  insets?: { left: number; right: number; top: number; bottom: number };
  selectedId: string | null;
  editingId: string | null;
  pen: Pen | null;
  /** Alat Jarum sedang dipakai; `target` sulaman yang diubah, null bila belum ada. */
  needle?: { target: StitchCanvasElement | null } | null;
  onSelect: (id: string | null) => void;
  onEdit: (id: string | null) => void;
  onChange: (id: string, patch: Partial<CanvasElement>, key: string) => void;
  onRemove: (id: string) => void;
  onStitch?: (cells: Cell[], erase: boolean, key: string) => void;
  onDoodle: (doodle: Omit<DoodleCanvasElement, "id" | "zIndex">) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}

type Point = { x: number; y: number };
interface Box {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rad: number;
}
type Gesture =
  | { kind: "move"; id: string; start: Point; box: Box; key: string }
  | { kind: "resize"; el: CanvasElement; sx: number; sy: number; box: Box; anchor: Point; key: string }
  | { kind: "rotate"; id: string; box: Box; key: string }
  | { kind: "draw" }
  | { kind: "stitch"; erase: boolean; last: Cell; key: string };

const SNAP_PX = 6;
const NO_INSETS = { left: 0, right: 0, top: 0, bottom: 0 };
const MIN_PX = 14;

const rotate = (p: Point, rad: number): Point => ({
  x: p.x * Math.cos(rad) - p.y * Math.sin(rad),
  y: p.x * Math.sin(rad) + p.y * Math.cos(rad),
});

const GUIDE_STYLE: Record<EditorGuide["style"], React.SVGProps<SVGPolylineElement>> = {
  lembah: { stroke: "#1b4bb8", strokeDasharray: "7 4", fill: "none" },
  gunung: { stroke: "#d93a22", strokeDasharray: "9 3 2 3", fill: "none" },
  sambungan: { stroke: "rgb(22 21 19 / 0.45)", strokeDasharray: "3 3", fill: "none" },
  tertutup: { stroke: "rgb(27 75 184 / 0.5)", strokeDasharray: "2 3", fill: "rgb(27 75 184 / 0.13)" },
  terbuang: { stroke: "rgb(255 255 255 / 0.5)", strokeDasharray: "4 4", fill: "none" },
};

function GuideLayer({ guides }: { guides: EditorGuide[] }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      {guides.map((guide, i) => {
        const points = guide.points.map(([x, y]) => `${x},${y}`).join(" ");
        const style = { ...GUIDE_STYLE[guide.style], strokeWidth: 1.4, vectorEffect: "non-scaling-stroke" as const };
        return guide.closed ? (
          <polygon key={i} points={points} {...(style as React.SVGProps<SVGPolygonElement>)} />
        ) : (
          <polyline key={i} points={points} {...style} />
        );
      })}
    </svg>
  );
}

export function Stage({
  page,
  sizeMm,
  guides,
  clip,
  insets = NO_INSETS,
  selectedId,
  editingId,
  pen,
  needle,
  onSelect,
  onEdit,
  onChange,
  onRemove,
  onStitch,
  onDoodle,
  onKeyDown,
}: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [snapLines, setSnapLines] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const [ink, setInk] = useState<Point[]>([]);
  const [prepared, setPrepared] = useState(0);

  const aspect = sizeMm.w / sizeMm.h;
  const W = Math.max(0, Math.floor(Math.min(room.w, room.h * aspect)));
  const H = W / aspect;
  /** Batas aman, pecahan lebar atau tinggi halaman. */
  const safe = {
    left: insets.left + SAFE_MM / sizeMm.w,
    right: 1 - insets.right - SAFE_MM / sizeMm.w,
    top: insets.top + SAFE_MM / sizeMm.h,
    bottom: 1 - insets.bottom - SAFE_MM / sizeMm.h,
  };

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      setRoom({ w: entry.contentRect.width, h: entry.contentRect.height })
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    preparePage(page).then(() => alive && setPrepared((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [page]);

  useLayoutEffect(() => {
    const node = canvas.current;
    if (!node || !W || !prepared) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(W * ratio);
    const h = Math.round(H * ratio);
    if (node.width !== w || node.height !== h) {
      node.width = w;
      node.height = h;
    }
    drawZinePage(context2d(node), page, w, h, NO_BLEED, editingId ?? undefined);
  }, [page, W, H, editingId, prepared]);

  const boxOf = (el: CanvasElement): Box => {
    const w = (el.width / 100) * W;
    const h = elementHeight(el, W, H);
    return {
      cx: (el.x / 100) * W + w / 2,
      cy: (el.y / 100) * H + h / 2,
      w,
      h,
      rad: (el.rotation * Math.PI) / 180,
    };
  };

  const toPage = (e: { clientX: number; clientY: number }): Point => {
    const rect = surface.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const cellAt = (p: Point): Cell => [Math.floor((p.x / W) * STITCH_CELLS), Math.floor((p.y / H) * STITCH_CELLS)];

  const hit = (p: Point): CanvasElement | undefined =>
    [...page.elements]
      .sort((a, b) => b.zIndex - a.zIndex)
      .find((el) => {
        if (el.type === "stitch") {
          // Sela kosong di antara silang tembus, tapi yang bersebelahan masih kena.
          const [c, r] = cellAt(p);
          return !el.guide && [-1, 0, 1].some((dc) => [-1, 0, 1].some((dr) => hasCell(el, [c + dc, r + dr])));
        }
        const b = boxOf(el);
        const local = rotate({ x: p.x - b.cx, y: p.y - b.cy }, -b.rad);
        const slack = 4;
        return Math.abs(local.x) <= b.w / 2 + slack && Math.abs(local.y) <= b.h / 2 + slack;
      });

  const newKey = (kind: string) => `${kind}-${Date.now()}`;

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("textarea")) return;
    surface.current!.setPointerCapture(e.pointerId);
    const p = toPage(e);
    if (needle) {
      const cell = cellAt(p);
      const erase = needle.target !== null && hasCell(needle.target, cell);
      gesture.current = { kind: "stitch", erase, last: cell, key: newKey("jarum") };
      onStitch?.([cell], erase, gesture.current.key);
      return;
    }
    if (pen) {
      gesture.current = { kind: "draw" };
      setInk([p]);
      return;
    }
    const el = hit(p);
    onEdit(null);
    onSelect(el?.id ?? null);
    if (el) {
      gesture.current = { kind: "move", id: el.id, start: p, box: boxOf(el), key: newKey("geser") };
    }
  };

  const startHandle = (
    e: React.PointerEvent,
    el: CanvasElement,
    handle: { sx: number; sy: number } | "rotate"
  ) => {
    e.stopPropagation();
    surface.current!.setPointerCapture(e.pointerId);
    const box = boxOf(el);
    if (handle === "rotate") {
      gesture.current = { kind: "rotate", id: el.id, box, key: newKey("putar") };
      return;
    }
    const arm = rotate({ x: (-handle.sx * box.w) / 2, y: (-handle.sy * box.h) / 2 }, box.rad);
    gesture.current = {
      kind: "resize",
      el,
      ...handle,
      box,
      anchor: { x: box.cx + arm.x, y: box.cy + arm.y },
      key: newKey("ukuran"),
    };
  };

  const snap = (id: string, box: Box, cx: number, cy: number) => {
    const xs = [0, safe.left * W, ((insets.left + 1 - insets.right) / 2) * W, safe.right * W, W];
    const ys = [0, safe.top * H, H / 2, safe.bottom * H, H];
    for (const other of page.elements) {
      if (other.id === id || Math.abs(other.rotation) > 1) continue;
      const b = boxOf(other);
      xs.push(b.cx - b.w / 2, b.cx, b.cx + b.w / 2);
      ys.push(b.cy - b.h / 2, b.cy, b.cy + b.h / 2);
    }
    const straight = Math.abs(box.rad) < 0.02;
    const settle = (center: number, half: number, targets: number[]) => {
      const edges = straight ? [-half, 0, half] : [0];
      let best = { gap: SNAP_PX, shift: 0, line: null as number | null };
      for (const target of targets) {
        for (const edge of edges) {
          const shift = target - (center + edge);
          if (Math.abs(shift) < best.gap) best = { gap: Math.abs(shift), shift, line: target };
        }
      }
      return best;
    };
    const x = settle(cx, box.w / 2, xs);
    const y = settle(cy, box.h / 2, ys);
    setSnapLines({ x: x.line === null ? [] : [x.line], y: y.line === null ? [] : [y.line] });
    return { cx: cx + x.shift, cy: cy + y.shift };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const p = toPage(e);

    if (g.kind === "stitch") {
      const [c, r] = cellAt(p);
      const [c0, r0] = g.last;
      const steps = Math.max(Math.abs(c - c0), Math.abs(r - r0));
      if (steps === 0) return;
      // Gerak cepat melompati kotak; yang terlewat diisi sepanjang garisnya.
      const cells = Array.from({ length: steps }, (_, i): Cell => [
        Math.round(c0 + ((c - c0) * (i + 1)) / steps),
        Math.round(r0 + ((r - r0) * (i + 1)) / steps),
      ]);
      g.last = [c, r];
      onStitch?.(cells, g.erase, g.key);
      return;
    }

    if (g.kind === "draw") {
      setInk((prev) => {
        const tail = prev[prev.length - 1];
        return tail && Math.hypot(p.x - tail.x, p.y - tail.y) < 2.5 ? prev : [...prev, p];
      });
      return;
    }

    if (g.kind === "move") {
      const dx = p.x - g.start.x;
      const dy = p.y - g.start.y;
      if (Math.hypot(dx, dy) < 3 && snapLines.x.length + snapLines.y.length === 0) return;
      const moved = page.elements.find((el) => el.id === g.id);
      if (moved?.type === "stitch") {
        const { x, y } = placeRows(moved.rows, [
          Math.round(((g.box.cx - g.box.w / 2 + dx) / W) * STITCH_CELLS),
          Math.round(((g.box.cy - g.box.h / 2 + dy) / H) * STITCH_CELLS),
        ]);
        if (x !== moved.x || y !== moved.y) onChange(g.id, { x, y }, g.key);
        return;
      }
      const { cx, cy } = e.altKey
        ? { cx: g.box.cx + dx, cy: g.box.cy + dy }
        : snap(g.id, g.box, g.box.cx + dx, g.box.cy + dy);
      onChange(
        g.id,
        { x: ((cx - g.box.w / 2) / W) * 100, y: ((cy - g.box.h / 2) / H) * 100 },
        g.key
      );
      return;
    }

    if (g.kind === "rotate") {
      let deg = (Math.atan2(p.y - g.box.cy, p.x - g.box.cx) * 180) / Math.PI + 90;
      const step = Math.round(deg / 15) * 15;
      if (Math.abs(deg - step) < 3) deg = step;
      deg = ((((deg + 180) % 360) + 360) % 360) - 180;
      onChange(g.id, { rotation: Math.round(deg * 10) / 10 }, g.key);
      return;
    }

    const { el, sx, sy, box, anchor } = g;
    const local = rotate({ x: p.x - anchor.x, y: p.y - anchor.y }, -box.rad);
    let w = sx ? Math.max(MIN_PX, local.x * sx) : box.w;
    let h = sy ? Math.max(MIN_PX, local.y * sy) : box.h;
    const patch: Partial<CanvasElement> = {};
    const corner = sx !== 0 && sy !== 0;
    let drop = (sy * h) / 2;

    if (corner && el.type !== "image" && el.type !== "calendar") {
      const k = Math.max(MIN_PX / box.w, (w / box.w + h / box.h) / 2);
      w = box.w * k;
      h = box.h * k;
      drop = (sy * h) / 2;
      if (el.type === "text") Object.assign(patch, { fontSize: Math.min(260, el.fontSize * k) });
    } else if (el.type === "text") {
      // Lebar berubah, tinggi mengikuti isi, tepi atas tetap di tempat.
      h = layoutText({ ...el, width: (w / W) * 100 }, W).height;
      drop = (h - box.h) / 2;
    }
    const arm = rotate({ x: (sx * w) / 2, y: drop }, box.rad);
    onChange(
      el.id,
      {
        ...patch,
        width: (w / W) * 100,
        height: (h / H) * 100,
        x: ((anchor.x + arm.x - w / 2) / W) * 100,
        y: ((anchor.y + arm.y - h / 2) / H) * 100,
      },
      g.key
    );
  };

  const endGesture = () => {
    const g = gesture.current;
    gesture.current = null;
    setSnapLines({ x: [], y: [] });
    if (g?.kind !== "draw" || !pen || ink.length === 0) return;
    const xs = ink.map((p) => p.x);
    const ys = ink.map((p) => p.y);
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const w = Math.max(2, Math.max(...xs) - left);
    const h = Math.max(2, Math.max(...ys) - top);
    onDoodle({
      type: "doodle",
      x: (left / W) * 100,
      y: (top / H) * 100,
      width: (w / W) * 100,
      height: (h / H) * 100,
      rotation: 0,
      color: pen.color,
      strokeWidth: pen.width,
      points: ink.map((p) => ({ x: ((p.x - left) / w) * 100, y: ((p.y - top) / h) * 100 })),
    });
    setInk([]);
  };

  const selected = page.elements.find((el) => el.id === selectedId);
  const editing = page.elements.find((el) => el.id === editingId);
  const box = selected && W ? boxOf(selected) : null;
  const handles =
    selected?.type === "image" || selected?.type === "calendar"
      ? [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]
      : selected?.type === "stitch"
        ? []
        : selected?.type === "text"
          ? [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]]
          : [[-1, -1], [1, -1], [-1, 1], [1, 1]];

  return (
    <div ref={frame} className="grid h-full w-full place-items-center">
      <div
        ref={surface}
        tabIndex={0}
        role="application"
        aria-label={`Kanvas ${page.label}. Panah untuk menggeser, Enter untuk mengubah teks, Delete untuk menghapus.`}
        className={`relative touch-none ${clip ? "" : "shadow-angkat"} outline-offset-8 select-none ${pen || needle ? "cursor-crosshair" : ""}`}
        style={{ width: W, height: H }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onDoubleClick={(e) => {
          const el = hit(toPage(e));
          if (el?.type === "text") onEdit(el.id);
        }}
        onKeyDown={onKeyDown}
      >
        {/* Bayangan ikut bentuk halaman, jadi dipasang di luar potongannya. */}
        <div className={`absolute inset-0 ${clip ? "drop-shadow-[0_14px_16px_rgb(0_0_0/0.35)]" : ""}`}>
          <canvas ref={canvas} className="absolute inset-0 size-full bg-white" style={{ clipPath: clip }} />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute border border-dashed border-[#1b4bb8]/45"
          style={{
            left: `${safe.left * 100}%`,
            right: `${(1 - safe.right) * 100}%`,
            top: `${safe.top * 100}%`,
            bottom: `${(1 - safe.bottom) * 100}%`,
          }}
        />
        {guides && <GuideLayer guides={guides} />}
        {needle && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={{
              inset: `${(STITCH_EDGE / STITCH_CELLS) * 100}%`,
              backgroundImage:
                "linear-gradient(to right, rgb(27 75 184 / 0.28) 1px, transparent 1px), linear-gradient(to bottom, rgb(27 75 184 / 0.28) 1px, transparent 1px)",
              backgroundSize: `${W / STITCH_CELLS}px ${H / STITCH_CELLS}px`,
            }}
          />
        )}
        {snapLines.x.map((x) => (
          <span key={`x${x}`} aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-terpal shadow-[0_0_0_0.5px_white]" style={{ left: x }} />
        ))}
        {snapLines.y.map((y) => (
          <span key={`y${y}`} aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-px bg-terpal shadow-[0_0_0_0.5px_white]" style={{ top: y }} />
        ))}

        {ink.length > 0 && pen && (
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
            <polyline
              points={ink.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              stroke={pen.color}
              strokeWidth={(pen.width / 300) * W}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {selected && box && !editing && !pen && !needle && (
          <div
            className="pointer-events-none absolute shadow-[0_0_0_3.5px_rgb(255_255_255/0.85)] outline-2 outline-terpal"
            style={{
              left: box.cx - box.w / 2,
              top: box.cy - box.h / 2,
              width: box.w,
              height: box.h,
              transform: `rotate(${selected.rotation}deg)`,
            }}
          >
            {handles.map(([sx, sy]) => (
              <span
                key={`${sx}${sy}`}
                onPointerDown={(e) => startHandle(e, selected, { sx, sy })}
                className="pointer-events-auto absolute grid size-8 place-items-center"
                style={{
                  left: `${(sx + 1) * 50}%`,
                  top: `${(sy + 1) * 50}%`,
                  translate: "-50% -50%",
                  cursor: sx && sy ? (sx === sy ? "nwse-resize" : "nesw-resize") : sx ? "ew-resize" : "ns-resize",
                }}
              >
                <span
                  className={`bg-white ring-2 ring-terpal ${sx && sy ? "size-3" : sx ? "h-5 w-2" : "h-2 w-5"}`}
                />
              </span>
            ))}
            {selected.type !== "stitch" && (
              <span
                onPointerDown={(e) => startHandle(e, selected, "rotate")}
                className="pointer-events-auto absolute left-1/2 grid size-8 -translate-x-1/2 cursor-grab place-items-center rounded-full bg-terpal text-white shadow-kertas ring-2 ring-white"
                style={box.cy - box.h / 2 < 48 ? { top: "calc(100% + 0.75rem)" } : { bottom: "calc(100% + 0.75rem)" }}
              >
                <RotateCw className="size-4" />
              </span>
            )}
          </div>
        )}

        {editing?.type === "text" && (
          <textarea
            autoFocus
            aria-label="Isi teks"
            value={editing.text}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => onChange(editing.id, { text: e.target.value }, `ketik-${editing.id}`)}
            onBlur={() => {
              if (!editing.text.trim()) onRemove(editing.id);
              onEdit(null);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.preventDefault();
                e.currentTarget.blur();
                surface.current?.focus();
              }
            }}
            className="absolute resize-none overflow-hidden border-0 bg-transparent outline-2 outline-terpal select-text selection:bg-terpal/35"
            style={(() => {
              const b = boxOf(editing);
              const layout = layoutText(editing, W);
              return {
                left: b.cx - b.w / 2,
                top: b.cy - b.h / 2,
                width: b.w,
                height: b.h,
                padding: layout.pad,
                transform: `rotate(${editing.rotation}deg)`,
                fontFamily: `var(${EDITOR_FONTS[editing.font].cssVar})`,
                fontWeight: editing.weight === "bold" ? (editing.font === "potong" ? 900 : 700) : 400,
                fontSize: layout.px,
                lineHeight: EDITOR_FONTS[editing.font].leading,
                color: editing.color,
                background: editing.bgColor,
                textAlign: editing.align,
              };
            })()}
          />
        )}
      </div>
    </div>
  );
}
