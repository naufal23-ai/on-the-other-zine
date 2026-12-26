import { ImageResponse } from "next/og";
import { KIND_LABELS, formatPrice } from "@/lib/format";
import { Cover, Mat, OG_SIZE, Tag, Wordmark, clip, coverImage, ogFonts } from "@/lib/og";
import { getItem } from "@/lib/server-data";

export const alt = "Sampul karya di On The Other Zine";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await getItem(slug);
  const [fonts, src] = await Promise.all([ogFonts(), item ? coverImage(item) : null]);
  return new ImageResponse(
    (
      <Mat>
        {item ? (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 480 }}>
              <Cover item={item} src={src} width={320} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 720, padding: "80px 70px 60px 10px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                <div style={{ display: "flex", fontFamily: "Londrina Solid", fontSize: item.title.length > 34 ? 72 : 92, lineHeight: 0.95 }}>
                  {clip(item.title, 70)}
                </div>
                <div style={{ display: "flex", fontSize: 32, color: "rgba(255,253,247,0.92)" }}>
                  {`oleh ${item.creatorName}${item.city ? `, ${item.city}` : ""}`}
                </div>
                <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
                  <Tag>{KIND_LABELS[item.kind]}</Tag>
                  <Tag tone="kertas">{item.kind === "archive-zine" ? "Baca gratis" : formatPrice(item.priceIdr)}</Tag>
                </div>
              </div>
              <Wordmark />
            </div>
          </>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, width: "100%" }}>
            <div style={{ display: "flex", fontFamily: "Londrina Solid", fontSize: 96 }}>Karya ini sudah tidak ada di rak.</div>
            <Wordmark />
          </div>
        )}
      </Mat>
    ),
    { ...size, fonts }
  );
}
