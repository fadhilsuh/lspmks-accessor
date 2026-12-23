import type { NextConfig } from "next";

// The browser calls same-origin /api/*; this rewrite forwards it to the API so the session
// cookie stays first-party. Rewrites are baked in at build, so API_ORIGIN is a build-time
// value (a production build fails without it). In production, prefer routing /api at the platform
// (README, Deploy).
//
// cacheComponents/partialPrefetching are off: pages render client-side behind the shell's
// `me` gate, so the dev server's instant-navigation check reported every /app route as a
// dropped segment. Turn them on together with server-rendered data, if that ever comes.
const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    const value = process.env.API_ORIGIN;
    if (!value && process.env.NODE_ENV === "production") {
      // A missing origin would bake a 127.0.0.1 rewrite into the build without a warning.
      throw new Error(
        "API_ORIGIN is required for a production build: the /api rewrite is baked in.",
      );
    }
    // .origin drops a trailing slash or path; a value without a scheme gives "null".
    const origin = new URL(value || "http://127.0.0.1:8000").origin;
    if (origin === "null")
      throw new Error(`API_ORIGIN needs a scheme, e.g. http://api:8000 (got "${value}")`);
    return [{ source: "/api/:path*", destination: `${origin}/api/:path*` }];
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
