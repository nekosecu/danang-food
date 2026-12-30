/* Всё, чем выбирают места: лента блюд, буквы, кнопки, фильтры и сортировка. */
import {$, app, escape} from './state.js';
import {T, capital, number, translate} from './i18n.js';
import {LETTERS, PERKS, PRICE_BANDS, SORTS, TILES, choices, letterClass, letterMark, shownLetters} from './search.js';
import {SHIFTS, now, shiftsOf} from './place.js';
import {PICTURES} from './pictures.js';

const SELECTS = ['cuisine', 'dish', 'price', 'ward', 'shift'];
/** changed: выбор сменился; reset: нажали «Сбросить»; panel: открыть или закрыть фильтры. */
export const on = {changed() {}, reset() {}, panel() {}};

const pressed = value => `aria-pressed="${!!value}"`;
const chip = (data, text, active) => `<button class="chip" ${data}${active === undefined ? '' : ' ' + pressed(active)}>${text}</button>`;
const activeFilters = () => SELECTS.filter(name => app.filters[name]).length + app.filters.perks.length;
const toggle = (list, value) => list.includes(value) ? list.filter(v => v !== value) : [...list, value];

const barButton = todo => $('bar').querySelector(`[data-do=${todo}]`);
function drawButton(todo, text, active) {
  const button = barButton(todo);
  button.textContent = text;
  if (active !== undefined) button.setAttribute('aria-pressed', active);
}
export function renderControls() {
  const f = app.filters, letters = shownLetters(f), count = activeFilters();
  $('tiers').innerHTML = app.open ? '' : LETTERS.map(l =>
    `<button class="${letterClass(l)}" data-letter="${l}" ${pressed(letters.includes(l))} title="${T.letter[l].title}"><b>${letterMark(l)}</b>${T.letter[l].name}</button>`).join('');
  drawButton('open', T.openNow, f.openNow);
  drawButton('filters', T.filters + (count ? ': ' + count : ''), $('more').classList.contains('on'));
  drawButton('reset', T.reset);
  barButton('reset').hidden = !(count || f.text || f.tile || f.tag || f.letters.length);
  $('fbtn').querySelector('i').textContent = count || '';
  markTile(f.tile || 'all');
  renderSelects();
}

/* ---------- лента блюд ---------- */
export const renderTiles = () => {
  $('dish').innerHTML = ['all', ...Object.keys(TILES)].map(tile =>
    `<button data-tile="${tile}"><svg viewBox="0 0 58 50" aria-hidden="true">${PICTURES[tile]}</svg>${T.tile[tile]}</button>`).join('');
};
function markTile(tile) {
  const chosen = $('dish').querySelector(`[data-tile=${tile}]`);
  if (chosen.getAttribute('aria-pressed') === 'true') return;
  for (const button of $('dish').children) button.setAttribute('aria-pressed', button === chosen);
  showTile();
}
/** Прокручивает ленту так, чтобы выбранную плитку было видно. */
export function showTile() {
  const ribbon = $('dish'), chosen = ribbon.querySelector('[aria-pressed=true]');
  ribbon.scrollLeft = chosen.offsetLeft - (ribbon.clientWidth - chosen.offsetWidth) / 2;
}
$('dish').onclick = e => {
  const tile = e.target.closest('button')?.dataset.tile;
  if (!tile) return;
  app.filters.tile = tile === 'all' || tile === app.filters.tile ? '' : tile;
  on.changed();
};

/* ---------- фильтры ---------- */
function renderSelects() {
  const f = app.filters, context = {minute: now()};
  const count = (name, values) => {
    const found = new Map();
    for (const place of choices(app.places, f, name, context)) for (const v of new Set(values(place))) found.set(v, (found.get(v) || 0) + 1);
    return found;
  };
  const options = (name, values) => [...count(name, values)].sort((a, b) => b[1] - a[1]).map(([v, n]) => [v, `${capital(translate(v))} (${number(n)})`]);
  const shifts = count('shift', shiftsOf);
  const lists = {cuisine: options('cuisine', p => p.cuisines), ward: options('ward', p => [p.ward]),
    dish: options('dish', p => [...p.dishes, ...p.said]).filter(([dish]) => !TILES.veg.dishes.includes(dish)),      // это не блюдо, для него есть плитка
    price: app.open ? [] : Object.keys(PRICE_BANDS).map((key, i) => [key, capital(T.band[i])]),
    shift: Object.keys(SHIFTS).filter(name => shifts.has(name)).map(name => [name, `${T.shift[name]} (${number(shifts.get(name))})`])};
  $('sel').innerHTML = SELECTS.filter(name => lists[name].length || f[name]).map(name => {
    if (f[name] && !lists[name].some(([v]) => v === f[name])) lists[name].unshift([f[name], T.shift[f[name]] || capital(translate(f[name]))]);
    const all = [['', capital(name === 'ward' ? T.wholeCity : T.any)], ...lists[name]];
    return `<label>${T.filter[name]}<select id="f-${name}">${all.map(([v, text]) =>
      `<option value="${escape(v)}"${v === f[name] ? ' selected' : ''}>${escape(text)}</option>`).join('')}</select></label>`;
  }).join('');
  const left = choices(app.places, f, '', context), perks = PERKS.map(perk => [perk, left.filter(p => p.perks.includes(perk)).length]);
  $('perks').innerHTML = `<h3>${T.row.perks}</h3>` + perks.filter(([perk, n]) => n || f.perks.includes(perk)).map(([perk, n]) =>
    chip(`data-perk="${perk}"`, `${capital(translate(perk))} (${number(n)})`, f.perks.includes(perk))).join('') + `<p>${T.perksNote}</p>`;
}
$('sel').onchange = e => { app.filters[e.target.id.slice(2)] = e.target.value; on.changed() };
$('perks').onclick = e => {
  const perk = e.target.closest('button')?.dataset.perk;
  if (!perk) return;
  app.filters.perks = toggle(app.filters.perks, perk);
  on.changed();
  $('perks').querySelector(`[data-perk="${perk}"]`)?.focus({preventScroll: true});
};

export function renderSort() {
  const names = app.open ? SORTS.open : SORTS.full, f = app.filters;
  if (!names.includes(f.sort) || f.sort === 'near' && !app.me && !app.waitingForMe) f.sort = 'best';
  const text = name => name === 'best' && app.open ? T.sort.detailed : name === 'near' && app.me && !app.accuracy ? T.sort.pin : T.sort[name];
  $('sort').innerHTML = names.map(name => `<option value="${name}"${name === f.sort ? ' selected' : ''}>${text(name)}</option>`).join('');
}

/* ---------- буквы и кнопки ---------- */
$('tiers').onclick = e => {
  const letter = e.target.closest('button')?.dataset.letter, f = app.filters;
  if (!letter) return;
  f.letters = toggle(f.letters, letter);      // первое нажатие оставляет одну букву, следующие добавляют
  on.changed();
  $('tiers').querySelector(`[data-letter="${letter}"]`).focus({preventScroll: true});
};
$('bar').onclick = e => {
  const f = app.filters, todo = e.target.closest('button')?.dataset.do;
  if (todo === 'filters') return on.panel(!$('more').classList.contains('on'));
  if (todo === 'reset') return on.reset();
  if (todo === 'open') f.openNow = !f.openNow;
  if (todo) on.changed();
};
