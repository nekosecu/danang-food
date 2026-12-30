/* Язык страницы и запись чисел. */
import {recall, remember} from './storage.js';
import {TEXTS} from './texts.js';
import {ENGLISH} from './names.js';

const LOCALE = {ru: 'ru-RU', en: 'en-US'};
const guess = () => /^(ru|be|kk|ky)/i.test(navigator.language || '') ? 'ru' : 'en';

export let lang = recall('lang');
if (!TEXTS[lang]) lang = guess();
export let T = TEXTS[lang];

export function switchLanguage() {
  lang = lang === 'ru' ? 'en' : 'ru';
  T = TEXTS[lang];
  remember('lang', lang);
}
export const translate = value => lang === 'ru' ? value : ENGLISH[value] || value;
export const number = n => n.toLocaleString(LOCALE[lang]);
export const decimal = (n, digits = 1) => n.toFixed(digits).replace('.', lang === 'ru' ? ',' : '.');
export const capital = text => text && text[0].toUpperCase() + text.slice(1);
export const shortDate = time => new Date(time).toLocaleDateString(LOCALE[lang], {day: 'numeric', month: 'long'});
export const longDate = iso =>
  new Date(iso + 'T12:00').toLocaleDateString(LOCALE[lang], {day: 'numeric', month: 'long', year: 'numeric'}).replace(/\s*г\.$/, '');
