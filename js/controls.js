/* Всё, чем выбирают места: лента блюд, буквы, кнопки, фильтры, «Мои места» и сортировка. */
import {$, app, escape, phone} from './state.js';
import {T, capital, decimal, number, translate} from './i18n.js';
import {LETTERS, MINE, PERKS, PRICE_BANDS, SORTS, TILES, choices, inMine, letterClass, letterMark, shownLetters} from './search.js';
import {SHIFTS, mapsLink, now, shiftsOf} from './place.js';
import {allTags, fromFile, mine, toFile, verdict} from './mine.js';
import {PICTURES} from './pictures.js';
import {say} from './message.js';

const SELECTS = ['cuisine', 'dish', 'price', 'ward', 'shift'];
/** changed: выбор сменился; reset: нажали «Сбросить»; panel: открыть или закрыть фильтры; loaded: «Мои места» загрузили из копии. */
export const on = {changed() {}, reset() {}, panel() {}, loaded() {}};

const pressed = value => `aria-pressed="${!!value}"`;
const chip = (data, text, active) => `<button class="chip" ${data}${active === undefined ? '' : ' ' + pressed(active)}>${text}</button>`;
const activeFilters = () => SELECTS.filter(name => app.filters[name]).length + app.filters.perks.length;
const toggle = (list, value) => list.includes(value) ? list.filter(v => v !== value) : [...list, value];

export function renderControls() {
  const f = app.filters, letters = shownLetters(f), count = activeFilters(), saved = app.places.filter(p => mine.has(p.id)).length;
  $('tiers').innerHTML = app.open ? '' : LETTERS.map(l =>
    `<button class="${letterClass(l)}" data-letter="${l}" ${pressed(!f.mine && letters.includes(l))} title="${T.letter[l].title}"><b>${letterMark(l)}</b>${T.letter[l].name}</button>`).join('');
  const dirty = count || f.text || f.tile || f.mine || f.letters.length;
  $('bar').innerHTML = chip('data-do="open"', T.openNow, f.openNow)
    + chip('data-do="filters" aria-controls="more"', T.filters + (count ? ': ' + count : ''), $('more').classList.contains('on'))
    + chip('data-do="mine" aria-controls="mine"', T.mine.title + (saved ? ': ' + saved : ''), f.mine)
    + (dirty ? chip('data-do="reset"', T.reset) : '');
  $('fbtn').querySelector('i').textContent = count || '';
  markTile(f.tile || 'all');
  renderSelects();
  renderMine();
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
  $('perks').innerHTML = perks.filter(([perk, n]) => n || f.perks.includes(perk)).map(([perk, n]) =>
    chip(`data-perk="${perk}"`, `${capital(translate(perk))} (${number(n)})`, f.perks.includes(perk))).join('') + `<p>${T.perksNote(app.open)}</p>`;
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
  f.letters = f.mine ? [letter] : toggle(f.letters, letter);      // первое нажатие оставляет одну букву, следующие добавляют
  f.mine = f.tag = '';                                            // «Мои места» показывают все буквы сразу
  on.changed();
  $('tiers').querySelector(`[data-letter="${letter}"]`).focus({preventScroll: true});
};
$('bar').onclick = e => {
  const f = app.filters, todo = e.target.closest('button')?.dataset.do;
  if (todo === 'filters') return on.panel(!$('more').classList.contains('on'));
  if (todo === 'reset') return on.reset();
  if (todo === 'open') f.openNow = !f.openNow;
  if (todo === 'mine') { f.mine = f.mine ? '' : 'all'; f.tag = '' }
  if (todo) on.changed();
};

/* ---------- «Мои места» ---------- */
function renderMine() {
  const f = app.filters, M = T.mine, box = $('mine');
  box.hidden = !f.mine;
  if (!f.mine) return;
  const count = show => app.places.filter(p => inMine(p, show, '')).length;
  const shows = MINE.map(show => [show, count(show)]).filter(([show, n]) => n || show === f.mine);
  const tags = allTags(app.places.filter(p => mine.has(p.id)).map(p => mine.get(p.id)));
  const views = shows.map(([show, n]) => chip(`data-show="${show}"`, `${M.show[show]} (${number(n)})`, f.mine === show));
  const labels = tags.map(([tag, n]) => chip(`data-tag="${escape(tag)}"`, `#${escape(tag)} (${number(n)})`, f.tag === tag));
  box.innerHTML = (mine.size ? `<div>${views.join('')}${labels.join('')}</div>` : `<p>${M.empty}</p>`) + agreement() + missing()
    + `<details${mine.size ? '' : ' open'}><summary>${M.backup}</summary><p>${M.kept}</p><div>${
      mine.size ? chip('data-do="copy"', M.copy) + chip('data-do="save"', M.save) : ''}${chip('data-do="load"', M.load)}</div></details>`;
}
/** Насколько свои оценки сходятся с буквами. */
function agreement() {
  const seen = {same: 0, near: 0, more: 0, less: 0};
  for (const place of app.places) seen[verdict(mine.get(place.id)?.own, place.letter)]++;
  const total = seen.same + seen.near + seen.more + seen.less;
  return total ? `<p><b>${T.mine.agreement(seen.same + seen.near, total)}</b> ${T.mine.differences(seen.more, seen.less)}</p>` : '';
}
/** Записи о местах, которых нет в этой версии карты: закрылись или взяты с другой карты. */
function missing() {
  const lost = [...mine].filter(([id]) => !app.byId.has(id)), linked = ([id, {name}]) => /^\d+$/.test(id)
    ? `<a href="${mapsLink({id})}" target="_blank" rel="noopener">${escape(name || T.mine.nameless)}</a>` : escape(name || T.mine.nameless);
  return lost.length ? `<p>${T.mine.missing} ${lost.map(linked).join(', ')}</p>` : '';
}
$('mine').onclick = e => {
  const button = e.target.closest('button'), f = app.filters, {show, tag, do: todo} = button?.dataset || {};
  if (todo) return ACTIONS[todo](button);
  if (show) f.mine = show;
  if (tag) f.tag = f.tag === tag ? '' : tag;
  if (show || tag) { on.changed(); $('mine').querySelector(show ? `[data-show=${show}]` : `[data-tag="${CSS.escape(tag)}"]`)?.focus({preventScroll: true}) }
};
const ACTIONS = {
  async copy(button) {
    const note = p => mine.get(p.id), own = p => note(p).own && `${T.mine.own}: ${T.mine.names[note(p).own]}`;
    const about = p => [!app.open && `${letterMark(p.letter)} ${decimal(p.rating)}`, own(p), ...note(p).tags.map(tag => '#' + tag)].filter(Boolean).join(', ');
    const text = app.hits.map(p => `${p.name}${about(p) && ` (${about(p)})`}: ${mapsLink(p)}`).join('\n');
    try { await navigator.clipboard.writeText(text); button.textContent = T.copied } catch { button.textContent = T.notCopied }
  },
  async save() {
    const file = new File([toFile()], 'danang-my-places.json', {type: 'application/json'});
    if (phone.matches && navigator.canShare?.({files: [file]})) {
      try { return await navigator.share({files: [file]}) } catch (error) { if (error.name === 'AbortError') return }
    }
    const link = Object.assign(document.createElement('a'), {href: URL.createObjectURL(file), download: file.name});
    link.click();
    setTimeout(URL.revokeObjectURL, 10_000, link.href);
  },
  load() {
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
  },
};
