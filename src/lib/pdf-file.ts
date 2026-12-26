/**
 * Isi berkas dari hasil `canvas.toDataURL`; null bila kanvasnya gagal dibaca.
 *
 * Sengaja bukan `canvas.toBlob`: browser menundanya sampai sedang senggang,
 * sekitar satu detik per gambar di perangkat yang sibuk. PDF bertutorial punya
 * belasan gambar, jadi unduhannya baru muncul setelah izin kliknya kedaluwarsa.
 */
export function dataUrlBytes(url: string): Uint8Array | null {
  const text = url.slice(url.indexOf(",") + 1);
  if (!url.startsWith("data:image/") || !text) return null;
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Halaman PDF yang benar-benar jadi zine; sisanya kartu instruksi dan tutorial. */
export function printedRange(sheets: number, withCard: boolean): { first: number; last: number; label: string } {
  const first = withCard ? 3 : 1;
  const last = first + sheets - 1;
  return { first, last, label: first === last ? `halaman ${first}` : `halaman ${first} sampai ${last}` };
}
