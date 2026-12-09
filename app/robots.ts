import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const onPages = process.env.GITHUB_PAGES === "true";
  const basePath = onPages ? (process.env.NEXT_BASE_PATH || "/floq/smart-test") : "";
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || (onPages ? "https://tmshlpy-ai.github.io/floq/smart-test/" : "https://smart-test-unified.vercel.app/")).replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: `${basePath}/`,
      disallow: [
        `${basePath}/admin/`,
        `${basePath}/student/`,
        `${basePath}/teacher/`,
        `${basePath}/parent/`,
        `${basePath}/reset-password/`,
        `${basePath}/auth/callback/`,
      ],
    },
    sitemap: siteUrl + "/sitemap.xml",
  };
}
