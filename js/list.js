/* Буквы, кнопки, фильтры и список мест. */
import {$, app, escape, phone} from './state.js';
import {T, capital, decimal, number, translate} from './i18n.js';
import {LETTERS, PRICE_BANDS, SORTS, TILES, shownLetters} from './search.js';
import {distance, distanceText, isOpen, mapsLink, now, priceText} from './place.js';
import {PICTURES} from './pictures.js';
import * as map from './map.js';

const PAGE = 60, SELECTS = ['cuisine', 'dish', 'price', 'ward'];
/** changed: фильтры сменились; open: выбрали место; reset, panel: нажали «Сбросить» и «Фильтры». */
export const on = {changed() {}, open() {}, reset() {}, panel() {}};
let shown = PAGE;
/** На телефоне: показываем только места с экрана карты, если карту двигали. */
export const area = {only: false};

const activeFilters = () => SELECTS.filter(name => app.filters[name]).length;
const pressed = value => `aria-pressed="${!!value}"`;
const savedCount = () => [...app.saved].filter(id => app.byId.has(id)).length;

/* ---------- буквы, кнопки, фильтры ---------- */
export function renderControls() {
  const f = app.filters, letters = shownLetters(f), count = activeFilters(), saved = savedCount();
  $('tiers').innerHTML = app.open ? '' : LETTERS.map(l =>
    `<button class="${letterClass(l)}" data-letter="${l}" ${pressed(letters.includes(l))} title="${T.letter[l].title}"><b>${l}</b>${T.letter[l].name}</button>`).join('');
  const dirty = count || f.text || f.tile || f.openNow || f.savedOnly || f.letters.length;
  $('bar').innerHTML = `<button class="chip" data-do="open" ${pressed(f.openNow)}>${T.openNow}</button>`
    + `<button class="chip" data-do="filters" ${pressed($('more').classList.contains('on'))} aria-controls="more">${T.filters}${count ? ': ' + count : ''}</button>`
    + `<button class="chip" data-do="saved" ${pressed(f.savedOnly)}>★ ${T.saved}${saved ? ': ' + saved : ''}</button>`
    + (f.savedOnly && saved ? `<button class="chip" data-do="copy">${T.copy}</button>` : '')
    + (dirty ? `<button class="chip" data-do="reset">${T.reset}</button>` : '');
  $('fbtn').querySelector('i').textContent = count || '';
  for (const button of $('dish').children) button.setAttribute('aria-pressed', button.dataset.tile === (f.tile || 'all'));
  renderSelects();
}
export const letterClass = letter => letter === '?' ? 'few' : letter || 'plain';

function renderSelects() {
  const f = app.filters, letters = shownLetters(f), pool = app.places.filter(p => app.open || letters.includes(p.letter));
  const options = values => {
    const count = new Map();
    for (const place of pool) for (const v of new Set(values(place))) count.set(v, (count.get(v) || 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1]).map(([v, n]) => [v, `${capital(translate(v))} (${number(n)})`]);
  };
  const lists = {cuisine: options(p => p.cuisines), dish: options(p => [...p.dishes, ...p.said]), ward: options(p => [p.ward]),
    price: app.open ? [] : Object.keys(PRICE_BANDS).map((key, i) => [key, capital(T.band[i])])};
  $('sel').innerHTML = SELECTS.filter(name => lists[name].length).map(name => {
    if (f[name] && !lists[name].some(([v]) => v === f[name])) lists[name].unshift([f[name], capital(translate(f[name]))]);
    const all = [['', capital(name === 'ward' ? T.wholeCity : T.any)], ...lists[name]];
    return `<label>${T.filter[name]}<select id="f-${name}">${all.map(([v, text]) =>
      `<option value="${escape(v)}"${v === f[name] ? ' selected' : ''}>${escape(text)}</option>`).join('')}</select></label>`;
  }).join('');
}
export function renderSort() {
  const names = app.open ? SORTS.open : SORTS.full, f = app.filters;
  if (!names.includes(f.sort) || f.sort === 'near' && !app.me && !app.waitingForMe) f.sort = 'best';
  const text = name => name === 'best' && app.open ? T.sort.detailed : name === 'near' && app.me && !app.accuracy ? T.sort.pin : T.sort[name];
  $('sort').innerHTML = names.map(name => `<option value="${name}"${name === f.sort ? ' selected' : ''}>${text(name)}</option>`).join('');
}

const toggle = (list, value) => list.includes(value) ? list.filter(v => v !== value) : [...list, value];
$('tiers').onclick = e => {
  const letter = e.target.closest('button')?.dataset.letter;
  if (!letter) return;
  app.filters.letters = toggle(app.filters.letters, letter);      // первое нажатие оставляет одну букву, следующие добавляют
  on.changed();
  $('tiers').querySelector(`[data-letter="${letter}"]`).focus({preventScroll: true});
};
$('bar').onclick = e => {
  const button = e.target.closest('button'), f = app.filters, todo = button?.dataset.do;
  if (todo === 'filters') return on.panel(!$('more').classList.contains('on'));
  if (todo === 'reset') return on.reset();
  if (todo === 'copy') return copySaved(button);
  if (todo === 'open') f.openNow = !f.openNow;
  if (todo === 'saved') f.savedOnly = !f.savedOnly;
  if (todo) on.changed();
};
$('sel').onchange = e => { app.filters[e.target.id.slice(2)] = e.target.value; on.changed() };
$('dish').onclick = e => {
  const tile = e.target.closest('button')?.dataset.tile;
  if (!tile) return;
  app.filters.tile = tile === 'all' || tile === app.filters.tile ? '' : tile;
  on.changed();
};
async function copySaved(button) {
  const line = p => app.open ? `${p.name}: ${mapsLink(p)}` : `${p.name} (${p.letter}, ${decimal(p.rating)}): ${mapsLink(p)}`;
  try {
    await navigator.clipboard.writeText(app.hits.map(line).join('\n'));
    button.textContent = T.copied;
  } catch { button.textContent = T.notCopied }
}
export const renderTiles = () => {
  $('dish').innerHTML = ['all', ...Object.keys(TILES)].map(tile =>
    `<button data-tile="${tile}"><svg viewBox="0 0 58 50" aria-hidden="true">${PICTURES[tile]}</svg>${T.tile[tile]}</button>`).join('');
};

/* ---------- список ---------- */
const GROUP_PICTURE = {'кафе и чай': 'coffee', 'бары': 'bar', 'десерты и выпечка': 'sweet', 'зарубежная кухня': 'west'};
function picture(place) {
  const byDish = Object.keys(TILES).find(tile => TILES[tile].dishes?.some(d => place.dishes.includes(d)));
  const name = place.group === 'кафе и чай' && byDish !== 'veg' ? 'coffee' : byDish || GROUP_PICTURE[place.group] || 'rice';
  return `<svg viewBox="0 0 58 50" aria-hidden="true">${PICTURES[name]}</svg>`;
}
/** Чем кормят; если искомое блюдо видно только по отзывам, говорим об этом. */
function whatText(place) {
  const wanted = app.wanted, onlySaid = wanted.size && !place.dishes.some(d => wanted.has(d)) ? place.said.filter(d => wanted.has(d)) : [];
  if (onlySaid.length) return `${T.inReviews} ${onlySaid.slice(0, 2).map(translate).join(', ')}`;
  return [...place.cuisines.slice(0, 2), ...place.dishes.slice(0, 3)].map(translate).join(', ') || translate(place.group);
}
export function row(place, minute) {
  const open = isOpen(place, minute), complaints = place.warnings.includes('bad') || place.warnings.includes('sick');
  const facts = [app.me && distanceText(distance(place, app.me)), priceText(place),
    open === null ? '' : `<span class="${open ? 'open' : 'shut'}">${open ? T.isOpen : T.isShut}</span>`, escape(place.ward),
    complaints && `<span class="shut">${T.complaints}</span>`];
  return `<button class="row ${letterClass(place.letter)}${place === app.card ? ' on' : ''}" data-id="${escape(place.id)}">
    <span class="lv">${app.open ? picture(place) : place.letter}</span>
    <h3>${escape(place.name.length > 60 ? place.short : place.name)}${app.saved.has(place.id) ? ' ★' : ''}</h3>
    ${app.open ? '' : `<span class="r">★ ${decimal(place.rating)}<i>${T.reviews(place.reviews)}</i></span>`}
    <small>${escape(capital(whatText(place)))}</small><small>${facts.filter(Boolean).join(' · ')}</small></button>`;
}

export function renderList() {
  const partial = phone.matches ? area.only && map.visible() : map.visible();
  const list = partial ? app.hits.filter(map.inView) : app.hits, minute = now(), total = app.hits.length;
  $('cnt').innerHTML = !phone.matches ? T.onMapCount(list.length, total)
    : partial ? `${T.inPart(list.length)} <button data-do="city">${T.wholeCity}</button>` : T.found(list.length);
  $('done').textContent = T.showFound(total);
  const firstOther = app.cut < 0 ? null : new Set(app.hits.slice(app.cut)), cut = firstOther ? list.findIndex(p => firstOther.has(p)) : -1;
  const rows = list.slice(0, shown).map((place, i) => `${i === cut ? `<li class="cut">${T.otherLetters}</li>` : ''}<li>${row(place, minute)}</li>`);
  if (shown >= list.length) rows.push(ending(list.length, total));
  $('list').innerHTML = rows.join('');
}
function ending(count, total) {
  const button = (todo, text) => `<button class="chip" data-do="${todo}">${text}</button>`;
  const text = count ? '' : total ? T.emptyArea : app.others ? T.emptyLetters : T.empty;
  const action = !count && total ? button('city', T.showAll) : app.others ? button('others', T.showOthers(app.others)) : count ? '' : button('reset', T.reset);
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
$('cnt').onclick = e => { if (e.target.dataset.do === 'city') wholeCity() };
$('list').onclick = e => {
  const button = e.target.closest('button'), todo = button?.dataset.do;
  if (button?.dataset.id) return on.open(app.byId.get(button.dataset.id));
  if (todo === 'city') wholeCity();
  if (todo === 'reset') on.reset();
  if (todo === 'others') { app.filters.letters = [...LETTERS]; on.changed() }
};
