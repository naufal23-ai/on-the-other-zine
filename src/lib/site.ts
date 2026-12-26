/** Alamat situs untuk sitemap, robots, dan tautan yang dibagikan. Isi NEXT_PUBLIC_SITE_URL saat rilis. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "http://localhost:3000"
).replace(/\/+$/, "");

export const SITE_NAME = "On The Other Zine";

/** Alamat pengelola di halaman privasi dan aturan. Isi NEXT_PUBLIC_CONTACT_EMAIL sebelum rilis. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
