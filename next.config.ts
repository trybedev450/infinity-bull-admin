import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Every admin page depends on the signed-in session and live data, so pages render
    // per request behind the layout's <Suspense>. Only validate segments that opt in
    // with `export const instant = true`.
    instantInsights: { validationLevel: "manual-warning" },
    serverActions: { bodySizeLimit: "5mb" }, // profile photo uploads
  },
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
