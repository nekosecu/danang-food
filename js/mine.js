/* «Мои места»: что в планах, где уже были, своя оценка и свои теги. Хранятся только в этом браузере.
   Запись: {state: 'plan' | 'been' | '', own: буква, tags: [...], name: название, at: когда изменена}. */
import {forget, recall, remember} from './storage.js';

/** Своя оценка на том же языке, что и буквы карты; X значит «плохо». */
export const OWN = ['X', 'C', 'B', 'A', 'S'];
export const STATES = ['plan', 'been'];
const TAGS = 12, TAG_LENGTH = 30, FAR = 2, FORMAT = 'danang-food/my-places';
const NOTHING = Object.freeze({state: '', own: '', tags: []});

/** id места → запись. Менять только через change, иначе не сохранится. */
export const mine = new Map();
export const noteOf = id => mine.get(id) || NOTHING;

/** «#Тихо  вечером» → «Тихо вечером». */
export const tidyTag = text => String(text).replace(/\s+/g, ' ').replace(/^[\s#]+/, '').trim().slice(0, TAG_LENGTH).trim();
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Приводит запись к правильному виду: данные могли прийти из чужого файла. null, если записывать нечего. */
function tidy(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const own = OWN.includes(raw.own) ? raw.own : '', state = own ? 'been' : STATES.includes(raw.state) ? raw.state : '';
  const tags = (Array.isArray(raw.tags) ? raw.tags : []).map(tidyTag).filter((tag, i, all) => tag && all.findIndex(t => same(t, tag)) === i).slice(0, TAGS);
  if (!state && !tags.length) return null;
  return {state, own, tags, name: String(raw.name || '').slice(0, 200), at: Number(raw.at) || 0};
}
const parse = places => Object.entries(places || {}).map(([id, raw]) => [id, tidy(raw)]).filter(([, note]) => note);

/** Перечитывает память: карту могли открыть в двух вкладках. */
function sync() {
  const stored = recall('mine');
  if (!stored) return;
  mine.clear();
  for (const [id, note] of parse(stored)) mine.set(id, note);
}
const store = () => remember('mine', Object.fromEntries(mine));

/** При запуске. Избранное из прежних версий становится планами; старый список убираем, только когда новый записан. */
export function restore() {
  sync();
  const favourites = recall('fav');
  if (!Array.isArray(favourites)) return;
  for (const id of favourites) if (typeof id === 'string' && !mine.has(id)) mine.set(id, tidy({state: 'plan'}));
  if (store()) forget('fav');
}
/** Меняет запись о месте. Пустая запись исчезает; оценить можно только место, где уже были. */
export function change(place, update) {
  sync();
  const before = noteOf(place.id), after = {...before, ...update};
  if (update.state !== undefined && update.state !== 'been') after.own = '';
  const note = tidy({...after, name: place.name, at: Date.now()});
  note ? mine.set(place.id, note) : mine.delete(place.id);
  store();
  navigator.storage?.persist?.().catch(() => {});      // просим браузер не стирать отметки при нехватке места
}
export function addTag(place, text) {
  const tag = tidyTag(text), {tags} = noteOf(place.id), known = allTags().map(([name]) => name).find(name => same(name, tag));
  if (tag && !tags.some(t => same(t, tag))) change(place, {tags: [...tags, known || tag]});
}
export const removeTag = (place, tag) => change(place, {tags: noteOf(place.id).tags.filter(t => t !== tag)});

/** Все свои теги: [[тег, у скольких мест]], частые первыми. */
export function allTags(notes = [...mine.values()]) {
  const count = new Map();
  for (const {tags} of notes) for (const tag of tags) count.set(tag, (count.get(tag) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Сошлась ли своя оценка с буквой: same, near (соседняя буква), more или less (понравилось больше или меньше), '' если сравнить нельзя.
    Соседнюю букву расхождением не считаем: у самой буквы такая же погрешность. */
export function verdict(own, letter) {
  if (!own || !OWN.includes(letter)) return '';
  const gap = OWN.indexOf(own) - OWN.indexOf(letter);
  return !gap ? 'same' : Math.abs(gap) < FAR ? 'near' : gap > 0 ? 'more' : 'less';
}
export const disagrees = (own, letter) => ['more', 'less'].includes(verdict(own, letter));

/* ---------- копия в файле ---------- */
export const toFile = () => JSON.stringify({format: FORMAT, places: Object.fromEntries(mine)}, null, 1);
/** Добавляет места из копии; если запись есть и тут, остаётся более новая. Возвращает, сколько мест в копии; 0, если это не она. */
export function fromFile(text) {
  let data;
  try { data = JSON.parse(text) } catch { return 0 }
  if (data?.format !== FORMAT) return 0;
  sync();
  const found = parse(data.places);
  for (const [id, note] of found) if (!mine.has(id) || mine.get(id).at < note.at) mine.set(id, note);
  store();
  return found.length;
}
