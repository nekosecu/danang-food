/* Карточка места: что это, открыто ли, почему такая буква. */
import {$, app, escape} from './state.js';
import {T, capital, decimal, translate} from './i18n.js';
import {distance, distanceText, groupText, isOpen, mapsLink, now, priceText, untilText, weekday, weekHours} from './place.js';
import {letterClass} from './search.js';

const MARKS = [['B', 50], ['A', 70], ['S', 85]];
/** Кнопки карточки. */
export const on = {close() {}, save() {}, map() {}, how() {}};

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
  const rows = weekHours(place, weekday(minute)).map(({day, hours, today}) => {
    const mark = today ? ' class="now"' : '';
    return `<span${mark}>${day}</span><span${mark}>${hours}</span>`;
  });
  return `<div class="days">${rows.join('')}</div>`;
}

export function renderCard() {
  const place = app.card, minute = now(), card = $('card'), saved = app.saved.has(place.id);
  const away = app.me && distanceText(distance(place, app.me)), price = priceText(place), awayNote = app.accuracy ? T.fromMe : T.fromPin;
  const site = /^https?:\/\//.test(place.site || '') ? place.site : '';
  const address = place.address.includes(place.ward) ? place.address : [place.address, place.ward].filter(Boolean).join(', ');
  const facts = app.open ? [] : [fact(`★ ${decimal(place.rating)}`, `${T.reviews(place.reviews)} ${T.onGoogle}`), price ? fact(price, T.perPerson + (place.cost ? T.cost[place.cost] : '')) : fact('', T.noPrice)];
  facts.push(hoursFact(place, minute));
  if (away) facts.push(fact(away, awayNote));

  card.className = `on ${letterClass(place.letter)}`;
  card.innerHTML = `
  <nav><button data-do="close">${T.back}</button><button data-do="save" aria-pressed="${saved}">${saved ? T.savedPlace : T.save}</button></nav>
  <div class="head"><h2>${escape(place.name)}</h2><p>${app.open ? capital(groupText(place)) : T.headline(place.letter, proven(place) ? place.beats : place.chance, T.among[place.group])}</p></div>
  <div class="in">
    <ul class="nums">${facts.join('')}</ul>
    <div class="go"><a href="${mapsLink(place)}" target="_blank" rel="noopener">${T.google}</a><a class="onmap" href="#" data-do="map">${T.onMap}</a>${
      site ? `<a href="${escape(site)}" target="_blank" rel="noopener">${T.site}</a>` : ''}</div>
    ${place.warnings.map(w => `<p class="warn">${T.warning[w]}</p>`).join('')}
    ${app.open ? `<p class="src">${T.openNote}</p>`
      : `<div class="why"><h3>${T.why.title[proven(place) ? 'letter' : 'none'](place.letter)}</h3>${whyLetter(place)}<button data-do="how">${T.why.more}</button></div>`}
    <dl>${line(T.row.cuisine, list(place.cuisines))}${line(T.row.dishes, list(place.dishes))}${line(T.row.said, list(place.said))}${
      line(T.row.address, escape(address))}${line(T.row.hours, schedule(place, minute))}${line(T.row.perks, list(place.perks))}${
      line(T.row.phone, place.phone && `<a href="tel:${escape(place.phone.replace(/\s/g, ''))}">${escape(place.phone)}</a>`)}</dl>
  </div>`;
}
$('card').onclick = e => {
  const button = e.target.closest('[data-do]');
  if (!button) return;
  e.preventDefault();
  on[button.dataset.do]();
};
