import type { MetadataRoute } from "next";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://tmshlpy-ai.github.io/floq";
  return ["", "/student", "/teacher"].map((path) => ({ url: base + path + "/", lastModified: new Date("2026-12-08"), changeFrequency: "weekly", priority: path === "" ? 1 : 0.8 }));
}
