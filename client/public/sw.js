// Mutirão — service worker leve, sem dependências.
// A API (/api) nunca é guardada em cache. O restante (shell do app)
// é cacheado para abrir offline depois da primeira visita.
const CACHE = "mutirao-v1";
const SHELL = ["/", "/index.html", "/favicon.svg", "/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // API sempre vai à rede; se falhar, devolve o erro normal.
  if (url.pathname.startsWith("/api")) return;
  // Navegação: rede primeiro, cache como reserva (offline).
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match("/index.html")),
    );
    return;
  }
  // Arquivos do app: cache primeiro, rede como reserva.
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ??
        fetch(request).then((res) => {
          if (res.ok && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => undefined);
          }
          return res;
        }),
    ),
  );
});
