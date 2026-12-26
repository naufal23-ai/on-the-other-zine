/** Isi contoh Kartu Sulam. Motifnya dari src/lib/stitch-motifs.ts. */
import type { CanvasElement } from "@/types/zine";
import { INK, PAPER, newId, sheet, text, type Draft } from "./starter-bits.ts";
import { placeRows, type Cell } from "./stitch.ts";
import { motif } from "./stitch-motifs.ts";

/** Warna benang bawaan. */
export const THREAD = { merah: "#a81f2d", kuning: "#e0a21b", hijau: "#2f6b4f" };

export const stitched =
  (id: string, origin: Cell, color = THREAD.merah, accent = THREAD.kuning) =>
  (zIndex: number): CanvasElement => {
    const { name, rows } = motif(id);
    return { id: newId("sulam"), type: "stitch", ...placeRows(rows, origin), rotation: 0, zIndex, color, accent, label: name };
  };

export function stitchDraft(): Draft {
  return {
    title: "Bangun Duluan",
    subtitle: "Kartu sulam untuk yang selalu bangun sebelum alarm",
    pages: [
      sheet(PAPER, [
        stitched("matahari", [3, 3], THREAD.kuning, THREAD.merah),
        stitched("jago", [15, 12]),
        stitched("rumput", [16, 34], THREAD.hijau),
        stitched("rumput", [35, 34], THREAD.hijau),
        text("bangun\nduluan", [7, 83, 24], "mesintik", 9, INK),
      ]),
      sheet(THREAD.merah, [
        text("Untuk", [9, 12, 30], "mesintik", 9, PAPER),
        text("________________________", [9, 20, 82], "mesintik", 14, PAPER),
        text("Dari", [9, 34, 30], "mesintik", 9, PAPER),
        text("________________________", [9, 42, 82], "mesintik", 14, PAPER),
        text("Disulam tangan, satu silang demi satu silang. Kalau ada yang miring, itu tandanya bukan buatan mesin.", [9, 72, 70], "buku", 12, PAPER),
      ]),
      sheet("#ffffff", [
        text("Pola tusuk. Tempel tepat di atas kartu, tusuk tiap titik hitam.", [5, 93.2, 90], "mesintik", 6.6, INK),
      ]),
    ],
  };
}
