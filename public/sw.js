// Self-cleaning Service Worker for development: removes any stale cache from earlier versions
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch {
        // Ignore cache cleanup errors
      }
      try {
        await self.clients.claim();
        await self.registration.unregister();
      } catch {
        // Ignore unregister errors
      }
    })()
  );
});
