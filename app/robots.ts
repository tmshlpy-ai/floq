import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const onPages = process.env.GITHUB_PAGES === "true";
  const basePath = onPages ? "/floq" : "";
  const siteUrl = onPages
    ? "https://tmshlpy-ai.github.io/floq"
    : (process.env.NEXT_PUBLIC_SITE_URL || "https://smart-test-unified.vercel.app").replace(/\\/$/, "");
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
      ],
    },
    sitemap: siteUrl + "/sitemap.xml",
  };
}
