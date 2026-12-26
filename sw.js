/* Хранит приложение в телефоне, чтобы оно открывалось без интернета. Версия меняется при каждой сборке. */
const V = 'danang-3382d94f07', FILES = ['./', ...["style.css", "text.js", "app.js", "lock.js", "install.js", "base.json", "open.json", "manifest.webmanifest", "icon.svg", "icon-180.png", "icon-192.png", "icon-512.png"]], FULL = 'full.bin', fresh = f => new Request(f, {cache: 'reload'}), CSS = "https://fonts.googleapis.com/css2?family=Onest:wght@400;500;700&family=Unbounded:wght@700;800&display=swap";
// шрифты складываем сразу, чтобы и без сети приложение выглядело так же; не вышло — останется системный шрифт
const fonts = async () => { const c = await caches.open('danang-fonts'); if (await c.match(CSS, {ignoreVary: true})) return; const r = await fetch(CSS), t = await r.clone().text(); await Promise.all([...new Set(t.match(/https:\/\/fonts\.gstatic\.com\/[^)\s]+/g))].map(async f => c.put(f, await fetch(f)))); await c.put(CSS, r) };
// зашифрованные личные данные храним только у того, кто ими пользуется
self.addEventListener('install', e => e.waitUntil((async () => { const had = await caches.match(FULL), c = await caches.open(V); await c.addAll(FILES.map(fresh)); if (had) await c.add(fresh(FULL)); await fonts().catch(() => {}); await self.skipWaiting() })()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('danang-') && n !== V && n !== 'danang-fonts').map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'full') e.waitUntil(caches.open(V).then(async c => await c.match(FULL) || c.add(FULL))) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(caches.open('danang-fonts').then(async c => await c.match(e.request, {ignoreVary: true}) || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r })));
  if (u.origin === location.origin && u.href.startsWith(self.registration.scope)) e.respondWith(caches.open(V).then(async c => await c.match(e.request.mode === 'navigate' ? './' : e.request, {ignoreSearch: true}) || fetch(e.request)));
});
