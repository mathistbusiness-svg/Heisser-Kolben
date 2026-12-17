/* Replaced with the complete public build by vite.config.ts; never contains club data. */
const BUILD_VERSION = "2028a7cfaa6421b5dba498a6";
const PRECACHE_URLS = ["assets/EventDetail-DyamyXJX.js","assets/Events-C1VohhiK.js","assets/MemberDetail-DK1jdYF-.js","assets/MemberRemoval-BMJOFsvy.js","assets/Members-BGo9O_fq.js","assets/Settings-D2cIRSvw.js","assets/Statistics-FyXrOMSk.js","assets/apple-touch-icon.png","assets/club-logo.webp","assets/download-Cq1MQbW0.js","assets/fonts/barlow-condensed-500-latin-ext.woff2","assets/fonts/barlow-condensed-500-latin.woff2","assets/fonts/barlow-condensed-600-latin-ext.woff2","assets/fonts/barlow-condensed-600-latin.woff2","assets/fonts/barlow-condensed-700-latin-ext.woff2","assets/fonts/barlow-condensed-700-latin.woff2","assets/fonts/barlow-condensed-800-latin-ext.woff2","assets/fonts/barlow-condensed-800-latin.woff2","assets/fonts/manrope-400-800-latin-ext.woff2","assets/fonts/manrope-400-800-latin.woff2","assets/icon-192.png","assets/icon-512.png","assets/index-DbAqEJqA.js","assets/index-DjQeYa07.css","assets/info-BBiz4uIS.js","assets/pencil-dYZJ95bH.js","assets/trash-2-D43XCv4q.js","index.html","manifest.webmanifest","offline-fonts.css"];
const SCOPE = new URL(self.registration.scope);
// CacheStorage is shared by every app on an origin, including other Pages projects.
const CACHE_PREFIX = `heisser-kolben-static-${encodeURIComponent(SCOPE.href)}:`;
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_VERSION}`;
const READY_URL = new URL("__heisser_offline_ready__", SCOPE).href;
const SHELL_URL = new URL("index.html", SCOPE).href;
const STATIC_URLS = PRECACHE_URLS.map(url => new URL(url, SCOPE).href);
const STATIC_FILES = new Set(STATIC_URLS);

async function packageStatus() {
  if (!(await caches.has(CACHE_NAME))) return false;
  const cache = await caches.open(CACHE_NAME);
  const marker = await cache.match(READY_URL);
  if (!marker || (await marker.text()) !== BUILD_VERSION) return false;
  // Verify every file, not merely an install flag or the pages already visited.
  const entries = await Promise.all(STATIC_URLS.map(url => cache.match(url)));
  return entries.every(Boolean);
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // addAll is atomic: an HTTP/network failure rejects the whole package.
    // Never remove an existing working version during installation.
    await cache.addAll(STATIC_URLS.map(url => new Request(url, { cache: "reload" })));
    await cache.put(READY_URL, new Response(BUILD_VERSION));
    // No skipWaiting: an update must not evict chunks used by an open old app.
    // First installation activates immediately; updates activate after old tabs close.
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    if (!(await packageStatus())) throw new Error("Offline package is incomplete");
    await Promise.all((await caches.keys())
      .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type !== "HEISSER_OFFLINE_STATUS" || !event.ports?.[0]) return;
  event.waitUntil((async () => {
    let ready = false;
    try { ready = await packageStatus(); } catch { /* Cache access can be denied. */ }
    event.ports[0].postMessage({
      type: "HEISSER_OFFLINE_STATUS",
      ready,
      version: BUILD_VERSION,
      totalAssets: STATIC_URLS.length,
    });
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  // Do not cache, proxy or fall back for APIs, other origins/scopes, or writes.
  if (request.method !== "GET" || url.origin !== SCOPE.origin ||
      !url.pathname.startsWith(SCOPE.pathname)) return;
  const relativePath = url.pathname.slice(SCOPE.pathname.length);
  if (relativePath === "api" || relativePath.startsWith("api/")) return;

  // Match the build URL, independent of harmless URL query strings.
  url.search = "";
  url.hash = "";
  if (STATIC_FILES.has(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(url.href)) || fetch(request);
    })());
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      // The installed shell and chunks are always the same build, online or offline.
      const shell = await cache.match(SHELL_URL);
      if (shell) return shell;
      return fetch(request);
    })());
  }
  // Arbitrary same-origin requests are deliberately left to the browser.
});
