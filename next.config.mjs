import { randomUUID } from "node:crypto";
import withPWAInit from "@ducanh2912/next-pwa";

// A tab may request activation only for the exact build it is already running.
const offlineRevision = randomUUID();

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: false,
  // Keep unused starter artwork and build inputs off installed devices.
  publicExcludes: [
    "!noprecache/**/*", "!file.svg", "!globe.svg", "!next.svg", "!vercel.svg", "!window.svg",
  ],
  // Only static, build-versioned app shells. Never cache a visited URL or
  // force a reload on reconnection while someone is writing.
  dynamicStartUrl: false,
  reloadOnOnline: false,
  workboxOptions: {
    swSrc: "public/noprecache/walk-worker.js",
  },
});

export default withPWA({
  reactStrictMode: true,
  generateBuildId: async () => offlineRevision,
  env: { NEXT_PUBLIC_WALK_REVISION: offlineRevision },
  poweredByHeader: false,
  async headers() {
    // Next's static shells require inline bootstrapping. Keep the production
    // app first-party only, including data connections from the offline worker.
    const production = process.env.NODE_ENV === "production";
    const policy = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline'",
      "connect-src 'self'",
      "worker-src 'self'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-src 'none'",
      "frame-ancestors 'none'",
    ].join("; ");
    return [{
      source: "/(.*)",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ...(production ? [{ key: "Content-Security-Policy", value: policy }] : []),
      ],
    }];
  },
});
