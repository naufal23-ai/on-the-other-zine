/** Bentuk halaman jadi per template: lubangnya, potongan CSS-nya, dan jalur yang tertutup jilid. */
import type { ZineTemplateId } from "@/types/zine";
import { DESK_BINDING, DESK_STAND } from "./desk.ts";
import { DIORAMA_STAND, SLOT_DEPTH, dioramaHole } from "./diorama.ts";
import { HEXAGON } from "./flexagon.ts";
import { outlineClip } from "./folder.ts";
import { RING_BINDING } from "./ring.ts";
import { punchedClip, tunnelHole } from "./tunnel.ts";
import type { Pt } from "./twist.ts";

/** Lubang halaman ke-index (mulai 0), persen halaman. */
export function pageHole(template: ZineTemplateId, index: number): Pt[] | null {
  if (template === "tunnel-book") return tunnelHole(index);
  if (template === "diorama-calendar") return dioramaHole(index);
  return null;
}

/** `clip-path` halaman yang tidak persegi panjang. Folder Tab butuh jumlah halaman, jadi diurus sendiri. */
export function pageClip(template: ZineTemplateId, index: number): string | undefined {
  if (template === "flexagon") return outlineClip(HEXAGON);
  const hole = pageHole(template, index);
  return hole ? punchedClip(hole) : undefined;
}

/** Jalur atas dan bawah yang tertutup spiral, cincin, atau alur dudukan; pecahan tinggi halaman. */
export function pageInsets(template: ZineTemplateId, index: number): { top: number; bottom: number } {
  if (template === "desk-calendar" && index + 1 < DESK_STAND) return { top: DESK_BINDING, bottom: 0 };
  if (template === "ring-calendar") return { top: RING_BINDING, bottom: 0 };
  if (template === "diorama-calendar" && index + 1 < DIORAMA_STAND) return { top: 0, bottom: SLOT_DEPTH };
  return { top: 0, bottom: 0 };
}
