/* Поиск, фильтры и порядок. Чистые функции: страницу не трогают, проверяются тестами в tests/. */
import {ENGLISH} from './names.js';
import {lists} from './lists.js';
import {disagrees, mine} from './mine.js';
import {averagePrice, distance, isOpen, shiftsOf} from './place.js';
import {RUSSIAN, plain, spaced} from './words.js';

export const LETTERS = ['S', 'A', 'B', '+', 'C', '?'], USUAL = ['S', 'A', 'B'];
/** Как буква называется в стилях и как выглядит: у находок вместо буквы звёздочка с четырьмя лучами. */
export const letterClass = letter => ({'+': 'find', '?': 'few'})[letter] || letter || 'plain';
export const letterMark = letter => letter === '+' ? '✦' : letter;
export const PRICE_BANDS = {1: [0, 1e5], 2: [1e5, 2e5], 3: [2e5, 4e5], 4: [4e5, Infinity]};
export const PERKS = ['доставка', 'у моря', 'терраса', 'с видом', 'с садом', 'тихо', 'можно поработать', 'кондиционер', 'живая музыка'];
export const SORTS = {full: ['best', 'reviews', 'near'], open: ['best', 'name', 'near']};
export const NO_FILTERS = {
  text: '', tile: [], cuisine: [], dish: [], not: [], price: '', ward: [], shift: '', openNow: false, perks: [], mine: '', list: '', tag: '', letters: [], sort: 'best'};
/** Чего хочется: место подходит, если в нём есть хоть что-то из отмеченного. В not может быть то же самое: таких мест не показываем. */
export const FOOD = ['tile', 'cuisine', 'dish'];
/** Что показать из «Моих мест»: все, планы, посещённые или те, где своя оценка не сошлась с буквой. Ещё mine бывает 'list': подборка друга, её ключ в list. */
export const MINE = ['all', 'plan', 'been', 'off'];
/** Буквы, которые показываем: выбранные или, если не выбрано ничего, обычные. */
export const shownLetters = f => f.letters.length ? f.letters : USUAL;

/** Рисованные плитки: подходит любое из главных блюд, кухонь или групп. То, что лишь упоминают в отзывах, не считается. Сначала то, чего в городе больше. */
export const TILES = {
  noodle: {dishes: ['фо', 'ми куанг', 'бун бо Хюэ', 'бун ча', 'бун ча ка (рыбный)', 'бун мам', 'бун дау', 'бун риеу', 'бун тхит ныонг',
    'бань кань', 'као лау', 'ху тиеу', 'рамен и удон', 'лапша (бун, ми, мьен)', 'ми кай (острая лапша)']},
  sea: {dishes: ['морепродукты', 'улитки и моллюски', 'рыба']},
  grill: {dishes: ['гриль и BBQ', 'хот-пот (лау)', 'корейский гриль', 'бо не']},
  coffee: {groups: ['кафе и чай']},
  rice: {dishes: ['ком га', 'ком там', 'рис с блюдами (ком)', 'каша (чао)', 'липкий рис (сой)']},
  banhmi: {dishes: ['бань ми']},
  crepe: {dishes: ['бань сео', 'бань куон', 'бань бео, нам, лок', 'бань чанг', 'бань кан', 'роллы и нем', 'нем нуонг и нем луи']},
  sweet: {groups: ['десерты и выпечка'], dishes: ['десерты (че)', 'мороженое', 'выпечка и торты', 'йогурт']},
  asia: {cuisines: ['корейская', 'японская', 'китайская', 'индийская', 'тайская', 'индонезийская и малайская', 'бирманская']},
  west: {dishes: ['пицца', 'бургеры', 'паста', 'стейки'], cuisines: ['итальянская', 'американская', 'европейская', 'французская', 'мексиканская',
    'британская и ирландская', 'испанская', 'греческая и средиземном.', 'немецкая']},
  bar: {groups: ['бары'], dishes: ['нёу (пивная с закусками)', 'пиво']},
  veg: {groups: ['вегетарианская еда'], dishes: ['вегетарианское']},
};

/* ---------- слова ---------- */
/** marked: со знаками; plain: без вьетнамских знаков, русские буквы целы. */
const forms = text => ({marked: spaced(text), plain: spaced(text).replace(/[^а-яё]+/g, plain)});
const bilingual = values => values.flatMap(v => [v, ENGLISH[v] || '']).join(' ');

/** Заполняет поля, которых нет в данных. */
export function prepare(place, order) {
  for (const field of ['cuisines', 'dishes', 'said', 'perks', 'warnings']) place[field] ??= [];
  place.address ??= '';
  place.order = order;
  return place;
}
/** Слова места для поиска. На все места уходит заметное время, поэтому готовим их не при запуске, а в warmUp или когда понадобятся. */
const wordsOf = place => place.words ??= {
  title: plain(spaced(place.name)),
  own: forms(`${place.name} ${bilingual([place.group, ...place.cuisines, ...place.dishes])}`),
  rest: forms(`${bilingual(place.said)} ${place.ward} ${place.address}`)};
/** Готовит слова понемногу, чтобы страница не замирала. */
export function warmUp(places, from = 0, step = 200) {
  places.slice(from, from + step).forEach(wordsOf);
  if (from + step < places.length) setTimeout(warmUp, 20, places, from + step, step);
}
/** «phở» со знаком ищем со знаком, «pho» без знака находит любое написание. */
function parse(text) {
  const words = spaced(text).split(' ').filter(Boolean);
  return words.map(word => ({start: ' ' + word, form: !RUSSIAN.test(word) && plain(word) !== word ? 'marked' : 'plain'}));
}

/* ---------- отбор ---------- */
/** Есть ли в месте эта еда: плитка, кухня или блюдо. Считается то, что готовят, а не то, что лишь упомянули в отзывах. */
export function serves(place, food) {
  const tile = TILES[food];
  if (!tile) return place.dishes.includes(food) || place.cuisines.includes(food);
  return !!tile.groups?.includes(place.group) || !!tile.cuisines?.some(c => place.cuisines.includes(c)) || !!tile.dishes?.some(d => place.dishes.includes(d));
}
const unwanted = (place, f) => !f.mine && f.not.some(food => serves(place, food));

/** Отмечает вариант или снимает отметку. Хотеть и не хотеть одно и то же нельзя, а блюдо или кухня точнее плитки, в которую они входят. */
export function toggle(f, name, value) {
  const without = list => list.filter(v => v !== value);
  if (f[name].includes(value)) return {...f, [name]: without(f[name])};
  const next = {...f, [name]: [...f[name], value]}, inside = ({dishes = [], cuisines = []}) => dishes.includes(value) || cuisines.includes(value);
  if (name === 'not') for (const kind of FOOD) next[kind] = without(f[kind]);
  if (FOOD.includes(name)) next.not = without(f.not);
  if (name === 'cuisine' || name === 'dish') next.tile = f.tile.filter(tile => !inside(TILES[tile]));
  return next;
}

export function inMine(place, {mine: show, list, tag}) {
  const note = show === 'list' ? lists.get(list)?.notes?.get(place.id) : mine.get(place.id);
  return !!note && (show === 'all' || show === 'list' || (show === 'off' ? disagrees(note.own, place.letter) : note.state === show)) && (!tag || note.tags.includes(tag));
}
function matcher(f, words, {minute = 0}) {
  const band = PRICE_BANDS[f.price], food = FOOD.flatMap(kind => f[kind]);
  const found = (p, {start, form}) => wordsOf(p).own[form].includes(start) || wordsOf(p).rest[form].includes(start);
  return p => (!food.length || food.some(wish => serves(p, wish)))
    && (!band || averagePrice(p) > band[0] && averagePrice(p) <= band[1])
    && (!f.ward.length || f.ward.includes(p.ward))
    && (!f.shift || shiftsOf(p).includes(f.shift))
    && (!f.openNow || isOpen(p, minute) === true)
    && f.perks.every(perk => p.perks.includes(perk))
    && (!f.mine || inMine(p, f))
    && words.every(word => found(p, word));
}

/** Сколько мест подошло бы под слова, если снять все фильтры, кроме «Не хочу». */
export const withoutFilters = (places, {text, not}) => text ? search(places, {...NO_FILTERS, text, not}).hits.length : 0;

/** Что останется, если снять фильтр name: по этим местам считаем его варианты, чтобы не предлагать пустых. Плитки, кухни и блюда снимаем вместе. */
export function choices(places, f, name, context) {
  const free = {...f};
  for (const kind of FOOD.includes(name) ? FOOD : [name]) free[kind] = NO_FILTERS[kind];
  const letters = shownLetters(f), fits = matcher(free, parse(f.text), context);
  return places.filter(p => (!p.letter || f.mine || letters.includes(p.letter)) && fits(p) && !unwanted(p, free));
}

/** Искомое есть в названии, кухне или блюдах места, а не только в отзывах о нём. */
const makesIt = (place, words) => words.every(({start, form}) => wordsOf(place).own[form].includes(start));

function comparator(f, words, me) {
  if (f.sort === 'near' && me) return (a, b) => distance(a, me) - distance(b, me);
  if (f.sort === 'reviews') return (a, b) => b.reviews - a.reviews;
  if (f.sort === 'name') return (a, b) => wordsOf(a).title.localeCompare(wordsOf(b).title);
  const own = new Map(), makes = p => own.get(p) ?? own.set(p, makesIt(p, words) ? 0 : 1).get(p);
  return (a, b) => LETTERS.indexOf(a.letter) - LETTERS.indexOf(b.letter) || makes(a) - makes(b) || a.order - b.order;
}

/**
 * hits: что показать; cut: с какого места идут невыбранные буквы (-1, если их нет);
 * others: сколько подходящих мест скрыто выбором букв, refused: сколько списком «Не хочу»; wanted: искомые блюда.
 */
export function search(places, f, {me = null, minute = 0} = {}) {
  const words = parse(f.text), compare = comparator(f, words, me);
  const found = places.filter(matcher(f, words, {minute})).sort(compare);
  const wanted = new Set([...f.dish, ...f.tile.flatMap(tile => TILES[tile].dishes || [])]);

  // ищут конкретное место: если запрос целиком есть в названии у немногих, они идут первыми с любой буквой и даже из «Не хочу»
  const phrase = plain(spaced(f.text)).trimEnd(), named = phrase.length > 3 ? found.filter(p => wordsOf(p).title.includes(phrase)) : [];
  const first = named.length <= 12 ? named : [];

  const letters = shownLetters(f), chosen = p => !p.letter || f.mine || letters.includes(p.letter);
  const later = found.filter(p => !first.includes(p)), rest = later.filter(p => !unwanted(p, f));
  const refused = later.filter(p => unwanted(p, f) && (words.length || chosen(p))).length;
  const main = [...first, ...rest.filter(chosen)], hidden = rest.filter(p => !chosen(p));
  if (words.length && hidden.length) return {hits: [...main, ...hidden], cut: main.length, others: 0, refused, wanted, named: first};
  return {hits: main, cut: -1, others: hidden.length, refused, wanted, named: first};
}
