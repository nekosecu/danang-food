/* Подборки: своя уходит другу ссылкой, чужие хранятся отдельно от «Моих мест» и никогда с ними не смешиваются.
   В ссылке #m=… сжатый список: места, свои оценки и теги. Букв, рейтингов и личного ключа в ней нет. */
import {recall, remember} from './storage.js';
import {OWN, STATES, tidyTag} from './mine.js';
import {distance} from './place.js';
import {plain, spaced} from './words.js';

const VERSION = 1, MARK = '#m=', MOST_PLACES = 500, MOST_LISTS = 40, MOST_BYTES = 300_000, NAME = 40;
const CORNER = {lat: 15.8, lon: 107.9}, STEP = 1e4, NEAR = 150;      // координаты с шагом 11 м; NEAR: насколько могут расходиться две карты, в метрах
export const LONGEST_LINK = 4000;                                     // длиннее мессенджеры разрезают

/** Ключ подборки → {author, from, show, tag, at, places: [{id, name, lat, lon, state, own, tags}]}, а после locate ещё notes и lost. */
export const lists = new Map();

/** Кто делится: случайный номер этого браузера и имя, которое человек вписал сам. */
let me = null;      // если браузер ничего не запоминает
export function author() {
  const known = recall('me');
  if (typeof known?.id === 'string') return me = known;
  me ??= {id: [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join(''), name: ''};
  remember('me', me);
  return me;
}
export function signAs(name) { me = {...author(), name}; remember('me', me) }

/* ---------- ссылка ---------- */
const toText = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const toBytes = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function through(bytes, stream, limit = Infinity) {
  const parts = [], reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  for (let size = 0; ;) {
    const {done, value} = await reader.read();
    if (done) return new Uint8Array(await new Blob(parts).arrayBuffer());
    if ((size += value.length) > limit) throw Error('слишком большая');
    parts.push(value);
  }
}
/** items: [{place, note}]; show и tag говорят, какая это часть «Моих мест». */
export async function toLink(base, {show, tag, items}) {
  const {id, name} = author(), tags = [...new Set(items.flatMap(({note}) => note.tags))];
  const rows = items.map(({place, note}) => [place.id, place.name.slice(0, NAME), Math.round((place.lat - CORNER.lat) * STEP), Math.round((place.lon - CORNER.lon) * STEP),
    note.own || STATES.indexOf(note.state), ...note.tags.map(t => tags.indexOf(t))]);
  const data = [VERSION, id, name, show, tag, Math.round(Date.now() / 1000), tags, rows];
  return base + MARK + toText(await through(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate')));
}
export const isLink = text => text.includes(MARK);

const cut = (text, most) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
function readRow([id, name, lat, lon, mark, ...tags], names) {
  if (!/^(\d{1,20}|[nwr]\d{1,15})$/.test(id) || !Number.isFinite(lat) || !Number.isFinite(lon)) throw Error('не место');
  const own = OWN.includes(mark) ? mark : '';
  return {id, name: cut(name, NAME), lat: CORNER.lat + lat / STEP, lon: CORNER.lon + lon / STEP, state: own ? 'been' : STATES[mark] || '', own, tags: [...new Set(tags.map(i => names[i]).filter(Boolean))]};
}
/** Подборка из ссылки или null, если ссылка испорчена: обрезанную выдаёт контрольная сумма. */
export async function fromLink(text) {
  try {
    const packed = text.slice(text.indexOf(MARK) + MARK.length).match(/^[\w-]+/)[0];
    const [version, id, from, show, tag, at, tags, rows] = JSON.parse(new TextDecoder().decode(await through(toBytes(packed), new DecompressionStream('deflate'), MOST_BYTES)));
    if (version !== VERSION || !/^[0-9a-f]{12}$/.test(id) || !rows.length) return null;
    const names = tags.map(tidyTag);
    return {author: id, from: cut(from, 30), show: cut(show, 10), tag: tidyTag(tag), at: Number(at) || 0, places: rows.slice(0, MOST_PLACES).map(row => readRow(row, names))};
  } catch { return null }
}

/* ---------- хранение ---------- */
const keyOf = list => [list.author, list.show, list.tag].join('|');
const store = () => remember('lists', [...lists.values()].map(({notes, lost, ...list}) => list));

/** Находит места подборки на этой карте: по номеру, а если карта другая, по такому же названию рядом. Сомнительные не угадываем. */
export function locate(places, byId) {
  let named = null;
  const byName = entry => {
    named ??= Map.groupBy(places, p => plain(spaced(p.name)));
    const near = (named.get(plain(spaced(entry.name))) || []).filter(p => distance(p, [entry.lon, entry.lat]) < NEAR);
    return near.length === 1 ? near[0] : null;
  };
  for (const list of lists.values()) {
    list.notes = new Map();
    list.lost = [];
    for (const entry of list.places) {
      const place = byId.get(entry.id) || byName(entry);
      place ? list.notes.set(place.id, entry) : list.lost.push(entry);
    }
  }
}
export function restore() {
  lists.clear();
  const kept = recall('lists', []);
  for (const list of Array.isArray(kept) ? kept : []) if (Array.isArray(list?.places)) lists.set(keyOf(list), list);
}
/** Сохраняет подборку. Новая от того же человека заменяет его прежнюю такую же. Возвращает ключ. */
export function keep(list) {
  const key = keyOf(list);
  if (!(lists.get(key)?.at > list.at)) { lists.delete(key); lists.set(key, list) }
  while (lists.size > MOST_LISTS) lists.delete(lists.keys().next().value);
  store();
  return key;
}
export function drop(key) {
  const list = lists.get(key);
  lists.delete(key);
  store();
  return list;
}
/** Имя автора; у тёзок добавляем номер, чтобы их не спутать. */
export function nameOf(list) {
  const same = [...new Set([...lists.values()].filter(l => l.from === list.from).map(l => l.author))], at = same.indexOf(list.author);
  return at > 0 ? `${list.from} (${at + 1})` : list.from;
}
/** Что о месте говорят друзья: [[подборка, запись]], по одной записи от человека, свежая важнее. */
export function friendsOn(id) {
  const found = new Map();
  for (const list of [...lists.values()].sort((a, b) => a.at - b.at)) if (list.notes?.has(id)) found.set(list.author, [list, list.notes.get(id)]);
  return [...found.values()];
}
