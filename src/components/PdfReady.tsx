export interface ReadyPdf {
  url: string;
  fileName: string;
  hint?: string;
}

/** Pesannya muncul di bawah tombol, yang di dialog cetak sering tepat di tepi layar. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center" });

/** Tautan cadangan: sebagian browser menahan unduhan yang dimulai sendiri. */
export function PdfReady({ pdf }: { pdf: ReadyPdf }) {
  return (
    <p ref={reveal} role="status" className="mt-2 text-sm">
      PDF sudah jadi.{" "}
      <a href={pdf.url} download={pdf.fileName} target="_blank" className="font-semibold underline underline-offset-4">
        Unduh di sini
      </a>{" "}
      kalau tidak terunduh sendiri.{pdf.hint && <> {pdf.hint}</>}
    </p>
  );
}
