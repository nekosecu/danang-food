/* Окно, где отмечают несколько вариантов: кухни, блюда, районы и то, чего не хочется. */
import {$, app, escape} from './state.js';
import {T, capital, lang, number, translate} from './i18n.js';
import {TILES, choices, serves, toggle} from './search.js';
import {ENGLISH, MEANING} from './names.js';
import {now} from './place.js';
import {matching} from './words.js';

/** opened: окно открылось; changed: отметку поставили или сняли. */
export const on = {opened() {}, changed() {}};

const dishesOf = place => place.dishes.filter(dish => !TILES.veg.dishes.includes(dish));      // «вегетарианское» не блюдо, для него есть плитка
/** Фильтры, где можно отметить несколько вариантов, и откуда эти варианты берутся: [раздел окна, варианты места]. */
export const MANY = {
  cuisine: [['', p => p.cuisines]], dish: [['', dishesOf]], ward: [['', p => [p.ward]]],
  not: [['tiles', p => Object.keys(TILES).filter(tile => serves(p, tile))], ['cuisines', p => p.cuisines], ['dishes', dishesOf]]};
const LONG = 12;      // если вариантов больше, нужен поиск
let filter = '';

export const nameOf = value => value in TILES ? T.tile[value] : capital(translate(value));

/** Варианты раздела и сколько мест у каждого: сначала отмеченные, потом те, которых в городе больше. */
function variants(places, values) {
  const chosen = app.filters[filter], known = chosen.filter(value => app.places.some(p => values(p).includes(value)));
  const found = new Map(known.map(value => [value, 0]));
  for (const place of places) for (const value of values(place)) found.set(value, (found.get(value) || 0) + 1);
  return [...found].sort(([a, n], [b, m]) => chosen.includes(b) - chosen.includes(a) || m - n);
}
function option([value, count]) {
  const meaning = lang === 'ru' && MEANING[value];
  return `<label><input type="checkbox" value="${escape(value)}"${app.filters[filter].includes(value) ? ' checked' : ''}>
    <span>${escape(nameOf(value))}${meaning ? `<small>${meaning}</small>` : ''}</span><i>${number(count)}</i></label>`;
}
export function openPicker(name) {
  filter = name;
  const places = choices(app.places, app.filters, name, {minute: now()});
  const sections = MANY[name].map(([title, values]) => [title, variants(places, values)]).filter(([, list]) => list.length);
  const long = sections.reduce((sum, [, list]) => sum + list.length, 0) > LONG, note = T.choose.note[name];
  $('choose').innerHTML = `<div class="start"><h2>${T.filter[name]}</h2><button data-close aria-label="${T.share.close}">×</button>${note ? `<p>${note}</p>` : ''}
      ${long ? `<input type="search" autocomplete="off" enterkeyhint="search" placeholder="${T.choose.find}" aria-label="${T.choose.find}">` : ''}</div>
    <div class="options">${sections.map(([title, list]) => `<section>${title && `<h3>${T.choose[title]}</h3>`}${list.map(option).join('')}</section>`).join('')}<p hidden>${T.empty}</p></div>
    <div class="end"><button class="link" data-clear>${T.choose.clear}</button><button data-close>${T.choose.done}</button></div>`;
  showClear();
  $('choose').showModal();
  on.opened();
}
const showClear = () => { $('choose').querySelector('[data-clear]').hidden = !app.filters[filter].length };

/** Оставляет варианты, которые подходят под набранное: по названию, по-вьетнамски или по пояснению. */
function narrow(text) {
  const labels = [...$('choose').querySelectorAll('label')], values = labels.map(label => label.firstElementChild.value);
  const fits = matching(values.map(value => [nameOf(value), value, ENGLISH[value], MEANING[value]].filter(Boolean).join(' ')), text);
  labels.forEach((label, i) => { label.hidden = !fits[i] });
  for (const section of $('choose').querySelectorAll('section')) section.hidden = !section.querySelector('label:not([hidden])');
  $('choose').querySelector('.options > p').hidden = fits.includes(true);
  $('choose').querySelector('.options').scrollTop = 0;
}
$('choose').oninput = ({target}) => {
  if (target.type === 'search') return narrow(target.value);
  app.filters = toggle(app.filters, filter, target.value);
  showClear();
  on.changed();
};
$('choose').addEventListener('close', () => $('f-' + filter)?.focus({preventScroll: true}));      // само поле за это время нарисовано заново
$('choose').onclick = e => {
  const button = e.target.closest('button');
  if (button && 'clear' in button.dataset) {
    app.filters = {...app.filters, [filter]: []};
    for (const box of $('choose').querySelectorAll(':checked')) box.checked = false;
    showClear();
    on.changed();
  } else if (button || e.target === $('choose')) $('choose').close();      // «Готово», крестик или место вокруг окна
};
