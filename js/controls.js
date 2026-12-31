/* Всё, чем выбирают места: лента блюд, буквы, кнопки, фильтры и сортировка. */
import {$, app, escape} from './state.js';
import {T, capital, number, translate} from './i18n.js';
import {LETTERS, PERKS, PRICE_BANDS, SORTS, TILES, choices, letterClass, letterMark, shownLetters, toggle} from './search.js';
import {SHIFTS, now, shiftsOf} from './place.js';
import {MANY, nameOf, openPicker} from './picker.js';
import {PICTURES} from './pictures.js';

const FIELDS = ['cuisine', 'dish', 'not', 'ward', 'price', 'shift'];
/** changed: выбор сменился; reset: нажали «Сбросить»; panel: открыть или закрыть фильтры. */
export const on = {changed() {}, reset() {}, panel() {}};

const pressed = value => `aria-pressed="${!!value}"`;
const chip = (data, text, active) => `<button class="chip" ${data}${active === undefined ? '' : ' ' + pressed(active)}>${text}</button>`;
/** Сколько отмечено. «Не хочу» не считаем: этот список живёт дольше остальных, и о нём говорит «скрыто». */
const activeFilters = f => [f.cuisine, f.dish, f.ward, f.perks].flat().length + !!f.price + !!f.shift;

const barButton = todo => $('bar').querySelector(`[data-do=${todo}]`);
function drawButton(todo, text, active) {
  const button = barButton(todo);
  button.textContent = text;
  if (active !== undefined) button.setAttribute('aria-pressed', active);
}
export function renderControls() {
  const f = app.filters, letters = shownLetters(f), count = activeFilters(f);
  $('tiers').innerHTML = app.open ? '' : LETTERS.map(l =>
    `<button class="${letterClass(l)}" data-letter="${l}" ${pressed(letters.includes(l))} title="${T.letter[l].title}"><b>${letterMark(l)}</b>${T.letter[l].name}</button>`).join('');
  drawButton('open', T.openNow, f.openNow);
  drawButton('filters', T.filters + (count ? ': ' + count : ''), $('more').classList.contains('on'));
  drawButton('reset', T.reset);
  barButton('reset').hidden = !(count || f.text || f.tile.length || f.tag || f.letters.length);
  $('fbtn').querySelector('i').textContent = count || '';
  markTiles(f.tile.length ? f.tile : ['all']);
  renderFields();
}

/* ---------- лента блюд ---------- */
export const renderTiles = () => {
  $('dish').innerHTML = ['all', ...Object.keys(TILES)].map(tile =>
    `<button data-tile="${tile}"><svg viewBox="0 0 58 50" aria-hidden="true">${PICTURES[tile]}</svg>${T.tile[tile]}</button>`).join('');
};
function markTiles(tiles) {
  let added = null;
  for (const button of $('dish').children) {
    const chosen = tiles.includes(button.dataset.tile);
    if (chosen && button.getAttribute('aria-pressed') !== 'true') added ??= button;
    button.setAttribute('aria-pressed', chosen);
  }
  if (added) showTile(added);
}
/** Прокручивает ленту так, чтобы выбранную плитку было видно. */
export function showTile(chosen = $('dish').querySelector('[aria-pressed=true]')) {
  $('dish').scrollLeft = chosen.offsetLeft - ($('dish').clientWidth - chosen.offsetWidth) / 2;
}
$('dish').onclick = e => {
  const tile = e.target.closest('button')?.dataset.tile;
  if (!tile) return;
  app.filters = tile === 'all' ? {...app.filters, tile: []} : toggle(app.filters, 'tile', tile);
  on.changed();
};

/* ---------- фильтры ---------- */
/** Поле, где можно отметить несколько вариантов, выглядит как соседние списки, но открывает окно. */
function manyField(name) {
  const chosen = app.filters[name].map(nameOf), rest = chosen.length - 2;
  const text = chosen.slice(0, 2).join(', ') + (rest > 0 ? ' +' + rest : '') || capital(name === 'ward' ? T.wholeCity : name === 'not' ? T.nothing : T.any);
  return `<label for="f-${name}">${T.filter[name]}<button id="f-${name}" class="many${chosen.length ? ' chosen' : ''}" aria-haspopup="dialog" aria-label="${T.filter[name]}: ${escape(text)}"><span>${escape(text)}</span></button></label>`;
}
function selectField(name, options) {
  const chosen = app.filters[name];
  if (!options.length) return '';
  return `<label>${T.filter[name]}<select id="f-${name}"${chosen ? ' class="chosen"' : ''}>${[['', capital(T.any)], ...options].map(([v, text]) =>
    `<option value="${v}"${v === chosen ? ' selected' : ''}>${escape(text)}</option>`).join('')}</select></label>`;
}
function renderFields() {
  const f = app.filters, context = {minute: now()}, places = choices(app.places, f, 'shift', context);
  const shifts = Object.keys(SHIFTS).map(name => [name, places.filter(p => shiftsOf(p).includes(name)).length]).filter(([name, n]) => n || name === f.shift);
  const options = {price: app.open ? [] : Object.keys(PRICE_BANDS).map((key, i) => [key, capital(T.band[i])]),
    shift: shifts.map(([name, n]) => [name, `${T.shift[name]} (${number(n)})`])};
  $('sel').innerHTML = FIELDS.map(name => name in MANY ? manyField(name) : selectField(name, options[name])).join('');
  const left = choices(app.places, f, '', context), perks = PERKS.map(perk => [perk, left.filter(p => p.perks.includes(perk)).length]);
  $('perks').innerHTML = `<h3>${T.row.perks}</h3>` + perks.filter(([perk, n]) => n || f.perks.includes(perk)).map(([perk, n]) =>
    chip(`data-perk="${perk}"`, `${capital(translate(perk))} (${number(n)})`, f.perks.includes(perk))).join('') + `<p>${T.perksNote}</p>`;
}
$('sel').onchange = e => { app.filters[e.target.id.slice(2)] = e.target.value; on.changed() };
$('sel').onclick = e => {
  const field = e.target.closest('.many');
  if (field) openPicker(field.id.slice(2));
};
$('perks').onclick = e => {
  const perk = e.target.closest('button')?.dataset.perk;
  if (!perk) return;
  app.filters = toggle(app.filters, 'perks', perk);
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
  const letter = e.target.closest('button')?.dataset.letter;
  if (!letter) return;
  app.filters = toggle(app.filters, 'letters', letter);      // первое нажатие оставляет одну букву, следующие добавляют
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
