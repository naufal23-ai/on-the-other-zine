"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  className?: string;
  children: React.ReactNode;
}

/** Dialog bawaan browser: fokus, Esc, dan pembaca layar sudah diurus. */
export function Dialog({ open, onClose, title, className = "", children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`lembar ${className}`}
      aria-label={title}
      onClose={onClose}
      onPointerDown={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="flex max-h-[inherit] flex-col">
          <header className="flex items-center justify-between gap-4 border-b border-garis px-5 py-3">
            <h2 className="judul text-2xl">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="grid size-11 place-items-center rounded-[3px] hover:bg-kertas-redup"
            >
              <X className="size-5" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </div>
      )}
    </dialog>
  );
}
