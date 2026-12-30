/* Сравнение слов: вьетнамские знаки и русские буквы. */
export const RUSSIAN = /[а-яё]/;
export const plain = text => text.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const spaced = text => ` ${text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
