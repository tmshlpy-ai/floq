import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://tmshlpy-ai.github.io/floq";
  const lastModified = new Date("2026-12-09");
  return [
    { url: base + "/", lastModified, changeFrequency: "weekly", priority: 1 },
    { url: base + "/student/register/", lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: base + "/student/past-exams/", lastModified, changeFrequency: "weekly", priority: 0.85 },
    { url: base + "/resources/", lastModified, changeFrequency: "weekly", priority: 0.75 },
    { url: base + "/schools/", lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: base + "/ai/", lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: base + "/verify/", lastModified, changeFrequency: "monthly", priority: 0.5 },
  ];
}
