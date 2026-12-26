"use client";

import { Clock, Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import {
  MOOD_KEY,
  MOOD_SCRIPT,
  isMoodChoice,
  nextChange,
  resolveMood,
  type Mood,
  type MoodChoice,
} from "@/lib/suasana";

interface MoodState {
  mood: Mood;
  choice: MoodChoice;
  setChoice: (choice: MoodChoice) => void;
}

const MoodContext = createContext<MoodState>({
  mood: "siang",
  choice: "otomatis",
  setChoice: () => {},
});

export const useMood = () => useContext(MoodContext);

export function MoodScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: MOOD_SCRIPT }}
    />
  );
}

function readChoice(): MoodChoice {
  try {
    const saved = localStorage.getItem(MOOD_KEY);
    return isMoodChoice(saved) ? saved : "otomatis";
  } catch {
    return "otomatis";
  }
}

const BAR = { siang: "#fffdf7", malam: "#1f2422" };

function paint(mood: Mood) {
  const root = document.documentElement;
  const swap = () => {
    root.dataset.suasana = mood;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[mood]);
  };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (root.dataset.suasana === mood || calm || !document.startViewTransition || document.hidden) {
    swap();
    return;
  }
  // Transisi yang terpotong tetap mengganti suasana, jadi galatnya boleh diabaikan.
  document.startViewTransition(swap).finished.catch(() => {});
}

export function MoodProvider({ children }: { children: React.ReactNode }) {
  // Di studio suasana dikunci selama mengedit; berganti setelah keluar.
  const locked = /^\/maker\/./.test(usePathname());
  const [mood, setMood] = useState<Mood>("siang");
  const [choice, setChoiceState] = useState<MoodChoice>("otomatis");
  const painted = useRef(false);

  const sync = useCallback(() => {
    const saved = readChoice();
    const next = resolveMood(saved, new Date());
    painted.current = true;
    setChoiceState(saved);
    setMood(next);
    paint(next);
  }, []);

  useEffect(() => {
    if (locked) {
      if (!painted.current) sync();
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      sync();
      clearTimeout(timer);
      const now = new Date();
      timer = setTimeout(run, nextChange(now).getTime() - now.getTime() + 50);
    };
    // Tab yang tidur bisa melewatkan jam pergantian.
    const onShow = () => !document.hidden && run();
    const onStorage = (e: StorageEvent) => e.key === MOOD_KEY && run();
    run();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("storage", onStorage);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("storage", onStorage);
    };
  }, [locked, sync]);

  const setChoice = useCallback((next: MoodChoice) => {
    try {
      localStorage.setItem(MOOD_KEY, next);
    } catch {
      // Penyimpanan diblokir: pilihannya tetap berlaku sampai halaman dimuat ulang.
    }
    const resolved = resolveMood(next, new Date());
    setChoiceState(next);
    setMood(resolved);
    paint(resolved);
  }, []);

  return <MoodContext.Provider value={{ mood, choice, setChoice }}>{children}</MoodContext.Provider>;
}

const OPTIONS = [
  { id: "otomatis", label: "Otomatis", hint: "Otomatis: malam mulai jam 7", Icon: Clock },
  { id: "siang", label: "Siang", hint: "Selalu siang", Icon: Sun },
  { id: "malam", label: "Malam", hint: "Selalu malam", Icon: Moon },
] as const;

/** Sakelar lampu toko. */
export function MoodSwitch({ labelled = false }: { labelled?: boolean }) {
  const name = useId();
  const { choice, setChoice } = useMood();
  return (
    <fieldset className={`flex rounded-[3px] ring-[1.5px] ring-garis-tegas ring-inset ${labelled ? "w-full" : ""}`}>
      <legend className="sr-only">Suasana toko</legend>
      {OPTIONS.map(({ id, label, hint, Icon }) => (
        <label
          key={id}
          title={hint}
          className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[3px] font-semibold not-has-checked:hover:bg-kertas-redup has-checked:bg-tinta has-checked:text-kertas-terang has-focus-visible:outline-3 has-focus-visible:outline-riso ${labelled ? "flex-1 px-2" : "w-10"}`}
        >
          <input
            type="radio"
            name={name}
            value={id}
            checked={choice === id}
            onChange={() => setChoice(id)}
            className="sr-only"
          />
          <Icon className="size-[1.1rem]" aria-hidden="true" />
          <span className={labelled ? "" : "sr-only"}>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
