/* Хранит приложение в телефоне, чтобы оно открывалось без интернета. VERSION и FILES подставляет src/publish.py. */
const VERSION = '1c93b2ac05', FILES = 'base.json icon-180.png icon-192.png icon-512.png icon.svg ./ js/about.js js/card.js js/here.js js/i18n.js js/install.js js/list.js js/lock.js js/main.js js/map.js js/message.js js/names.js js/pictures.js js/place.js js/search.js js/state.js js/storage.js js/texts.js manifest.webmanifest open.json style.css'.split(' '), FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Onest:wght@400;500;700&family=Unbounded:wght@700;800&display=swap';
const APP = 'danang-' + VERSION, FONTS = 'danang-fonts', FULL = 'full.bin';
const fresh = file => new Request(file, {cache: 'reload'});

/** Шрифты складываем сразу, чтобы и без сети приложение выглядело так же. Не вышло: останется системный шрифт. */
async function keepFonts() {
  const cache = await caches.open(FONTS);
  if (await cache.match(FONTS_CSS, {ignoreVary: true})) return;
  const reply = await fetch(FONTS_CSS), css = await reply.clone().text();
  const files = new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)\s]+/g));
  await Promise.all([...files].map(async file => cache.put(file, await fetch(file))));
  await cache.put(FONTS_CSS, reply);
}
async function install() {
  const personal = await caches.match(FULL), cache = await caches.open(APP);
  await cache.addAll(FILES.map(fresh));
  if (personal) await cache.add(fresh(FULL));      // личные данные храним только у того, кто ими пользуется
  await keepFonts().catch(() => {});
  await self.skipWaiting();
}
async function activate() {
  const old = (await caches.keys()).filter(name => name.startsWith('danang-') && name !== APP && name !== FONTS);
  await Promise.all(old.map(name => caches.delete(name)));
  await self.clients.claim();
}
async function keepFull() {
  if (!await caches.has(APP)) return;      // эту версию уже сменила новая
  const cache = await caches.open(APP);
  if (!await cache.match(FULL)) await cache.add(FULL);
}
async function fromCache(name, request, key = request) {
  return await caches.match(key, {cacheName: name, ignoreSearch: name === APP, ignoreVary: true}) || fetch(request);
}
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(activate()));
self.addEventListener('message', e => { if (e.data === 'full') e.waitUntil(keepFull()) });
self.addEventListener('fetch', e => {
  const {request} = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(fromCache(FONTS, request));
  else if (url.href.startsWith(self.registration.scope)) e.respondWith(fromCache(APP, request, request.mode === 'navigate' ? './' : request));
});
