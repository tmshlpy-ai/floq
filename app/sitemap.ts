import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.GITHUB_PAGES === "true" ? "https://tmshlpy-ai.github.io/floq/smart-test/" : "https://smart-test-unified.vercel.app")).replace(/\/$/, "");
  const lastModified = new Date("2026-12-09");
  return [
    { url: base + "/", lastModified, changeFrequency: "weekly", priority: 1 },
    { url: base + "/resources/", lastModified, changeFrequency: "weekly", priority: 0.85 },
    { url: base + "/schools/", lastModified, changeFrequency: "weekly", priority: 0.85 },
    { url: base + "/ai/", lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: base + "/support/", lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: base + "/verify/", lastModified, changeFrequency: "monthly", priority: 0.5 },
  ];
}
