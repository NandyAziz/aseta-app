import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export is consumed by Capacitor (webDir: "out").
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  // Next 16 static export cannot be combined with cacheComponents/PPR.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
