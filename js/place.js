/* Что можно сказать о месте: часы, цена, расстояние, ссылка. */
import {T, decimal, translate} from './i18n.js';

const DAY = 1440, WEEK = 10080;

/** Минут от начала воскресенья по времени Дананга (UTC+7). */
export function now() {
  const d = new Date(Date.now() + 7 * 36e5);
  return d.getUTCDay() * DAY + d.getUTCHours() * 60 + d.getUTCMinutes();
}
export const clock = m => `${Math.floor(m % DAY / 60)}`.padStart(2, '0') + ':' + `${m % 60}`.padStart(2, '0');
const covers = (minute, [from, to]) => minute >= from && minute < to || minute + WEEK >= from && minute + WEEK < to;
const alwaysOpen = hours => hours.length === 1 && hours[0][1] - hours[0][0] >= WEEK;

/** true, false или null, если часы неизвестны. */
export const isOpen = (place, minute) => place.hours ? place.hours.some(span => covers(minute, span)) : null;

/** «до 22:00», «откроется в 07:00» или «круглосуточно». */
export function untilText({hours}, minute) {
  if (alwaysOpen(hours)) return T.round;
  const current = hours.filter(span => covers(minute, span));
  if (!current.length) {
    const wait = Math.min(...hours.map(([from]) => (from - minute + WEEK) % WEEK)), at = (minute + wait) % WEEK;
    const today = wait < DAY && Math.floor(at / DAY) === Math.floor(minute / DAY);
    return T.from(clock(at), today ? '' : T.day[Math.floor(at / DAY)].toLowerCase());
  }
  let end = Math.max(...current.map(([from, to]) => minute >= from ? to : to - WEEK));
  for (let i = 0; i <= hours.length; i++) {      // смены, идущие встык через полночь
    const next = hours.find(([from]) => (from - end) % WEEK === 0);
    if (!next) return T.till(clock((end + WEEK) % WEEK));
    end += next[1] - next[0];
  }
  return T.round;
}

/** Строки «день, часы» с понедельника; today: номер сегодняшнего дня, 0 это воскресенье. */
export function weekHours({hours}, today) {
  return [1, 2, 3, 4, 5, 6, 0].map(day => {
    const spans = hours.filter(([from]) => Math.floor(from / DAY) === day).map(([a, b]) => `${clock(a)}–${clock(b)}`);
    return {day: T.day[day], hours: alwaysOpen(hours) ? T.round : spans.join(', ') || T.closed, today: day === today};
  });
}
/** Диапазоны для фильтра «График работы», в часах от начала дня. */
export const SHIFTS = {morning: [8, 10], day: [12, 15], evening: [18, 21], late: [22, 24], night: [24, 27], round: [0, 24]};
const USUAL_DAYS = 5;
/** В какие диапазоны место работает целиком хотя бы пять дней в неделю. Часы не меняются, поэтому считаем один раз. */
export function shiftsOf(place) {
  const works = ([from, to], day) => place.hours.some(([a, b]) => [-WEEK, 0, WEEK].some(k => a + k <= day * DAY + from * 60 && b + k >= day * DAY + to * 60));
  return place.shifts ??= !place.hours ? [] : Object.keys(SHIFTS).filter(name => [0, 1, 2, 3, 4, 5, 6].filter(day => works(SHIFTS[name], day)).length >= USUAL_DAYS);
}
export const weekday = minute => Math.floor(minute / DAY);

/** Середина диапазона цен на человека; 0, если цена неизвестна. */
export function averagePrice({from, to}) {
  const low = from > 1 ? from : 0;
  return to ? (low + to) / 2 : low * 1.25;
}
export const priceText = place => averagePrice(place) ? T.price(place.from, place.to) : '';

/** Название группы; у места без понятной кухни это просто «ресторан». */
export const groupText = ({group}) => group === 'кухня не определена' ? T.restaurant : translate(group);

export const distance = (place, [lon, lat]) => Math.hypot((place.lon - lon) * 106990, (place.lat - lat) * 110600);
export const distanceText = meters => meters < 950 ? `${Math.round(meters / 10) * 10} ${T.m}` : `${decimal(meters / 1000)} ${T.km}`;

export function mapsLink(place) {
  if (/^\d+$/.test(place.id)) return `https://maps.google.com/?cid=${place.id}`;
  const query = place.rating ? `${place.lat},${place.lon}` : [place.name, place.address, 'Đà Nẵng'].filter(Boolean).join(', ');
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
}

/** Название без адреса и рекламы: «Bún Bò Huế - 12 Trần Phú» → «Bún Bò Huế». */
export function shortName(name) {
  const start = name.split(/\s[-–—|]\s|[(|【]|\s-|-\s/)[0].trim(), text = start.length > 3 ? start : name;
  return text.length > 30 ? text.slice(0, 28).trim() + '…' : text;
}
