import type { NextConfig } from "next";

// The app shows customers' data, so no other site may put its pages in a frame.
const appHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
];

const nextConfig: NextConfig = {
  headers: () => [
    { source: "/login", headers: appHeaders },
    { source: "/signup", headers: appHeaders },
    { source: "/app/:path*", headers: appHeaders },
    { source: "/app-api/:path*", headers: appHeaders },
  ],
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
