/* Общее состояние страницы. */
import {recall} from './storage.js';
import {NO_FILTERS} from './search.js';

export const app = {
  open: false,            // общая версия: места OpenStreetMap, без оценок
  meta: {}, places: [], byId: new Map(),
  filters: {...NO_FILTERS},
  saved: new Set(recall('fav', [])),
  hits: [], cut: -1, others: 0, wanted: new Set(),     // результат поиска, см. search.js
  card: null, picked: null, hover: null,               // открытая карточка, выбранная и наведённая точка на карте
  me: null, accuracy: 0,                               // [долгота, широта]; точность в метрах, 0 у точки, поставленной вручную
};
export const $ = id => document.getElementById(id);
export const phone = matchMedia('(max-width:640px),(max-height:520px)');      // тот же порог, что в style.css
export const escape = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
