import { clientsClaim } from "workbox-core";
import { PrecacheController, PrecacheRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";

// Only include statically rendered pages whose content and query parameters
// are read on the device. Never cache a visit, walk ID, note or history detail.
const screens = new Set([
  "/", "/walk", "/check-in", "/choice", "/reflection", "/settings", "/history", "/offline",
]);
const flight = (path) => path + "?_rsc";
const assets = self.__WB_MANIFEST.filter(({ url }) => url !== "/sw.js");
// dynamicStartUrl: false gives the home shell the current Next build ID.
const revision = assets.find(({ url }) => url === "/").revision;
const shells = [...screens].flatMap((path) => [
  { url: path, revision },
  { url: flight(path), revision },
]);

// A hard reload needs HTML. A client-side transition needs a separate React
// Server Component payload. Fetch both before claiming the first open tab.
const precache = new PrecacheController({
  plugins: [{
    requestWillFetch: async ({ request }) => {
      if (new URL(request.url).searchParams.has("_rsc")) {
        request.headers.set("RSC", "1");
      }
      return request;
    },
    fetchDidSucceed: async ({ request, response }) => {
      if (request.headers.has("RSC") && !response.headers.get("Content-Type")?.startsWith("text/x-component")) {
        throw new Error("Expected a Next navigation payload during installation");
      }
      return response;
    },
  }],
});

precache.precache([...assets, ...shells]);
// Let existing tabs finish before activating an updated build.
clientsClaim();

registerRoute(
  ({ sameOrigin, url, request }) =>
    sameOrigin && screens.has(url.pathname) &&
    (request.mode === "navigate" || request.headers.has("RSC")),
  async ({ url, request }) => {
    // Segment prefetches are distinct from full navigation responses. Report a
    // miss so Next can request the complete, precached screen on navigation.
    if (request.headers.has("Next-Router-Prefetch") || request.headers.has("Next-Router-Segment-Prefetch")) {
      return new Response(null, { status: 204 });
    }
    const path = request.headers.has("RSC") ? flight(url.pathname) : url.pathname;
    return (await precache.matchPrecache(path)) ?? fetch(request);
  },
);
registerRoute(new PrecacheRoute(precache, { ignoreURLParametersMatching: [/^dpl$/] }));
registerRoute(
  ({ sameOrigin, request }) => sameOrigin && request.mode === "navigate",
  ({ request }) => fetch(request).catch(() => precache.matchPrecache("/offline")),
);
