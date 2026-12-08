import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://tmshlpy-ai.github.io/floq/",
      lastModified: new Date("2026-12-08"),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
