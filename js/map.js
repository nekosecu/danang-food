/* Карта на холсте: подложка OpenStreetMap и точки заведений. */
import {$, app, phone} from './state.js';
import {T, decimal, number} from './i18n.js';
import {LETTERS, letterClass} from './search.js';
import {mine} from './mine.js';

const canvas = $('map'), ink = canvas.getContext('2d');
const ORIGIN = [108.085, 15.955], SCALE = 1e5;                  // те же, что в src/basemap.py
const SHRINK = Math.cos(16.05 * Math.PI / 180), UNIT = 1.106;    // метров в единице карты
const EDGE = {left: -500, right: 20500, bottom: -500, top: 21000}, MAX_ZOOM = 14;
const BLOCK = 1500;                                             // улочки рисуем кусками, чтобы не трогать невидимые
const FONT = 'Onest,sans-serif';
const COLORS = ['S', 'A', 'B', 'C', 'few', 'find', 'land', 'sea', 'wood', 'sand', 'road', 'big', 'edge', 'lab', 'ink', 'bg'];
const GROUP_COLOR = {'кафе и чай': '#9a6233', 'бары': '#7a55d6', 'десерты и выпечка': '#e0609a'}, MEAL_COLOR = '#e4572e';
const RADIUS = {S: 7, A: 6, B: 4.6, '+': 4.2, C: 3.6, '?': 3.2};
const GOLD = '#ffc629', BLUE = '#1d74e8', DARK = '#17231d';

/** Середина экрана в единицах карты, масштаб и размер холста. */
export const view = {x: 0, y: 0, zoom: 0, width: 0, height: 0};
/** Что делать, когда карту сдвинули, нажали на место (или мимо) и поставили точку. */
export const on = {move() {}, press() {}, pin() {}};
let base = null, shapes = {}, blocks = [], wardLabels = [], color = {}, frame = 0, waiting = null, placing = false;

/* ---------- координаты ---------- */
const fromLon = lon => (lon - ORIGIN[0]) * SCALE * SHRINK, fromLat = lat => (lat - ORIGIN[1]) * SCALE;
const screenX = x => (x - view.x) * view.zoom + view.width / 2, screenY = y => (view.y - y) * view.zoom + view.height / 2;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
function settle() {
  view.zoom = clamp(view.zoom, Math.min(view.width, view.height) / 24000, MAX_ZOOM);
  view.x = clamp(view.x, EDGE.left, EDGE.right);
  view.y = clamp(view.y, EDGE.bottom, EDGE.top);
}
export const visible = () => view.width > 5 && view.height > 5 && !!canvas.offsetParent;
export const inView = place => {
  const x = screenX(place.x), y = screenY(place.y);
  return x > 0 && y > 0 && x < view.width && y < view.height;
};

export function moveTo(place, zoom = 0) {
  [view.x, view.y] = place.x === undefined ? [fromLon(place.lon), fromLat(place.lat)] : [place.x, place.y];
  view.zoom = Math.max(view.zoom, zoom);
  waiting = null;
  settle();
  paint();
}

/** Показать все места сразу; у больших списков не считаемся с одиночками на окраинах. */
export function fit(places) {
  if (!places.length) return;
  if (!view.width) { waiting = places; return }
  const sorted = key => places.map(p => p[key]).sort((a, b) => a - b), at = (list, share) => list[Math.floor((list.length - 1) * share)];
  const cut = places.length > 40 ? .03 : 0, xs = sorted('x'), ys = sorted('y');
  const [left, right, bottom, top] = [at(xs, cut), at(xs, 1 - cut), at(ys, cut), at(ys, 1 - cut)];
  view.x = (left + right) / 2;
  view.y = (bottom + top) / 2;
  view.zoom = Math.min(1.6, .88 * Math.min(view.width / (right - left + 60), view.height / (top - bottom + 60)));
  settle();
  paint();
}

function zoomBy(factor, x = view.width / 2, y = view.height / 2) {
  const dx = x - view.width / 2, dy = y - view.height / 2, worldX = view.x + dx / view.zoom, worldY = view.y - dy / view.zoom;
  view.zoom *= factor;
  settle();
  view.x = worldX - dx / view.zoom;
  view.y = worldY + dy / view.zoom;
  settle();
  paint();
  on.move();
}

export function resize() {
  const box = canvas.parentElement.getBoundingClientRect(), ratio = devicePixelRatio || 1;
  if (!box.width || !box.height) return;
  Object.assign(view, {width: box.width, height: box.height});
  canvas.width = box.width * ratio;
  canvas.height = box.height * ratio;
  if (waiting) { const places = waiting; waiting = null; fit(places) }
  settle();
  paint();
}

/* ---------- подготовка ---------- */
function addLine(path, line, close) {
  let [x, y] = line;
  path.moveTo(x, y);
  for (let i = 2; i < line.length; i += 2) path.lineTo(x += line[i], y += line[i + 1]);
  if (close) path.closePath();
}
function pathOf(lines, close = true) {
  const path = new Path2D();
  for (const line of lines) addLine(path, line, close);
  return path;
}
function average(places, key) { return places.reduce((sum, p) => sum + p[key], 0) / places.length }

export function start(baseMap, places) {
  base = baseMap;
  const streets = {};
  for (const line of base.roads[3]) {
    const x = Math.floor(line[0] / BLOCK) * BLOCK, y = Math.floor(line[1] / BLOCK) * BLOCK;
    addLine((streets[`${x},${y}`] ??= {x, y, path: new Path2D()}).path, line);
  }
  blocks = Object.values(streets);
  shapes = {sea: pathOf([base.coast]), runway: pathOf(base.run, false), wards: pathOf(Object.values(base.wards).flat()),
    roads: [0, 1, 2].map(level => pathOf(base.roads[level], false))};
  for (const name of ['isles', 'wood', 'park', 'sand', 'water']) shapes[name] = pathOf(base[name]);
  for (const p of places) { p.x = fromLon(p.lon); p.y = fromLat(p.lat) }
  wardLabels = Object.entries(Object.groupBy(places, p => p.ward)).map(([name, list]) => [name, average(list, 'x'), average(list, 'y')]);
  readColors();
  resize();
  new ResizeObserver(() => { resize(); on.move() }).observe(canvas.parentElement);
  const recolor = () => { readColors(); paint() };
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', recolor);
  for (const weight of [500, 700]) document.fonts?.load(`${weight} 14px Onest`, 'Aбạễđơ').then(paint, () => {});
}
function readColors() {
  const probe = document.body.appendChild(document.createElement('i'));
  for (const name of COLORS) { probe.style.color = `var(--${name})`; color[name] = getComputedStyle(probe).color }
  probe.remove();
}

/* ---------- рисование ---------- */
export const paint = () => { frame ||= requestAnimationFrame(draw) };
const letterOf = place => place.letter || 'B';
const fillOf = place => app.open ? GROUP_COLOR[place.group] || MEAL_COLOR : color[letterClass(place.letter)];
const radius = place => RADIUS[letterOf(place)] * clamp(.55 + view.zoom * .75, .62, 1.7);

function draw() {
  frame = 0;
  if (!base || !visible()) return;
  const ratio = devicePixelRatio || 1;
  drawBase(ratio);
  ink.setTransform(ratio, 0, 0, ratio, 0, 0);
  const shown = visiblePoints(), label = labeller();
  drawPoints(shown);
  if (app.me) drawMe(label.taken);
  drawLabels(shown, label.write);
}

function drawBase(ratio) {
  const {zoom} = view, scale = ratio * zoom;
  ink.setTransform(1, 0, 0, 1, 0, 0);
  ink.fillStyle = color.land;
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.setTransform(scale * SHRINK, 0, 0, -scale, ratio * (view.width / 2 - view.x * zoom), ratio * (view.height / 2 + view.y * zoom));
  ink.lineJoin = ink.lineCap = 'round';
  const fill = (path, c) => { ink.fillStyle = c; ink.fill(path) };
  const stroke = (path, c, width) => { ink.strokeStyle = c; ink.lineWidth = width / zoom; ink.stroke(path) };
  for (const [name, c] of [['wood', 'wood'], ['park', 'wood'], ['sea', 'sea'], ['isles', 'wood'], ['sand', 'sand'], ['water', 'sea']]) fill(shapes[name], color[c]);
  stroke(shapes.wards, color.edge, 1);
  if (zoom > .11) {
    const width = clamp(zoom * 7, .7, 9), size = BLOCK * zoom;
    for (const block of blocks) {
      const x = screenX(block.x * SHRINK), y = screenY(block.y);
      if (x > view.width + 200 || y < -200 || x + size + 1100 * zoom < 0 || y - size - 1100 * zoom > view.height) continue;
      if (zoom > .5) stroke(block.path, color.edge, width + 1.4);
      stroke(block.path, color.road, width);
    }
  }
  stroke(shapes.runway, color.edge, Math.max(3, 45 * zoom));
  const [big, middle, small] = shapes.roads, width = clamp(zoom * 14, 1, 16);
  stroke(small, color.edge, width * .8 + 1.4);
  stroke(small, color.road, width * .8);
  stroke(middle, color.edge, width + 1.6);
  stroke(big, color.edge, width * 1.15 + 1.6);
  stroke(middle, color.big, width);
  stroke(big, color.big, width * 1.15);
}

/** Точки на экране; лучшие последними, чтобы лежали сверху. */
function visiblePoints() {
  const points = [];
  for (const place of app.hits) {
    const x = screenX(place.x), y = screenY(place.y);
    if (x > -20 && y > -20 && x < view.width + 20 && y < view.height + 20) points.push({place, x, y});
  }
  return points.sort((a, b) => LETTERS.indexOf(b.place.letter) - LETTERS.indexOf(a.place.letter) || b.place.order - a.place.order);
}

function dot(x, y, r, fill, stroke, width) {
  ink.beginPath();
  ink.arc(x, y, r, 0, 7);
  if (fill) { ink.fillStyle = fill; ink.fill() }
  if (stroke) { ink.lineWidth = width; ink.strokeStyle = stroke; ink.stroke() }
}
function drawPoints(points) {
  for (const {place, x, y} of points) { const r = radius(place); dot(x, y, r, fillOf(place), r > 3.2 && color.bg, 1.2) }
  for (const {place, x, y} of points) if (mine.has(place.id)) dot(x, y, radius(place) + 2.5, null, GOLD, 3);
  for (const place of [app.hover, app.picked, app.card]) {
    if (place) dot(screenX(place.x), screenY(place.y), radius(place) + 4, fillOf(place), color.ink, 3);
  }
}
function drawMe(taken) {
  const x = screenX(fromLon(app.me[0])), y = screenY(fromLat(app.me[1])), gps = app.accuracy > 0;
  if (gps) dot(x, y, app.accuracy / UNIT * view.zoom, BLUE + '22', BLUE + '77', 1);
  dot(x, y, 9, gps ? BLUE : GOLD, gps ? '#fff' : DARK, 3);
  taken.push([x - 10, y - 10, x + 10, y + 10]);
}

/** Пишет подписи, пропуская те, что налезли бы на уже написанные. */
function labeller() {
  const taken = [];
  return {taken, write(text, x, y, font, fill, pad = 4, halo = color.land) {
    ink.font = `${font} ${FONT}`;
    const half = ink.measureText(text).width / 2 + pad, box = [x - half, y - 11, x + half, y + 8];
    if (x < -50 || y < -20 || x > view.width + 50 || y > view.height + 20) return false;
    if (taken.some(t => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1])) return false;
    taken.push(box);
    ink.textAlign = 'center';
    ink.lineWidth = 4;
    ink.strokeStyle = halo;
    ink.strokeText(text, x, y + 4);
    ink.fillStyle = fill;
    ink.fillText(text, x, y + 4);
    return true;
  }};
}
function drawLabels(points, write) {
  const {zoom} = view, main = app.card || app.picked;
  if (main) write(main.short, screenX(main.x), screenY(main.y) - radius(main) - 18, '700 15px', color.ink, 4, color.bg);
  if (zoom < .16) for (const [name, x, y] of wardLabels) write(name, screenX(x), screenY(y), '700 14px', color.lab, 6);
  if (zoom > .55) {
    let left = 70;
    for (let i = points.length - 1; i >= 0 && left; i--) {
      const {place, x, y} = points[i];
      if (place !== main && write(place.short, x, y + radius(place) + 9, '500 13px', color.ink)) left--;
    }
  } else if (zoom > .17) {
    for (const [name, level, x, y] of base.names) if (level < (zoom > .3 ? 3 : 1)) write(name, screenX(x * SHRINK), screenY(y), '13px', color.lab, 8);
  }
}

/* ---------- мышь, пальцы, клавиши ---------- */
export function askForPoint(wait) { placing = wait }

const fingers = new Map();
let pinch = null, travelled = 0;
const spot = e => { const box = canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top] };
function placeAt(x, y, reach) {
  let best = null;
  for (const place of app.hits) {
    const gap = Math.hypot(screenX(place.x) - x, screenY(place.y) - y) - radius(place) * .5;
    if (gap < reach) { reach = gap; best = place }
  }
  return best;
}
function hover(place, x, y) {
  if (place !== app.hover) { app.hover = place; paint() }
  const tip = $('tip');
  tip.style.display = place ? 'block' : 'none';
  if (!place) return;
  tip.textContent = app.open ? place.short : `${place.short}: ${decimal(place.rating)} · ${number(place.reviews)}`;
  tip.style.left = Math.min(x + 14, view.width - 200) + 'px';
  tip.style.top = Math.max(4, y - 44) + 'px';
}
function drag(dx, dy) { view.x -= dx / view.zoom; view.y += dy / view.zoom; settle(); paint() }

canvas.onpointerdown = e => {
  try { canvas.setPointerCapture(e.pointerId) } catch { /* палец уже поднят */ }
  fingers.set(e.pointerId, spot(e));
  travelled = fingers.size > 1 ? 99 : 0;
  pinch = null;
  canvas.classList.add('drag');
};
canvas.onpointermove = e => {
  const [x, y] = spot(e), before = fingers.get(e.pointerId);
  if (!before) return hover(placeAt(x, y, 9), x, y);
  fingers.set(e.pointerId, [x, y]);
  if (fingers.size === 1) {
    travelled += Math.hypot(x - before[0], y - before[1]);
    if (travelled > 5) drag(x - before[0], y - before[1]);
    return;
  }
  const [a, b] = [...fingers.values()], gap = Math.hypot(a[0] - b[0], a[1] - b[1]), middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (pinch) { drag(middle[0] - pinch.middle[0], middle[1] - pinch.middle[1]); zoomBy(gap / pinch.gap, ...middle) }
  pinch = {gap, middle};
};
function release(e) {
  const point = fingers.get(e.pointerId);
  fingers.delete(e.pointerId);
  pinch = null;
  if (!fingers.size) canvas.classList.remove('drag');
  if (!point || e.type === 'pointercancel') return;
  if (travelled > 5) return on.move();
  if (!placing) return on.press(placeAt(...point, e.pointerType === 'mouse' ? 9 : 20));
  on.pin([(view.x + (point[0] - view.width / 2) / view.zoom) / SHRINK / SCALE + ORIGIN[0], (view.y - (point[1] - view.height / 2) / view.zoom) / SCALE + ORIGIN[1]]);
}
canvas.onpointerup = canvas.onpointercancel = release;
canvas.onpointerleave = () => hover(null);
// иначе браузер пришлёт следом щелчок, и он попадёт в строку места, которая только что появилась под пальцем
canvas.addEventListener('touchend', e => e.preventDefault(), {passive: false});
canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), ...spot(e)) }, {passive: false});
canvas.onkeydown = e => {
  const arrow = {ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80]}[e.key];
  if (arrow) { e.preventDefault(); drag(...arrow); on.move() }
  else if (e.key === '+' || e.key === '=') zoomBy(1.4);
  else if (e.key === '-') zoomBy(1 / 1.4);
};
$('zin').onclick = () => zoomBy(1.6);
$('zout').onclick = () => zoomBy(1 / 1.6);
