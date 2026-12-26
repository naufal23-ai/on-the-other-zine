"use client";

import {
  ArrowLeft,
  CalendarDays,
  ImagePlus,
  Grid3x3,
  MousePointer2,
  Pencil,
  Printer,
  Redo2,
  Store,
  Sticker,
  Type,
  Undo2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { FoldDemo } from "@/components/FoldDemo";
import { MONTHS, changeYear, defaultYear, isCalendar, projectYear } from "@/lib/calendar";
import { deskGuides } from "@/lib/desk";
import { dioramaGuides } from "@/lib/diorama";
import { pageClip, pageInsets } from "@/lib/page-shape";
import { ringGuides } from "@/lib/ring";
import { PageCanvas } from "@/components/PageCanvas";
import { pageSizeAt, posterSizeMm } from "@/lib/imposition";
import { importImage } from "@/lib/import-files";
import { ensureFonts } from "@/lib/render/fonts";
import { zinePageSource } from "@/lib/render/page";
import { STICKERS } from "@/lib/render/stickers";
import { flexGuides } from "@/lib/flexagon";
import {
  FOLDER_SECTION_PAGES,
  edgeInsets,
  folderGuides,
  folderTotal,
  isFolderTotal,
  outlineClip,
  pageOutline,
  resizeFolderPages,
  sectionPageCount,
} from "@/lib/folder";
import { POCKET_PAGE_COUNTS, foldCount, resizePocketPages } from "@/lib/pocket";
import {
  STITCH_CELLS,
  STITCH_EDGE,
  freeSpot,
  isStitch,
  originOf,
  paintCells,
  placeRows,
  syncGuide,
  type Cell,
} from "@/lib/stitch";
import { THREAD } from "@/lib/starter-stitch";
import { blankPage, newId, normalizeProject } from "@/lib/starter";
import { useZineStore } from "@/lib/store";
import {
  BOOKLET_PAGE_COUNTS,
  ZINE_TEMPLATES,
  canSwapPages,
  hasPosterPage,
  pageLabel,
} from "@/lib/templates";
import { tunnelGuides } from "@/lib/tunnel";
import { tulipGuides } from "@/lib/tulip";
import { twistGuides, type EditorGuide } from "@/lib/twist";
import type { CanvasElement, StickerKind, StitchFontId, ZinePage, ZineProject } from "@/types/zine";
import { ElementInspector, PageInspector, Swatches, describeElement } from "./Inspector";
import { PrintPanel } from "./PrintPanel";
import { PublishPanel } from "./PublishPanel";
import { Stage, type Pen } from "./Stage";
import { StickerThumb } from "./StickerThumb";
import { MotifPanel } from "./StitchPanel";
import { getPage, restack, topZ, useProject, withElement, withPage } from "./useProject";

/** Nama sulaman yang digambar sendiri dengan alat Jarum. */
const FREEHAND = "Gambar bebas";

type Panel = "lipat" | "cetak" | "pasang" | null;

/** Huruf isi yang nyaman dibaca, di halaman kecil maupun poster. */
const bodySize = (pageMm: number) => Math.round(Math.max(10, Math.min(20, 1050 / pageMm)));

function Thumb({
  page,
  aspect,
  clip,
  active,
  number,
  onPick,
}: {
  page: ZinePage;
  aspect: number;
  clip?: string;
  active: boolean;
  number: string;
  onPick: () => void;
}) {
  const source = useMemo(() => zinePageSource(page), [page]);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onPick}
      aria-current={active ? "page" : undefined}
      aria-label={page.label}
      className="group shrink-0 rounded-[3px] p-1.5 aria-[current=page]:bg-riso aria-[current=page]:text-pekat"
    >
      <span className={`block w-12 lg:w-14 ${clip ? "drop-shadow-sm" : "shadow-kertas"}`}>
        <PageCanvas source={source} aspect={aspect} label="" background={page.backgroundColor} clip={clip} />
      </span>
      <span className="mt-1 block text-center font-mono text-[0.6875rem] group-aria-[current=page]:font-bold">
        {number}
      </span>
    </button>
  );
}

export function Studio({ initial }: { initial: ZineProject }) {
  const start = useMemo(() => normalizeProject(initial), [initial]);
  const { project, change: commit, undo, redo, canUndo, canRedo } = useProject(start);
  // Pola tusuk Kartu Sulam selalu mengikuti kartunya, apa pun yang diubah.
  const change = useCallback<typeof commit>((mutate, key) => commit((p) => syncGuide(mutate(p)), key), [commit]);
  const { saveDraft, saveDraftToAccount, user } = useZineStore();
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tool, setTool] = useState<"pilih" | "coret" | "stiker" | "motif" | "jarum">("pilih");
  const [pen, setPen] = useState<Pen>({ color: "#161513", width: 5 });
  const [thread, setThread] = useState(THREAD.merah);
  /** "Mulai gambar baru": goresan berikutnya jadi sulaman tersendiri. */
  const [startNew, setStartNew] = useState(false);
  /** Satu tarikan jarum selalu mengubah satu sulaman, walau layar belum sempat digambar ulang. */
  const stroke = useRef({ key: "", id: "" });
  const [panel, setPanel] = useState<Panel>(null);
  const [save, setSave] = useState<"tersimpan" | "menyimpan" | "gagal">("tersimpan");
  const [notice, setNotice] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const template = ZINE_TEMPLATES[project.templateId];
  const hasPoster = hasPosterPage(project.templateId);
  const isMerch = template.category === "merch";
  const shelfLabel = isMerch ? "Gelar di lapak" : "Pasang di rak";
  const lastIndex = project.pages.length - 1 + (hasPoster ? 1 : 0);
  const index = Math.min(pageIndex, lastIndex);
  const isPoster = index >= project.pages.length;
  const page = getPage(project, index);
  const size = useMemo(
    () =>
      isPoster
        ? posterSizeMm(project.paperSize, project.includeBleedMarks, project.templateId)
        : pageSizeAt(project.templateId, project.paperSize, project.includeBleedMarks, index, project.pages.length),
    [isPoster, index, project.paperSize, project.includeBleedMarks, project.templateId, project.pages.length]
  );
  const total = project.pages.length;
  const isFolder = project.templateId === "folder-tabs" && isFolderTotal(total);
  /** Lipat Tulip dan Folder Tab punya halaman berbentuk lain; ukurannya dihitung per halaman. */
  const thumbAspect = (i: number) => {
    const mm =
      i >= total
        ? posterSizeMm(project.paperSize, project.includeBleedMarks, project.templateId)
        : pageSizeAt(project.templateId, project.paperSize, project.includeBleedMarks, i, total);
    return mm.w / mm.h;
  };
  // Lipat Kincir dan Tulip: tunjukkan di mana lipatan dan potongan sampul jatuh.
  const guides = useMemo(() => {
    if (project.templateId === "square-twist") {
      return twistGuides(isPoster ? "bentang" : index === 0 ? "sampul-depan" : "sampul-belakang");
    }
    if (project.templateId === "tulip-fold") {
      const targets = ["sampul-depan", "sampul-belakang", "bentang-luar"] as const;
      return tulipGuides(isPoster ? "bentang-dalam" : targets[index]);
    }
    // Folder Tab: jejak kertas yang digunting di jalur tab dan coakan.
    if (isFolder) return folderGuides(index, total);
    if (project.templateId === "flexagon") return flexGuides();
    if (project.templateId === "tunnel-book") return tunnelGuides(index);
    if (project.templateId === "desk-calendar") return deskGuides(index);
    if (project.templateId === "ring-calendar") return ringGuides();
    if (project.templateId === "diorama-calendar") return dioramaGuides(index);
    if (project.templateId === "stitch-card" && index === 0) {
      // Batas lubang terluar.
      const [a, b] = [(STITCH_EDGE / STITCH_CELLS) * 100, 100 - (STITCH_EDGE / STITCH_CELLS) * 100];
      return [{ points: [[a, a], [b, a], [b, b], [a, b]], closed: true, style: "sambungan" }] as EditorGuide[];
    }
    return undefined;
  }, [project.templateId, isPoster, index, isFolder, total]);
  /** Halaman yang tidak persegi tampil dalam bentuk jadinya: bertab, segi enam, atau berlubang. */
  const clipAt = (i: number) =>
    isFolder && i < total ? outlineClip(pageOutline(i, total)) : pageClip(project.templateId, i);
  const insets = useMemo(
    () => ({ left: 0, right: 0, ...(isFolder ? edgeInsets(index, total) : {}), ...pageInsets(project.templateId, index) }),
    [isFolder, index, total, project.templateId]
  );
  const calendarYear = isCalendar(project.templateId) ? (projectYear(project.pages) ?? defaultYear()) : null;
  const selected = page.elements.find((el) => el.id === selectedId) ?? null;

  useEffect(() => {
    void ensureFonts();
  }, []);

  // Simpan otomatis di perangkat setiap kali berhenti mengubah.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setSave("menyimpan");
    const timer = setTimeout(async () => {
      const result = await saveDraft(project);
      setSave(result.ok ? "tersimpan" : "gagal");
      if (!result.ok) setNotice(result.message);
    }, 700);
    return () => clearTimeout(timer);
  }, [project, saveDraft]);

  useEffect(() => {
    if (save === "tersimpan") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  const goTo = useCallback((next: number) => {
    setPageIndex(next);
    setSelectedId(null);
    setEditingId(null);
    setSheetOpen(false);
  }, []);

  const editPage = useCallback(
    (mutate: (p: ZinePage) => ZinePage, key?: string) =>
      change((p) => withPage(p, index, mutate), key && `${index}-${key}`),
    [change, index]
  );

  const patchElement = useCallback(
    (id: string, patch: Partial<CanvasElement>, key = "") =>
      editPage(
        (p) => withElement(p, id, (el) => ({ ...el, ...patch }) as CanvasElement),
        key && `${id}-${key}`
      ),
    [editPage]
  );

  const add = useCallback(
    (el: CanvasElement) => {
      editPage((p) => ({ ...p, elements: [...p.elements, { ...el, zIndex: topZ(p) }] }));
      setSelectedId(el.id);
      setTool("pilih");
    },
    [editPage]
  );

  const remove = useCallback(
    (id: string) => {
      editPage((p) => ({ ...p, elements: p.elements.filter((el) => el.id !== id) }));
      setSelectedId(null);
      setSheetOpen(false);
    },
    [editPage]
  );

  const duplicate = useCallback(
    (el: CanvasElement) =>
      add({ ...structuredClone(el), id: newId(el.type), x: el.x + 4, y: el.y + 4 }),
    [add]
  );

  const addText = () => {
    const id = newId("teks");
    add({
      id,
      type: "text",
      text: "Tulis di sini",
      x: 10,
      y: 38,
      width: 80,
      height: 10,
      rotation: 0,
      zIndex: 1,
      font: page.elements.some((el) => el.type === "text") ? "buku" : "potong",
      fontSize: page.elements.some((el) => el.type === "text") ? bodySize(size.w) : 44,
      color: "#161513",
      align: "left",
      weight: page.elements.some((el) => el.type === "text") ? "normal" : "bold",
    });
    setEditingId(id);
  };

  /** Kotak tanggal baru memakai bulan dari nama halamannya, bila ada. */
  const addCalendar = () => {
    const named = MONTHS.findIndex((name) => page.label.includes(name));
    add({
      id: newId("tanggal"),
      type: "calendar",
      year: calendarYear ?? defaultYear(),
      month: named + 1 || new Date().getMonth() + 1,
      x: 10,
      y: 58,
      width: 80,
      height: 32,
      rotation: 0,
      zIndex: 1,
      font: "grotesk",
      color: "#161513",
      accent: "#d93a22",
      showNames: true,
      marked: [],
    });
  };

  const isCard = project.templateId === "stitch-card";
  /** Sulaman hanya ada di halaman kartu; alatnya membawa ke sana. */
  const pickStitchTool = (next: "motif" | "jarum") => {
    if (index !== 0) goTo(0);
    setEditingId(null);
    setStartNew(false);
    setTool(tool === next && index === 0 ? "pilih" : next);
  };
  const addStitch = (rows: string[], extra: { label: string; text?: string; font?: StitchFontId }) => {
    add({
      id: newId("sulam"),
      type: "stitch",
      ...freeSpot(rows, page.elements),
      rotation: 0,
      zIndex: 1,
      color: thread,
      accent: thread === THREAD.kuning ? THREAD.merah : THREAD.kuning,
      ...extra,
    });
  };
  /** Alat Jarum mengubah sulaman yang dipilih, atau gambar bebas terakhir. */
  const needleTarget = startNew
    ? null
    : selected && isStitch(selected)
      ? selected
      : (page.elements.filter(isStitch).findLast((el) => el.label === FREEHAND) ?? null);
  const paint = (cells: Cell[], erase: boolean, key: string) => {
    if (stroke.current.key !== key) stroke.current = { key, id: needleTarget?.id ?? newId("sulam") };
    const { id } = stroke.current;
    // Tidak menusuk terlalu dekat ke tepi; membuang silang boleh di mana saja.
    const inside = (v: number) => v >= STITCH_EDGE && v < STITCH_CELLS - STITCH_EDGE;
    if (!erase) cells = cells.filter(([c, r]) => inside(c) && inside(r));
    if (!cells.length) return;
    editPage((p) => {
      const el = p.elements.filter(isStitch).find((e) => e.id === id) ?? null;
      const next = paintCells(el, cells, erase ? "." : "#");
      if (!el) {
        if (!next) return p;
        const fresh = { id, type: "stitch" as const, ...next, rotation: 0, zIndex: topZ(p), color: thread, accent: THREAD.kuning, label: FREEHAND };
        return { ...p, elements: [...p.elements, fresh] };
      }
      if (!next) return { ...p, elements: p.elements.filter((e) => e.id !== id) };
      // Tulisan yang kotaknya diubah sendiri jadi gambar biasa.
      return withElement(p, id, (e) => ({ ...e, ...next, text: undefined, font: undefined }) as CanvasElement);
    }, key);
    setSelectedId(id);
    setStartNew(false);
  };

  const addSticker = (kind: StickerKind) => {
    const spec = STICKERS[kind];
    const height = spec.w * spec.ratio * (size.w / size.h);
    add({
      id: newId("stiker"),
      type: "sticker",
      sticker: kind,
      color: spec.color,
      label: spec.text ?? "",
      x: 50 - spec.w / 2,
      y: 50 - height / 2,
      width: spec.w,
      height,
      rotation: kind === "scissor-guide" ? 0 : -5,
      zIndex: 1,
    });
  };

  const addPhotos = useCallback(
    async (files: File[]) => {
      setNotice("");
      for (const file of files) {
        try {
          const { imageUrl, aspect } = await importImage(file);
          let width = 80;
          let height = ((width / 100) * size.w) / aspect / size.h * 100;
          if (height > 80) {
            width *= 80 / height;
            height = 80;
          }
          add({
            id: newId("foto"),
            type: "image",
            src: imageUrl,
            alt: file.name.replace(/\.[^.]+$/, ""),
            filter: "none",
            opacity: 1,
            x: 50 - width / 2,
            y: 50 - height / 2,
            width,
            height,
            rotation: 0,
            zIndex: 1,
          });
        } catch (error) {
          setNotice(error instanceof Error ? error.message : "Foto tidak bisa dibuka.");
        }
      }
    },
    [add, size.w, size.h]
  );

  // Tempel gambar dari papan klip.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (files.length && !panel) {
        e.preventDefault();
        void addPhotos(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addPhotos, panel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("input:not([type=range]), textarea, select");
      if (typing || panel || !(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (key === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, panel]);

  const onStageKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setSelectedId(null);
      setTool("pilih");
      return;
    }
    if (!selected) return;
    const step = e.shiftKey ? 2.5 : 0.5;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[e.key];
    if (move && isStitch(selected)) {
      e.preventDefault();
      const [c, r] = originOf(selected);
      const { x, y } = placeRows(selected.rows, [c + Math.sign(move[0]), r + Math.sign(move[1])]);
      patchElement(selected.id, { x, y }, "panah");
    } else if (move) {
      e.preventDefault();
      patchElement(selected.id, { x: selected.x + move[0], y: selected.y + move[1] }, "panah");
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove(selected.id);
    } else if (e.key === "Enter" && selected.type === "text") {
      e.preventDefault();
      setEditingId(selected.id);
    } else if (e.key.toLowerCase() === "d" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      duplicate(selected);
    }
  };

  const swapPage = (direction: 1 | -1) => {
    const to = index + direction;
    change((p) => {
      const pages = [...p.pages];
      [pages[index], pages[to]] = [pages[to], pages[index]];
      return {
        ...p,
        pages: pages.map((pg, i) => ({ ...pg, label: pageLabel(p.templateId, i, pages.length) })),
      };
    });
    goTo(to);
  };

  const resizeBooklet = (count: number) => {
    change((p) => {
      const inner = p.pages.slice(0, -1);
      const back = p.pages[p.pages.length - 1];
      while (inner.length < count - 1) inner.push(blankPage(inner.length, p.templateId, count));
      const pages = [...inner.slice(0, count - 1), back];
      return {
        ...p,
        pages: pages.map((pg, i) => ({ ...pg, label: pageLabel(p.templateId, i, count) })),
      };
    });
    goTo(Math.min(index, count - 1));
  };

  const resizeFolder = (perSection: number) => {
    const next = folderTotal(perSection);
    change((p) => {
      const pages = resizeFolderPages(p.pages, perSection, () => blankPage(0, p.templateId, next));
      return {
        ...p,
        pages: pages.map((pg, i) => ({ ...pg, label: pageLabel(p.templateId, i, next) })),
      };
    });
    // Nomor halaman bergeser; kembali ke sampul supaya tidak tersasar.
    goTo(0);
  };

  const resizePocket = (count: number) => {
    change((p) => ({
      ...p,
      pages: resizePocketPages(p.pages, count, () => blankPage(2, p.templateId, count)).map((pg, i) => ({
        ...pg,
        label: pageLabel(p.templateId, i, count),
      })),
    }));
    goTo(Math.min(index, count - 1));
  };

  const pageCount =
    project.templateId === "saddle-stitch"
      ? { value: total, options: BOOKLET_PAGE_COUNTS, onChange: resizeBooklet }
      : project.templateId === "pocket-comic"
        ? {
            value: total,
            options: POCKET_PAGE_COUNTS,
            onChange: resizePocket,
            describe: (n: number) => `${n - 4} halaman isi, ${foldCount(n)} lembar lipat`,
            note: "Halaman ditambah atau dibuang di akhir isi. Keempat halaman sampulnya tetap, dan lebar punggungnya ikut berubah.",
          }
      : isFolder
        ? {
            value: sectionPageCount(total),
            options: FOLDER_SECTION_PAGES,
            onChange: resizeFolder,
            label: "Halaman per booklet",
            describe: (n: number) => `${n} halaman per booklet, ${folderTotal(n)} total`,
            note: "Kelima booklet sama tebal. Halaman ditambah atau dibuang sebelum sampul belakang tiap booklet.",
          }
        : undefined;

  const inspector = selected ? (
    <ElementInspector
      el={selected}
      onChange={(patch, key) => patchElement(selected.id, patch, key)}
      onRestack={(d) => editPage((p) => restack(p, selected.id, d))}
      onDuplicate={() => duplicate(selected)}
      onRemove={() => remove(selected.id)}
    />
  ) : (
    <PageInspector
      page={page}
      isPoster={isPoster}
      // Halaman yang bentuknya lain (bentang luar tulip, halaman lebar folder) tidak bisa ditukar.
      canMoveLeft={!isPoster && canSwapPages(project.templateId, index, index - 1, total)}
      canMoveRight={!isPoster && canSwapPages(project.templateId, index, index + 1, total)}
      onBackground={(backgroundColor) => editPage((p) => ({ ...p, backgroundColor }), "latar")}
      onMove={swapPage}
      onClear={() => editPage((p) => ({ ...p, elements: [] }))}
      onSelect={setSelectedId}
      stitchable={isCard && index === 0}
      year={
        calendarYear === null
          ? undefined
          : {
              value: calendarYear,
              options: Array.from(
                { length: 4 },
                (_, i) => Math.min(calendarYear, new Date().getFullYear()) + i
              ),
              onChange: (year) => change((p) => ({ ...p, pages: changeYear(p.pages, year) })),
            }
      }
      pageCount={pageCount}
    />
  );

  const toolButton =
    "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-[3px] px-2 text-[0.8125rem] font-semibold hover:bg-kertas-redup aria-pressed:bg-tinta aria-pressed:text-kertas-terang lg:w-20 lg:flex-none";

  const tools = (
    <>
      <button type="button" aria-pressed={tool === "pilih"} onClick={() => setTool("pilih")} className={toolButton}>
        <MousePointer2 className="size-5" /> Pilih
      </button>
      {isCard && (
        <>
          <button type="button" aria-pressed={tool === "motif"} onClick={() => pickStitchTool("motif")} className={toolButton}>
            <Grid3x3 className="size-5" /> Motif
          </button>
          <button type="button" aria-pressed={tool === "jarum"} onClick={() => pickStitchTool("jarum")} className={toolButton}>
            <X className="size-5" /> Jarum
          </button>
        </>
      )}
      <button type="button" onClick={addText} className={toolButton}>
        <Type className="size-5" /> Teks
      </button>
      <button type="button" onClick={() => fileInput.current?.click()} className={toolButton}>
        <ImagePlus className="size-5" /> Foto
      </button>
      {calendarYear !== null && (
        <button type="button" onClick={addCalendar} className={toolButton}>
          <CalendarDays className="size-5" /> Tanggal
        </button>
      )}
      {!isCard && (
        <button
          type="button"
          aria-pressed={tool === "stiker"}
          onClick={() => setTool(tool === "stiker" ? "pilih" : "stiker")}
          className={toolButton}
        >
          <Sticker className="size-5" /> Stiker
        </button>
      )}
      {!isCard && (
        <button
          type="button"
          aria-pressed={tool === "coret"}
          onClick={() => {
            setSelectedId(null);
            setTool(tool === "coret" ? "pilih" : "coret");
          }}
          className={toolButton}
        >
          <Pencil className="size-5" /> Coret
        </button>
      )}
    </>
  );

  return (
    <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-kertas-terang lg:grid-rows-[auto_minmax(0,1fr)]">
      <header className="z-20 flex items-center gap-1 border-b border-garis px-2 py-2 sm:gap-2 sm:px-4">
        <Link
          href="/maker"
          aria-label="Kembali ke daftar zine"
          className="grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-kertas-redup"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <input
            aria-label="Judul zine"
            value={project.title}
            maxLength={100}
            onChange={(e) => change((p) => ({ ...p, title: e.target.value }), "judul")}
            className="judul w-full max-w-md truncate rounded-[3px] bg-transparent px-1.5 text-xl hover:bg-kertas-redup sm:text-2xl"
          />
          <p role="status" className="truncate px-1.5 text-xs text-tinta-2">
            {save === "menyimpan"
              ? "Menyimpan…"
              : save === "gagal"
                ? "Belum tersimpan"
                : `${template.name}, tersimpan di perangkat ini`}
          </p>
        </div>
        <button type="button" onClick={undo} disabled={!canUndo} aria-label="Urungkan" title="Urungkan (Ctrl+Z)" className="grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-kertas-redup disabled:opacity-35">
          <Undo2 className="size-5" />
        </button>
        <button type="button" onClick={redo} disabled={!canRedo} aria-label="Ulangi" title="Ulangi (Ctrl+Shift+Z)" className="grid size-11 shrink-0 place-items-center rounded-[3px] hover:bg-kertas-redup disabled:opacity-35 max-sm:hidden">
          <Redo2 className="size-5" />
        </button>
        {user?.mode === "supabase" && (
          <button
            type="button"
            className="tombol tombol-garis max-lg:hidden"
            onClick={async () => {
              const result = await saveDraftToAccount(project);
              setNotice(result.ok ? "Tersimpan ke akunmu." : result.message);
            }}
          >
            Simpan ke akun
          </button>
        )}
        <button type="button" onClick={() => setPanel("lipat")} className="tombol tombol-garis px-3 max-sm:min-w-11 sm:px-4">
          {isMerch ? "Rakit" : "Lipat"}
        </button>
        <button type="button" onClick={() => setPanel("pasang")} aria-label={shelfLabel} className="tombol tombol-garis px-3 sm:px-4">
          <Store className="size-5" />
          <span className="max-lg:hidden">{shelfLabel}</span>
        </button>
        <button type="button" onClick={() => setPanel("cetak")} aria-label="Cetak" className="tombol tombol-utama px-3 sm:px-4">
          <Printer className="size-5" />
          <span className="max-sm:hidden">Cetak</span>
        </button>
      </header>

      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)_20rem]">
        <nav aria-label="Alat" className="hidden flex-col gap-1 border-r border-garis p-2 lg:flex">
          {tools}
        </nav>

        <div
          className="alas-potong relative grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto]"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void addPhotos([...e.dataTransfer.files]);
          }}
        >
          {/* Kartunya menyingkir dari panel Jarum, supaya semua kotaknya bisa disulam. */}
          <div className={`min-h-0 px-10 ${isCard && tool === "jarum" ? "pt-40 pb-5 lg:p-14 lg:pl-68" : `sm:p-14 ${sheetOpen ? "py-5" : "py-12"}`}`}>
            <Stage
              page={page}
              sizeMm={size}
              guides={guides}
              clip={clipAt(index)}
              insets={insets}
              selectedId={selectedId}
              editingId={editingId}
              pen={tool === "coret" ? pen : null}
              needle={isCard && tool === "jarum" && index === 0 ? { target: needleTarget } : null}
              onStitch={paint}
              onSelect={setSelectedId}
              onEdit={setEditingId}
              onChange={patchElement}
              onRemove={remove}
              onDoodle={(doodle) => {
                editPage((p) => ({
                  ...p,
                  elements: [...p.elements, { ...doodle, id: newId("coret"), zIndex: topZ(p) }],
                }));
              }}
              onKeyDown={onStageKey}
            />
          </div>

          {tool === "stiker" && (
            <div className="absolute inset-x-3 bottom-32 z-10 bg-kertas-terang p-3 shadow-angkat lg:inset-x-auto lg:top-3 lg:bottom-auto lg:left-3 lg:w-72">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-bold">Pilih stiker</h2>
                <button type="button" onClick={() => setTool("pilih")} aria-label="Tutup stiker" className="grid size-9 place-items-center">
                  <X className="size-4" />
                </button>
              </div>
              <ul className="grid grid-cols-4 gap-1.5 lg:grid-cols-3">
                {(Object.keys(STICKERS) as StickerKind[]).map((kind) => (
                  <li key={kind}>
                    <button
                      type="button"
                      onClick={() => addSticker(kind)}
                      className="w-full rounded-[3px] p-1.5 text-center text-xs hover:bg-kertas-redup"
                    >
                      <StickerThumb kind={kind} />
                      {STICKERS[kind].label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {isCard && tool === "motif" && (
            <MotifPanel
              color={thread}
              accent={thread === THREAD.kuning ? THREAD.merah : THREAD.kuning}
              onMotif={(m) => addStitch(m.rows, { label: m.name })}
              onWord={(text, font, rows) => addStitch(rows, { label: text, text, font })}
              onClose={() => setTool("pilih")}
            />
          )}

          {isCard && tool === "jarum" && (
            <div className="absolute inset-x-3 top-3 z-10 space-y-2 bg-kertas-terang p-3 shadow-angkat max-lg:[&_.label]:sr-only max-lg:[&_[role=group]]:flex-nowrap max-lg:[&_[role=group]]:overflow-x-auto max-lg:[&_[role=group]]:p-1 max-lg:[&_[role=group]>*]:shrink-0 lg:inset-x-auto lg:left-3 lg:w-60 lg:space-y-3">
              <Swatches
                label="Warna benang"
                value={needleTarget?.color ?? thread}
                onPick={(color) => {
                  setThread(color);
                  if (needleTarget) patchElement(needleTarget.id, { color }, "warna");
                }}
              />
              <p className="text-sm text-tinta-2">
                {needleTarget ? `Mengubah ${describeElement(needleTarget).toLowerCase()}. ` : ""}Ketuk kotak kosong untuk menyilang, ketuk silang untuk membuangnya.
              </p>
              {needleTarget && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(null);
                    setStartNew(true);
                  }}
                  className="text-sm font-semibold underline"
                >
                  Mulai gambar baru
                </button>
              )}
            </div>
          )}

          {tool === "coret" && (
            <div className="absolute inset-x-3 top-3 z-10 space-y-3 bg-kertas-terang p-3 shadow-angkat lg:inset-x-auto lg:left-3 lg:w-72">
              <Swatches label="Warna spidol" value={pen.color} onPick={(color) => setPen((p) => ({ ...p, color }))} />
              <div>
                <label htmlFor="tebal-spidol" className="label">
                  Tebal spidol
                </label>
                <input
                  id="tebal-spidol"
                  type="range"
                  min={1}
                  max={24}
                  value={pen.width}
                  onChange={(e) => setPen((p) => ({ ...p, width: Number(e.target.value) }))}
                  className="geser"
                />
              </div>
            </div>
          )}

          {notice && (
            <p role="alert" className="absolute inset-x-3 top-3 z-20 mx-auto flex max-w-lg items-center gap-3 bg-kertas-terang p-3 shadow-angkat">
              <span className="flex-1">{notice}</span>
              <button type="button" onClick={() => setNotice("")} aria-label="Tutup pesan" className="grid size-9 place-items-center">
                <X className="size-4" />
              </button>
            </p>
          )}

          <nav aria-label="Halaman" className={`overflow-x-auto bg-kertas-terang/95 px-2 py-1.5 ${sheetOpen ? "max-lg:hidden" : ""}`}>
            <div className="mx-auto flex w-max items-end gap-0.5">
              {project.pages.map((p, i) => (
                <Thumb key={p.id} page={p} aspect={thumbAspect(i)} clip={clipAt(i)} active={i === index} number={String(i + 1)} onPick={() => goTo(i)} />
              ))}
              {hasPoster && (
                <Thumb page={project.posterBack} aspect={thumbAspect(project.pages.length)} active={isPoster} number={template.poster?.short ?? "Poster"} onPick={() => goTo(project.pages.length)} />
              )}
            </div>
          </nav>
        </div>

        <aside aria-label="Pengaturan" className="hidden min-h-0 overflow-y-auto border-l border-garis p-5 lg:block">
          <h2 className="judul mb-5 truncate text-2xl">
            {selected ? describeElement(selected) : page.label}
          </h2>
          {inspector}
        </aside>
      </div>

      {/* HP: deretan alat di bawah, pengaturan naik dari bawah. */}
      <div className="z-20 border-t border-garis lg:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen((v) => !v)}
          aria-expanded={sheetOpen}
          className="flex min-h-11 w-full items-center justify-between gap-3 bg-kertas px-4 text-left text-sm font-semibold"
        >
          <span className="truncate">{selected ? describeElement(selected) : page.label}</span>
          <span className="shrink-0 underline">{sheetOpen ? "Tutup" : "Atur"}</span>
        </button>
        {sheetOpen && <div className="max-h-[38dvh] overflow-y-auto p-4">{inspector}</div>}
        <nav aria-label="Alat" className="flex gap-1 p-1.5">
          {tools}
        </nav>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          void addPhotos(files);
        }}
      />

      <Dialog open={panel === "lipat"} onClose={() => setPanel(null)} title={isMerch ? "Coba rakit" : "Coba lipat"} className="max-h-[94dvh] w-[min(64rem,calc(100vw-1.5rem))]">
        <div className="alas-potong p-4 text-white sm:p-7">
          <FoldDemo project={project} autoplay stageClassName="h-[min(56dvh,34rem)]" />
        </div>
        <ol className="grid gap-x-8 gap-y-3 p-5 sm:grid-cols-2 sm:p-7">
          {template.foldingSteps.map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="judul text-3xl text-riso-gelap">{i + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </Dialog>

      <Dialog open={panel === "cetak"} onClose={() => setPanel(null)} title="Siapkan untuk dicetak" className="max-h-[94dvh] w-[min(74rem,calc(100vw-1.5rem))]">
        <PrintPanel
          project={project}
          onChange={(patch, key) => change((p) => ({ ...p, ...patch }), key)}
          onGoToPage={(i) => {
            setPanel(null);
            goTo(i);
          }}
        />
      </Dialog>

      <Dialog open={panel === "pasang"} onClose={() => setPanel(null)} title={shelfLabel} className="max-h-[94dvh] w-[min(44rem,calc(100vw-1.5rem))]">
        <PublishPanel project={project} onDone={() => setPanel(null)} />
      </Dialog>
    </div>
  );
}
