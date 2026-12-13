import type { MetadataRoute } from "next";

const SITE_URL = "https://menosidak-kesbangpolmimika.id";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register", "/verifikasi/"],
        disallow: ["/dashboard/", "/dashboard-ormas/", "/api/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
