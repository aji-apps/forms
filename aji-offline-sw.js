/* AJi Forms rollback worker.
   Served at the same URL as the offline app-shell worker (./aji-offline-sw.js) so that every
   browser still controlled by the offline worker picks this file up on its next navigation.
   It retires the registration first: from then on nothing serves the cached app shell and every
   load comes from the network. The app-shell cache is dropped a few seconds later, so a slow
   first load can still fall back to the cached page instead of failing. It never touches
   localStorage or IndexedDB: device copies and pending offline edits stay exactly as they are. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
    try { await self.registration.unregister(); } catch { /* already unregistered */ }
    await new Promise(done => setTimeout(done, 8000));
    try {
        for (const key of await caches.keys()) if (key.startsWith('aji-forms-shell-')) await caches.delete(key);
    } catch { /* nothing cached */ }
})()));
