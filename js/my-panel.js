/* Вкладка «Мои места»: разделы, свои теги, сверка с буквами, подборки друзей и перенос на другое своё устройство. */
import {$, app, escape, phone} from './state.js';
import {T, number, shortDate} from './i18n.js';
import {MINE, inMine} from './search.js';
import {mapsLink} from './place.js';
import {STATES, allTags, fromFile, mine, toFile, verdict} from './mine.js';
import {drop, keep, lists, nameOf} from './lists.js';
import {say} from './message.js';

/** changed: выбрали другое; share: поделиться подборкой; map: показать это на карте; loaded: отметки загрузили из копии. */
export const on = {changed() {}, share() {}, map() {}, loaded() {}};

const chip = (data, text, active) => `<button class="chip" ${data}${active === undefined ? '' : ` aria-pressed="${active}"`}>${text}</button>`;
const line = chips => chips.length ? `<div class="line">${chips.join('')}</div>` : '';
/** Сколько своих мест есть на этой карте. */
export const ownCount = () => app.places.filter(p => mine.has(p.id)).length;

export function renderPanel() {
  const f = app.filters, box = $('mine'), friend = f.mine === 'list' ? lists.get(f.list) : null;
  box.hidden = !f.mine || !mine.size && !lists.size;
  if (box.hidden) return;
  const notes = friend ? [...friend.notes.values()] : app.places.filter(p => mine.has(p.id)).map(p => mine.get(p.id));
  const tags = allTags(notes).map(([tag, n]) => chip(`data-tag="${escape(tag)}"`, `#${escape(tag)} (${number(n)})`, f.tag === tag));
  const actions = [!friend && app.hits.length ? chip('data-do="share"', T.lists.share) : '', phone.matches && app.hits.length ? chip('data-do="map"', T.onMap) : '',
    friend ? `<button class="link" data-do="drop">${T.lists.drop}</button>` : ''].filter(Boolean);
  box.innerHTML = line([...sections(f), ...friends(friend)]) + line(tags)
    + (friend ? `<p>${T.lists.about(escape(nameOf(friend)), shortDate(friend.at * 1000))}</p>${lostPlaces(T.lists.lost, friend.lost)}`
      : agreement(f) + lostPlaces(T.mine.missing, [...mine].filter(([id]) => !app.byId.has(id)).map(([id, {name}]) => ({id, name})))) + line(actions);
  for (const chosen of box.querySelectorAll('.line [aria-pressed=true]')) {      // на телефоне строка прокручивается вбок
    const row = chosen.parentNode;
    if (chosen.offsetLeft + chosen.offsetWidth > row.clientWidth) row.scrollLeft = chosen.offsetLeft - 14;
  }
}
function sections(f) {
  if (!ownCount() && !(mine.size && lists.size)) return [];
  const count = show => app.places.filter(p => inMine(p, {mine: show})).length;
  return MINE.filter(show => show !== 'off').map(show => [show, count(show)]).filter(([show, n]) => n || show === f.mine)
    .map(([show, n]) => chip(`data-show="${show}"`, `${T.mine.show[show]} (${number(n)})`, f.mine === show));
}
function friends(open) {
  const title = list => [nameOf(list), STATES.includes(list.show) && T.mine.show[list.show].toLowerCase(), list.tag && '#' + list.tag].filter(Boolean).join(', ');
  const chips = [...lists].map(([key, list]) => chip(`data-list="${escape(key)}"`, `${escape(title(list))} (${number(list.places.length)})`, list === open));
  return chips.length ? [`<span>${T.lists.title}:</span>`, ...chips] : [];
}
/** Насколько свои оценки сходятся с буквами. */
function agreement(f) {
  const seen = {same: 0, near: 0, more: 0, less: 0}, M = T.mine;
  for (const place of app.places) seen[verdict(mine.get(place.id)?.own, place.letter)]++;
  const close = seen.same + seen.near, apart = seen.more + seen.less;
  if (f.mine === 'off') return `<p>${M.apart}</p>`;
  return close + apart ? `<p>${M.agreement(close, close + apart)}${apart ? ` <button class="link" data-show="off">${M.showApart}</button>` : ''}</p>` : '';
}
/** Места, которых нет на этой карте: ссылками на Google Maps, если по записи их можно найти. */
function lostPlaces(title, entries) {
  const name = entry => escape(entry.name || T.mine.nameless) + (entry.own ? ` (${T.mine.names[entry.own].toLowerCase()})` : '');
  const linked = entry => entry.lat || /^\d+$/.test(entry.id) ? `<a href="${escape(mapsLink(entry))}" target="_blank" rel="noopener">${name(entry)}</a>` : name(entry);
  return entries.length ? `<p>${title} ${entries.map(linked).join(', ')}</p>` : '';
}
/** Перенос на другое своё устройство: нужен редко, поэтому стоит в конце списка. */
export const moving = () => `<details><summary>${T.mine.backup}</summary><p>${T.mine.kept}</p>${line([mine.size ? chip('data-do="save"', T.mine.save) : '', chip('data-do="load"', T.mine.load)])}</details>`;

$('mine').onclick = e => {
  const {show, tag, list, do: todo} = e.target.closest('button')?.dataset || {}, f = app.filters;
  if (todo === 'share') return on.share();
  if (todo === 'map') return on.map();
  if (todo === 'drop') return dropList();
  if (show) { f.mine = show; f.list = ''; if (!allTags().some(([name]) => name === f.tag)) f.tag = '' }
  if (list) { f.mine = 'list'; f.list = list; f.tag = '' }
  if (tag) f.tag = f.tag === tag ? '' : tag;
  if (!(show || list || tag)) return;
  on.changed();
  $('mine').querySelector(show ? `[data-show=${show}]` : list ? `[data-list="${CSS.escape(list)}"]` : `[data-tag="${CSS.escape(tag)}"]`)?.focus({preventScroll: true});
};
function dropList() {
  const {list: key} = app.filters, list = drop(key), open = (mine, list) => { Object.assign(app.filters, {mine, list, tag: ''}); on.changed() };
  open('all', '');
  say(T.lists.dropped(nameOf(list)), T.lists.undo, () => { keep(list); if (app.filters.mine) open('list', key) });
}

/* ---------- копия в файле ---------- */
export async function save() {
  const file = new File([toFile()], 'danang-my-places.json', {type: 'application/json'});
  if (phone.matches && navigator.canShare?.({files: [file]})) {
    try { return await navigator.share({files: [file]}) } catch (error) { if (error.name === 'AbortError') return }
  }
  const link = Object.assign(document.createElement('a'), {href: URL.createObjectURL(file), download: file.name});
  link.click();
  setTimeout(URL.revokeObjectURL, 10_000, link.href);
}
export function load() {
  const input = Object.assign(document.createElement('input'), {type: 'file', accept: '.json,application/json', id: 'copy-file', hidden: true});
  input.onchange = async () => {
    const count = fromFile(await input.files[0].text());
    input.remove();
    say(count ? T.mine.loaded(count) : T.mine.notLoaded);
    if (count) on.loaded();
  };
  $('copy-file')?.remove();
  document.body.append(input);
  input.click();
}
