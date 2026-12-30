/* Раздел «Как это работает» и личная ссылка. */
import {$, app} from './state.js';
import {T, capital, decimal, longDate, number, translate} from './i18n.js';
import {LETTERS, letterClass, letterMark} from './search.js';
import * as lock from './lock.js';
import * as install from './install.js';

export const on = {back() {}, language() {}};
let group = 'вьетнамская кухня';

const items = pairs => `<ul>${pairs.map(([title, text]) => `<li><b>${title}</b>${text}</li>`).join('')}</ul>`;
const band = (html, style = '') => `<div class="band ${style}">${html}</div>`;
const hero = (title, lead) => band(`<h2 id="ht" tabindex="-1">${title}</h2><p class="lead"><span>${lead}</span></p>`, 'hero');

function neededTable() {
  const {groups, tableReviews} = app.meta, chosen = groups.find(g => g.name === group) || groups[0], P = T.page;
  const cell = (rating, reviews) => rating ? `<td>${P.from(decimal(rating))}</td>` : reviews >= chosen.fives ? `<td>${decimal(5)}</td>` : `<td class="no">${P.never}</td>`;
  return `<p>${P.groupSize(chosen.places, chosen.minimum)} ${P.fives(chosen.fives)}</p><table><tr><th>${P.reviewsColumn}</th>${['B', 'A', 'S'].map(l => `<th class="${l}"><span class="lv">${l}</span></th>`).join('')}</tr>${
    tableReviews.map((n, i) => `<tr><th>${number(n)}</th>${['B', 'A', 'S'].map(l => cell(chosen.needed[l][i], n)).join('')}</tr>`).join('')}
    <tr><th>${P.bar}</th>${['B', 'A', 'S'].map(l => `<td>${decimal(chosen.bars[l], 2)}</td>`).join('')}</tr></table>`;
}

/** Числа для текста: всё берётся из данных, поэтому после пересчёта описание остаётся верным. */
function figures() {
  const {groups, popular, doubtful, mistakes, check} = app.meta, minimums = groups.map(g => g.minimum);
  return {...check, mistakes, popular, at100: doubtful[100], at300: doubtful[300], low: Math.min(...minimums), high: Math.max(...minimums),
    rare: groups.filter(g => g.needed.S.at(-1) === null).map(g => translate(g.name)).join(', ')};
}
const columns = pairs => `<div class="cols">${items(pairs.slice(0, Math.ceil(pairs.length / 2)))}${items(pairs.slice(Math.ceil(pairs.length / 2)))}</div>`;

function fullPage() {
  const P = T.page, {levels, inCity, found, date, groups} = app.meta, known = LETTERS.reduce((sum, l) => sum + levels[l], 0), lettered = known - levels['?'] - levels['+'], n = figures();
  const funnel = [inCity, known, lettered], best = levels.S + levels.A + levels.B;
  return hero(P.title, P.lead)
    + band(`<h2>${P.ruleTitle}</h2><ol class="steps">${P.rule.map(([title, text]) => `<li><b>${title}</b><p>${text}</p></li>`).join('')}</ol>`)
    + band(`<h2>${P.lettersTitle}</h2><ul class="lvls">${LETTERS.map(l => `<li class="${letterClass(l)}"><span class="lv">${letterMark(l)}</span>
        <div><b>${T.letter[l].name}</b><p>${P.letters[l]}</p></div><i>${number(levels[l])}</i></li>`).join('')}</ul><p class="note">${P.order}</p>`, 'deep')
    + band(`<h2>${P.tableTitle}</h2><p class="lead"><span>${P.tableLead}</span></p><label class="pick">${P.groupLabel}<select id="group">${
        groups.map(g => `<option value="${g.name}"${g.name === group ? ' selected' : ''}>${capital(translate(g.name))}</option>`).join('')}</select></label>
        <div id="needed">${neededTable()}</div>`)
    + band(`<h2>${P.weakTitle}</h2><p class="lead"><span>${P.weakLead}</span></p>${columns(P.weak(n))}`, 'soft')
    + band(`<h2>${P.mathTitle}</h2><p class="lead"><span>${P.mathLead}</span></p>${columns(P.math(n))}`)
    + band(`<h2>${P.sourceTitle}</h2><ol class="fun">${P.funnel(best).map((text, i) =>
        `<li><b>${number(funnel[i])}</b><span>${text}</span><u style="width:${(100 * funnel[i] / inCity).toFixed(1)}%"></u></li>`).join('')}</ol>
        <p class="note">${P.found(found)}</p><p class="note">${P.foot(longDate(date))}</p>`);
}
function openPage() {
  const A = T.about;
  return hero(A.title, A.lead(app.places.length)) + band(`<div class="cols"><div><h2>${A.canTitle}</h2>${items(A.can)}</div><div><h2>${A.notTitle}</h2>${items(A.not)}</div></div><p class="note">${A.foot}</p>`);
}

function lockBox() {
  const L = T.lock, status = lock.problem() ? L[lock.problem()] : '';
  const form = `<form id="kf"><input id="ki" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${L.placeholder}" aria-label="${L.placeholder}"><button>${L.open}</button></form>`;
  const buttons = `<div class="pre"><button class="chip" id="kx">${L.close}</button></div>`;
  return band(`<h2>${app.open ? L.askTitle : L.title}</h2><p class="lead"><span>${app.open ? L.ask : L.about}</span></p>${app.open ? form : buttons}<p class="note" id="km" role="status">${status}</p>`, 'lock');
}
function wireLock() {
  const L = T.lock, status = $('km');
  if (app.open) {
    $('kf').onsubmit = async e => {
      e.preventDefault();
      status.textContent = L.checking;
      const problem = await lock.enter($('ki').value);
      problem ? status.textContent = L[problem] : location.replace(location.pathname);
    };
    return;
  }
  $('kx').onclick = () => { lock.close(); location.replace(location.pathname) };
}
function installBox() {
  const {possible, title, how, button} = install.advice();
  return possible ? band(`<h2>${title}</h2><p class="lead"><span>${how}</span></p>${button ? `<div class="pre"><button class="chip" id="ka">${button}</button></div>` : ''}`) : '';
}

export function renderAbout() {
  $('how').innerHTML = `<nav><button id="out">${T.page.back}</button><button id="lang2" aria-label="${T.otherLanguage}">${T.other}</button></nav>`
    + (app.open ? openPage() : fullPage()) + lockBox() + installBox();
  $('out').onclick = () => on.back();
  $('lang2').onclick = () => on.language();
  if ($('group')) $('group').onchange = e => { group = e.target.value; $('needed').innerHTML = neededTable() };
  if ($('ka')) $('ka').onclick = install.ask;
  wireLock();
}
