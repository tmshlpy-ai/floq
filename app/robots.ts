import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/floq/",
      disallow: [
        "/floq/admin/",
        "/floq/student/",
        "/floq/teacher/",
        "/floq/parent/",
        "/floq/reset-password/",
        "/floq/auth/callback/",
      ],
    },
    sitemap: "https://tmshlpy-ai.github.io/floq/sitemap.xml",
  };
}
