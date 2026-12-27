/* «Где я»: по местоположению или точкой, поставленной на карте. Координаты никуда не отправляются. */
import {$, app, phone} from './state.js';
import {T} from './i18n.js';
import {forget, recall, remember} from './storage.js';
import {distance, distanceText} from './place.js';
import {say} from './message.js';
import * as map from './map.js';

const CENTER = {lon: 108.22, lat: 16.06}, CITY_RADIUS = 45000, ROUGH = 400;
/** changed: точка сменилась; openMap: на телефоне нужно показать карту. */
export const on = {changed() {}, openMap() {}};
let attempt = 0, placing = false;      // attempt: ответ на отменённый запрос местоположения не нужен

const canLocate = () => 'geolocation' in navigator && isSecureContext;

function setPoint(point, accuracy, sortByDistance = true) {
  attempt++;
  app.me = point;
  app.accuracy = point ? accuracy : 0;
  remember('gps', app.accuracy > 0);
  point && !accuracy ? remember('pin', point) : forget('pin');      // место по GPS не храним
  on.changed(sortByDistance);
}

export function dropPin() {
  attempt++;
  placing = true;
  map.askForPoint(true);
  on.openMap();
  say(T.put, T.cancel, cancelPin, true);
}
export function cancelPin() {
  if (!placing) return false;
  placing = false;
  map.askForPoint(false);
  say('');
  return true;
}
map.on.pin = point => { cancelPin(); setPoint(point, 0) };

/** quiet: сами вспоминаем место при запуске, без сообщений и без сдвига карты. */
export function locate(quiet = false, sortByDistance = true) {
  const mine = ++attempt, current = () => mine === attempt, fail = text => quiet || say(text, T.pin, dropPin);
  if (!canLocate()) return fail(T.geoNo);
  if (!quiet) say(T.geoWait, null, null, true);
  const found = ({coords}) => {
    if (!current()) return;
    const me = [coords.longitude, coords.latitude], accuracy = Math.max(1, coords.accuracy || 1);
    if (distance(CENTER, me) > CITY_RADIUS) return fail(T.geoFar);
    if (!quiet) say(accuracy < ROUGH ? '' : T.geoRough(distanceText(accuracy)));
    setPoint(me, accuracy, sortByDistance);
    if (!quiet && map.visible()) { map.moveTo({lon: me[0], lat: me[1]}, .5); map.on.move() }
  };
  const ask = precise => navigator.geolocation.getCurrentPosition(found, error => {
    if (!current()) return;
    if (precise && error.code !== error.PERMISSION_DENIED) return ask(false);
    fail(error.code === error.PERMISSION_DENIED ? T.geoDenied : T.geoFail);
  }, {enableHighAccuracy: precise, timeout: precise ? 9000 : 15000, maximumAge: 60000});
  ask(true);
}

/** При запуске: точку возвращаем всегда, местоположение только если доступ уже разрешён. */
export function restore(sortByDistance) {
  const pin = recall('pin');
  if (Array.isArray(pin) && pin.length === 2 && pin.every(Number.isFinite)) app.me = pin;
  else if (recall('gps') && canLocate()) {
    navigator.permissions?.query({name: 'geolocation'}).then(p => p.state === 'granted' && locate(true, sortByDistance), () => {});
  }
}
export const ask = () => canLocate() ? locate() : dropPin();

/* ---------- меню у кнопок с прицелом ---------- */
const menu = $('pop'), buttons = [$('here'), $('near')];
export function closeMenu() {
  const open = menu.classList.contains('on');
  menu.classList.remove('on');
  return open;
}
function toggleMenu(button) {
  if (closeMenu() || cancelPin()) return;
  if (!canLocate() && !app.me) return dropPin();
  say('');
  const box = button.getBoundingClientRect(), gps = canLocate();
  menu.style.top = box.top + 'px';
  menu.style.right = innerWidth - box.left + 8 + 'px';
  menu.innerHTML = (gps ? `<button data-do="gps">${T.locate}</button>` : '') + `<button data-do="pin">${T.pin}</button>`
    + (app.me ? `<button data-do="off">${T.unpin}</button>` : '') + (gps ? `<p>${T.private}</p>` : '');
  menu.classList.add('on');
  menu.firstChild.focus({preventScroll: true});
}
menu.onclick = e => {
  const todo = e.target.dataset.do;
  if (!todo) return;
  closeMenu();
  if (todo === 'gps') locate();
  if (todo === 'pin') dropPin();
  if (todo === 'off') { say(''); setPoint(null, 0) }
};
for (const button of buttons) button.onclick = () => toggleMenu(button);
export const markButtons = () => buttons.forEach(b => b.setAttribute('aria-pressed', !!app.me));
export const focusButton = () => buttons[phone.matches && !map.visible() ? 1 : 0].focus();
addEventListener('pointerdown', e => { if (!e.target.closest('#pop,#here,#near')) closeMenu() }, true);
