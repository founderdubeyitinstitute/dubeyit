import type { MetadataRoute } from "next";
import { BUSINESS } from "@/config/business";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/institute", "/store", "/services", "/corporate", "/refer", "/feedback", "/llms.txt", "/llms-full.txt"],
        disallow: ["/api/", "/portal/admin", "/portal/student", "/portal/client", "/portal/employee"],
      },
      // Explicitly welcome AI search / citation crawlers for AIO visibility
      {
        userAgent: ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"],
        allow: ["/", "/institute", "/store", "/services", "/corporate", "/refer", "/feedback", "/llms.txt", "/llms-full.txt"],
      },
    ],
    sitemap: `${BUSINESS.siteUrl}/sitemap.xml`,
  };
}
