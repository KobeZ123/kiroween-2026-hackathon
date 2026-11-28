import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // undici is used by the RSS proxy for pinned-IP connections; keep it out of the bundle
  serverExternalPackages: ["undici"],
  cacheComponents: true,
  partialPrefetching: true,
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
