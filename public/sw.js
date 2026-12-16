/**
 * Tiện ích PDF 0đ (based on BentoPDF) Service Worker
 * Air-gapped same-origin offline caching for WASM files and static assets.
 * Version: 1.6.0
 */

const CACHE_VERSION = 'thayquansi-pdf-v6';
const CACHE_NAME = `${CACHE_VERSION}-static`;

const getBasePath = () => {
  const scope = self.registration?.scope || self.location.href;
  const url = new URL(scope);
  return url.pathname.replace(/\/$/, '') || '';
};

const PRECACHE_ASSETS = [];

const buildCriticalAssets = () => {
  const basePath = getBasePath();
  return PRECACHE_ASSETS.map(
    (asset) => `${basePath}/${asset.replace(/^\/+/, '')}`
  );
};

self.addEventListener('install', (event) => {
  const CRITICAL_ASSETS = buildCriticalAssets();

  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cacheInBatches(cache, CRITICAL_ASSETS, 5))
      .then(() => self.skipWaiting())
      .catch((error) => {
        console.error('[ServiceWorker] Cache installation failed:', error);
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (
              (cacheName.startsWith('thayquansi-pdf-') ||
                cacheName.startsWith('bentopdf-')) &&
              cacheName !== CACHE_NAME
            ) {
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const isLocal = url.origin === location.origin;

  if (!isLocal) {
    return;
  }

  if (
    url.searchParams.has('t') ||
    url.searchParams.has('import') ||
    url.searchParams.has('direct')
  ) {
    return;
  }

  if (
    url.pathname.includes('/@vite') ||
    url.pathname.includes('/@id') ||
    url.pathname.includes('/@fs')
  ) {
    return;
  }

  if (url.pathname.includes('/locales/')) {
    event.respondWith(networkFirstStrategy(event.request));
  } else if (shouldCache(url.pathname)) {
    event.respondWith(cacheFirstStrategy(event.request));
  } else if (
    (event.request.mode === 'navigate' &&
      url.pathname !== '/LICENSE.txt' &&
      url.pathname !== '/wasm/pymupdf/LICENSE.txt' &&
      url.pathname !== '/CHANGES_THAYQUANSI.md' &&
      url.pathname !== '/robots.txt' &&
      url.pathname !== '/sitemap.xml') ||
    url.pathname.endsWith('.html') ||
    url.pathname === '/'
  ) {
    event.respondWith(networkFirstStrategy(event.request));
  }
});

async function cacheFirstStrategy(request) {
  const cachedResponse = await findCachedFile(request.url);
  if (cachedResponse) {
    return cachedResponse;
  }

  const networkResponse = await fetch(request);

  if (
    networkResponse &&
    networkResponse.status === 200 &&
    !networkResponse.redirected
  ) {
    const clone = networkResponse.clone();
    const buffer = await clone.arrayBuffer();
    if (buffer.byteLength > 0) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(
        request,
        new Response(buffer, {
          status: networkResponse.status,
          statusText: networkResponse.statusText,
          headers: networkResponse.headers,
        })
      );
    }
  }

  return networkResponse;
}

async function findCachedFile(requestUrl) {
  const cache = await caches.open(CACHE_NAME);

  const exactMatch = await cache.match(requestUrl);
  if (exactMatch) {
    const clone = exactMatch.clone();
    const buffer = await clone.arrayBuffer();
    if (buffer.byteLength > 0) {
      return exactMatch;
    }
    await cache.delete(requestUrl);
  }
  return null;
}

async function networkFirstStrategy(request) {
  try {
    const networkResponse = await fetch(request);

    if (
      networkResponse &&
      networkResponse.status === 200 &&
      !networkResponse.redirected
    ) {
      const clone = networkResponse.clone();
      const buffer = await clone.arrayBuffer();
      if (buffer.byteLength > 0) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(
          request,
          new Response(buffer, {
            status: networkResponse.status,
            statusText: networkResponse.statusText,
            headers: networkResponse.headers,
          })
        );
      }
    }

    return networkResponse;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    throw error;
  }
}

const CACHEABLE_EXTENSIONS =
  /\.(js|mjs|css|wasm|whl|zip|json|png|jpg|jpeg|gif|svg|woff|woff2|ttf|gz|br)$/;

function shouldCache(pathname) {
  return (
    pathname.includes('/assets/') ||
    pathname.includes('/pdfjs-viewer/wasm/') ||
    pathname.includes('/wasm/pymupdf/') ||
    CACHEABLE_EXTENSIONS.test(pathname)
  );
}

async function cacheInBatches(cache, urls, batchSize = 5) {
  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);

    await Promise.all(
      batch.map(async (url) => {
        try {
          const response = await fetch(url);
          if (response.ok && response.status === 200) {
            const clone = response.clone();
            const buffer = await clone.arrayBuffer();
            if (buffer.byteLength > 0) {
              await cache.put(url, response);
            }
          }
        } catch (error) {
          console.warn('[ServiceWorker] Failed to cache:', url, error.message);
        }
      })
    );
  }
}

self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.origin && event.origin !== self.location.origin) {
    return;
  }

  const source = event.source;
  if (source && typeof source === 'object' && 'url' in source) {
    try {
      const sourceOrigin = new URL(source.url).origin;
      if (sourceOrigin !== self.location.origin) {
        return;
      }
    } catch {
      return;
    }
  }

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.delete(CACHE_NAME).then(() => {
        console.log('[ServiceWorker] Cache cleared');
      })
    );
  }
});
