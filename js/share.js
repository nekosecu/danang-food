/* «Поделиться»: публичная карта для всех, личная ссылка, которая открывает оценки, или подборка из «Моих мест». */
import {$, app, escape, phone} from './state.js';
import {T} from './i18n.js';
import {LONGEST_LINK, author, signAs, toLink} from './lists.js';
import {noteOf} from './mine.js';
import {mapsLink} from './place.js';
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
const tell = text => { $('share').querySelector('[role=status]').textContent = text };

/* ---------- подборка ---------- */
let ready = '';      // ссылку готовим заранее: отправить и скопировать браузер даёт только сразу после нажатия
const items = () => {
  const marks = $('with-marks').checked;
  return app.hits.map(place => ({place, note: marks ? noteOf(place.id) : {state: '', own: '', tags: []}}));
};
async function prepareLink() {
  const {mine: show, tag} = app.filters, wanted = items();
  signAs($('from').value.trim());
  const link = await toLink(lock.publicLink(), {show: $('with-marks').checked ? show : 'all', tag, items: wanted});
  if ($('from')) ready = link;
}
export function openListShare() {
  const S = T.share, L = T.lists, {mine: show, tag} = app.filters, part = [show !== 'all' && T.mine.show[show], tag && '#' + escape(tag)].filter(Boolean).join(', ');
  $('share').innerHTML = `<div><h2>${L.share}</h2><button data-close aria-label="${S.close}">×</button><section><h3>${L.count(app.hits.length)}${part && ': ' + part}</h3><p>${L.how}</p>
    <label>${L.from}<input id="from" maxlength="30" autocomplete="nickname" value="${escape(author().name)}"></label>
    <label class="tick"><input id="with-marks" type="checkbox" checked>${L.withMarks}</label>
    <button class="chip" data-link="list">${hasMenu() ? S.send : S.copy}</button> <button class="chip" data-text>${L.asText}</button></section><p role="status"></p></div>`;
  $('from').oninput = $('with-marks').onchange = () => { tell(''); prepareLink() };
  prepareLink();
  $('share').showModal();
}
LINKS.list = () => {
  if (!$('from').value.trim()) { $('from').focus(); return tell(T.lists.sign) }
  if (ready.length > LONGEST_LINK) return tell(T.lists.tooLong(Math.floor(app.hits.length * LONGEST_LINK / ready.length / 5) * 5));
  return ready;
};
async function copyText(button) {
  const about = ({own, tags}) => [own && T.mine.names[own], ...tags.map(tag => '#' + tag)].filter(Boolean).join(', ');
  const text = items().map(({place, note}) => `${place.name}${about(note) && ` (${about(note)})`}: ${mapsLink(place)}`).join('\n');
  try { await navigator.clipboard.writeText(text); button.textContent = T.copied } catch { tell(T.notCopied) }
}

async function send(button) {
  const url = LINKS[button.dataset.link]();
  if (!url) return;
  if (hasMenu()) {
    try { return await navigator.share({title: T.title, url}) } catch (error) { if (error.name === 'AbortError') return }
  }
  try { await navigator.clipboard.writeText(url); button.textContent = T.copied } catch { tell(url) }
}
$('share').onclick = e => {
  const button = e.target.closest('button');
  if (button?.dataset.link) send(button);
  else if (button && 'text' in button.dataset) copyText(button);
  else if (button || e.target === $('share')) $('share').close();      // крестик или место вокруг окна
};
