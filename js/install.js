/* Предложение добавить на экран телефона: один раз, после двух просмотренных мест; отказ запоминается. */
import {$, phone} from './state.js';
import {T} from './i18n.js';
import {recall, remember} from './storage.js';
import {say} from './message.js';

const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent), isAndroid = /Android/.test(navigator.userAgent);
const installed = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
let prompt = null, seen = 0, box = null;

if ('serviceWorker' in navigator) {
  const updating = !!navigator.serviceWorker.controller;      // первая установка обновлением не считается
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => updating && say(T.updated, T.reload, () => location.reload(), true));
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e });
addEventListener('appinstalled', () => dismiss());

export function ask() { prompt?.prompt(); prompt = null }
export function advice() {
  const I = T.install;
  return {possible: !installed, title: I.title, how: prompt ? I.why : isApple ? I.apple : I.menu, button: prompt && I.add};
}
function dismiss() { remember('app', true); hide() }
export function hide() { box?.remove(); box = null }

/** Вызывается, когда карточку закрыли и человек снова видит список. */
export function offerAfterCard() {
  seen++;
  if (seen >= 2) setTimeout(offer, 600);
}
function offer() {
  const busy = document.body.classList.contains('map') || !$('how').hidden || ['card', 'more', 'say'].some(id => $(id).classList.contains('on'));
  if (box || busy || installed || !phone.matches || recall('app') || !prompt && !isApple && !isAndroid) return;
  const {title, how, button} = advice();
  box = document.createElement('div');
  box.id = 'app';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', title);
  box.innerHTML = `<img src="icon-192.png" alt="" width="52" height="52"><p><b>${title}?</b>${how}</p>${
    button ? `<button class="yes">${button}</button>` : ''}<button class="no" aria-label="${T.install.no}">×</button>`;
  box.querySelector('.no').onclick = dismiss;
  if (button) box.querySelector('.yes').onclick = () => { ask(); dismiss() };
  document.body.append(box);
}
