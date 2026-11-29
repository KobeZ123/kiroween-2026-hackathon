import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // undici is used by the RSS proxy for pinned-IP connections; keep it out of the bundle
  serverExternalPackages: ["undici"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Browser-only: give @xenova/transformers empty Node built-ins so its
    // environment check works (see lib/shims/empty-module.js). Server code
    // such as the RSS proxy still gets the real modules.
    resolveAlias: {
      fs: { browser: "./lib/shims/empty-module.js" },
      path: { browser: "./lib/shims/empty-module.js" },
      url: { browser: "./lib/shims/empty-module.js" },
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
