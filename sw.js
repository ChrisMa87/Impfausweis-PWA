const CACHE_NAME = 'impfausweis-v2';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './css/styles.css',
    './css/fonts.css',
    './js/core.js',
    './js/app.js',
    './manifest.json',
    './fonts/font_0.woff2',
    './fonts/font_1.woff2',
    './fonts/font_10.woff2',
    './fonts/font_11.woff2',
    './fonts/font_12.woff2',
    './fonts/font_13.woff2',
    './fonts/font_14.woff2',
    './fonts/font_15.woff2',
    './fonts/font_16.woff2',
    './fonts/font_17.woff2',
    './fonts/font_18.woff2',
    './fonts/font_2.woff2',
    './fonts/font_3.woff2',
    './fonts/font_4.woff2',
    './fonts/font_5.woff2',
    './fonts/font_6.woff2',
    './fonts/font_7.woff2',
    './fonts/font_8.woff2',
    './fonts/font_9.woff2'
];

// Install Event - Cache Assets
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Opened cache');
                return cache.addAll(ASSETS_TO_CACHE);
            })
    );
    self.skipWaiting();
});

// Activate Event - Clean up old caches
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.filter(name => name !== CACHE_NAME)
                    .map(name => caches.delete(name))
            );
        })
    );
    self.clients.claim();
});

// Fetch Event - Serve from cache, fallback to network
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Cache hit
                if (response) {
                    return response;
                }

                // Fetch from network
                return fetch(event.request).then(
                    response => {
                        // Check if valid response
                        if (!response || response.status !== 200 || response.type !== 'basic') {
                            return response;
                        }

                        // Clone the response
                        var responseToCache = response.clone();

                        caches.open(CACHE_NAME)
                            .then(cache => {
                                // Nur cachen wenn nicht von chrome-extension oder anderen non-http protocol
                                if (event.request.url.startsWith('http')) {
                                    cache.put(event.request, responseToCache);
                                }
                            });

                        return response;
                    }
                );
            })
    );
});
