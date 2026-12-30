/* Карточка места: что это, открыто ли, почему такая буква, что вы сами о нём думаете. */
import {$, app, escape} from './state.js';
import {T, capital, decimal, translate} from './i18n.js';
import {distance, distanceText, groupText, isOpen, mapsLink, now, priceText, untilText, weekday, weekHours} from './place.js';
import {letterClass} from './search.js';
import {STATE_MARK} from './list.js';
import {friendsOn, nameOf} from './lists.js';
import {OWN, STATES, addTag, allTags, change, noteOf, removeTag, verdict} from './mine.js';

const MARKS = [['B', 50], ['A', 70], ['S', 85]], SUGGESTED_TAGS = 6;
/** close, map, how: нажали кнопку; changed: изменилась запись в «Моих местах». */
export const on = {close() {}, map() {}, how() {}, changed() {}};

const list = values => values.map(v => escape(translate(v))).join(', ');
const line = (name, html) => html ? `<dt>${name}</dt><dd>${html}</dd>` : '';
const fact = (big, small, style = '') => `<li>${big ? `<b class="${style}">${big}</b>` : ''}<span>${small}</span></li>`;

/** Шкала «лучше скольких соседей»: точка места и пороги букв. */
export const gauge = beats => `<div class="gauge" aria-hidden="true"><u></u><u class="fill" style="width:${beats}%"></u>
  ${MARKS.map(([letter, at]) => `<i style="left:${at}%"><em>${letter}<br>${at}%</em></i>`).join('')}<b style="left:${beats}%"></b></div>`;

const proven = place => place.letter !== '+' && place.letter !== '?';
function whyLetter(place) {
  if (!proven(place)) {
    const {minimum, fives} = app.meta.groups.find(g => g.name === place.group);
    const reason = place.rating === 5 ? T.why.fives(fives) : place.reviews < minimum ? T.why.minimum(minimum, T.among[place.group]) : T.why.close;
    return `<p>${T.why.sure}</p><p>${reason}</p>`;
  }
  return `${gauge(place.beats)}<p>${T.why.dot} ${T.why.next[place.letter]}</p>`;
}
function hoursFact(place, minute) {
  const open = isOpen(place, minute);
  return open === null ? fact('', T.noHours) : fact(open ? T.nowOpen : T.nowShut, untilText(place, minute), open ? 'open' : 'shut');
}
function schedule(place, minute) {
  if (!place.hours) return '';
  const week = weekHours(place, weekday(minute));
  if (new Set(week.map(({hours}) => hours)).size === 1) return week[0].hours === T.round ? capital(T.round) : `${T.daily} ${week[0].hours}`;
  const rows = week.map(({day, hours, today}) => {
    const mark = today ? ' class="now"' : '';
    return `<span${mark}>${day}</span><span${mark}>${hours}</span>`;
  });
  return `<div class="days">${rows.join('')}</div>`;
}

/* ---------- «Мои места» ---------- */
function ownBox(place) {
  const {state, own, tags} = noteOf(place.id), M = T.mine, press = active => `aria-pressed="${active}"`;
  const other = allTags().map(([tag]) => tag).filter(tag => !tags.includes(tag)).slice(0, SUGGESTED_TAGS);
  const agreed = app.open || !own ? '' : M.verdict[verdict(own, place.letter)]?.(place.letter) || M.noLetter;
  const status = STATES.map(name => `<button class="chip" data-note="state:${name}" ${press(state === name)}>${STATE_MARK[name]} ${M.show[name]}</button>`).join('');
  if (!state && !tags.length) return `<div class="mine" role="group" aria-label="${M.title}"><div class="line">${status}</div></div>`;      // остальное понадобится, когда место отметят
  return `<div class="mine" role="group" aria-label="${M.title}"><div class="line">${status}</div>
    ${state === 'been' ? `<p id="own-label">${M.own}</p><div class="marks" role="group" aria-labelledby="own-label">${[...OWN].reverse().map(mark =>
      `<button class="${mark}" data-note="own:${mark}" ${press(own === mark)}><b>${mark === 'X' ? '✕' : mark}</b>${M.names[mark]}</button>`).join('')}</div>` : ''}
    ${agreed ? `<p role="status">${agreed}</p>` : ''}
    <form><input id="tag" maxlength="31" autocomplete="off" enterkeyhint="done" placeholder="${M.newTag}" aria-label="${M.newTag}"><button class="chip">${M.add}</button></form>
    ${tags.length || other.length ? `<div class="line">${tags.map(tag =>
      `<button class="chip" data-note="untag:${escape(tag)}" aria-pressed="true" aria-label="${escape(M.remove(tag))}">#${escape(tag)} ×</button>`).join('')}${other.map(tag =>
      `<button class="chip" data-note="tag:${escape(tag)}">+ ${escape(tag)}</button>`).join('')}</div>` : ''}</div>`;
}
/** Оценки из подборок друзей: отдельно от своей. */
function friendsBox(place) {
  const lines = friendsOn(place.id).map(([list, {state, own, tags}]) => {
    const said = [own ? T.mine.names[own] : state ? T.mine.show[state] : T.lists.included, ...tags.map(tag => '#' + escape(tag))];
    return `<p><b>${escape(nameOf(list))}</b>: ${said.join(', ')}</p>`;
  });
  return lines.length ? `<div class="mine friends"><h3>${T.lists.title}</h3>${lines.join('')}</div>` : '';
}
const EDIT = {
  state: (place, value) => change(place, {state: noteOf(place.id).state === value ? '' : value}),
  own: (place, value) => change(place, {own: noteOf(place.id).own === value ? '' : value}),
  tag: addTag,
  untag: removeTag,
};
/** Меняет запись и возвращает фокус туда, где он был. */
function edit(kind, value, focus) {
  const card = $('card'), top = card.scrollTop;
  EDIT[kind](app.card, value);
  on.changed();
  card.scrollTop = top;
  (card.querySelector(focus) || $('tag') || card.querySelector('.mine button')).focus({preventScroll: true});
}

export function renderCard() {
  const place = app.card, minute = now(), card = $('card');
  const away = app.me && distanceText(distance(place, app.me)), price = priceText(place), awayNote = app.accuracy ? T.fromMe : T.fromPin;
  const site = /^https?:\/\//.test(place.site || '') ? place.site : '';
  const address = place.address.includes(place.ward) ? place.address : [place.address, place.ward].filter(Boolean).join(', ');
  const facts = app.open ? [] : [fact(`★ ${decimal(place.rating)}`, `${T.reviews(place.reviews)} ${T.onGoogle}`), price ? fact(price, T.perPerson + (place.cost ? T.cost[place.cost] : '')) : fact('', T.noPrice)];
  facts.push(hoursFact(place, minute));
  if (away) facts.push(fact(away, awayNote));

  card.className = `on ${letterClass(place.letter)}`;
  card.innerHTML = `
  <nav><button data-do="close">${T.back}</button></nav>
  <div class="head"><h2>${escape(place.name)}</h2><p>${app.open ? capital(groupText(place)) : T.headline(place.letter, proven(place) ? place.beats : place.chance, T.among[place.group])}</p></div>
  <div class="in">
    <ul class="nums">${facts.join('')}</ul>
    <div class="go"><a href="${mapsLink(place)}" target="_blank" rel="noopener">${T.google}</a><a class="onmap" href="#" data-do="map">${T.onMap}</a>${
      site ? `<a href="${escape(site)}" target="_blank" rel="noopener">${T.site}</a>` : ''}</div>
    ${place.warnings.map(w => `<p class="warn">${T.warning[w]}</p>`).join('')}
    ${ownBox(place)}${friendsBox(place)}
    ${app.open ? `<p class="src">${T.openNote}</p>`
      : `<div class="why"><h3>${T.why.title[proven(place) ? 'letter' : 'none'](place.letter)}</h3>${whyLetter(place)}<button data-do="how">${T.why.more}</button></div>`}
    <dl>${line(T.row.cuisine, list(place.cuisines))}${line(T.row.dishes, list(place.dishes))}${line(T.row.said, list(place.said))}${
      line(T.row.address, escape(address))}${line(T.row.hours, schedule(place, minute))}${line(T.row.perks, list(place.perks))}${
      line(T.row.phone, place.phone && `<a href="tel:${escape(place.phone.replace(/\s/g, ''))}">${escape(place.phone)}</a>`)}</dl>
  </div>`;
}
$('card').onclick = e => {
  const button = e.target.closest('[data-do],[data-note]');
  if (!button) return;
  e.preventDefault();
  const {do: todo, note} = button.dataset;
  if (todo) return on[todo]();
  const at = note.indexOf(':');
  edit(note.slice(0, at), note.slice(at + 1), `[data-note="${CSS.escape(note)}"]`);
};
$('card').onsubmit = e => {
  e.preventDefault();
  edit('tag', $('tag').value, '#tag');
};
