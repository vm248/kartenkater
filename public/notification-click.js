// Loaded by the generated service worker: tapping "Du bist dran!" brings the app to the front.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(list => (list.length ? list[0].focus() : self.clients.openWindow('/'))),
  );
});
