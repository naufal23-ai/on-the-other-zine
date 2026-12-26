import { context2d, createCanvas } from "@/lib/render/images";

export interface ImportedPage {
  imageUrl: string;
  aspect: number;
}

const MAX_PDF_PAGES = 80;
const MAX_FILE_MB = 60;

function canvasToUrl(canvas: HTMLCanvasElement, type: string, quality: number): string {
  const url = canvas.toDataURL(type, quality);
  if (url === "data:,") throw new Error("Gambarnya terlalu besar untuk perangkat ini.");
  return url;
}

function checkSize(file: File) {
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    throw new Error(`${file.name} lebih dari ${MAX_FILE_MB} MB. Kecilkan dulu, lalu coba lagi.`);
  }
}

/** Foto diperkecil seperlunya supaya ringan disimpan tapi masih tajam dicetak. */
export async function importImage(file: File, maxSide = 2400): Promise<ImportedPage> {
  checkSize(file);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`${file.name} tidak bisa dibuka. Pakai JPG, PNG, atau WebP.`);
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = createCanvas(bitmap.width * scale, bitmap.height * scale);
  const ctx = context2d(canvas);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // PNG dan WebP bisa punya latar bening, jadi dipertahankan.
  const keepAlpha = file.type === "image/png" || file.type === "image/webp";
  const url = keepAlpha
    ? canvasToUrl(canvas, "image/webp", 0.92)
    : canvasToUrl(canvas, "image/jpeg", 0.9);
  return { imageUrl: url, aspect: canvas.width / canvas.height };
}

export async function importPdf(
  file: File,
  onProgress?: (done: number, total: number) => void
): Promise<ImportedPage[]> {
  checkSize(file);
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  let doc: Awaited<typeof task.promise>;
  try {
    doc = await task.promise;
  } catch (error) {
    const locked = error instanceof Error && error.name === "PasswordException";
    throw new Error(
      locked
        ? "PDF ini dikunci kata sandi. Simpan ulang tanpa kata sandi, lalu unggah lagi."
        : "PDF ini tidak bisa dibuka. Coba ekspor ulang dari aplikasi asalnya."
    );
  }
  try {
    if (doc.numPages > MAX_PDF_PAGES) {
      throw new Error(`PDF ini ${doc.numPages} halaman. Batasnya ${MAX_PDF_PAGES} halaman.`);
    }
    const pages: ImportedPage[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1200 / base.width });
      const canvas = createCanvas(viewport.width, viewport.height);
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;
      pages.push({
        imageUrl: canvasToUrl(canvas, "image/jpeg", 0.86),
        aspect: canvas.width / canvas.height,
      });
      page.cleanup();
      canvas.width = canvas.height = 0;
      onProgress?.(i, doc.numPages);
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
