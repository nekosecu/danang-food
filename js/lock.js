/* Личная ссылка вида #k=... открывает полную версию.
   Данные в full.bin зашифрованы (AES-256-GCM), ключа на сервере нет. Без ключа открывается общая карта OpenStreetMap. */
import {forget, remember} from './storage.js';

const KEY = 'key', IV = 12;
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const installed = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
let trouble = '', memory = null;      // memory: если браузер ничего не запоминает

const parse = text => (text.trim().match(/[#&?]k=([\w-]{43})(?![\w-])/) || text.trim().match(/^(?:k=)?([\w-]{43})$/) || [])[1] || null;
// старые версии записывали ключ без кавычек JSON
const stored = () => { let raw = null; try { raw = localStorage.getItem('dn-' + KEY) } catch { /* памяти нет */ } return raw ? parse(raw.replace(/"/g, '')) : memory };
const store = key => { memory = key; remember(KEY, key) };
const canDecrypt = () => typeof DecompressionStream === 'function' && !!globalThis.crypto?.subtle;

const fromLink = parse(location.hash);
// iPhone хранит данные приложения отдельно от Safari, поэтому там ключ остаётся в адресе и попадает в ярлык
if (isApple) document.querySelector('link[rel=manifest]')?.remove();
/** Убирает код из адреса. Только когда он сохранён или не подошёл: иначе после обрыва связи его негде взять. */
function cleanAddress() {
  if (parse(location.hash) && (!isApple || installed)) history.replaceState(null, '', location.pathname + location.search);
}
addEventListener('hashchange', () => { const key = parse(location.hash); if (key) { store(key); location.reload() } });

async function decrypt(blob, key) {
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='), c => c.charCodeAt(0));
  const bytes = await blob.arrayBuffer(), secret = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  let packed;
  try { packed = await crypto.subtle.decrypt({name: 'AES-GCM', iv: bytes.slice(0, IV)}, secret, bytes.slice(IV)) } catch { throw Error('wrong') }
  return JSON.parse(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
const keepOffline = () => navigator.serviceWorker?.ready.then(r => r.active?.postMessage('full')).catch(() => {});

/** Полные данные {meta, places} или null. load(имя файла) → Blob. */
export async function unlock(load) {
  const keys = [...new Set([fromLink, stored()].filter(Boolean))];
  if (!keys.length) return null;
  if (!canDecrypt()) { trouble = 'old'; return null }
  let blob;
  try { blob = await load('full.bin') } catch { trouble = 'net'; return null }
  for (const key of keys) {
    try {
      const data = await decrypt(blob, key);
      store(key);
      cleanAddress();
      trouble = '';
      keepOffline();
      return data;
    } catch (e) { trouble = e.message === 'wrong' ? 'wrong' : 'net' }
  }
  if (trouble === 'wrong') { close(); cleanAddress() }
  return null;
}
/** Проверяет код, введённый руками. Возвращает '' или причину отказа. */
export async function enter(text) {
  const key = parse(text);
  if (!key) return 'wrong';
  if (!canDecrypt()) return 'old';
  let reply;
  try { reply = await fetch('full.bin') } catch { return 'net' }
  if (!reply.ok) return 'net';
  try { await decrypt(await reply.blob(), key) } catch (e) { return e.message === 'wrong' ? 'wrong' : 'net' }
  store(key);
  return '';
}
export const problem = () => trouble;
export const publicLink = () => location.origin + location.pathname;
export const link = () => publicLink() + '#k=' + stored();
export function close() { memory = null; forget(KEY); forget('filters') }
