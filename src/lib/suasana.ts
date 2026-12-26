/** Suasana toko: siang meja potong, malam kios fotokopi. Mengikuti jam perangkat. */

export type Mood = "siang" | "malam";
export type MoodChoice = "otomatis" | Mood;

export const NIGHT_START = 19;
export const NIGHT_END = 5;
export const MOOD_KEY = "otz-suasana";

export const isMoodChoice = (value: unknown): value is MoodChoice =>
  value === "otomatis" || value === "siang" || value === "malam";

export function moodAt(date: Date): Mood {
  const hour = date.getHours();
  return hour >= NIGHT_START || hour < NIGHT_END ? "malam" : "siang";
}

export const resolveMood = (choice: MoodChoice, date: Date): Mood =>
  choice === "otomatis" ? moodAt(date) : choice;

/** Kapan lampu berganti berikutnya, dalam waktu setempat. */
export function nextChange(date: Date): Date {
  const next = new Date(date);
  const hour = date.getHours();
  next.setHours(hour < NIGHT_END || hour >= NIGHT_START ? NIGHT_END : NIGHT_START, 0, 0, 0);
  if (next <= date) next.setDate(next.getDate() + 1);
  return next;
}

/** Dijalankan sebelum halaman digambar, supaya tidak sempat berkedip terang. */
export const MOOD_SCRIPT = `(function(){var c;try{c=localStorage.getItem("${MOOD_KEY}")}catch(e){}var h=new Date().getHours();document.documentElement.dataset.suasana=c==="siang"||c==="malam"?c:h>=${NIGHT_START}||h<${NIGHT_END}?"malam":"siang"})()`;
