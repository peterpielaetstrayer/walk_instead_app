import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: false,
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
});
