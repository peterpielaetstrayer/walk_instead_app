import { clientsClaim } from "workbox-core";
import { PrecacheController, PrecacheRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";

// Only include statically rendered pages whose content and query parameters
// are read on the device. Never cache a visit, walk ID, note or history detail.
const screens = new Set([
  "/", "/walk", "/check-in", "/choice", "/reflection", "/settings", "/history", "/session", "/offline",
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

// Do not reload a tab or replace the worker under another open copy.
// A newly loaded app already displaying this build can safely take control.
self.addEventListener("message", event => {
  const client = event.source;
  if (!client || client.type !== "window" || !revision || event.data?.revision !== revision) return;
  if (event.data.type === "walk-check") {
    client.postMessage({ type: "walk-ready", revision });
  }
  if (event.data.type === "walk-activate") {
    event.waitUntil((async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (windows.length === 1 && windows[0].id === client.id) await self.skipWaiting();
    })());
  }
});

// July's runtime routes cached session URLs, plus expiry timestamps for
// those same URLs. Limit cleanup to this origin and the old session routes.
// Never clear site storage, saved walks, other pages or unrelated caches.
const legacyCaches = ["pages", "pages-rsc", "pages-rsc-prefetch"];
function oldSession(value) {
  try {
    const url = new URL(value);
    return url.origin === self.location.origin && (
      /^\/history\/[^/]+\/?$/.test(url.pathname) ||
      (/^\/(history|walk|check-in|choice|reflection|session)\/?$/.test(url.pathname) && url.searchParams.has("id"))
    );
  } catch {
    return false;
  }
}

async function cleanLegacyCache(name) {
  if (!(await caches.has(name))) return;
  const cache = await caches.open(name);
  for (const req of await cache.keys()) {
    if (oldSession(req.url)) await cache.delete(req, { ignoreVary: true });
  }
}

function cleanLegacyTimestamps() {
  return new Promise(resolve => {
    const request = indexedDB.open("workbox-expiration");
    // Do not create a database for fresh installs.
    request.onupgradeneeded = () => request.transaction.abort();
    request.onerror = request.onblocked = () => resolve();
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("cache-entries")) {
        db.close();
        resolve();
        return;
      }
      const tx = db.transaction("cache-entries", "readwrite");
      tx.onabort = tx.oncomplete = () => { db.close(); resolve(); };
      const rows = tx.objectStore("cache-entries").openCursor();
      rows.onsuccess = () => {
        const row = rows.result;
        if (!row) return;
        if (legacyCaches.includes(row.value?.cacheName) && oldSession(row.value.url)) row.delete();
        row.continue();
      };
    };
  });
}

self.addEventListener("activate", event => {
  event.waitUntil(Promise.allSettled([...legacyCaches.map(cleanLegacyCache), cleanLegacyTimestamps()]));
});
