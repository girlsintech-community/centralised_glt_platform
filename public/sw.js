const version = "glt-static-v1";
const shell = ["/offline.html", "/glt-192.png", "/glt-512.png"];
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(shell))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("glt-static-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.mode === "navigate")
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
  else if (shell.includes(url.pathname) && !url.search)
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
