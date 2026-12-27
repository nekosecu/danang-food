/* «Поделиться»: публичная карта для всех или личная ссылка, которая открывает оценки. */
import {$, app, phone} from './state.js';
import {T} from './i18n.js';
import * as lock from './lock.js';

const LINKS = {open: lock.publicLink, personal: lock.link};
const hasMenu = () => phone.matches && !!navigator.share;      // на телефоне есть системное меню «Отправить»

const reasons = why => why ? `<ul>${why.map(text => `<li>${text}</li>`).join('')}</ul>` : '';

export function openShare() {
  const S = T.share, kinds = app.open ? ['open'] : ['open', 'personal'];
  $('share').innerHTML = `<div><h2>${S.title}</h2><button data-close aria-label="${S.close}">×</button>${kinds.map(kind =>
    `<section><h3>${S[kind].title}</h3><p>${S[kind].about}</p>${reasons(S[kind].why)}<button class="chip" data-link="${kind}">${hasMenu() ? S.send : S.copy}</button></section>`).join('')}<p role="status"></p></div>`;
  $('share').showModal();
}
async function send(button) {
  const url = LINKS[button.dataset.link]();
  if (hasMenu()) {
    try { return await navigator.share({title: T.title, url}) } catch (error) { if (error.name === 'AbortError') return }
  }
  try { await navigator.clipboard.writeText(url); button.textContent = T.copied } catch { $('share').querySelector('[role=status]').textContent = url }
}
$('share').onclick = e => {
  const button = e.target.closest('button');
  if (button?.dataset.link) send(button);
  else if (button || e.target === $('share')) $('share').close();      // крестик или место вокруг окна
};
