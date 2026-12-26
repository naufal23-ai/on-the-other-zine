import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Studio berisi draf di perangkat pengguna; akun dan moderasi bukan untuk mesin pencari.
      disallow: ["/maker/", "/akun", "/moderasi"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
