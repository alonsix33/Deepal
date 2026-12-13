// Sube la versión al cambiar este archivo o los recursos precargados:
// al activarse, borra las cachés de versiones anteriores.
const CACHE_NAME = "electra-v4";
const OFFLINE_URL = "/offline.html";

const PRECACHE_ASSETS = [
  "/offline.html",
  "/manifest.json",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/apple-touch-icon.png",
];

// Pantallas de la app: se guardan al instalar para que abran sin señal aunque nunca se hayan visitado.
const APP_ROUTES = [
  "/", "/charges", "/maintenance", "/analytics", "/settings", "/vehicle",
  "/charges/new", "/fuel/new", "/maintenance/new",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(PRECACHE_ASSETS);
      // Una a una: si alguna falla, las demás igual quedan guardadas.
      await Promise.all(
        APP_ROUTES.map((url) =>
          fetch(url, { credentials: "same-origin" })
            .then(async (r) => {
              if (!r.ok) return;
              await cache.put(url, r.clone());
              // También el código y los estilos que esa pantalla necesita para funcionar.
              const assets = [...new Set((await r.text()).match(/\/_next\/static\/[^"'\\ )]+\.(?:js|css)/g) || [])];
              await Promise.all(assets.map((a) => cache.add(a).catch(() => undefined)));
            })
            .catch(() => undefined)
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

// Solo se guardan respuestas correctas: antes un 404 o 500 quedaba en caché para siempre.
async function store(request, response) {
  if (response && response.ok && response.type === "basic") {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  // API: siempre a la red. La copia sin conexión la lleva la app en el dispositivo.
  if (url.pathname.startsWith("/api/")) return;

  // Archivos con nombre único por compilación: caché primero.
  if (url.pathname.startsWith("/_next/static/") || request.destination === "font" || request.destination === "image") {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((r) => store(request, r)))
    );
    return;
  }

  // Páginas: red primero; sin red, la última copia y si no hay, la pantalla sin conexión.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((r) => store(request, r))
        .catch(
          async () =>
            (await caches.match(request)) ||
            // La misma pantalla sin parámetros (p. ej. "/?source=pwa" → "/")
            (await caches.match(url.pathname)) ||
            (await caches.match(OFFLINE_URL)) ||
            new Response("Sin conexión", { status: 503 })
        )
    );
    return;
  }

  event.respondWith(fetch(request).catch(() => caches.match(request)));
});

// Notificaciones: sin estos dos manejadores el servidor enviaba el aviso y nunca se mostraba.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Electra", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: data.data || {},
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = all.find((c) => new URL(c.url).origin === location.origin);
      if (open) {
        await open.focus();
        if ("navigate" in open) await open.navigate(target);
      } else {
        await self.clients.openWindow(target);
      }
    })()
  );
});
