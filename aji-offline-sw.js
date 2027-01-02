/* Only the app shell belongs here. Account data is not cached by this worker. */
const CACHE = 'aji-forms-shell-20261226-reconstructed-7';
const root = new URL(self.registration.scope);
const shell = new URL('index.html', root).href;
const names = ['aji-forms.webmanifest', 'aji-180.png', 'aji-192.png', 'aji-512.png'];
const assets = new Set(names.map(name => new URL(name, root).href));
self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(async cache => {
        await cache.addAll([shell, ...assets].map(url => new Request(url, { cache: 'reload' })));
    }));
});
self.addEventListener('activate', event => event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('aji-forms-shell-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== root.origin) return;
    // A recovery navigation must be fetched online and must never replace the cached shell.
    if (url.searchParams.has('recovery') || url.searchParams.has('code') || url.searchParams.has('error_code')) return;
    if (request.mode === 'navigate' && (url.pathname === root.pathname || url.pathname === new URL(shell).pathname)) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE);
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 3500);
            try {
                const response = await fetch(request, { signal: controller.signal });
                if (response.ok && !response.redirected && response.headers.get('content-type')?.includes('text/html')) {
                    try { await cache.put(shell, response.clone()); } catch { /* Keep the previous copy if storage is full. */ }
                    return response;
                }
                return (await cache.match(shell)) ?? response;
            } catch {
                return (await cache.match(shell)) ?? Response.error();
            } finally { clearTimeout(timeout); }
        })());
    } else if (assets.has(url.href)) {
        event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(url.href)) ?? fetch(request)));
    }
});
