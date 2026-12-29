import type { NextConfig } from "next";

// The hosted app's server. Unset on the public site, where /app does not exist.
const appApiUrl = process.env.SWAPDOWN_APP_API_URL;

const nextConfig: NextConfig = {
  // The browser only talks to this site, so the login cookie needs no cross-site rules.
  rewrites() {
    return appApiUrl ? [{ source: "/app-api/:path*", destination: `${appApiUrl}/app-api/:path*` }] : [];
  },
  // Bottom left is where the app has its sign-out button.
  devIndicators: { position: "bottom-right" },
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
