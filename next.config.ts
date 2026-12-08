import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const nextConfig: NextConfig = {
  poweredByHeader: false,
  output: "export",
  trailingSlash: true,
  basePath: isGitHubPages ? "/floq" : "",
  assetPrefix: isGitHubPages ? "/floq/" : undefined,
  images: { unoptimized: true },
};

export default nextConfig;
