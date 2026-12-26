/* Предложение добавить на экран телефона: один раз, после того как человек посмотрел пару мест; отказ запоминается. */
(() => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const $ = id => document.getElementById(id), mem = {get: k => { try { return localStorage.getItem('dn-' + k) } catch { return null } }, set: k => { try { localStorage.setItem('dn-' + k, 'true') } catch {} }}, phone = matchMedia('(max-width:640px),(max-height:520px)');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), droid = /Android/.test(navigator.userAgent), solo = matchMedia('(display-mode:standalone)').matches || navigator.standalone, W = {
    ru: {t: 'Добавить на экран телефона?', s: 'Откроется как приложение: без панелей браузера и даже без интернета.', i: 'Нажмите «Поделиться», затем «На экран „Домой“».', m: 'Откройте меню браузера ⋮ и выберите «Добавить на главный экран» или «Установить».', a: 'Добавить', x: 'Не сейчас'},
    en: {t: 'Add to your home screen?', s: 'It opens like an app: no browser bars, even offline.', i: 'Tap Share, then “Add to Home Screen”.', m: 'Open the browser menu ⋮ and choose “Add to Home screen” or “Install”.', a: 'Add', x: 'Not now'}};
  let ask = null, seen = 0, box = null; const words = () => W[document.documentElement.lang] || W.en;
  // для раздела «На экран телефона» на странице с описанием
  window.dnInstall = {solo, how: () => ask ? words().s : ios ? words().i : words().m, title: () => words().t.replace('?', ''), add: () => words().a, get ask() { return ask }, go: () => { ask?.prompt(); ask = null }};
  if (solo) return;
  const done = () => { mem.set('app'); box?.remove(); box = null };
  function offer() {
    if (box || !phone.matches || $('card').classList.contains('on') || document.body.classList.contains('map') || $('more').classList.contains('on') || !$('how').hidden || $('say').classList.contains('on') || !ask && !ios && !droid || mem.get('app')) return;
    const w = words(); box = document.createElement('div'); box.id = 'app'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', w.t);
    box.innerHTML = `<img src="icon-192.png" alt="" width="52" height="52"><p><b>${w.t}</b>${ask ? w.s : ios ? w.i : w.m}</p>${ask ? `<button class="yes">${w.a}</button>` : ''}<button class="no" aria-label="${w.x}">×</button>`;
    document.body.append(box); box.querySelector('.no').onclick = done; const y = box.querySelector('.yes'); if (y) y.onclick = () => { ask.prompt(); done() };
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e }); addEventListener('appinstalled', done);
  const drop = () => { box?.remove(); box = null };
  new MutationObserver(() => { if ($('card').classList.contains('on')) { seen++; drop() } else if (seen >= 2) setTimeout(offer, 600) }).observe($('card'), {attributes: true, attributeFilter: ['class']});
  new MutationObserver(drop).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']}); new MutationObserver(() => { if (document.body.classList.contains('map') || $('say').classList.contains('on')) drop() }).observe(document.body, {attributes: true, attributeFilter: ['class'], subtree: true});
  const s = document.createElement('style'); s.textContent = '#app{position:fixed;left:10px;right:10px;bottom:calc(82px + env(safe-area-inset-bottom));z-index:5;display:flex;align-items:center;gap:12px;background:var(--bg);color:var(--ink);border-radius:18px;padding:10px 6px 10px 12px;box-shadow:0 3px 18px #0006}#app img{border-radius:12px;flex:none}#app p{flex:1;font-size:14px;line-height:1.3;color:var(--dim)}#app b{display:block;font-size:16px;color:var(--ink)}#app .yes{min-height:44px;padding:0 16px;border-radius:22px;background:#ffc629;color:#17231d;font-weight:700}#app .no{width:44px;height:44px;font-size:24px;color:var(--dim)}'; document.head.append(s);
})();
