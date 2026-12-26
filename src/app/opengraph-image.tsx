import { ImageResponse } from "next/og";
import { Cover, Mat, OG_SIZE, Wordmark, coverImage, ogFonts } from "@/lib/og";
import { SEED_CATALOG } from "@/lib/seed-data";

export const alt = "On The Other Zine: bikin zine di browser, bawa PDF-nya ke fotokopian.";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  // Ilustrasi contoh milik situs sendiri, dipakai sebagai hiasan kartu bagikan.
  const picks = SEED_CATALOG.filter((i) => i.kind !== "merch").slice(0, 3);
  const [fonts, ...srcs] = await Promise.all([ogFonts(), ...picks.map(coverImage)]);
  return new ImageResponse(
    (
      <Mat>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "70px 0 60px 80px", width: 620 }}>
          <div style={{ display: "flex", fontFamily: "Londrina Solid", fontSize: 104, lineHeight: 0.92 }}>
            Satu lembar kertas, jadi zine.
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <div style={{ display: "flex", fontSize: 30, lineHeight: 1.3, color: "rgba(255,253,247,0.92)" }}>
              Bikin di browser, bawa PDF-nya ke fotokopian. Arsipkan atau gelar di lapak.
            </div>
            <Wordmark />
          </div>
        </div>
        <div style={{ display: "flex", position: "relative", flex: 1 }}>
          {picks.map((item, i) => (
            <div key={item.id} style={{ display: "flex", position: "absolute", left: 40 + i * 120, top: 70 + (i % 2) * 40 }}>
              <Cover item={item} src={srcs[i]} width={250} turn={[-7, 3, -2][i]} />
            </div>
          ))}
        </div>
      </Mat>
    ),
    { ...size, fonts }
  );
}
