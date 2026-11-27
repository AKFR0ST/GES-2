/* GES-2 Stage 7: static-asset cache only. Never cache /api or private HTML shells. */
const CACHE = 'ges2-static-v1'

const STATIC_DESTINATIONS = new Set(['style', 'script', 'image', 'font', 'worker'])

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

function isApiRequest(url) {
  return url.pathname.startsWith('/api/') || url.pathname === '/api'
}

function isSensitiveNavigation(url) {
  // Do not offline-cache dashboard/CRM or personal server-data routes.
  return (
    url.pathname.startsWith('/dashboard') ||
    url.pathname.startsWith('/app/portrait') ||
    url.pathname.startsWith('/app/favorites')
  )
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (isApiRequest(url)) return // network only — never cache API / private data

  // Navigations: network-first, no cache write for sensitive routes; no offline SPA claim.
  if (request.mode === 'navigate' || request.destination === 'document') {
    if (isSensitiveNavigation(url)) return
    event.respondWith(
      fetch(request).catch(() => caches.match('/index.html').then((r) => r || Response.error())),
    )
    return
  }

  if (!STATIC_DESTINATIONS.has(request.destination) && !url.pathname.startsWith('/icons/')) {
    return
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.ok) {
        cache.put(request, response.clone())
      }
      return response
    }),
  )
})
