"use client";

import { useCallback, useRef, useState } from "react";
import type { CanvasElement, ZinePage, ZineProject } from "@/types/zine";

const HISTORY_LIMIT = 80;
const MERGE_MS = 900;

/** Proyek dengan riwayat. Perubahan berturut-turut dengan `key` sama digabung. */
export function useProject(initial: ZineProject) {
  const [project, setProject] = useState(initial);
  const [counts, setCounts] = useState({ undo: 0, redo: 0 });
  const now = useRef(initial);
  const past = useRef<ZineProject[]>([]);
  const future = useRef<ZineProject[]>([]);
  const last = useRef({ key: "", time: 0 });

  const commit = useCallback((next: ZineProject) => {
    now.current = next;
    setProject(next);
    setCounts({ undo: past.current.length, redo: future.current.length });
  }, []);

  const change = useCallback(
    (mutate: (p: ZineProject) => ZineProject, key = "") => {
      const next = mutate(now.current);
      if (next === now.current) return;
      const time = Date.now();
      const merge = key !== "" && key === last.current.key && time - last.current.time < MERGE_MS;
      if (!merge) {
        past.current = [...past.current.slice(-HISTORY_LIMIT), now.current];
      }
      future.current = [];
      last.current = { key, time };
      commit({ ...next, updatedAt: new Date().toISOString() });
    },
    [commit]
  );

  const undo = useCallback(() => {
    const previous = past.current.pop();
    if (!previous) return;
    future.current.push(now.current);
    last.current = { key: "", time: 0 };
    commit(previous);
  }, [commit]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(now.current);
    last.current = { key: "", time: 0 };
    commit(next);
  }, [commit]);

  return { project, change, undo, redo, canUndo: counts.undo > 0, canRedo: counts.redo > 0 };
}

export function getPage(project: ZineProject, index: number): ZinePage {
  return index >= project.pages.length ? project.posterBack : project.pages[index];
}

export function withPage(
  project: ZineProject,
  index: number,
  mutate: (page: ZinePage) => ZinePage
): ZineProject {
  if (index >= project.pages.length) {
    return { ...project, posterBack: mutate(project.posterBack) };
  }
  return {
    ...project,
    pages: project.pages.map((p, i) => (i === index ? mutate(p) : p)),
  };
}

export function withElement(
  page: ZinePage,
  id: string,
  mutate: (el: CanvasElement) => CanvasElement
): ZinePage {
  return { ...page, elements: page.elements.map((el) => (el.id === id ? mutate(el) : el)) };
}

export function topZ(page: ZinePage): number {
  return Math.max(0, ...page.elements.map((el) => el.zIndex)) + 1;
}

/** Naik atau turun satu lapis, lalu nomor lapisnya dirapikan. */
export function restack(page: ZinePage, id: string, direction: 1 | -1): ZinePage {
  const order = [...page.elements].sort((a, b) => a.zIndex - b.zIndex);
  const from = order.findIndex((el) => el.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= order.length) return page;
  [order[from], order[to]] = [order[to], order[from]];
  return { ...page, elements: order.map((el, i) => ({ ...el, zIndex: i + 1 })) };
}
