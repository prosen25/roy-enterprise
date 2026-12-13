import type { MetadataRoute } from "next";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.AUTH_URL ?? "http://localhost:3000";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", disallow: ["/account", "/admin", "/api", "/search", "/compare"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
