import { ImageResponse } from "next/og";
import { Cover, Mat, OG_SIZE, Tag, Wordmark, clip, coverImage, ogFonts } from "@/lib/og";
import { getCreator } from "@/lib/server-data";

export const alt = "Profil kreator di On The Other Zine";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const found = await getCreator(handle);
  const picks = found?.items.slice(0, 3) ?? [];
  const [fonts, ...srcs] = await Promise.all([ogFonts(), ...picks.map(coverImage)]);
  const creator = found?.creator;
  const about = creator ? [creator.city, creator.specialty].filter(Boolean).join(", ") : "";
  return new ImageResponse(
    (
      <Mat>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "80px 0 60px 80px", width: picks.length ? 640 : 1100 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", fontFamily: "Londrina Solid", fontSize: 100, lineHeight: 0.92 }}>
              {creator ? clip(creator.displayName, 48) : "Kreator tidak ditemukan."}
            </div>
            {about && <div style={{ display: "flex", fontSize: 34, color: "rgba(255,253,247,0.92)" }}>{clip(about, 60)}</div>}
            {found && found.items.length > 0 && (
              <div style={{ display: "flex", marginTop: 8 }}>
                <Tag>{`${found.items.length} karya di rak dan lapak`}</Tag>
              </div>
            )}
          </div>
          <Wordmark />
        </div>
        {picks.length > 0 && (
          <div style={{ display: "flex", position: "relative", flex: 1 }}>
            {picks.map((item, i) => (
              <div key={item.id} style={{ display: "flex", position: "absolute", left: 20 + i * 110, top: 80 + (i % 2) * 36 }}>
                <Cover item={item} src={srcs[i]} width={240} turn={[-6, 4, -2][i]} />
              </div>
            ))}
          </div>
        )}
      </Mat>
    ),
    { ...size, fonts }
  );
}
