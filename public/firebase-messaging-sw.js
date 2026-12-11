// Minimal service worker so Firebase Web Messaging registration loads valid JS on web.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'Macra Dispatch', body: event.data.text() } };
  }
  const title = payload?.notification?.title || payload?.data?.title || 'Macra Rider Alert';
  const body = payload?.notification?.body || payload?.data?.body || '';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      data: payload?.data || {},
    })
  );
});
