import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

const SITE_URL = "https://menosidak-kesbangpolmimika.id";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/register`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/login`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  try {
    const verifiedOrmas = await prisma.ormas.findMany({
      where: {
        OR: [
          { statusSkt: "Aktif" },
          { statusSkt: "Resmi" },
          { nomorSkt: { not: null } },
        ],
      },
      select: { id: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 500,
    });

    const ormasRoutes: MetadataRoute.Sitemap = verifiedOrmas.map((item) => ({
      url: `${SITE_URL}/verifikasi/${encodeURIComponent(item.id)}`,
      lastModified: item.updatedAt,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    return [...staticRoutes, ...ormasRoutes];
  } catch {
    return staticRoutes;
  }
}
