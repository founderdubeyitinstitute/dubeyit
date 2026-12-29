import type { MetadataRoute } from "next";
import { BUSINESS } from "@/config/business";
import { getCoursesCMS, getStoreCMS } from "@/lib/site-content-server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = BUSINESS.siteUrl;
  const now = new Date();
  const [{ courses }, { products }] = await Promise.all([getCoursesCMS(), getStoreCMS()]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${base}/institute`, lastModified: now, changeFrequency: "weekly", priority: 0.95 },
    { url: `${base}/store`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/services`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/corporate`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/refer`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/feedback`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/portal`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/terms-and-conditions`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/refund-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/service-delivery-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  ];

  const courseRoutes: MetadataRoute.Sitemap = courses
    .filter((c) => c.isVisible !== false)
    .map((c) => ({
      url: `${base}/institute#${c.slug}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

  const productRoutes: MetadataRoute.Sitemap = products
    .filter((p) => p.isVisible !== false)
    .map((p) => ({
      url: `${base}/store#${p.slug}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.75,
    }));

  return [...staticRoutes, ...courseRoutes, ...productRoutes];
}
