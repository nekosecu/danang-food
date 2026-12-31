/* Сборка страницы: загрузка, связи между частями, кнопка «Назад» на телефоне. */
import {$, app, phone} from './state.js';
import {T, decimal, lang, switchLanguage} from './i18n.js';
import {recall, remember} from './storage.js';
import {LETTERS, NO_FILTERS, PERKS, PRICE_BANDS, TILES, USUAL, prepare, search, warmUp} from './search.js';
import {SHIFTS, now, shortName} from './place.js';
import {say} from './message.js';
import * as map from './map.js';
import * as here from './here.js';
import * as myPlaces from './mine.js';
import * as lists from './lists.js';
import * as controls from './controls.js';
import * as picker from './picker.js';
import * as panel from './my-panel.js';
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
  if (!app.filters.mine) remember('filters', app.filters);
  list.toFirstPage();
  controls.renderControls();
  panel.renderPanel();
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
/** Снимает фильтры, а слова поиска оставляет какие сказано. Список «Не хочу» остаётся: вкусы меняются реже, чем планы на обед. */
function clearFilters(text) {
  const {mine, list, not} = app.filters;
  app.filters = {...NO_FILTERS, text, not, mine, list, sort: app.me ? 'near' : 'best'};
  $('q').value = text;
  controls.renderSort();
  closeCard();
  refresh();
}
let typing = 0;
$('q').oninput = () => {
  if (lists.isLink($('q').value)) return openShared($('q').value);      // приложение на iPhone ссылок не перехватывает, туда её вставляют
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
picker.on.changed = controls.on.changed;
picker.on.opened = () => remind();
panel.on.changed = controls.on.changed;
panel.on.loaded = refresh;
panel.on.map = () => go(app.filters, true);
panel.on.share = () => { remind(); share.openListShare() };
list.on.save = panel.save;
list.on.load = panel.load;
list.on.open = place => openCard(place, true);
list.on.unfilter = () => clearFilters(app.filters.text);
list.on.refused = () => picker.openPicker('not');
list.on.others = () => { app.filters.letters = [...LETTERS]; controls.on.changed() };

here.on.changed = sortByDistance => {
  app.waitingForMe = false;
  if (sortByDistance) app.filters.sort = app.me ? 'near' : 'best';
  here.markButton();
  controls.renderSort();
  list.area.only = false;
  if (app.card) card.renderCard();
  refresh();
};
here.on.openMap = () => go(app.filters.mine ? app.filters : null, true);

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

/* ---------- вкладки: все места или «Мои места», списком или на карте ---------- */
let usual = null, listTop = 0;      // usual: фильтры списка, пока открыты «Мои места»
const tab = () => app.filters.mine ? 'mine' : mapOpen() ? 'map' : 'list';
function renderTabs() {
  const count = panel.ownCount(), names = {list: phone.matches ? T.tab.list : T.tab.all, map: T.tab.map, mine: T.tab.mine + (count ? ` ${count}` : '')};
  for (const button of $('tabs').children) {
    button.querySelector('span').textContent = names[button.dataset.tab];
    button.setAttribute('aria-pressed', button.dataset.tab === tab());
  }
}
$('tabs').onclick = e => {
  const wanted = e.target.closest('button')?.dataset.tab;
  if (wanted) go(wanted !== 'mine' ? null : app.filters.mine ? app.filters : {...NO_FILTERS, mine: 'all', sort: app.filters.sort}, wanted === 'map');
};
/** filters: что показать из «Моих мест»; null возвращает список с прежними фильтрами. */
function openSection(filters) {
  if (filters === (usual ? app.filters : null)) return;
  if (filters) usual ??= app.filters;
  app.filters = filters || usual;
  if (!filters) usual = null;
  $('q').value = app.filters.text;
  list.area.only = false;
  body.classList.toggle('my', !!filters);
  controls.renderSort();
  refresh();
  if (filters && app.hits.length && map.view.width) showAll(app.hits);
  if (phone.matches) scrollTo(0, 0);
}
/** Сколько раз нужно нажать «Назад», чтобы вернуться к списку. */
const depth = () => [usual, mapOpen(), app.card, panelOpen()].filter(Boolean).length;
function go(filters, onMap = false) {
  const before = depth();
  closeCard({byBack: true});
  showPanel(false, true);
  openSection(filters);
  if (phone.matches) showMap(onMap);
  const more = depth() - before;
  if (more > 0) remind(more); else unwind(-more);
  renderTabs();
}
function showMap(open) {
  if (open === mapOpen()) return;
  if (open) listTop = scrollY; else pick(null);
  body.classList.toggle('map', open);
  controls.showTile();
  renderTabs();
  if (open) return map.resize();
  list.renderList();
  scrollTo(0, list.area.only ? 0 : listTop);
}
phone.addEventListener('change', () => { if (!phone.matches) showMap(false); renderTabs(); panel.renderPanel(); map.resize(); list.renderList() });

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
  panel.renderPanel();
  renderTabs();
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
/* steps: сколько раз «Назад» должно сработать внутри страницы; made: сколько записей для этого уже есть в истории браузера.
   Возвращается браузер не сразу, поэтому при быстрых нажатиях новая запись ждёт, пока он закончит. */
let steps = 0, made = 0, returning = false;
function remind(count = 1) {
  if (!phone.matches) return;
  steps += count;
  settle();
}
function unwind(count = 1) {
  steps = Math.max(0, steps - count);
  settle();
}
function settle() {
  if (returning) return;
  if (made > steps) {
    returning = true;
    history.go(steps - made);
    made = steps;
  }
  try { while (made < steps) history.pushState({step: ++made}, '') } catch { steps = made = 0 }
}
addEventListener('popstate', () => {
  if (returning) { returning = false; return settle() }
  if (location.hash === '#how' || lists.isLink(location.hash) || aboutOpen() || !made) return;
  made--;
  steps--;
  if (openWindow()) closeByBack();
  else if (app.card) closeCard({byBack: true});
  else if (panelOpen()) showPanel(false, true);
  else if (mapOpen()) showMap(false);
  else openSection(null);
  renderTabs();
});

/* ---------- «Поделиться» ---------- */
$('open-share').onclick = () => { remind(); share.openShare() };

/* ---------- окна поверх страницы: «Поделиться» и выбор вариантов ---------- */
let windowByBack = false;
const windows = [$('share'), $('choose')], openWindow = () => windows.find(w => w.open);
for (const each of windows) each.onclose = () => { windowByBack ? windowByBack = false : unwind() };
function closeByBack() { windowByBack = true; openWindow().close() }

/* ---------- подборка друга по ссылке ---------- */
/** Запоминает подборку и возвращает фильтры, с которыми её показать; null, если ссылка испорчена. */
async function receive(link) {
  const list = await lists.fromLink(link);
  if (lists.isLink(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  if (!list) { say(T.lists.broken); return null }
  if (list.author === lists.author().id) { say(T.lists.yours); return {...NO_FILTERS, mine: 'all'} }
  const key = lists.keep(list);
  lists.locate(app.places, app.byId);
  return {...NO_FILTERS, mine: 'list', list: key};
}
/** Ссылку открыли, когда карта уже работает. */
async function openShared(link) {
  const filters = await receive(link);
  if ($('q').value) $('q').value = app.filters.text = '';
  if (aboutOpen()) route();
  filters ? go(filters) : refresh();
}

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
  if (e.key !== 'Escape' || openWindow()) return;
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
addEventListener('hashchange', () => lists.isLink(location.hash) ? openShared(location.hash) : route());
$('open-how').onclick = openAbout;
about.on.back = closeAbout;
about.on.language = changeLanguage;

/* ---------- слова ---------- */
function writeWords() {
  page.lang = lang;
  document.title = $('title').textContent = T.title;
  $('q').placeholder = T.find;
  $('lang').textContent = T.other;
  $('mh').querySelector('b').textContent = T.filters;
  $('mh').querySelector('button').textContent = T.reset;
  $('credit').innerHTML = app.open ? T.creditOpen : T.credit;
  const labels = {'open-how': app.open ? T.about.title : T.how, 'open-share': T.share.button, q: T.find, lang: T.otherLanguage, dish: T.dishes, tiers: T.lettersLabel, tabs: T.tab.all, perks: T.row.perks, fbtn: T.filters, map: T.mapLabel, sort: T.sortBy, zin: T.zoomIn, zout: T.zoomOut, here: T.here};
  for (const [id, text] of Object.entries(labels)) $(id).setAttribute('aria-label', text);
  for (const id of ['open-how', 'open-share']) $(id).querySelector('span').textContent = $(id).title = labels[id];
  for (const id of ['zin', 'zout', 'here', 'fbtn', 'sort']) $(id).title = labels[id];
  writeHint();
  controls.renderTiles();
  controls.renderSort();
  controls.renderControls();
  panel.renderPanel();
  renderTabs();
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
$('fonts').media = 'all';      // в разметке шрифты помечены «для печати», чтобы первый кадр их не ждал
let received = 0;
/** Скачивает файл, показывая, сколько уже получено. */
async function load(name) {
  const reply = await fetch(name), parts = [];
  if (!reply.ok) throw Error(name);
  for (const reader = reply.body.getReader(); ;) {
    const {done, value} = await reader.read();
    if (done) return new Blob(parts);
    parts.push(value);
    received += value.length;
    $('got').textContent = `${decimal(received / 1e6)} ${T.megabytes}`;
  }
}
const loadJson = async name => JSON.parse(await (await load(name)).text());

/** Запомненные фильтры могли остаться от прежних данных: незнакомые значения сбрасываем. */
function restoreFilters() {
  const kept = {...NO_FILTERS, ...recall('filters', {})}, known = field => new Set(app.places.flatMap(p => p[field]));
  const cuisines = known('cuisines'), dishes = known('dishes'), wards = known('ward');
  // прежние версии хранили один вариант строкой, а не списком
  const only = (name, fits) => { kept[name] = [kept[name]].flat().filter(value => typeof value === 'string' && fits(value)) };
  only('tile', tile => tile in TILES);
  only('cuisine', cuisine => cuisines.has(cuisine));
  only('dish', dish => dishes.has(dish));
  only('ward', ward => wards.has(ward));
  only('not', food => food);      // не сверяем: в общей версии карты этих блюд может не быть, а список должен уцелеть
  const fine = {
    text: typeof kept.text === 'string', tile: true, cuisine: true, dish: true, ward: true, not: true, price: !app.open && kept.price in PRICE_BANDS,
    shift: kept.shift in SHIFTS, openNow: kept.openNow === true, perks: Array.isArray(kept.perks) && kept.perks.every(perk => PERKS.includes(perk)), sort: true,
    letters: Array.isArray(kept.letters) && kept.letters.every(l => LETTERS.includes(l))};
  app.filters = Object.fromEntries(Object.keys(NO_FILTERS).map(name => [name, fine[name] ? kept[name] : NO_FILTERS[name]]));
}
async function start() {
  const link = location.hash;
  const [base, full] = await Promise.all([loadJson('base.json'), lock.unlock(load)]);
  app.open = !full;
  app.meta = full?.meta || {};
  app.places = full?.places || await loadJson('open.json').then(data => data.places);
  app.places.forEach((place, i) => { prepare(place, i).short = shortName(place.name); app.byId.set(place.id, place) });
  body.classList.toggle('free', app.open);
  myPlaces.restore();
  lists.restore();
  lists.locate(app.places, app.byId);
  restoreFilters();
  const shared = lists.isLink(link) ? await receive(link) : null;
  const nearFirst = app.filters.sort === 'near';
  here.restore(nearFirst);
  app.waitingForMe = nearFirst && !app.me;
  here.markButton();
  $('q').value = app.filters.text;
  writeWords();
  runSearch();
  map.start(base, app.places);
  map.fit(app.me && nearFirst ? app.hits.slice(0, 60) : app.places.filter(p => !p.letter || USUAL.includes(p.letter)));
  $('load').remove();
  map.resize();
  list.renderList();
  if (shared) go(shared); else renderTabs();
  route();
  if (lock.problem() === 'net') say(T.lock.net, T.again, () => location.reload(), true);
  setTimeout(warmUp, 1000, app.places);
  setInterval(() => { if (!document.hidden && app.filters.openNow) { runSearch(); list.renderList(); map.paint() } }, 60_000);
}
start().catch(error => { console.error(error); if ($('got')) { $('got').textContent = T.failed; $('load').className = 'failed' } });
