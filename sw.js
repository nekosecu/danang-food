/* Хранит приложение в телефоне, чтобы оно открывалось без интернета.
   VERSION, FILES и FULL подставляет src/publish.py: у каждого файла записан его отпечаток, «имя:sha256». */
const VERSION = 'a4cb72e74d', FILES = 'base.json:ed84f03be1d08a22 icon-180.png:51b94e472ec8c4b2 icon-192.png:1d466a21fbd5daa9 icon-512.png:0b9cbeec79654476 icon.svg:144d7b117153b72d ./:79da16916eba6589 js/about.js:d6e812c5bb2fcee8 js/card.js:5309f775478fc73b js/here.js:b6284783cd02bfbd js/i18n.js:a7761f966ce178e4 js/install.js:a720f9974c921ae6 js/list.js:921739f2fb4b2446 js/lock.js:2f986e088c0c58d0 js/main.js:1275dec6751a9375 js/map.js:7b2354716c809850 js/message.js:efd000d6a90a96ba js/names.js:7791d081b33e6ade js/pictures.js:e4c50a3a15bb647e js/place.js:4a53e760674611d1 js/search.js:394bab06388ffe5b js/state.js:3bf8d7605634ffc6 js/storage.js:bc5e6165027da1f8 js/texts.js:30c25333ceb3447a manifest.webmanifest:a9ff257ef0fa1640 open.json:48169f87f296cc6f style.css:a387c702aa633343'.split(' '), FULL = 'full.bin:d0a392641921c802', FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Onest:wght@400;500;700&family=Unbounded:wght@700;800&display=swap';
const APP = 'danang-' + VERSION, FONTS = 'danang-fonts', nameOf = file => file.split(':')[0];

async function isExact(reply, print) {
  const bytes = await crypto.subtle.digest('SHA-256', await reply.clone().arrayBuffer());
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('').startsWith(print);
}
/** Кладёт файл в хранилище этой версии. Скачивает, только если такого же нет: обновление лёгкое, а прерванное продолжается. */
async function keep(file) {
  const [name, print] = file.split(':'), cache = await caches.open(APP);
  for (const copy of [await cache.match(name), await caches.match(name)]) if (copy && await isExact(copy, print)) return cache.put(name, copy);
  const reply = await fetch(name, {cache: 'reload'});
  if (!reply.ok || !await isExact(reply, print)) throw Error('не та версия: ' + name);
  return cache.put(name, reply);
}
async function install() {
  const personal = await caches.match(nameOf(FULL));      // личные данные храним только у того, кто ими пользуется
  const done = await Promise.allSettled((personal ? [...FILES, FULL] : FILES).map(keep)), failed = done.find(d => d.reason);
  if (failed) throw failed.reason;      // остальное уже сохранено, в следующий раз докачаем только это
  await self.skipWaiting();
}
async function activate() {
  const legacy = await caches.match('app.js');      // приложение до 27.12.2026 само обновиться на экране не умеет
  const old = (await caches.keys()).filter(name => name.startsWith('danang-') && name !== APP && name !== FONTS);
  await Promise.all(old.map(name => caches.delete(name)));
  await self.clients.claim();
  if (legacy) for (const page of await self.clients.matchAll({type: 'window'})) reopen(page);
}
/** Адрес чуть меняем, иначе с личным кодом после # страница не перезагрузится. Ждать нельзя: она сама ждёт нас. */
function reopen(page) {
  const url = new URL(page.url);
  url.search = 'v=' + VERSION;
  page.navigate(url.href).catch(() => {});
}
async function keepFull() {
  if (await caches.has(APP)) await keep(FULL);      // иначе эту версию уже сменила новая
}
/** Чтобы и без сети приложение выглядело так же. Не вышло: останется системный шрифт. */
async function keepFonts() {
  const cache = await caches.open(FONTS);
  if (await cache.match(FONTS_CSS, {ignoreVary: true})) return;
  const reply = await fetch(FONTS_CSS), css = await reply.clone().text();
  const files = new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)\s]+/g));
  await Promise.all([...files].map(async file => cache.put(file, await fetch(file))));
  await cache.put(FONTS_CSS, reply);
}
async function fromCache(name, request, key = request) {
  return await caches.match(key, {cacheName: name, ignoreSearch: name === APP, ignoreVary: true}) || fetch(request);
}
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(activate()));
self.addEventListener('message', e => e.waitUntil((e.data === 'full' ? keepFull() : keepFonts()).catch(() => {})));
self.addEventListener('fetch', e => {
  const {request} = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(fromCache(FONTS, request));
  else if (url.href.startsWith(self.registration.scope)) e.respondWith(fromCache(APP, request, request.mode === 'navigate' ? './' : request));
});
