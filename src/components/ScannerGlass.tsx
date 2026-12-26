import type { CatalogItemKind } from "@/types/zine";

/** Garis bentuk barang yang ditunggu di atas kaca, sesuai jenis titipannya. */
const OUTLINES: Record<CatalogItemKind, React.ReactNode> = {
  "archive-zine": <path d="M60 22C46 12 26 10 8 14v72c18-4 38-2 52 8 14-10 34-12 52-8V14c-18-4-38-2-52 8zM60 22v72M20 30c10-1 20 0 28 4M20 44c10-1 20 0 28 4M72 34c8-4 18-5 28-4M72 48c8-4 18-5 28-4" />,
  "shop-zine-print": <path d="M34 10h52v80H34zM40 10v80M50 26h26M50 36h18M34 24h-3M34 76h-3M90 14v80H40" />,
  "shop-zine-pdf": <path d="M30 6h42l18 18v70H30zM72 6v18h18M42 42h36M42 54h36M42 66h22" />,
  poster: <path d="M18 8h84v84H18zM18 70l24-26 18 18 14-12 28 26M78 28a7 7 0 1 0 .1 0" />,
  "preloved-book": <path d="M32 10h54v74H38a6 6 0 0 0-6 6zM32 10v80a6 6 0 0 0 6 6h48V84M44 10v74M54 28h22M54 38h14" />,
  merch: <path d="M28 36h64l6 58H22zM44 48V24a16 16 0 0 1 32 0v24" />,
};

/** Kaca mesin fotokopi di halaman Titip karya; hanya tampil di suasana malam. */
export function ScannerGlass({
  kind,
  pages,
  busy,
  onPick,
}: {
  kind: CatalogItemKind;
  pages: Array<{ id: string; imageUrl: string }>;
  busy: boolean;
  onPick: () => void;
}) {
  const fresh = pages.length > 0 || undefined;
  // Kunci baru membuat lampunya menyapu lagi tiap kali isi kaca berganti.
  const load = pages.slice(0, 3).map((p) => p.id).join() + pages.length;
  return (
    <div aria-hidden="true" className="hanya-malam max-w-none">
      <div className="mistar">
        {["A3", "A4", "A5", "A5", "A4", "A3"].map((size, i) => (
          <span key={i}>{size}</span>
        ))}
      </div>
      <div className="kaca" onClick={() => !busy && onPick()}>
        <div key={load || kind} className="di-kaca" data-baru={fresh}>
          {pages.length > 0
            ? // eslint-disable-next-line @next/next/no-img-element
              pages.slice(0, 3).map((p) => <img key={p.id} src={p.imageUrl} alt="" />)
            : <svg viewBox="0 0 120 100">{OUTLINES[kind]}</svg>}
        </div>
        <span key={`lampu-${load}`} className="lampu-sapu" data-baru={fresh} data-sibuk={busy || undefined} />
      </div>
    </div>
  );
}
