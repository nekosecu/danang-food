/* Хранит приложение в телефоне, чтобы оно открывалось без интернета.
   VERSION, FILES и FULL подставляет src/publish.py: у каждого файла записан его отпечаток, «имя:sha256». */
const VERSION = '25bcdce47e', FILES = 'base.json:ed84f03be1d08a22 icon-180.png:51b94e472ec8c4b2 icon-192.png:1d466a21fbd5daa9 icon-512.png:0b9cbeec79654476 icon.svg:144d7b117153b72d ./:f3eb9b861d8924e8 js/about.js:5b05fac173082586 js/card.js:4baf3745e5c80ccd js/controls.js:25ec7b64d8714888 js/here.js:cba8cddaf41ca5d8 js/i18n.js:6c64974b76c21de0 js/install.js:a720f9974c921ae6 js/list.js:9819bb4f8cdc9522 js/lists.js:2acb69d918a216a9 js/lock.js:a47d3fe33eccbe9e js/main.js:8d44cca4b8977cc6 js/map.js:309ed4f707f63873 js/message.js:efd000d6a90a96ba js/mine.js:2f55fa3c597cab92 js/my-panel.js:0e8dc92000330979 js/names.js:807d260ab563f0ff js/pictures.js:e4c50a3a15bb647e js/place.js:088e37d4646c1581 js/search.js:26797695628b955a js/share.js:11797b82d46a6c8d js/state.js:e5e0230202eea2e2 js/storage.js:3ac6cf30bbd6f93a js/texts.js:5a5cb648e4a46447 js/words.js:bc24735913416a6f manifest.webmanifest:a9ff257ef0fa1640 open.json:a1905dbccdd2c6d3 style.css:678216b23a5ffe09'.split(' '), FULL = 'full.bin:8514b130e5a035cf', FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Onest:wght@400;500;700&family=Unbounded:wght@700;800&display=swap';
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
/** Chrome сам берёт файлы приложения из хранилища, этот скрипт для запуска не нужен.
    Иначе после долгого перерыва он будит скрипт и одновременно качает страницу из сети, а на Android экран при этом иногда остаётся пустым:
    crbug.com/466790291. Второе правило отключает такую загрузку для остальных адресов. Другие браузеры правил не знают, для них есть fetch ниже. */
function route(event) {
  const own = new URLPattern({pathname: '*', search: '', baseURL: self.registration.scope});
  return event.addRoutes([
    {condition: {urlPattern: own}, source: {cacheName: APP}},
    {condition: {urlPattern: new URLPattern({})}, source: 'fetch-event'},
  ]);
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
self.addEventListener('install', e => { if (e.addRoutes) route(e); e.waitUntil(install()) });
self.addEventListener('activate', e => e.waitUntil(activate()));
self.addEventListener('message', e => e.waitUntil((e.data === 'full' ? keepFull() : keepFonts()).catch(() => {})));
self.addEventListener('fetch', e => {
  const {request} = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(fromCache(FONTS, request));
  else if (url.href.startsWith(self.registration.scope)) e.respondWith(fromCache(APP, request, request.mode === 'navigate' ? './' : request));
});
