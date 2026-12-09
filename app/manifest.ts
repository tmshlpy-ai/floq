import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const basePath = process.env.GITHUB_PAGES === "true" ? (process.env.NEXT_BASE_PATH || "/floq/smart-test") : "";
  return {
    id: `${basePath}/`,
    name: "SMART TEST | اختبر بذكاء",
    short_name: "SMART TEST",
    description: "منصة اختبر بذكاء التعليمية العربية",
    lang: "ar",
    dir: "rtl",
    start_url: `${basePath}/`,
    scope: `${basePath}/`,
    display: "standalone",
    background_color: "#F5F6F8",
    theme_color: "#172B4D",
    icons: [
      { src: `${basePath}/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${basePath}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${basePath}/icon.svg`, sizes: "any", type: "image/svg+xml", purpose: "any" }
    ]
  };
}
