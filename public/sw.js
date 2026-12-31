// Opens the app without signal. The page itself always comes from the network when there is one,
// so a new deploy shows at once; only hashed files under /assets/ and art are served from the cache.
const CACHE = "rep-quest-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/__/")) return;
  const keep = (key) => (response) => {
    if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy))); }
    return response;
  };
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(keep("/")).catch(async () => (await caches.match("/")) ?? Response.error()));
  } else if (/^\/(assets|icons|fonts)\//.test(url.pathname)) {
    event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then(keep(request))));
  }
});
