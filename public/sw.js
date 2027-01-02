/* L'ancien site installait un service worker à cette adresse. Celui-ci efface ses caches et se retire. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('mh-')).map((k) => caches.delete(k)))).then(() => self.registration.unregister())))
