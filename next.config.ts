import type { NextConfig } from "next";

/** Sent with every page and file. */
const SECURITY_HEADERS = [
  // No other site may show Buddy inside a frame (tricking people into tapping its buttons).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites never see which page (or invite code) someone came from.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // This folder is the project root (stops Next looking at a stray lock file higher up).
    root: __dirname,
    // Parts of the Supabase library the browser doesn't need at the start (about a third of it).
    resolveAlias: {
      "@supabase/realtime-js": { browser: "./lib/data/supabase/light/realtime.ts" },
      "@supabase/storage-js": { browser: "./lib/data/supabase/light/storage.ts" },
      "@supabase/functions-js": { browser: "./lib/data/supabase/light/functions.ts" },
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
