import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const basePath = isGitHubPages ? (process.env.NEXT_BASE_PATH || "/floq/smart-test") : "";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Vercel serves the app as a native Next.js deployment.
  // Static export is reserved for the separate GitHub Pages build.
  ...(isGitHubPages ? { output: "export" as const } : {}),
  trailingSlash: true,
  basePath,
  assetPrefix: basePath ? `${basePath}/` : undefined,
  images: { unoptimized: true },
};

export default nextConfig;
