// Service worker do TradeFlow: deixa o ecrã de campo abrir sem internet.
// · Páginas: tenta a rede; sem rede usa a última cópia guardada (ou a de /campo).
// · Ficheiros do Next (/_next/static) e ícones: cópia local primeiro (têm nome único por versão).
// · API: nunca guardada aqui — os dados offline ficam no IndexedDB e na fila de envio da aplicação.
const VERSAO = 'tf-campo-v1';
const ESSENCIAIS = ['/campo'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ESSENCIAIS)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const pedido = e.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (pedido.mode === 'navigate') {
    e.respondWith(
      fetch(pedido)
        .then((resp) => { if (resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then((c) => c.put(pedido, copia)); } return resp; })
        .catch(() => caches.match(pedido).then((r) => r ?? caches.match('/campo'))),
    );
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || /\.(svg|png|ico|woff2?)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(pedido).then((r) => r ?? fetch(pedido).then((resp) => {
        if (resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then((c) => c.put(pedido, copia)); }
        return resp;
      })),
    );
  }
});
