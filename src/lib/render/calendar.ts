import { WEEKDAYS, holidayNames, holidaysIn, monthCells } from "@/lib/calendar";
import type { CalendarCanvasElement } from "@/types/zine";
import { canvasFont } from "./fonts";
import { fitText } from "./text";

/** Enam baris tanggal selalu disediakan, supaya semua bulan sama besar. */
const WEEKS = 6;
const HEADER = 0.8;
/** Bagian bawah kotak untuk nama tanggal merah. */
const NAMES = 0.17;

/** Ukuran kotak tanggal untuk elemen selebar `w` dan setinggi `h`. */
export function calendarLayout(el: Pick<CalendarCanvasElement, "showNames">, w: number, h: number) {
  const names = el.showNames ? h * NAMES : 0;
  const row = (h - names) / (WEEKS + HEADER);
  const col = w / 7;
  return { col, row, names, px: Math.min(row * 0.62, col * 0.46), headerPx: Math.min(row * 0.44, col * 0.34) };
}

/** Menggambar satu bulan di kotak yang titik nolnya di kiri atas. */
export function drawCalendar(ctx: CanvasRenderingContext2D, el: CalendarCanvasElement, w: number, h: number) {
  const { col, row, names, px, headerPx } = calendarLayout(el, w, h);
  const holidays = new Map(holidaysIn(el.year, el.month).map((d) => [d.day, d]));
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  ctx.font = canvasFont(el.font, "bold", headerPx);
  WEEKDAYS.forEach((name, i) => {
    ctx.fillStyle = i === 6 ? el.accent : el.color;
    ctx.fillText(name, col * (i + 0.5), row * HEADER * 0.62);
  });
  ctx.fillStyle = el.color;
  ctx.fillRect(col * 0.12, row * HEADER * 0.86, w - col * 0.24, Math.max(0.5, px * 0.045));

  for (const { day, col: c, row: r } of monthCells(el.year, el.month)) {
    const [x, y] = [col * (c + 0.5), row * (HEADER + r + 0.5)];
    const holiday = holidays.get(day);
    const red = c === 6 || holiday !== undefined;
    ctx.font = canvasFont(el.font, holiday && !holiday.leave ? "bold" : "normal", px);
    ctx.fillStyle = red ? el.accent : el.color;
    ctx.fillText(String(day), x, y + px * 0.36);
    if (holiday?.leave) ctx.fillRect(x - px * 0.42, y + px * 0.48, px * 0.84, Math.max(0.5, px * 0.07));
    if (el.marked.includes(day)) {
      ctx.strokeStyle = el.accent;
      ctx.lineWidth = Math.max(0.75, px * 0.09);
      ctx.beginPath();
      // Lingkaran spidol: sedikit lonjong dan miring.
      ctx.ellipse(x, y, px * 0.86, px * 0.72, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const list = names ? holidayNames(el.year, el.month) : [];
  if (list.length) {
    fitText(
      ctx,
      // Tanggal dan namanya tidak boleh terpisah baris.
      list.map((name) => name.replaceAll(" ", "\u00a0")).join("   "),
      // Seperempat atasnya kosong, supaya tidak menempel ke tanggal 30 dan 31 di baris keenam.
      { x: col * 0.12, y: h - names * 0.75, w: w - col * 0.24, h: names * 0.75 },
      { font: el.font, max: Math.max(headerPx * 0.92, px * 0.8), min: headerPx * 0.5, color: el.accent, valign: "bottom" }
    );
  }
}
