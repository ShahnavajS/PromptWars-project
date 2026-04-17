self.addEventListener('push', (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { notification: { title: 'StadiumIQ', body: event.data?.text() } };
  }

  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || data.title || 'StadiumIQ Alert';
  const options = {
    body: notification.body || data.body || 'Live stadium guidance is available.',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    data,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/#fan'));
});
