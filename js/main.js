/* Сборка страницы: загрузка, связи между частями, кнопка «Назад» на телефоне. */
import {$, app, phone} from './state.js';
import {T, decimal, lang, switchLanguage} from './i18n.js';
import {recall, remember} from './storage.js';
import {LETTERS, MINE, NO_FILTERS, PERKS, PRICE_BANDS, TILES, USUAL, prepare, search, warmUp} from './search.js';
import {SHIFTS, now, shortName} from './place.js';
import {say} from './message.js';
import * as map from './map.js';
import * as here from './here.js';
import * as myPlaces from './mine.js';
import * as controls from './controls.js';
import * as list from './list.js';
import * as card from './card.js';
import * as about from './about.js';
import * as lock from './lock.js';
import * as share from './share.js';
import * as install from './install.js';

const body = document.body, page = document.documentElement;
const mapOpen = () => body.classList.contains('map'), aboutOpen = () => !$('how').hidden, panelOpen = () => $('more').classList.contains('on');

/* ---------- поиск ---------- */
function runSearch() {
  const result = search(app.places, app.filters, {me: app.me, minute: now()});
  Object.assign(app, result);
}
/** Фильтры или точка изменились: ищем заново и показываем с начала. */
function refresh() {
  runSearch();
  remember('filters', app.filters);
  list.toFirstPage();
  controls.renderControls();
  if (map.view.width) {
    if (app.named.some(p => !map.inView(p))) showAll(app.named);
    else if (app.hits.length && !app.hits.some(map.inView)) showAll(app.hits);
  }
  if (app.picked && !app.hits.includes(app.picked)) pick(null);
  list.renderList();
  $('list').scrollTop = 0;
  const top = $('dish').offsetTop + $('dish').offsetHeight - $('find').offsetHeight;
  if (phone.matches && !mapOpen() && scrollY > top) scrollTo(0, top);
  map.paint();
}
function showAll(places) { list.area.only = false; map.fit(places) }
const reset = () => clearFilters('');
/** Снимает фильтры, а слова поиска оставляет какие сказано. */
function clearFilters(text) {
  app.filters = {...NO_FILTERS, text, sort: app.me ? 'near' : 'best'};
  $('q').value = text;
  controls.renderSort();
  closeCard();
  refresh();
}
let typing = 0;
$('q').oninput = () => {
  clearTimeout(typing);
  typing = setTimeout(() => { app.filters.text = $('q').value; closeCard(); refresh() }, 160);
};
$('sort').onchange = () => {
  const wanted = $('sort').value;
  if (wanted === 'near' && !app.me) { $('sort').value = app.filters.sort; return here.ask() }
  app.filters.sort = wanted;
  refresh();
};
controls.on.changed = () => { closeCard(); refresh() };
controls.on.reset = list.on.reset = reset;
controls.on.panel = showPanel;
controls.on.loaded = refresh;
list.on.open = place => openCard(place, true);
list.on.unfilter = () => clearFilters(app.filters.text);
list.on.others = () => { app.filters.letters = [...LETTERS]; controls.on.changed() };

here.on.changed = sortByDistance => {
  app.waitingForMe = false;
  if (sortByDistance) app.filters.sort = app.me ? 'near' : 'best';
  here.markButtons();
  controls.renderSort();
  list.area.only = false;
  if (app.card) card.renderCard();
  refresh();
};
here.on.openMap = () => { closeCard(); if (phone.matches && !mapOpen()) { remind(); showMap(true) } };

/* ---------- карта ---------- */
let settling = 0;
map.on.move = () => {
  list.area.only = phone.matches && mapOpen();
  clearTimeout(settling);
  settling = setTimeout(() => { list.toFirstPage(); list.renderList() }, 120);
};
map.on.press = place => phone.matches ? pick(place) : place ? openCard(place) : closeCard();

/** Телефон: выбранная точка показывается строкой внизу карты. */
function pick(place) {
  app.picked = place;
  $('peek').className = place ? 'on' : '';
  $('peek').innerHTML = place ? list.row(place, now()) : '';
  map.paint();
}
$('peek').onclick = () => app.picked && openCard(app.picked);

let listTop = 0;
function showMap(open) {
  if (open === mapOpen()) return;
  if (open) listTop = scrollY; else pick(null);
  body.classList.toggle('map', open);
  $('mode').textContent = open ? T.toList : T.toMap;
  controls.showTile();
  if (open) return map.resize();
  list.renderList();
  scrollTo(0, list.area.only ? 0 : listTop);
}
$('mode').onclick = () => { if (mapOpen()) { showMap(false); unwind() } else { remind(); showMap(true) } };
phone.addEventListener('change', () => { if (!phone.matches) showMap(false); map.resize(); list.renderList() });

/* ---------- карточка ---------- */
function openCard(place, center = false) {
  here.closeMenu();
  here.cancelPin();
  install.hide();
  if (!app.card) remind();
  app.card = place;
  app.hover = null;
  $('tip').style.display = 'none';
  if (phone.matches) page.style.overflow = 'hidden';
  else if (center) map.moveTo(place, .7);
  else if (!map.inView(place)) map.moveTo(place);
  card.renderCard();
  $('card').scrollTop = 0;
  list.renderList();
  map.paint();
}
function closeCard({byBack = false} = {}) {
  if (!app.card) return;
  const {id} = app.card, top = scrollY;
  app.card = null;
  $('card').className = '';
  page.style.overflow = '';
  if (phone.matches && !byBack) unwind();
  list.renderList();
  map.paint();
  if (phone.matches) scrollTo(0, top);
  $('list').querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({preventScroll: true});
  install.offerAfterCard();
}
card.on.close = () => closeCard();
card.on.how = () => openAbout();
card.on.changed = () => {
  runSearch();
  card.renderCard();
  controls.renderControls();
  list.renderList();
  pick(app.picked);
};
card.on.map = () => {
  const place = app.card, wasMap = mapOpen();
  closeCard({byBack: !wasMap});      // если карта ещё закрыта, запись «Назад» от карточки достаётся ей
  if (!wasMap) showMap(true);
  map.moveTo(place, .9);
  pick(place);
};

/* ---------- «Назад» на телефоне закрывает карточку, карту или фильтры, а не страницу ---------- */
let steps = 0, ignore = 0;
function remind() {
  if (!phone.matches) return;
  try { history.pushState({step: ++steps}, '') } catch { steps = 0 }
}
function unwind() {
  if (!steps) return;
  steps--;
  ignore++;
  history.back();
}
addEventListener('popstate', () => {
  if (ignore) { ignore--; return }
  if (location.hash === '#how' || aboutOpen() || !steps) return;
  steps--;
  if ($('share').open) closeShareByBack();
  else if (app.card) closeCard({byBack: true});
  else if (panelOpen()) showPanel(false, true);
  else showMap(false);
});

/* ---------- «Поделиться» ---------- */
let shareByBack = false;
$('open-share').onclick = () => { remind(); share.openShare() };
$('share').onclose = () => { shareByBack ? shareByBack = false : unwind() };
function closeShareByBack() { shareByBack = true; $('share').close() }

/* ---------- фильтры ---------- */
function showPanel(open, byBack = false) {
  if (open === panelOpen()) return;
  $('more').classList.toggle('on', open);
  if (phone.matches) {
    page.style.overflow = open ? 'hidden' : '';
    if (open) remind(); else if (!byBack) unwind();
  }
  controls.renderControls();
}
$('fbtn').onclick = () => showPanel(true);
$('done').onclick = () => showPanel(false);
$('mh').querySelector('button').onclick = reset;

addEventListener('keydown', e => {
  if (e.key !== 'Escape' || $('share').open) return;
  if (here.closeMenu()) here.focusButton();
  else if (here.cancelPin()) return;
  else if (aboutOpen()) closeAbout();
  else if (app.card) closeCard();
  else showPanel(false);
});

/* ---------- раздел «Как это работает» живёт по адресу #how ---------- */
let cameFromPage = false;
function openAbout() { cameFromPage = true; location.hash = 'how' }
function closeAbout() {
  if (cameFromPage) { cameFromPage = false; return history.back() }
  history.replaceState(null, '', location.pathname + location.search);
  route();
}
function route() {
  const open = location.hash === '#how';
  if (open === aboutOpen()) return;
  $('how').hidden = !open;
  page.style.overflow = open || app.card && phone.matches ? 'hidden' : '';
  if (!open) { cameFromPage = false; return $('open-how').focus({preventScroll: true}) }
  install.hide();
  about.renderAbout();
  $('how').scrollTop = 0;
  $('ht').focus({preventScroll: true});
}
addEventListener('hashchange', route);
$('open-how').onclick = openAbout;
about.on.back = closeAbout;
about.on.language = changeLanguage;

/* ---------- слова ---------- */
function writeWords() {
  page.lang = lang;
  document.title = $('title').textContent = T.title;
  $('q').placeholder = T.find;
  $('lang').textContent = T.other;
  $('mode').textContent = mapOpen() ? T.toList : T.toMap;
  $('mh').querySelector('b').textContent = T.filters;
  $('mh').querySelector('button').textContent = T.reset;
  $('credit').innerHTML = app.open ? T.creditOpen : T.credit;
  const labels = {'open-how': app.open ? T.about.title : T.how, 'open-share': T.share.button, q: T.find, lang: T.otherLanguage, dish: T.dishes, tiers: T.lettersLabel, perks: T.row.perks, fbtn: T.filters, map: T.mapLabel, sort: T.sortBy, zin: T.zoomIn, zout: T.zoomOut, here: T.here, near: T.here};
  for (const [id, text] of Object.entries(labels)) $(id).setAttribute('aria-label', text);
  for (const id of ['open-how', 'open-share']) $(id).querySelector('span').textContent = $(id).title = labels[id];
  for (const id of ['zin', 'zout', 'here', 'near', 'fbtn', 'sort']) $(id).title = labels[id];
  writeHint();
  controls.renderTiles();
  controls.renderSort();
  controls.renderControls();
}
const hintKey = () => app.open ? 'hint-open' : 'hint-letters';
function writeHint() {
  $('hint').innerHTML = `<p>${app.open ? T.hintOpen : T.hint}</p><button aria-label="${T.gotIt}">×</button>`;
  $('hint').classList.toggle('on', !recall(hintKey()));
}
const closeHint = () => { remember(hintKey(), true); $('hint').classList.remove('on') };
$('hint').onclick = e => { if (e.target.closest('button')) closeHint() };
$('tiers').addEventListener('click', closeHint);      // буквой уже воспользовались, подсказка не нужна
function changeLanguage() {
  switchLanguage();
  here.closeMenu();
  install.hide();
  if (here.cancelPin()) here.dropPin(); else say('');
  writeWords();
  list.renderList();
  if (app.picked) pick(app.picked);
  if (app.card) card.renderCard();
  map.paint();
  if (aboutOpen()) { const top = $('how').scrollTop; about.renderAbout(); $('how').scrollTop = top }
}
$('lang').onclick = changeLanguage;

/* ---------- запуск ---------- */
/** Скачивает файл, показывая, сколько уже получено. */
async function load(name) {
  const reply = await fetch(name), parts = [];
  if (!reply.ok) throw Error(name);
  let size = 0;
  for (const reader = reply.body.getReader(); ;) {
    const {done, value} = await reader.read();
    if (done) return new Blob(parts);
    parts.push(value);
    size += value.length;
    $('got').textContent = `${decimal(size / 1e6)} ${T.megabytes}`;
  }
}
const loadJson = async name => JSON.parse(await (await load(name)).text());

/** Запомненные фильтры могли остаться от прежних данных: незнакомые значения сбрасываем. */
function restoreFilters() {
  const kept = {...NO_FILTERS, ...recall('filters', {})}, known = field => new Set(app.places.flatMap(p => p[field]));
  const fine = {
    text: typeof kept.text === 'string', tile: kept.tile in TILES, cuisine: known('cuisines').has(kept.cuisine),
    dish: known('dishes').has(kept.dish) || known('said').has(kept.dish), ward: known('ward').has(kept.ward), price: !app.open && kept.price in PRICE_BANDS,
    shift: kept.shift in SHIFTS, openNow: kept.openNow === true, perks: Array.isArray(kept.perks) && kept.perks.every(perk => PERKS.includes(perk)), sort: true,
    mine: MINE.includes(kept.mine), tag: MINE.includes(kept.mine) && myPlaces.allTags().some(([tag]) => tag === kept.tag),
    letters: Array.isArray(kept.letters) && kept.letters.every(l => LETTERS.includes(l))};
  app.filters = Object.fromEntries(Object.keys(NO_FILTERS).map(name => [name, fine[name] ? kept[name] : NO_FILTERS[name]]));
}
async function start() {
  const base = await loadJson('base.json'), full = await lock.unlock(load);
  app.open = !full;
  app.meta = full?.meta || {};
  app.places = full?.places || await loadJson('open.json').then(data => data.places);
  app.places.forEach((place, i) => { prepare(place, i).short = shortName(place.name); app.byId.set(place.id, place) });
  body.classList.toggle('free', app.open);
  myPlaces.restore();
  restoreFilters();
  const nearFirst = app.filters.sort === 'near';
  here.restore(nearFirst);
  app.waitingForMe = nearFirst && !app.me;
  here.markButtons();
  $('q').value = app.filters.text;
  writeWords();
  runSearch();
  map.start(base, app.places);
  map.fit(app.me && nearFirst ? app.hits.slice(0, 60) : app.places.filter(p => !p.letter || USUAL.includes(p.letter)));
  $('load').remove();
  map.resize();
  list.renderList();
  route();
  setTimeout(warmUp, 1000, app.places);
  setInterval(() => { if (!document.hidden && app.filters.openNow) { runSearch(); list.renderList(); map.paint() } }, 60_000);
}
start().catch(error => { console.error(error); if ($('got')) $('got').textContent = T.failed });
