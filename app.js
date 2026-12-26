{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const plain = s => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const mem = {get(k, d) { try { return JSON.parse(localStorage.getItem('dn-' + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem('dn-' + k, JSON.stringify(v)) } catch {} }};
let lang = mem.get('lang', /^(ru|be|kk|ky)/i.test(navigator.language || '') ? 'ru' : 'en'); if (!UI[lang]) lang = 'ru'; let T = UI[lang];
const tr = v => lang === 'ru' ? v : EN[v] || v, num = n => n.toLocaleString(LOC[lang]), dec = (v, d = 1) => (+v).toFixed(d).replace('.', lang === 'ru' ? ',' : '.'), cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const LV = ['S', 'A', 'B', 'C', 'D', 'E'], TOP = ['S', 'A', 'B', 'C'], ORD = 'SABCDENO', good = p => !'DEN'.includes(p.l),   // good: место прошло отбор; D и E показываем, если их выбрали, N (меньше 5 отзывов) находит только поиск
  NOC = 'не определено', BANDS = {1: [0, 1e5], 2: [1e5, 2e5], 3: [2e5, 4e5], 4: [4e5, 1e12]};
/* плитки блюд: любое из блюд (d), кухонь (c) или категорий (g) */
const TILE = {all: null, noodle: {d: ['фо', 'ми куанг', 'бун бо Хюэ', 'бун ча', 'бун ча ка (рыбный)', 'бун мам', 'бун дау', 'бун риеу', 'бун тхит ныонг', 'бань кань', 'као лау', 'ху тиеу', 'рамен и удон', 'лапша (бун, ми, мьен)']}, banhmi: {d: ['бань ми']}, rice: {d: ['ком га', 'ком там', 'рис с блюдами (ком)', 'каша (чао)', 'липкий рис (сой)']},
  crepe: {d: ['бань сео', 'бань куон', 'бань бео, нам, лок', 'бань чанг', 'бань кан', 'роллы и нем']}, sea: {d: ['морепродукты', 'улитки и моллюски', 'рыба']}, grill: {d: ['гриль и BBQ', 'хот-пот (лау)', 'корейский гриль', 'бо не']}, veg: {d: ['вегетарианское']}, asia: {c: ['японская', 'корейская']}, west: {d: ['пицца', 'бургеры', 'паста', 'стейки']},
  coffee: {g: ['кафе и чай']}, sweet: {g: ['десерты и выпечка'], d: ['десерты (че)', 'мороженое', 'выпечка и торты', 'йогурт']}, bar: {g: ['бары']}};
const F0 = {q: '', l: [...TOP], z: '', g: '', c: '', d: '', b: '', w: '', n: '0', t: '', u: [], fav: false, ok: false, mi: false, sort: 'p', me: null};
let F = {...F0, ...mem.get('f', {})}, fav = new Set(mem.get('fav', [])), P = [], hit = [], cur = null, hov = null, base = null, meta = {}, shown = 60, placing = false, pick = null, area = false, want = null;
let low = [], lowOn = false, named = new Set(); const isLow = p => !good(p) && !F.l.includes(p.l);   // low: подошли по поиску, но ниже отбора
let OM = false, gps = 0, byId = new Map(), focus = null;   // OM: общая версия без оценок; gps: точность в метрах, если точка поставлена по местоположению; focus: искомые блюда
const HUE = {'рестораны': '#e4572e', 'кафе и чай': '#9a6233', 'бары': '#7a55d6', 'десерты и выпечка': '#e0609a', 'закусочные и фастфуд': '#d99a00'}, tint = p => OM ? HUE[p.g] : col[p.l];
const phone = matchMedia('(max-width:640px),(max-height:520px)');   // тот же порог, что в style.css
const mid = p => p.lo > 1 || p.hi ? (p.hi ? ((p.lo > 1 ? p.lo : 0) + p.hi) / 2 : p.lo * 1.25) : 0, price = p => mid(p) ? T.price(p.lo, p.hi) : '';
const nowMin = () => { const d = new Date(Date.now() + 7 * 36e5); return d.getUTCDay() * 1440 + d.getUTCHours() * 60 + d.getUTCMinutes() };   // время Дананга, UTC+7
const isOpen = (p, m) => p.h ? p.h.some(([a, b]) => m >= a && m < b || m + 10080 >= a && m + 10080 < b) : null;
const clock = m => String(Math.floor(m % 1440 / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const dist = (p, m) => Math.hypot((p.e - m[0]) * 106990, (p.y - m[1]) * 110600), far = d => d < 950 ? Math.round(d / 10) * 10 + ' ' + T.m : dec(d / 1000) + ' ' + T.km;
const link = p => OM ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.t, p.a, 'Đà Nẵng'].filter(Boolean).join(', ')) : /^\d+$/.test(p.id) ? 'https://maps.google.com/?cid=' + p.id : `https://www.google.com/maps/search/?api=1&query=${p.y},${p.e}`;
const short = t => { const a = t.split(/\s[-–—|]\s|[(|【]|\s-|-\s/)[0].trim(); t = a.length > 3 ? a : t; return t.length > 30 ? t.slice(0, 28).trim() + '…' : t };
let hush = 0; const say = (t, act, fn) => { clearTimeout(hush); const b = $('say'); b.textContent = t; b.classList.toggle('on', !!t); if (act) { const x = document.createElement('button'); x.textContent = act; x.onclick = () => { say(''); fn() }; b.append(x) } if (t && !placing) hush = setTimeout(() => say(''), act ? 12000 : 5000) };

/* ---------- карта ---------- */
const cv = $('map'), cx = cv.getContext('2d'); let X = 0, Y = 0, Z = 0, Wd = 0, Hd = 0, path = {}, tiles = [], raf = 0;
const KX = Math.cos(16.05 * Math.PI / 180), [ox, oy, kk] = [108.085, 15.955, 1e5];
const wx = p => (p.e - ox) * kk * KX, wy = p => (p.y - oy) * kk;
const sx = x => (x - X) * Z + Wd / 2, sy = y => (Y - y) * Z + Hd / 2;
function line(P2, a, close) { let x = a[0], y = a[1]; P2.moveTo(x, y); for (let i = 2; i < a.length; i += 2) P2.lineTo(x += a[i], y += a[i + 1]); if (close) P2.closePath() }
function build() {
  const area = (l, c = true) => { const q = new Path2D(); for (const a of l) line(q, a, c); return q };
  path = {sea: area([base.coast]), isles: area(base.isles), wood: area(base.wood), park: area(base.park), sand: area(base.sand), water: area(base.water), run: area(base.run, false),
    r0: area(base.roads[0], false), r1: area(base.roads[1], false), r2: area(base.roads[2], false), ward: area(Object.values(base.wards).flat())};
  const T = {}; for (const a of base.roads[3]) { const k = Math.floor(a[0] / 1500) + ',' + Math.floor(a[1] / 1500); (T[k] ??= {x: Math.floor(a[0] / 1500) * 1500, y: Math.floor(a[1] / 1500) * 1500, p: new Path2D()}); line(T[k].p, a) }
  tiles = Object.values(T);
}
let col = {}; const probe = document.createElement('i'); probe.hidden = true; document.body.append(probe);
function colors() { for (const k of ['S', 'A', 'B', 'C', 'D', 'E', 'N', 'land', 'sea', 'wood', 'sand', 'road', 'big', 'edge', 'lab', 'ink', 'bg']) { probe.style.color = `var(--${k})`; col[k] = getComputedStyle(probe).color } }
function clampView() { Z = Math.min(14, Math.max(Math.min(Wd, Hd) / 24000, Z)); X = Math.min(20500, Math.max(-500, X)); Y = Math.min(21000, Math.max(-500, Y)) }
const paint = () => { raf ||= requestAnimationFrame(draw) };
const size = p => (p.l === 'S' ? 7 : p.l === 'A' ? 6 : p.l === 'B' ? 4.6 : good(p) ? 3.6 : 3.2) * Math.min(1.7, Math.max(.62, .55 + Z * .75));
function draw() {
  raf = 0; if (!base || !Wd || !cv.offsetParent) return; const r = devicePixelRatio || 1, S = r * Z;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = col.land; cx.fillRect(0, 0, cv.width, cv.height);
  cx.setTransform(S * KX, 0, 0, -S, r * (Wd / 2 - X * Z), r * (Hd / 2 + Y * Z)); cx.lineJoin = cx.lineCap = 'round';
  const fill = (k, c) => { cx.fillStyle = c; cx.fill(path[k]) }, st = (p, c, w) => { cx.strokeStyle = c; cx.lineWidth = w / Z; cx.stroke(p) };
  fill('wood', col.wood); fill('park', col.wood); fill('sea', col.sea); fill('isles', col.wood); fill('sand', col.sand); fill('water', col.sea);
  st(path.ward, col.edge, 1);
  if (Z > .11) { const w = Math.max(.7, Math.min(9, Z * 7)); for (const t of tiles) { const a = sx(t.x * KX), b = sy(t.y); if (a > Wd + 200 || b < -200 || a + 2600 * Z < 0 || b - 2600 * Z > Hd) continue; if (Z > .5) st(t.p, col.edge, w + 1.4); st(t.p, col.road, w) } }
  st(path.run, col.edge, Math.max(3, 45 * Z)); const b = Math.max(1, Math.min(16, Z * 14));
  st(path.r2, col.edge, b * .8 + 1.4); st(path.r2, col.road, b * .8); st(path.r1, col.edge, b + 1.6); st(path.r0, col.edge, b * 1.15 + 1.6); st(path.r1, col.big, b); st(path.r0, col.big, b * 1.15);
  cx.setTransform(r, 0, 0, r, 0, 0); const box = [];
  const label = (t, x, y, font, c, pad = 4, halo = col.land) => { cx.font = font; const w = cx.measureText(t).width / 2 + pad, q = [x - w, y - 11, x + w, y + 8]; if (x < -50 || y < -20 || x > Wd + 50 || y > Hd + 20 || box.some(o => o[0] < q[2] && o[2] > q[0] && o[1] < q[3] && o[3] > q[1])) return false;
    box.push(q); cx.textAlign = 'center'; cx.lineWidth = 4; cx.strokeStyle = halo; cx.strokeText(t, x, y + 4); cx.fillStyle = c; cx.fillText(t, x, y + 4); return true };
  const vis = []; for (let i = hit.length - 1; i >= 0; i--) { const p = hit[i], x = sx(p.x), y = sy(p.z); if (x < -20 || y < -20 || x > Wd + 20 || y > Hd + 20) continue; vis.push([p, x, y]) }
  vis.sort((a, b) => a[0].p - b[0].p + (ORD.indexOf(b[0].l) - ORD.indexOf(a[0].l)) * 1000);
  for (const [p, x, y] of vis) { const s = size(p); cx.beginPath(); cx.arc(x, y, s, 0, 7); cx.fillStyle = tint(p); cx.fill(); if (s > 3.2) { cx.lineWidth = 1.2; cx.strokeStyle = col.bg; cx.stroke() } }
  for (const [p, x, y] of vis) if (fav.has(p.id)) { cx.beginPath(); cx.arc(x, y, size(p) + 2.5, 0, 7); cx.lineWidth = 3; cx.strokeStyle = '#ffc629'; cx.stroke() }
  if (F.me) { const x = sx((F.me[0] - ox) * kk * KX), y = sy((F.me[1] - oy) * kk); if (gps) { cx.beginPath(); cx.arc(x, y, gps / 1.106 * Z, 0, 7); cx.fillStyle = '#1d74e822'; cx.fill(); cx.lineWidth = 1; cx.strokeStyle = '#1d74e877'; cx.stroke() }
    cx.beginPath(); cx.arc(x, y, 9, 0, 7); cx.fillStyle = gps ? '#1d74e8' : '#ffc629'; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = gps ? '#fff' : '#17231d'; cx.stroke(); box.push([x - 10, y - 10, x + 10, y + 10]) }
  for (const p of [hov, pick, cur]) if (p) { const x = sx(p.x), y = sy(p.z), s = size(p) + 4; cx.beginPath(); cx.arc(x, y, s, 0, 7); cx.fillStyle = tint(p); cx.fill(); cx.lineWidth = 3; cx.strokeStyle = col.ink; cx.stroke() }
  const on = cur || pick; if (on) label(short(on.t), sx(on.x), sy(on.z) - size(on) - 14, '700 15px Onest,sans-serif', col.ink, 4, col.bg);
  if (Z < .16) for (const [n, [x, y]] of Object.entries(wardAt)) label(n, sx(x), sy(y), '700 14px Onest,sans-serif', col.lab, 6);
  if (Z > .55) { let k = 0; for (let i = vis.length - 1; i >= 0 && k < 70; i--) { const [p, x, y] = vis[i]; if (p !== on && label(p.m0, x, y + size(p) + 9, '500 13px Onest,sans-serif', col.ink)) k++ } }
  else if (Z > .17) for (const [n, c, x, y] of base.names) if (c < (Z > .3 ? 3 : 1)) label(n, sx(x * KX), sy(y), '13px Onest,sans-serif', col.lab, 8);
}
const wardAt = {};
function resize() { const b = cv.parentElement.getBoundingClientRect(), r = devicePixelRatio || 1; if (!b.width || !b.height) return; Wd = b.width; Hd = b.height; cv.width = Wd * r; cv.height = Hd * r; if (want) { const l = want; want = null; fit(l) } clampView(); paint(); moved() }
function fit(l) { if (!l.length) return; if (!Wd) { want = l; return } const xs = l.map(p => p.x).sort((a, b) => a - b), ys = l.map(p => p.z).sort((a, b) => a - b), q = (a, f) => a[Math.floor((a.length - 1) * f)];
  const [a, b, c, d] = l.length > 40 ? [q(xs, .03), q(xs, .97), q(ys, .03), q(ys, .97)] : [xs[0], xs.at(-1), ys[0], ys.at(-1)]; X = (a + b) / 2; Y = (c + d) / 2; Z = Math.min(1.6, .88 * Math.min(Wd / (b - a + 60), Hd / (d - c + 60))); clampView(); paint() }
function zoom(f, x = Wd / 2, y = Hd / 2) { const a = X + (x - Wd / 2) / Z, b = Y - (y - Hd / 2) / Z; Z *= f; clampView(); X = a - (x - Wd / 2) / Z; Y = b + (y - Hd / 2) / Z; clampView(); area = true; moved(); paint() }
const near = (x, y, r) => { let best = null, m = r; for (const p of hit) { const d = Math.hypot(sx(p.x) - x, sy(p.z) - y) - size(p) * .5; if (d < m) { m = d; best = p } } return best };
const pts = new Map(); let was = null, gone = 0;
const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] };
cv.onpointerdown = e => { try { cv.setPointerCapture(e.pointerId) } catch {} pts.set(e.pointerId, at(e)); gone = pts.size > 1 ? 99 : 0; was = null; cv.classList.add('drag') };
cv.onpointermove = e => {
  const [x, y] = at(e);
  if (!pts.has(e.pointerId)) { const p = near(x, y, 9); if (p !== hov) { hov = p; paint() } const t = $('tip'); t.style.display = p ? 'block' : 'none'; if (p) { t.textContent = OM ? p.m0 : `${p.m0}: ${dec(p.r)} · ${num(p.n)}`; t.style.left = Math.min(x + 14, Wd - 200) + 'px'; t.style.top = Math.max(4, y - 44) + 'px' } return }
  const o = pts.get(e.pointerId); pts.set(e.pointerId, [x, y]);
  if (pts.size === 1) { gone += Math.hypot(x - o[0], y - o[1]); if (gone > 5) { X -= (x - o[0]) / Z; Y += (y - o[1]) / Z; clampView(); paint() } }
  else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (was) { X -= (m[0] - was.m[0]) / Z; Y += (m[1] - was.m[1]) / Z; zoom(d / was.d, ...m) } was = {d, m} }
};
const up = e => { const o = pts.get(e.pointerId); pts.delete(e.pointerId); was = null; if (!pts.size) cv.classList.remove('drag'); if (!o || e.type === 'pointercancel') return;
  if (gone <= 5) { if (placing) { placing = false; say(''); setMe([(X + (o[0] - Wd / 2) / Z) / KX / kk + ox, (Y - (o[1] - Hd / 2) / Z) / kk + oy], 0) } else { const p = near(...o, e.pointerType === 'mouse' ? 9 : 20); phone.matches ? peek(p) : p ? show(p) : close() } } else { area = true; moved() } };
cv.onpointerup = up; cv.onpointercancel = up; cv.onpointerleave = () => { hov = null; $('tip').style.display = 'none'; paint() };
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), ...at(e)) }, {passive: false});
cv.onkeydown = e => { const s = 80 / Z, k = {ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s]}[e.key]; if (k) { X += k[0]; Y += k[1]; clampView(); moved(); paint(); e.preventDefault() } else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4) };
$('zin').onclick = () => zoom(1.6); $('zout').onclick = () => zoom(1 / 1.6);
/* ---------- где я: по местоположению или точкой на карте ---------- */
const sorts = () => { if (!F.me && F.sort === 'km') F.sort = 'p'; $('sort').innerHTML = (OM ? ['p', 'az', 'km'] : ['p', 'v', 'n', 'km']).map(k => `<option value="${k}"${F.sort === k ? ' selected' : ''}>${OM && k === 'p' ? T.sort.info : k === 'km' && F.me && !gps ? T.sort.pin : T.sort[k]}</option>`).join('') };
const canGeo = () => { try { return !!navigator.geolocation && isSecureContext && (document.featurePolicy?.allowsFeature?.('geolocation') ?? true) } catch { return false } };
let geoTry = 0; const mapOn = () => Wd > 5 && !!cv.offsetParent;
function setMe(me, acc, keep) { geoTry++; F.me = me; gps = me ? acc : 0; if (!keep) F.sort = me ? 'km' : 'p'; mem.set('gps', gps > 0); sorts(); marks(); area = false; apply() }
const marks = () => { for (const i of ['here', 'near']) $(i).setAttribute('aria-pressed', !!F.me) };
function dropPin() { geoTry++; close(); if (phone.matches && !document.body.classList.contains('map')) { step(); mode(true) } placing = true; say(T.put, T.cancel, () => { placing = false }) }
function locate(quiet, km) {
  const n = ++geoTry; if (!canGeo()) return quiet ? 0 : say(T.geoNo, T.pin, dropPin); if (!quiet) say(T.geoWait);
  const ok = r => { if (n !== geoTry) return; const c = r.coords, me = [c.longitude, c.latitude]; if (dist({e: 108.22, y: 16.06}, me) > 45000) return quiet ? 0 : say(T.geoFar, T.pin, dropPin);
    const acc = Math.max(1, c.accuracy || 1); say(quiet || acc < 400 ? '' : T.geoRough(far(acc))); setMe(me, acc, quiet && !km); if (!quiet && mapOn()) { X = wx({e: me[0]}); Y = wy({y: me[1]}); Z = Math.max(Z, .5); clampView(); moved(); paint() } };
  const ask = hi => navigator.geolocation.getCurrentPosition(ok, e => { if (n !== geoTry) return; if (hi && e.code !== 1) return ask(false); if (!quiet) say(e.code === 1 ? T.geoDenied : T.geoFail, T.pin, dropPin) }, {enableHighAccuracy: hi, timeout: hi ? 9000 : 15000, maximumAge: 60000});
  ask(true);
}
function menu(from) {
  if ($('pop').classList.contains('on')) return shutMenu(); if (placing) { placing = false; return say('') } if (!canGeo() && !F.me) return dropPin();
  const r = from.getBoundingClientRect(), p = $('pop'); p.style.top = r.top + 'px'; p.style.right = innerWidth - r.left + 8 + 'px';
  p.innerHTML = (canGeo() ? `<button data-a="gps">${T.locate}</button>` : '') + `<button data-a="pin">${T.pin}</button>` + (F.me ? `<button data-a="off">${T.unpin}</button>` : '') + (canGeo() ? `<p>${T.private}</p>` : ''); p.classList.add('on'); p.firstChild.focus({preventScroll: true});
}
const shutMenu = () => $('pop').classList.remove('on');
$('pop').onclick = e => { const a = e.target.dataset.a; if (!a) return; shutMenu(); a === 'gps' ? locate() : a === 'pin' ? dropPin() : (say(''), setMe(null, 0)) };
for (const i of ['here', 'near']) $(i).onclick = e => { e.stopPropagation(); menu($(i)) };
addEventListener('pointerdown', e => { if (!e.target.closest('#pop,#here,#near')) shutMenu() }, true);
// телефон: список и карта по очереди; тап по точке показывает место внизу карты
function peek(p) { pick = p; $('peek').className = p ? 'on' : ''; $('peek').innerHTML = p ? row(p, nowMin()) : ''; paint() }
$('peek').onclick = () => { if (pick) show(pick) };
let top0 = 0;
function mode(map, p) { if (map === document.body.classList.contains('map')) return; if (map) top0 = scrollY; else peek(null); document.body.classList.toggle('map', map); $('mode').textContent = map ? T.toList : T.toMap; if (map) { resize(); if (p) peek(p) } else { list(); scrollTo(0, area ? 0 : top0) } }
$('mode').onclick = () => { const m = !document.body.classList.contains('map'); if (m) step(); mode(m); if (!m) unstep() };
phone.addEventListener('change', () => { if (!phone.matches) { mode(false); resize() } list() });
// системная кнопка «Назад» на телефоне закрывает карточку, карту или фильтры, а не страницу
let steps = 0, skip = 0;
const step = () => { if (!phone.matches) return; try { history.pushState({n: ++steps}, '') } catch { steps = 0 } };
const unstep = () => { if (steps > 0) { steps--; skip++; history.back() } };
addEventListener('popstate', () => { if (skip) { skip--; return } if (location.hash === '#how' || !$('how').hidden || !steps) return; steps--; if (cur) close(true); else if ($('more').classList.contains('on')) panel(false, true); else mode(false) });

/* ---------- фильтры ---------- */
const PERK = ['есть вегетарианское', 'места на улице', 'доставка', 'с детьми', 'можно с собакой', 'живая музыка'];   // только то, что Google отмечает не у всех подряд и не случайно
const dishes = p => [...new Set([...(p.d || []), ...(p.k || [])])], inTile = (p, z) => !z || z.g?.includes(p.g) || z.c?.some(c => p.c?.includes(c)) || z.d?.some(d => p.d?.includes(d) || p.k?.includes(d)) || false;
function match() {
  const w = F.q.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(t => ({vn: plain(t) !== t && !/[а-яё]/.test(t), t: /[а-яё]/.test(t) ? t : plain(t) !== t ? t : plain(t)})), t = F.t === 'now' ? nowMin() : F.t ? Math.floor(nowMin() / 1440) * 1440 + +F.t * 60 : -1, b = BANDS[F.b], z = TILE[F.z];
  const D = new Set([...F.d ? [F.d] : [], ...z?.d || []]); focus = D.size ? D : null;
  const fits = p => inTile(p, z) && (!F.g || p.g === F.g) && (!F.c || p.c?.includes(F.c)) && (!F.d || p.d?.includes(F.d) || p.k?.includes(F.d)) && (!b || mid(p) > b[0] && mid(p) <= b[1]) && (!F.w || p.w === F.w)
    && (OM || p.n >= +F.n) && (t < 0 || isOpen(p, t)) && F.u.every(u => p.u?.includes(u)) && (!F.fav || fav.has(p.id)) && (!F.ok || !p.m?.length && !p.f) && (!F.mi || p.mi) && w.every(q => q.vn ? p.s1.includes(' ' + q.t) : p.s0.includes(' ' + q.t));
  hit = P.filter(p => (OM || F.l.includes(p.l) || !good(p) && (F.mi || F.fav)) && fits(p)); low = !OM && w.length && !F.mi && !F.fav ? P.filter(p => isLow(p) && fits(p)) : [];
  // при равной букве выше те, кто сам готовит искомое, а не те, у кого его только упомянули в отзывах
  const own = new Map([...hit, ...low].map(p => [p, (!z || !z.d || z.d.some(d => p.d?.includes(d)) || z.g?.includes(p.g)) && (!F.d || p.d?.includes(F.d)) && w.every(q => { const i = (q.vn ? p.s1 : p.s0).indexOf(' ' + q.t); return i < p.cut }) ? 0 : 1])), o = (a, b) => own.get(a) - own.get(b);
  const by = {p: OM ? (a, b) => o(a, b) || a.i - b.i : (a, b) => ORD.indexOf(a.l) - ORD.indexOf(b.l) || o(a, b) || b.p - a.p || b.n - a.n, v: (a, b) => (b.v ?? -1) - (a.v ?? -1) || b.p - a.p, n: (a, b) => b.n - a.n, km: (a, b) => dist(a, F.me) - dist(b, F.me), az: (a, b) => a.az < b.az ? -1 : 1};
  const how = by[F.sort === 'km' && !F.me ? 'p' : F.sort] || by.p; hit.sort(how); low.sort(how);
  // ищут конкретное место: если запрос целиком есть в названии у немногих, они идут первыми с любой буквой
  const phrase = ' ' + w.map(q => plain(q.t)).join(' '), exact = phrase.length > 3 ? [...hit, ...low].filter(p => p.n0.includes(phrase)) : []; named = new Set(exact.length <= 12 ? exact : []);
  if (named.size) { hit = [...named, ...hit.filter(p => !named.has(p))]; low = low.filter(p => !named.has(p)) }
  if (low.length && (lowOn || hit.length <= 5)) { hit = [...hit, ...low]; low = [] }   // нашлось мало: сразу показываем и тех, кто ниже отбора, под чертой
}
const inView = () => hit.filter(p => { const x = sx(p.x), y = sy(p.z); return x > 0 && y > 0 && x < Wd && y < Hd });
let tm = 0; const moved = () => { clearTimeout(tm); tm = setTimeout(() => { shown = 60; list() }, 120) };
const badge = p => { const z = Object.keys(TILE).find(k => k !== 'all' && k !== 'asia' && k !== 'coffee' && TILE[k].d?.some(d => p.d?.includes(d))) || {'кафе и чай': 'coffee', 'бары': 'bar', 'десерты и выпечка': 'sweet', 'закусочные и фастфуд': 'west'}[p.g] || 'rice'; return `<svg viewBox="0 0 58 50" aria-hidden="true">${ICON[p.g === 'кафе и чай' && z !== 'veg' ? 'coffee' : z]}</svg>` };
const row = (p, m) => { const o = isOpen(p, m), said = focus && !p.d?.some(d => focus.has(d)) && p.k?.filter(d => focus.has(d)).slice(0, 2), what = (said?.length ? [`${T.inRev} ${said.map(tr).join(', ')}`] : [...(p.c || []).filter(c => c !== NOC).slice(0, 2), ...(p.d || []).slice(0, 3)].map(tr)).join(', ') || tr(p.g);
  return `<button class="row ${p.l}${p === cur ? ' on' : ''}" data-i="${esc(p.id)}"><span class="lv">${OM ? badge(p) : p.l === 'N' ? '?' : p.l}</span><h3>${esc(p.m1)}${fav.has(p.id) ? ' ★' : ''}</h3>${OM ? '' : `<span class="r">★ ${dec(p.r)}<i>${T.revs(num(p.n))}</i></span>`}<small>${esc(cap(what))}</small><small>${[F.me && far(dist(p, F.me)), price(p), o === null ? '' : `<span class="${o ? 'open' : 'shut'}">${o ? T.isOpen : T.isShut}</span>`, esc(p.w), p.mi && 'Michelin'].filter(Boolean).join(' · ')}</small></button>` };
function list() {
  const ph = phone.matches, part = ph ? area && Wd > 5 : Wd > 5 && Hd > 5, l = part ? inView() : hit, m = nowMin();
  $('cnt').innerHTML = !ph ? T.count(num(l.length), num(hit.length)) : part ? `${T.inPart(num(l.length))} <button data-city>${T.whole}</button>` : T.found(l.length, num(l.length)); $('done').textContent = T.show(hit.length, num(hit.length));
  const cut = OM || F.mi || F.fav ? -1 : l.findIndex(p => isLow(p) && !named.has(p));
  $('list').innerHTML = l.slice(0, shown).map((p, i) => `${i === cut ? `<li class="cut">${T.below}</li>` : ''}<li>${row(p, m)}</li>`).join('') + (low.length && shown >= l.length ? `<li class="void">${l.length ? '' : T.away}<button class="chip" id="weak">${T.weak(num(low.length))}</button></li>` : '')
    || `<li class="void">${hit.length ? `${T.away} <button class="chip" id="all">${T.showAll}</button>` : `${T.empty} <button class="chip" id="clr">${T.reset}</button>`}</li>`;
}
$('cnt').onclick = e => { if ('city' in e.target.dataset) { area = false; fit(hit); list() } };
addEventListener('scroll', () => { if (phone.matches && !document.body.classList.contains('map') && shown < hit.length && innerHeight + scrollY > document.documentElement.scrollHeight - 900) { shown += 60; list() } }, {passive: true});
$('list').onscroll = e => { const t = e.target; if (t.scrollTop + t.clientHeight > t.scrollHeight - 500 && shown < hit.length) { const y = t.scrollTop; shown += 60; list(); t.scrollTop = y } };
$('list').onclick = e => { const b = e.target.closest('.row'); if (b) return show(P.find(p => p.id === b.dataset.i), true); if (e.target.id === 'all') { area = false; fit(hit); list() } if (e.target.id === 'clr') reset(); if (e.target.id === 'weak') { const n = shown; lowOn = true; match(); shown = Math.max(n, 60); list(); paint() } };
function apply(refit) { shown = 60; match(); mem.set('f', gps ? {...F, me: null} : F); bar(); if (refit && Wd && named.size && [...named].some(p => !inView().includes(p))) { area = false; fit([...named]) } else if (refit && hit.length && Wd && !inView().length) { area = false; fit(hit) } if (pick && !hit.includes(pick)) peek(null); list(); $('list').scrollTop = 0; if (phone.matches && !document.body.classList.contains('map') && scrollY > $('dish').offsetTop) scrollTo(0, $('dish').offsetTop + $('dish').offsetHeight - 60); paint() }
function reset() { lowOn = false; F = {...F0, l: [...F0.l], u: [], me: F.me, sort: F.me ? 'km' : 'p'}; $('q').value = ''; sorts(); selects(); apply(true) }
const active = () => ['g', 'c', 'd', 'b', 'w'].filter(k => F[k]).length + (F.n !== '0') + (F.t && F.t !== 'now' ? 1 : 0) + F.u.length + F.ok + F.mi, usual = () => F.l.length === TOP.length && TOP.every(l => F.l.includes(l));   // usual: буквы не выбраны, показан обычный список S–C
const favs = () => [...fav].filter(i => byId.has(i)).length;
function bar() {
  const on = v => `aria-pressed="${!!v}"`, k = active();
  $('tiers').innerHTML = (OM ? [] : LV).map(l => `<button class="${l}" data-l="${l}" ${on(F.l.includes(l))} title="${cap(T.mean[l])}"><b>${l}</b>${T.word[l]}</button>`).join('');
  $('bar').innerHTML = `<button class="chip" data-t ${on(F.t === 'now')}>${T.open}</button><button class="chip" data-m ${on($('more').classList.contains('on'))} aria-controls="more">${T.filters}${k ? ': ' + k : ''}</button><button class="chip" data-f ${on(F.fav)} aria-label="${T.fav}" title="${T.fav}">★ ${favs() || ''}</button>`
    + (F.fav && favs() ? `<button class="chip" data-c>${T.copy}</button>` : '') + (k || F.q || F.fav || F.t || F.z || !OM && !usual() ? `<button class="chip" data-r>${T.reset}</button>` : `<button class="chip" data-x>${T.random}</button>`);
  $('perk').innerHTML = PERK.filter(u => !OM || P.some(p => p.u?.includes(u))).map(u => `<button class="chip" data-u="${u}" ${on(F.u.includes(u))}>${cap(tr(u))}</button>`).join('') + (OM ? '' : `<button class="chip" data-ok ${on(F.ok)}>${cap(T.clean)}</button><button class="chip" data-mi ${on(F.mi)}>${cap(T.guide)}</button>`);
  $('fbtn').lastChild.textContent = k || '';
  for (const b of $('dish').children) b.setAttribute('aria-pressed', (F.z || 'all') === b.dataset.z);
}
function panel(on, back) { if (on === $('more').classList.contains('on')) return; $('more').classList.toggle('on', on); if (phone.matches) { document.documentElement.style.overflow = on ? 'hidden' : ''; on ? step() : back || unstep() } bar() }
$('fbtn').onclick = () => panel(true); $('done').onclick = () => panel(false); $('mh').lastChild.onclick = () => reset();
const flip = (a, v) => a.includes(v) ? a.filter(x => x !== v) : [...a, v];
document.querySelector('aside').addEventListener('click', e => { const b = e.target.closest('#tiers button,#bar button,#perk button'); if (!b) return; const d = b.dataset;
  if (d.l) { F.l = usual() ? [d.l] : flip(F.l, d.l); if (!F.l.length) F.l = [...TOP] } else if ('t' in d) { F.t = F.t === 'now' ? '' : 'now'; $('f-t').value = F.t } else if ('f' in d) F.fav = !F.fav; else if ('m' in d) return panel(!$('more').classList.contains('on')); else if ('r' in d) return reset();
  else if ('c' in d) { const ok = t => { b.textContent = t }; try { return navigator.clipboard.writeText(hit.map(p => OM ? `${p.t}: ${link(p)}` : `${p.t} (${p.l}, ${dec(p.r)}): ${link(p)}`).join('\n')).then(() => ok(T.copied), () => ok(T.nocopy)) } catch { return ok(T.nocopy) } }
  else if ('x' in d) { const m = nowMin(), sound = a => a.filter(p => 'SABO'.includes(p.l) && isOpen(p, m) !== false), q = [mapOn() ? sound(inView()) : [], sound(hit), hit.filter(p => isOpen(p, m) !== false), hit].find(a => a.length) || []; return q.length && show(q[Math.floor(Math.random() * q.length)], true) } else if ('ok' in d) F.ok = !F.ok; else if ('mi' in d) F.mi = !F.mi; else if (d.u) F.u = flip(F.u, d.u);
  close(); apply(true); if (d.l) $('tiers').querySelector(`[data-l=${d.l}]`).focus({preventScroll: true}) });
$('dish').onclick = e => { const b = e.target.closest('button'); if (!b) return; F.z = b.dataset.z === 'all' || F.z === b.dataset.z ? '' : b.dataset.z; close(); apply(true) };
function selects() {
  const top = f => { const n = {}; for (const p of P) if (good(p)) for (const v of [f(p) || []].flat()) n[v] = (n[v] || 0) + 1; return Object.entries(n).filter(([k]) => k !== NOC).sort((a, b) => b[1] - a[1]) };
  const opt = (k, l) => `<label>${T.f[k]}<select id="f-${k}">${l.map(([v, t]) => `<option value="${esc(v)}"${String(F[k]) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`, all = (t, l) => [['', cap(t)], ...l.map(([v, n]) => [v, `${cap(tr(v))} (${num(n)})`])];
  $('sel').innerHTML = opt('g', all(T.any, top(p => p.g))) + opt('c', all(T.any, top(p => p.c))) + opt('d', all(T.any, top(dishes))) + (OM ? '' : opt('b', [['', cap(T.any)], ...T.band.map((t, i) => [i + 1, cap(t)])]))
    + opt('w', all(T.city, top(p => p.w))) + (OM ? '' : opt('n', [['0', cap(T.any)], ...[30, 100, 300, 1000].map(v => [v, num(v)])])) + opt('t', [['', cap(T.any)], ['now', cap(T.now)], ...[7, 12, 15, 19, 23].map(h => [h, cap(T.today(h))])]);
  $('sel').onchange = e => { F[e.target.id.slice(2)] = e.target.value; close(); apply(true) };
}
let qt = 0; $('q').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { F.q = e.target.value; lowOn = false; close(); apply(true) }, 160) };
$('sort').onchange = e => { const v = e.target.value; if (v !== 'km' || F.me) { F.sort = v; return apply() } e.target.value = F.sort; canGeo() ? locate() : dropPin() };

/* ---------- расчёт уровня: тот же, что в score.py ---------- */
const sig = v => 1 / (1 + Math.exp(-v)), G0 = -12, GS = .05, GN = 840;
function calc(R, n, cat) {
  const M = meta.model, x = Math.min(.999, Math.max(.001, (R - 1) / 4)), ln = Math.log10(n) - 2, m = sig(M.base + M.slope * Math.max(ln + .5, 0) + M.cat[cat]), k = Math.exp(M.k + M.k2 * ln); let N = Math.exp(M.c) * n ** M.dep; N /= 1 + N / M.nmax;
  const a = k * m + N * x, b = k * (1 - m) + N * (1 - x), L = [], g = []; let top = -1e9;
  for (let i = 0; i < GN; i++) { const t = G0 + i * GS; g.push(sig(t)); L.push(-a * Math.log1p(Math.exp(-t)) - b * Math.log1p(Math.exp(t))); top = Math.max(top, L[i]) }
  let s = 0; const C = L.map(v => s += Math.exp(v - top)).map(v => v / s), lerp = (v, X, Y) => { let i = X.findIndex(q => q >= v); return i < 0 ? Y.at(-1) : i === 0 ? Y[0] : Y[i - 1] + (Y[i] - Y[i - 1]) * (v - X[i - 1]) / ((X[i] - X[i - 1]) || 1) };
  const B = M.bars[cat], pr = B.map(t => 1 - lerp(t, g, C)), q = f => 1 + 4 * lerp(f, C, g), pct = Math.round(100 * (pr[0] * .5 + pr[1] * .3 + pr[2] * .2)), flag = n >= 100 && R >= 4.95, ok = {A: pr[1] >= M.sure, B: pr[0] >= M.sure, C: pr[0] >= .5};
  let l = ['A', 'B', 'C'].find(v => ok[v] && n >= M.need[v]) || (n < M.need.C ? 'few' : pr[3] >= .5 ? 'D' : 'E'); if (l === 'A' && n >= M.need.S && !flag && pct >= M.cut[cat]) l = 'S';
  return {l, pct, flag, q: [1 + 4 * m, q(.1), q(.5), q(.9), 1 + 4 * B[0], 1 + 4 * B[1], Math.round(100 * pr[0]), Math.round(100 * pr[1]), 0]};
}
function rule(l, n, q, flag) { const R = T.rule; return l === 'S' ? R.S : l === 'A' ? flag ? R.flag : n < 100 ? R.few('S', 100) : R.top : l === 'B' ? q[7] >= 80 && n < 30 ? R.few('A', 30) : R.pa : l === 'C' ? q[6] >= 80 && n < 10 ? R.few('B', 10) : R.pb : R[l] }
function scale(r, q) {
  const lo = Math.max(1, Math.floor((Math.min(r, q[1], q[4]) - .12) * 10) / 10), at = v => Math.max(0, Math.min(100, (v - lo) / (5 - lo) * 100)).toFixed(1) + '%';
  return `<div class="scale"><p>${T.wg}</p><div class="g"><u></u><b style="left:${at(r)}"></b></div><p>${T.wq}</p><div><u></u><i style="left:${at(q[1])};width:calc(${at(q[3])} - ${at(q[1])})"></i><b style="left:${at(q[2])}"></b></div><s class="l" style="left:${at(q[4])}"><em>${T.barB}<br>${dec(q[4], 2)}</em></s><s class="r" style="left:${at(q[5])}"><em>${T.barA}<br>${dec(q[5], 2)}</em></s></div>`;
}

/* ---------- карточка ---------- */
const nth = i => lang === 'ru' ? i + '-е' : i + (i % 100 > 10 && i % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][i % 10] || 'th');
const place = p => (p.c || []).filter(c => rank[c]?.length > 4).map(c => { const i = rank[c].indexOf(p); return i < 0 ? '' : `${tr(c)}: ${T.nth(nth(i + 1), num(rank[c].length))}` }).filter(Boolean).join('; ');
const rank = {};
// когда закроется или откроется
function until(p, m) {
  if (!p.h) return ''; if (p.h.length === 1 && p.h[0][1] - p.h[0][0] >= 10080) return T.round;
  const now = p.h.filter(([a, b]) => m >= a && m < b || m + 10080 >= a && m + 10080 < b); if (now.length) { let e = Math.max(...now.map(x => x[1] + (m >= x[0] ? 0 : -10080))), k = 0; for (let x; k < 15 && (x = p.h.find(([a]) => (a - e) % 10080 === 0)); k++) e += x[1] - x[0]; return k > 14 || e - m >= 10080 ? T.round : T.till(clock((e + 10080) % 10080)) }
  const next = p.h.map(([a]) => (a - m + 10080) % 10080).sort((x, y) => x - y)[0], at = (m + next) % 10080; return T.from(clock(at), Math.floor(at / 1440) === Math.floor(m / 1440) ? '' : T.day[Math.floor(at / 1440)].toLowerCase());
}
const cheap = p => { const q = mid(p) / meta.price[p.g]; return q < .7 ? 'low' : q > 1.6 ? 'high' : 'mid' };
// простое сравнение: рейтинг места и обычный рейтинг похожих мест
function compare(r, typ) {
  const lo = Math.max(1, Math.floor((Math.min(r, typ) - .15) * 5) / 5), at = v => (v - lo) / (5 - lo) * 100, side = v => at(v) > 78 ? ' class="r"' : at(v) < 22 ? ' class="l"' : '';
  return `<div class="cmp"><u></u><u class="d" style="left:${Math.min(at(r), at(typ))}%;width:${Math.abs(at(r) - at(typ))}%"></u><b style="left:${at(r)}%"><em${side(r)}>${T.spot} ${dec(r)}</em></b><i style="left:${at(typ)}%"><em${side(typ)}>${T.usual} ${dec(typ)}</em></i></div>`;
}
const sign = (r, typ) => r - typ > .05 ? 1 : r - typ < -.05 ? -1 : 0;
function show(p, center) {
  shutMenu(); if (placing) { placing = false; say('') } const again = cur === p, was0 = cur; cur = p; const ph = phone.matches; hov = null; $('tip').style.display = 'none'; if (!again && !was0) step();
  if (ph) document.documentElement.style.overflow = 'hidden'; else if (center) { X = p.x; Y = p.z; Z = Math.max(Z, .7); clampView() } else if (Wd && !again) { const x = sx(p.x), y = sy(p.z); if (x < 20 || y < 20 || x > Wd - 20 || y > Hd - 20) { X = p.x; Y = p.z } }
  const m = nowMin(), o = isOpen(p, m), day = Math.floor(m / 1440), li = a => (a || []).map(v => esc(tr(v))).join(', '), c = $('card'), cat = T.among[p.g], q = p.q || [], fresh = `<button id="back">${T.back}</button><button id="star" aria-pressed="${fav.has(p.id)}">${fav.has(p.id) ? T.starred : T.star}</button>`; c.className = 'on ' + p.l;
  const warn = [p.f && T.warnF, p.m?.includes('bad') ? T.warnBad : p.m?.includes('low') && T.warnLow, p.m?.includes('old') && T.warnOld].filter(Boolean), full = p.h?.length === 1 && p.h[0][1] - p.h[0][0] >= 10080;
  const week = p.h ? [1, 2, 3, 4, 5, 6, 0].map(d => { const h = full ? T.allDay : p.h.filter(x => Math.floor(x[0] / 1440) === d).map(x => clock(x[0]) + '–' + clock(x[1])).join(', ') || T.closed, w = d === day ? ' class="now"' : ''; return `<span${w}>${T.day[d]}</span><span${w}>${h}</span>` }).join('') : '';
  const line = (t, v) => v ? `<dt>${t}</dt><dd>${v}</dd>` : '', site = /^https?:\/\//.test(p.web || '') ? p.web : '';
  const away = F.me ? (gps ? T.fromMe : T.fromPin)(far(dist(p, F.me))) : '', hrs = `<li>${o === null ? `<span>${T.nohours}</span>` : `<b class="${o ? 'open' : 'shut'}">${o ? T.nowOpen : T.nowShut}</b><span>${until(p, m)}</span>`}</li>`;
  c.innerHTML = `<nav>${fresh}</nav><div class="head"><h2>${esc(p.t)}</h2><p>${OM ? cap(tr(p.g)) : T.head(p.l, cat)}</p></div>
  <div class="in"><ul class="nums">${OM ? hrs + (away ? `<li><b>${far(dist(p, F.me))}</b><span>${gps ? T.away1 : T.away2}</span></li>` : '') : `<li><b>★ ${dec(p.r)}</b><span>${T.revs(num(p.n))} ${T.rated}</span></li><li>${price(p) ? `<b>${price(p)}</b><span>${T.cost[cheap(p)]}</span>` : `<span>${T.nocost}</span>`}</li>${hrs}`}</ul>
  <div class="go"><a href="${link(p)}" target="_blank" rel="noopener">${T.google}</a><a class="onmap" id="onmap" href="#">${T.onMap}</a>${site ? `<a href="${esc(site)}" target="_blank" rel="noopener">${T.site}</a>` : ''}</div>${warn.map(w => `<p class="warn">${w}</p>`).join('')}
  ${OM ? `<p class="src">${T.openNote}</p>` : p.l === 'N' ? `<div class="why"><h3>${T.why('N')}</h3><p>${T.rule.N}</p><button id="deep">${T.more}</button></div>` : `<div class="why"><h3>${T.why(p.l)}</h3><p>${T.plain(sign(p.r, q[0]), dec(p.r), num(p.n), T.near(cat), dec(q[0]))}</p>${compare(p.r, q[0])}<p>${rule(p.l, p.n, q, p.f)}${q[8] < -.004 ? ' ' + T.whyFresh(dec(-q[8], 2)) : ''}</p><details><summary>${T.nums}</summary><p>${T.whyText(dec(q[1], 2), dec(q[3], 2))}</p>${scale(p.r, q)}<p>${T.prob(Math.round(q[6]), Math.round(q[7]))}</p></details><button id="deep">${T.more}</button></div>`}
  <dl>${line(T.row.c, li((p.c || []).filter(c => c !== NOC)))}${!good(p) || OM ? '' : line(T.row.rank, esc(cap(place(p))))}${line(T.row.d, li(p.d))}${line(T.row.k, li(p.k))}${line(T.row.reg, li(p.reg))}${line(T.row.mi, p.mi && T.mi[p.mi])}${line(T.row.a, esc((p.a || '').includes(p.w) ? p.a : [p.a, p.w].filter(Boolean).join(', ')) + (away && !OM ? `<br>${away}` : ''))}${line(T.row.h, week && `<div class="days">${week}</div>`)}${line(T.row.u, li(p.u))}${line(T.row.ph, p.ph && `<a href="tel:${esc(p.ph.replace(/\s/g, ''))}">${esc(p.ph)}</a>`)}</dl></div>`;
  if (!again) c.scrollTop = 0; $('back').onclick = () => close(); $('onmap').onclick = e => { e.preventDefault(); const q = p; close(true); X = q.x; Y = q.z; Z = Math.max(Z, .9); want = null; if (document.body.classList.contains('map')) { unstep(); clampView(); peek(q) } else { mode(true, q); X = q.x; Y = q.z; Z = Math.max(Z, .9); clampView(); paint() } }; if ($('deep')) $('deep').onclick = toHow;
  $('star').onclick = () => { fav.has(p.id) ? fav.delete(p.id) : fav.add(p.id); mem.set('fav', [...fav]); const y = c.scrollTop; match(); show(p); c.scrollTop = y; bar(); $('star').focus() };
  list(); paint();
}
function close(back) { if (!cur) return; const i = cur.id, ph = phone.matches; cur = null; $('card').className = ''; document.documentElement.style.overflow = ''; if (ph && back !== true) unstep(); if (ph && pick) return paint(); const y = scrollY; list(); paint(); if (ph) scrollTo(0, y); $('list').querySelector(`[data-i="${CSS.escape(i)}"]`)?.focus({preventScroll: true}) }
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if ($('pop').classList.contains('on')) { shutMenu(); $(phone.matches && !mapOn() ? 'near' : 'here').focus() } else if (placing) { placing = false; say('') } else if (!$('how').hidden) leave(); else if (cur) close(); else panel(false) });

/* ---------- как это работает ---------- */
let C = {r: 4.5, n: 1000, g: 'рестораны'}; const N1 = v => { const n = 10 ** (v / 100); return n < 20 ? Math.round(n) : n < 200 ? Math.round(n / 5) * 5 : n < 2000 ? Math.round(n / 50) * 50 : Math.round(n / 500) * 500 };
const keyBox = () => { const L = window.dnLock, W = T.lock; if (!L) return ''; return `<div class="band" id="lockbox"><h2>${OM ? W.h : W.h2}</h2><p class="lead"><span>${OM ? W.p : W.p2}</span></p>${OM ? `<form id="kf"><input id="ki" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${W.ph}" aria-label="${W.ph}"><button class="solid">${W.go}</button></form>` : `<div class="pre"><button class="chip" id="kc">${W.copy}</button><button class="chip" id="kx">${W.out}</button></div>`}<p class="note" id="km" role="status">${L.bad ? W[L.bad] : ''}</p></div>${window.dnInstall && !window.dnInstall.solo ? `<div class="band" style="padding-top:0"><h2>${window.dnInstall.title()}</h2><p class="lead"><span>${window.dnInstall.how()}</span></p>${window.dnInstall.ask ? `<div class="pre"><button class="chip" id="ka">${window.dnInstall.add()}</button></div>` : ''}</div>` : ''}` };
function keyWire() { const L = window.dnLock, W = T.lock; if (!L) return; if ($('ka')) $('ka').onclick = () => window.dnInstall.go(); if (OM) $('kf').onsubmit = async e => { e.preventDefault(); $('km').textContent = W.wait; const r = await L.enter($('ki').value); if (r) $('km').textContent = W[r]; else location.replace(location.pathname) }; else { $('kc').onclick = () => navigator.clipboard.writeText(L.link()).then(() => { $('kc').textContent = T.copied }, () => { $('km').textContent = L.link() }); $('kx').onclick = () => { L.forget(); location.replace(location.pathname) } } }
function about() {
  const A = T.about; $('how').innerHTML = `<nav><button id="out">${T.page.back}</button><button id="lang2" aria-label="${T.otherName}">${T.other}</button></nav><div class="band hero"><h2 id="ht" tabindex="-1">${A.h}</h2><p class="lead"><span>${A.lead(num(P.length))}</span></p></div>
  <div class="band"><div class="cols"><div><h2>${A.h1}</h2><ul>${A.can.map(([a, t]) => `<li><b>${a}</b>${t}</li>`).join('')}</ul></div><div><h2>${A.h2}</h2><ul>${A.not.map(([a, t]) => `<li><b>${a}</b>${t}</li>`).join('')}</ul></div></div><p class="note" style="margin-top:34px!important">${A.foot}</p></div>${keyBox()}`;
  $('out').onclick = leave; $('lang2').onclick = swap; keyWire();
}
function how() {
  if (OM) return about();
  const H = T.page, M = meta, big = Math.max(...M.steps.map(s => s[4])), at = Object.fromEntries(LV.map(l => [l, M.levels[l] || 0]));
  $('how').innerHTML = `<nav><button id="out">${H.back}</button><button id="lang2" aria-label="${T.otherName}">${T.other}</button></nav><div class="band hero"><h2 id="ht" tabindex="-1">${H.h}</h2><p class="lead"><span>${H.lead}</span></p>
    <div class="calc"><div><h3>${H.calc}</h3><label>${H.r} <output id="cr"></output><input id="ir" type="range" min="3.5" max="5" step=".1" value="${C.r}"></label><label>${H.n} <output id="cn"></output><input id="in" type="range" min="0" max="400" step="1" value="${Math.round(Math.log10(C.n) * 100)}"></label>
      <label>${H.g}<select id="ig">${Object.keys(T.among).map(g => `<option value="${g}"${g === C.g ? ' selected' : ''}>${cap(tr(g))}</option>`).join('')}</select></label><p class="note">${H.try}</p><div class="pre">${[[4.5, 1000], [4.8, 1500], [4.9, 1500], [4.9, 40], [5, 8]].map(([r, n]) => `<button class="chip" data-r="${r}" data-n="${n}">${dec(r)} · ${num(n)}</button>`).join('')}</div></div><div class="res" id="res" aria-live="polite"></div></div></div>
  <div class="band"><h2>${H.h2}</h2><p class="lead"><span>${H.p2(dec(M.steps.at(-1)[3], 1))}</span></p><p class="note"><b>${H.bars}</b></p><ul class="bars">${M.steps.map(s => `<li><span>${H.bucket(num(s[0]), s[1])}</span><u style="width:${(100 * s[4] / big).toFixed(0)}%"></u><b>${s[4]}%</b></li>`).join('')}</ul><p class="note">${H.src(num(M.sample))}</p></div>
  <div class="band deep"><h2>${H.h3}</h2><ul class="lvls">${LV.map(l => `<li class="${l}"><span class="lv">${l}</span><div><b>${H.L[l][0]}</b><p>${H.L[l][1]}</p></div><i>${num(at[l])}</i></li>`).join('')}</ul><p style="margin-top:20px">${H.five}</p></div>
  <div class="band"><h2>${H.h4}</h2><ol class="fun">${H.fun(num(M.all), num(M.rated), num(M.shown)).map(([a, t], i) => `<li><b>${a}</b><span>${t}</span><u style="width:${(100 * [M.all, M.rated, M.shown][i] / M.all).toFixed(1)}%"></u></li>`).join('')}</ol><p class="note">${H.low(num(M.low[0]), M.low[1], num(M.below))}</p></div>
  <div class="band" style="padding-top:0"><div class="cols"><div><h2>${H.h5}</h2><ul>${H.also.map(([a, t]) => `<li><b>${a}</b>${t}</li>`).join('')}</ul></div><div><h2>${H.h6}</h2><ul>${H.not.map(([a, t]) => `<li><b>${a}</b>${t}</li>`).join('')}</ul></div></div><p class="note" style="margin-top:34px!important">${H.foot(new Date(M.date + 'T12:00').toLocaleDateString(LOC[lang], {day: 'numeric', month: 'long', year: 'numeric'}).replace(/\s*г\.$/, ''))}</p></div>${keyBox()}`;
  const run = () => { const open = $('res').querySelector('details')?.open, v = calc(C.r, C.n, C.g), a = LV.includes(v.l); $('cr').textContent = dec(C.r); $('cn').textContent = num(C.n);
    $('res').innerHTML = `<span class="lv ${a ? v.l : 'long'}">${a ? v.l : T.few}</span><p>${a ? `<b>${T.word[v.l]}: ${T.mean[v.l]}</b><br>` : ''}${T.plain(sign(C.r, v.q[0]), dec(C.r), num(C.n), T.many(T.among[C.g]), dec(v.q[0]))}</p><div class="${a ? v.l : 'C'}" style="grid-column:1/-1">${compare(C.r, v.q[0])}</div><p style="grid-column:1/-1">${a ? rule(v.l, C.n, v.q, v.flag) : T.rule.N}</p><details style="grid-column:1/-1" class="${a ? v.l : 'C'}"${open ? ' open' : ''}><summary>${T.nums}</summary>${scale(C.r, v.q)}<p>${T.prob(v.q[6], v.q[7])}</p></details><p class="note" style="grid-column:1/-1">${H.calcNote}</p>` };
  $('ir').oninput = e => { C.r = +e.target.value; run() }; $('in').oninput = e => { C.n = N1(+e.target.value); run() }; $('ig').onchange = e => { C.g = e.target.value; run() };
  $('how').querySelector('.pre').onclick = e => { const d = e.target.dataset; if (d.r) { C.r = +d.r; C.n = +d.n; $('ir').value = C.r; $('in').value = Math.round(Math.log10(C.n) * 100); run() } };
  $('out').onclick = leave; $('lang2').onclick = swap; keyWire(); run();
}
let inside = false;
function leave() { if (inside) { inside = false; return history.back() } history.replaceState(null, '', location.pathname + location.search); route() }
const toHow = () => { inside = true; location.hash = 'how' };
function route() { const on = location.hash === '#how'; if (on === !$('how').hidden) return; $('how').hidden = !on; if (!on) inside = false; document.documentElement.style.overflow = on || cur && phone.matches ? 'hidden' : ''; if (on) { how(); $('how').scrollTop = 0; $('ht').focus({preventScroll: true}) } else $('open-how').focus({preventScroll: true}) }
addEventListener('hashchange', route);

/* ---------- язык ---------- */
function words() {
  document.documentElement.lang = lang; document.title = T.title; $('title').textContent = T.title; $('q').placeholder = T.find; $('q').setAttribute('aria-label', T.find); $('open-how').textContent = OM ? T.about.h : T.how; $('lang').textContent = T.other; $('lang').setAttribute('aria-label', T.otherName); $('dish').setAttribute('aria-label', T.dishes);
  $('dish').innerHTML = Object.keys(TILE).map(z => `<button data-z="${z}"><svg viewBox="0 0 58 50" aria-hidden="true">${ICON[z]}</svg>${T.tile[z]}</button>`).join('');
  for (const [i, k] of [['zin', 'zin'], ['zout', 'zout'], ['here', 'here'], ['near', 'here'], ['fbtn', 'filters'], ['map', 'map'], ['sort', 'sortBy']]) { $(i).setAttribute('aria-label', T[k]); if (i !== 'map') $(i).title = T[k] }
  $('tiers').setAttribute('aria-label', T.tiers); $('mh').firstChild.textContent = T.filters; $('mh').lastChild.textContent = T.reset; $('credit').innerHTML = OM ? T.creditOpen : T.credit; $('hint').innerHTML = `<p>${OM ? T.hintOpen : T.hint}</p><button data-go>${T.hintGo}</button><button aria-label="${T.hintNo}">×</button>`; $('hint').classList.toggle('on', !mem.get(OM ? 'hint2' : 'hint', false)); $('mode').textContent = document.body.classList.contains('map') ? T.toList : T.toMap; if (pick) peek(pick); if (placing) say(T.put, T.cancel, () => { placing = false }); else say(''); shutMenu(); sorts(); selects(); bar();
}
function swap() { lang = lang === 'ru' ? 'en' : 'ru'; T = UI[lang]; mem.set('lang', lang); words(); list(); paint(); if (cur) show(cur); if (!$('how').hidden) { const y = $('how').scrollTop; how(); $('how').scrollTop = y } }
$('lang').onclick = swap; $('open-how').onclick = toHow;
$('hint').onclick = e => { const b = e.target.closest('button'); if (!b) return; mem.set(OM ? 'hint2' : 'hint', true); $('hint').classList.remove('on'); if ('go' in b.dataset) toHow() };

/* ---------- запуск ---------- */
async function load(u) { const r = await fetch(u); if (!r.ok) throw Error(u); const rd = r.body.getReader(), a = []; let n = 0; for (;;) { const {done, value} = await rd.read(); if (done) break; a.push(value); n += value.length; $('got').textContent = `${dec(n / 1e6)} ${T.mb}` } return new Blob(a) }
const get = async u => JSON.parse(await (await load(u)).text());
// сохранённые фильтры могли остаться от прежних данных: незнакомые значения сбрасываем
function clean() {
  const has = f => new Set(P.flatMap(p => good(p) ? f(p) || [] : [])), one = (k, ok) => { if (F[k] !== F0[k] && !ok) F[k] = F0[k] }, str = v => typeof v === 'string';
  one('q', str(F.q)); one('z', F.z in TILE); one('g', has(p => [p.g]).has(F.g)); one('c', has(p => p.c).has(F.c)); one('d', has(dishes).has(F.d)); one('w', has(p => [p.w]).has(F.w)); one('b', !OM && F.b in BANDS); one('n', !OM && ['30', '100', '300', '1000'].includes(String(F.n))); one('t', F.t === 'now' || ['7', '12', '15', '19', '23'].includes(String(F.t)));
  F.l = Array.isArray(F.l) ? LV.filter(l => F.l.includes(l)) : []; if (!F.l.length || OM) F.l = [...TOP]; F.u = Array.isArray(F.u) ? PERK.filter(u => F.u.includes(u)) : []; for (const k of ['fav', 'ok', 'mi']) F[k] = F[k] === true && (k === 'fav' || !OM);
  if (!(Array.isArray(F.me) && F.me.length === 2 && F.me.every(Number.isFinite))) F.me = null; if (!['p', 'v', 'n', 'km', 'az'].includes(F.sort) || (OM ? 'vn' : 'az').includes(F.sort)) F.sort = 'p';
}
async function start(s) {
  try {
    [meta, base, P] = window.dnLock ? await window.dnLock.open(load) : [await get('meta.json'), await get('base.json'), await get('places.json')]; OM = !!meta.open; document.body.classList.toggle('free', OM);
    if (s?.f) { F = {...F0, ...s.f}; fav = new Set(s.fav); if (UI[s.lang]) { lang = s.lang; T = UI[lang] } }
    const km = F.sort === 'km' && !F.me;
    for (const p of P) { p.x = wx(p); p.z = wy(p); p.m0 = short(p.t); p.m1 = p.t.length > 60 ? p.m0 : p.t; const say2 = l => l.flatMap(v => v ? [v, EN[v] || ''] : []), glue = l => l.join(' ').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' '), own = ' ' + glue([p.t, ...say2([p.g, ...(p.c || []), ...(p.d || [])])]) + ' ', rest = glue([...say2(p.k || []), p.w, p.a || '']), low = v => v.replace(/[^а-яё]+/g, plain); p.s1 = own + rest; p.s0 = low(own) + low(rest); p.cut = own.length - 1; p.n0 = plain(' ' + glue([p.t])); if (OM) { p.l = 'O'; p.i = byId.size; p.az = plain(p.t).replace(/^[^\p{L}\p{N}]+/u, '') } byId.set(p.id, p); if (good(p) && !OM) for (const c of p.c || []) if (c !== NOC) (rank[c] ??= []).push(p) }
    clean(); boot(s); if (mem.get('gps', false) && !F.me && canGeo()) navigator.permissions?.query({name: 'geolocation'}).then(a => a.state === 'granted' && locate(true, km), () => {});
  } catch (e) { $('got').textContent = T.fail; console.error(e) }
}
function boot(s) {
  build(); colors(); const W = {}; for (const p of P) (W[p.w] ??= []).push(p);
  for (const [n, l] of Object.entries(W)) wardAt[n] = [l.reduce((a, p) => a + p.x, 0) / l.length, l.reduce((a, p) => a + p.z, 0) / l.length];
  $('q').value = F.q; marks(); words(); match(); resize(); if (s?.v) [X, Y, Z] = s.v; else fit(F.me && F.sort === 'km' ? hit.slice(0, 60) : P.filter(p => 'SABO'.includes(p.l))); $('load').remove(); resize(); list();
  if (s?.c) { const p = P.find(p => p.id === s.c); p && show(p) } route();
  new ResizeObserver(resize).observe(cv.parentElement);
  const re = () => { colors(); paint() }; new MutationObserver(re).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']}); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', re); for (const w of [500, 700]) document.fonts?.load(w + ' 14px Onest', 'Aбạễđơ').then(paint, () => {});
  setInterval(() => { if (!document.hidden && F.t === 'now') { match(); list(); paint() } }, 60000);
}
window.claude?.hot?.snapshot(() => ({f: F, fav: [...fav], v: [X, Y, Z], c: cur?.id, lang}));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
