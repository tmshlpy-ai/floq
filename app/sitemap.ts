import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://tmshlpy-ai.github.io/floq";
  return ["", "/student", "/teacher"].map((path) => ({ url: base + path + "/", lastModified: new Date(), changeFrequency: "weekly", priority: path === "" ? 1 : 0.8 }));
}
