/* Список мест. */
import {$, app, escape, phone} from './state.js';
import {T, capital, decimal, translate} from './i18n.js';
import {TILES, letterClass, letterMark, withoutFilters} from './search.js';
import {distance, distanceText, groupText, isOpen, now, priceText} from './place.js';
import {mine, noteOf} from './mine.js';
import {lists, nameOf} from './lists.js';
import {moving} from './my-panel.js';
import {PICTURES} from './pictures.js';
import * as map from './map.js';

const PAGE = 60;
/** open: выбрали место; reset, unfilter, others, refused: нажали «Сбросить», «Показать без фильтров», «Показать ещё с другими буквами» и «Скрыто»;
    save, load: сохранить и загрузить копию «Моих мест». */
export const on = {open() {}, reset() {}, unfilter() {}, others() {}, refused() {}, save() {}, load() {}};
let shown = PAGE;
/** На телефоне: показываем только места с экрана карты, если карту двигали. */
export const area = {only: false};

const GROUP_PICTURE = {'кафе и чай': 'coffee', 'бары': 'bar', 'десерты и выпечка': 'sweet', 'зарубежная кухня': 'west'};
function picture(place) {
  const byDish = Object.keys(TILES).find(tile => TILES[tile].dishes?.some(d => place.dishes.includes(d)));
  const name = place.group === 'кафе и чай' && byDish !== 'veg' ? 'coffee' : place.group === 'вегетарианская еда' ? 'veg' : byDish || GROUP_PICTURE[place.group] || 'rice';
  return `<svg viewBox="0 0 58 50" aria-hidden="true">${PICTURES[name]}</svg>`;
}
/** Чем кормят: искомые блюда первыми, чтобы было видно, почему место подошло. */
function whatText(place) {
  const wanted = place.dishes.filter(d => app.wanted.has(d)), rest = place.dishes.filter(d => !app.wanted.has(d));
  return [...place.cuisines.slice(0, 2), ...[...wanted, ...rest].slice(0, 3)].map(translate).join(', ') || groupText(place);
}
export const STATE_MARK = {plan: '★', been: '✓'};
/** Строка с оценкой и тегами: своими или из открытой подборки друга. */
function markText({own, tags}, whose) {
  const parts = [own && `${whose}: <b>${T.mine.names[own]}</b>`, ...tags.map(tag => '#' + escape(tag))].filter(Boolean);
  return parts.length ? `<small class="own">${parts.join(' · ')}</small>` : '';
}
export function row(place, minute) {
  const note = noteOf(place.id), {mine: show, list} = app.filters, friend = show === 'list' ? lists.get(list) : null, theirs = friend?.notes.get(place.id);
  const open = isOpen(place, minute), complaints = place.warnings.includes('bad') || place.warnings.includes('sick');
  const facts = [app.me && distanceText(distance(place, app.me)), priceText(place),
    open === null ? '' : `<span class="${open ? 'open' : 'shut'}">${open ? T.isOpen : T.isShut}</span>`, escape(place.ward),
    complaints && `<span class="shut">${T.complaints}</span>`];
  return `<button class="row ${letterClass(place.letter)}${place === app.card ? ' on' : ''}" data-id="${escape(place.id)}">
    <span class="lv">${app.open ? picture(place) : letterMark(place.letter)}</span>
    <h3>${escape(place.name.length > 60 ? place.short : place.name)}${note.state && ' ' + STATE_MARK[note.state]}</h3>
    ${app.open ? '' : `<span class="r">★ ${decimal(place.rating)}<i>${T.reviews(place.reviews)}</i></span>`}
    <small>${escape(capital(whatText(place)))}</small><small>${facts.filter(Boolean).join(' · ')}</small>${theirs ? markText(theirs, escape(nameOf(friend))) : ''}${markText(note, T.mine.own)}</button>`;
}

let drawn = '';
export function renderList() {
  const partial = phone.matches ? area.only && map.visible() : map.visible();
  const list = partial ? app.hits.filter(map.inView) : app.hits, minute = now(), total = app.hits.length;
  const refused = app.refused ? ` · <button class="link" data-do="refused">${T.refused(app.refused)}</button>` : '';
  $('cnt').innerHTML = (!phone.matches ? T.onMapCount(list.length, total)
    : partial ? `${T.inPart(list.length)} <button data-do="city">${T.wholeCity}</button>` : T.found(list.length)) + refused;
  $('done').textContent = T.showFound(total);
  const firstOther = app.cut < 0 ? null : new Set(app.hits.slice(app.cut)), cut = firstOther ? list.findIndex(p => firstOther.has(p)) : -1;
  const rows = list.slice(0, shown).map((place, i) => `${i === cut ? `<li class="cut">${T.otherLetters}</li>` : ''}<li>${row(place, minute)}</li>`);
  if (shown >= list.length) rows.push(ending(list.length, total));
  if (app.filters.mine && app.filters.mine !== 'list') rows.push(`<li class="void">${moving()}</li>`);
  const html = rows.join('');
  if (html !== drawn) $('list').innerHTML = drawn = html;      // иначе подменим строку, на которую как раз нажимают, и нажатие пропадёт
}
function ending(count, total) {
  if (app.filters.mine === 'all' && !app.places.some(p => mine.has(p.id))) return mine.size ? '' : `<li class="void">${T.mine.empty}</li>`;
  const button = (todo, text) => `<button class="chip" data-do="${todo}">${text}</button>`;
  const hidden = total || app.others || app.refused ? 0 : withoutFilters(app.places, app.filters);      // место есть, но его прячет фильтр
  const text = count ? '' : total ? T.emptyArea : app.others ? T.emptyLetters : app.refused ? T.emptyRefused : hidden ? T.emptyFilters : T.empty;
  const action = !count && total ? button('city', T.showAll) : app.others ? button('others', T.showOthers(app.others)) : count ? ''
    : app.refused ? button('refused', T.showRefused) : hidden ? button('unfilter', T.showUnfiltered(hidden)) : button('reset', T.reset);
  return text || action ? `<li class="void">${text}${action}</li>` : '';
}
export function toFirstPage() { shown = PAGE }
function nextPage() {
  if (shown >= app.hits.length) return;
  shown += PAGE;
  renderList();
}
$('list').onscroll = ({target}) => {
  if (target.scrollTop + target.clientHeight < target.scrollHeight - 500) return;
  const top = target.scrollTop;
  nextPage();
  target.scrollTop = top;
};
addEventListener('scroll', () => {
  const listVisible = phone.matches && !document.body.classList.contains('map');
  if (listVisible && innerHeight + scrollY > document.documentElement.scrollHeight - 900) nextPage();
}, {passive: true});

function wholeCity() { area.only = false; map.fit(app.hits); renderList() }
$('cnt').onclick = e => { const todo = e.target.dataset.do; if (todo === 'city') wholeCity(); if (todo === 'refused') on.refused() };
$('list').onclick = e => {
  const button = e.target.closest('button'), todo = button?.dataset.do;
  if (button?.dataset.id) return on.open(app.byId.get(button.dataset.id));
  if (todo === 'city') wholeCity();
  if (todo in on) on[todo]();
};
