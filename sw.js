const CACHE = "correction-recipe-v20-1-fast-start";
const RUNTIME_CACHE = "photo-runtime-v20";
const RUNTIME_ROOT = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./boot.js",
  "./ai/app.js",
  "./manifest.json",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./studio/styles.css",
  "./studio/presets.js",
  "./studio/diagnose.js",
  "./studio/scene-model.mjs",
  "./studio/scene-worker.mjs",
  "./studio/scene-prototypes.mjs",
  "./studio/engine.js",
  "./studio/app.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) =>
            (k.indexOf("correction-recipe-") === 0 && k !== CACHE) ||
            (k.indexOf("photo-runtime-") === 0 && k !== RUNTIME_CACHE))
          .map((k) => caches.delete(k)),
      ),
    ).then(() => self.clients.claim()),
  );
});

function networkFirst(req) {
  return fetch(req).then((res) => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(req, copy));
    }
    return res;
  }).catch(async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    if (req.mode === "navigate") return caches.match("./index.html");
    return Response.error();
  });
}

function isRuntimeAsset(url) {
  if (url.href.indexOf(RUNTIME_ROOT) !== 0) return false;
  const next = url.href.charAt(RUNTIME_ROOT.length);
  return next === "" || next === "/" || next === "?" || next === "#";
}

// Reconstruct the body so a redirected CDN response can be stored. Model
// weights stay in the transformers Cache API; this cache keeps the runtime
// and WASM, which that library fetches directly.
function rememberRuntime(cache, request, response) {
  return response.clone().arrayBuffer().then((buffer) => cache.put(request, new Response(buffer, {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers),
  }))).catch(() => {});
}

function runtimeCacheFirst(event, request) {
  return caches.open(RUNTIME_CACHE).then((cache) => cache.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request).then((response) => {
      if (response && response.ok) event.waitUntil(rememberRuntime(cache, request, response));
      return response;
    });
  }));
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (isRuntimeAsset(url)) {
    event.respondWith(runtimeCacheFirst(event, req));
    return;
  }
  if (url.origin !== self.location.origin) return;
  event.respondWith(networkFirst(req));
});
