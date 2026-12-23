// Extra lifecycle hooks imported into the Workbox-generated /sw.js.
// Workbox handles precaching and navigateFallback ('/index.html') with revision matching.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
