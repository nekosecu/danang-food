/* Сравнение слов: вьетнамские знаки и русские буквы. */
export const RUSSIAN = /[а-яё]/;
export const plain = text => text.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const spaced = text => ` ${text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/** Слово без пробелов, знаков и мягких знаков: «банми» это «бань ми». */
const squeeze = text => plain(text).replace(/[^\p{L}\p{N}]+|[ьъ]/gu, '');
/** Для каждого текста: подходит ли он под набранное. Если целиком не нашлось нигде, сравниваем начала слов: «курица с рисом» находит «рис с курицей». */
export function matching(texts, typed) {
  const wish = squeeze(typed), whole = texts.map(text => squeeze(text).includes(wish));
  if (whole.includes(true)) return whole;
  const split = text => text.split(/[^\p{L}\p{N}\p{M}]+/u).map(squeeze);
  const starts = split(typed).filter(word => word.length > 2).map(word => word.length > 4 ? word.slice(0, Math.max(3, word.length - 2)) : word);
  return texts.map(text => starts.length > 0 && starts.every(start => split(text).some(word => word.startsWith(start))));
}
