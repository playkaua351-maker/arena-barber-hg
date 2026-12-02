/* Service worker do painel Arena Barber HG — recebe Web Push e exibe a notificação. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let dados = {}
  try {
    dados = event.data ? event.data.json() : {}
  } catch (_) {
    dados = { corpo: event.data ? event.data.text() : '' }
  }
  const titulo = dados.titulo || 'Arena Barber HG'
  event.waitUntil(
    self.registration.showNotification(titulo, {
      body: dados.corpo || '',
      icon: '/icon-192.png',
      badge: '/favicon.png',
      tag: dados.tag || undefined,
      renotify: Boolean(dados.tag),
      vibrate: [160, 80, 160],
      data: { url: dados.url || '/admin/agenda' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const alvo = new URL((event.notification.data && event.notification.data.url) || '/admin/agenda', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if (new URL(j.url).origin === self.location.origin && 'focus' in j) {
          if ('navigate' in j) j.navigate(alvo)
          return j.focus()
        }
      }
      return self.clients.openWindow(alvo)
    }),
  )
})
