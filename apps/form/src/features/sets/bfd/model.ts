// Food and protein: the one data and rules file behind ten takes. Amounts are grams of protein per 100 g and household
// portions from USDA FoodData Central (SR Legacy, April 2018); the number after each food is its NDB number there.
// A guess is always a range. Nothing here counts calories, scores a day or compares people.

export type Range = readonly [low: number, high: number];
/** What leads when a guess is shown: grams, palms, or words with no number at all. */
export type Lead = 'grams' | 'palms' | 'words';
export type Prefs = Readonly<{ on: boolean; lead: Lead; aim: number | null }>;
export const START_PREFS: Prefs = { on: true, lead: 'grams', aim: 100 };

/* ---------------- foods ---------------- */

export type Food = Readonly<{
  id: string; name: string; /** What one portion is called. */ one: string; many?: string; /** Grams in one portion. */ g: number; per100: number; ndb: number;
  /** Ways people write it. */ says: readonly string[]; /** Things counted one by one are guessed more closely than things served by eye. */ counted?: boolean;
  /** Brings most of a meal's protein. */ main?: boolean;
}>;
const list: readonly Food[] = [
  { id: 'egg', name: 'eggs', one: 'large egg', many: 'large eggs', g: 50, per100: 12.58, ndb: 1129, says: ['eggs', 'egg', 'omelette', 'omelet'], counted: true, main: true },
  { id: 'greek', name: 'Greek yogurt', one: 'small pot', many: 'small pots', g: 170, per100: 10.19, ndb: 1256, says: ['greek yogurt', 'greek yoghurt', 'skyr'], main: true },
  { id: 'yogurt', name: 'plain yogurt', one: 'small pot', many: 'small pots', g: 170, per100: 5.25, ndb: 1117, says: ['yogurt', 'yoghurt'], main: true },
  { id: 'cottage', name: 'cottage cheese', one: 'half cup', many: 'half cups', g: 113, per100: 10.45, ndb: 1015, says: ['cottage cheese'], main: true },
  { id: 'milk', name: 'milk', one: 'glass', many: 'glasses', g: 244, per100: 3.3, ndb: 1079, says: ['glass of milk', 'milk', 'latte'], main: true },
  { id: 'kefir', name: 'kefir', one: 'glass', many: 'glasses', g: 243, per100: 3.79, ndb: 1289, says: ['kefir'], main: true },
  { id: 'soymilk', name: 'soy milk', one: 'glass', many: 'glasses', g: 243, per100: 3.27, ndb: 16120, says: ['soy milk', 'soya milk'], main: true },
  { id: 'cheese', name: 'cheese', one: 'slice', many: 'slices', g: 28, per100: 22.87, ndb: 1009, says: ['cheddar', 'cheese'], main: true },
  { id: 'chicken', name: 'chicken', one: 'palm-size piece', many: 'palm-size pieces', g: 85, per100: 31.02, ndb: 5064, says: ['roast chicken', 'chicken'], main: true },
  { id: 'turkey', name: 'turkey', one: 'palm-size piece', many: 'palm-size pieces', g: 85, per100: 30.13, ndb: 5220, says: ['turkey'], main: true },
  { id: 'beef', name: 'ground beef', one: 'palm-size piece', many: 'palm-size pieces', g: 85, per100: 25.93, ndb: 23568, says: ['ground beef', 'meat sauce', 'burger', 'mince', 'beef'], main: true },
  { id: 'salmon', name: 'salmon', one: 'small fillet', many: 'small fillets', g: 113, per100: 22.1, ndb: 15237, says: ['salmon'], main: true },
  { id: 'cod', name: 'white fish', one: 'small fillet', many: 'small fillets', g: 113, per100: 22.83, ndb: 15016, says: ['white fish', 'cod', 'fish'], main: true },
  { id: 'shrimp', name: 'shrimp', one: 'palm-size serving', many: 'palm-size servings', g: 85, per100: 22.78, ndb: 15151, says: ['shrimp', 'prawns'], main: true },
  { id: 'tuna', name: 'canned tuna', one: 'small can', many: 'small cans', g: 113, per100: 19.44, ndb: 15121, says: ['tuna sandwich', 'tuna'], main: true },
  { id: 'tofu', name: 'firm tofu', one: 'half cup', many: 'half cups', g: 126, per100: 17.27, ndb: 16426, says: ['tofu'], main: true },
  { id: 'lentils', name: 'lentils', one: 'bowl', many: 'bowls', g: 175, per100: 9.02, ndb: 16070, says: ['lentil soup', 'lentils', 'dal'], main: true },
  { id: 'beans', name: 'beans', one: 'half cup', many: 'half cups', g: 86, per100: 8.86, ndb: 16015, says: ['black beans', 'beans', 'chili'], main: true },
  { id: 'chickpeas', name: 'chickpeas', one: 'half cup', many: 'half cups', g: 82, per100: 8.86, ndb: 16057, says: ['chickpeas', 'falafel'], main: true },
  { id: 'edamame', name: 'edamame', one: 'half cup', many: 'half cups', g: 78, per100: 11.91, ndb: 11212, says: ['edamame'], main: true },
  { id: 'peanut', name: 'peanut butter', one: 'two-spoon helping', many: 'two-spoon helpings', g: 32, per100: 22.21, ndb: 16398, says: ['peanut butter'], main: true },
  { id: 'almonds', name: 'nuts', one: 'handful', many: 'handfuls', g: 28, per100: 21.15, ndb: 12061, says: ['almonds', 'walnuts', 'nuts'], main: true },
  { id: 'hummus', name: 'hummus', one: 'two-spoon helping', many: 'two-spoon helpings', g: 30, per100: 7.78, ndb: 16158, says: ['hummus'] },
  { id: 'toast', name: 'toast', one: 'slice', many: 'slices', g: 25, per100: 16.27, ndb: 18076, says: ['toast', 'bread', 'sandwich', 'roll'], counted: true },
  { id: 'oats', name: 'oatmeal', one: 'bowl', many: 'bowls', g: 234, per100: 2.54, ndb: 8121, says: ['oatmeal', 'porridge', 'oats'] },
  { id: 'rice', name: 'rice', one: 'cup', many: 'cups', g: 158, per100: 2.69, ndb: 20045, says: ['rice'] },
  { id: 'pasta', name: 'pasta', one: 'plate', many: 'plates', g: 186, per100: 5.8, ndb: 20121, says: ['spaghetti', 'noodles', 'pasta'] },
  { id: 'potato', name: 'potato', one: 'medium potato', many: 'medium potatoes', g: 173, per100: 2.5, ndb: 11674, says: ['mashed potato', 'potatoes', 'potato', 'fries'] },
  { id: 'greens', name: 'vegetables', one: 'helping', many: 'helpings', g: 78, per100: 2.38, ndb: 11091, says: ['vegetables', 'broccoli', 'greens', 'salad', 'peppers'] },
  { id: 'fruit', name: 'fruit', one: 'helping', many: 'helpings', g: 74, per100: 0.74, ndb: 9050, says: ['blueberries', 'berries', 'banana', 'apple', 'fruit'] },
];
export const FOODS: Readonly<Record<string, Food>> = Object.fromEntries(list.map((f) => [f.id, f]));

/** One food on a plate. `sure` is true once the person has said or confirmed how much. */
export type Item = Readonly<{ food: string; n: number; sure?: boolean }>;
/** The guess for one food: close when counted or confirmed, wide when served by eye. */
export function guess({ food, n, sure }: Item): Range {
  const f = FOODS[food], mid = (f.g * f.per100 * n) / 100, close = sure ? 0.08 : f.counted ? 0.1 : 0.24;
  return [mid * (1 - close), mid * (1 + close)];
}
export const add = (...ranges: readonly Range[]): Range => ranges.reduce<Range>(([a, b], [c, d]) => [a + c, b + d], [0, 0]);
export const total = (items: readonly Item[]): Range => add(...items.map(guess));
export const middle = ([a, b]: Range) => (a + b) / 2;

/* ---------------- saying a guess ---------------- */

/** One palm is a piece of cooked fish or meat the size of a palm: about 85 g, or near 22 g of protein. */
export const PALM = 22;
const r0 = Math.round;
/** The unit never drops to a line of its own. */
export const grams = ([a, b]: Range) => (r0(a) === r0(b) ? `${r0(a)}\u00a0g` : `${r0(a)} to ${r0(b)}\u00a0g`);
export function palms(range: Range): string {
  const half = r0((middle(range) / PALM) * 2);
  if (half <= 0) return 'less than half a palm';
  if (half === 1) return 'half a palm';
  if (half === 2) return 'a palm';
  if (half === 3) return 'a palm and a half';
  const whole = Math.floor(half / 2), word = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven'][whole] ?? String(whole);
  return half % 2 ? `${word} and a half palms` : `${word} palms`;
}
export function amountWord(range: Range): string { const m = middle(range); return m < 8 ? 'a little' : m < 17 ? 'some' : 'plenty of'; }
/** The guess as a phrase that always sounds like a guess: "roughly 18 to 24 g of protein". */
export function say(range: Range, lead: Lead, tail = true): string {
  if (lead === 'words') return tail ? `${amountWord(range)} protein` : amountWord(range).replace(' of', '');
  return `${lead === 'grams' ? `roughly ${grams(range)}` : `about ${palms(range)}`}${tail ? ' of protein' : ''}`;
}
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const portion = ({ food, n }: Item): string => {
  const f = FOODS[food];
  if (n === 0.5) return `half a ${f.one.replace(/^half /, 'small ')}`;
  return `${Number.isInteger(n) ? n : `${Math.floor(n) || ''}½`} ${n > 1 ? f.many ?? f.one : f.one}`;
};

/* ---------------- usual meals ---------------- */

export type MealTime = 'breakfast' | 'lunch' | 'dinner';
export const TIMES: readonly MealTime[] = ['breakfast', 'lunch', 'dinner'];
export type MealId = 'yogurt' | 'oats' | 'eggs' | 'peanut' | 'lentil' | 'chicken' | 'tuna' | 'salmon' | 'pasta' | 'tofu';
export type Meal = Readonly<{ id: MealId; name: string; short: string; at: MealTime; items: readonly Item[] }>;
export const MEALS: Readonly<Record<MealId, Meal>> = {
  yogurt: { id: 'yogurt', name: 'Yogurt with blueberries', short: 'Yogurt', at: 'breakfast', items: [{ food: 'greek', n: 1 }, { food: 'fruit', n: 0.5 }] },
  oats: { id: 'oats', name: 'Oatmeal, milk and nuts', short: 'Oatmeal', at: 'breakfast', items: [{ food: 'oats', n: 1 }, { food: 'milk', n: 0.5 }, { food: 'almonds', n: 0.5 }] },
  eggs: { id: 'eggs', name: 'Scrambled eggs on toast', short: 'Eggs on toast', at: 'breakfast', items: [{ food: 'egg', n: 2 }, { food: 'toast', n: 1 }] },
  peanut: { id: 'peanut', name: 'Peanut butter toast', short: 'Peanut butter toast', at: 'breakfast', items: [{ food: 'peanut', n: 1 }, { food: 'toast', n: 1 }] },
  lentil: { id: 'lentil', name: 'Lentil and vegetable soup', short: 'Lentil soup', at: 'lunch', items: [{ food: 'lentils', n: 1 }, { food: 'greens', n: 1 }] },
  chicken: { id: 'chicken', name: 'Chicken salad bowl', short: 'Chicken salad', at: 'lunch', items: [{ food: 'chicken', n: 1 }, { food: 'cheese', n: 0.5 }, { food: 'greens', n: 1 }] },
  tuna: { id: 'tuna', name: 'Tuna melt', short: 'Tuna melt', at: 'lunch', items: [{ food: 'tuna', n: 0.5 }, { food: 'cheese', n: 1 }, { food: 'toast', n: 1 }] },
  salmon: { id: 'salmon', name: 'Salmon, potato and peppers', short: 'Salmon', at: 'dinner', items: [{ food: 'salmon', n: 1 }, { food: 'potato', n: 1 }, { food: 'greens', n: 1 }] },
  pasta: { id: 'pasta', name: 'Spaghetti with meat sauce', short: 'Spaghetti', at: 'dinner', items: [{ food: 'pasta', n: 1 }, { food: 'beef', n: 0.5 }] },
  tofu: { id: 'tofu', name: 'Tofu and broccoli noodles', short: 'Tofu noodles', at: 'dinner', items: [{ food: 'tofu', n: 1 }, { food: 'pasta', n: 0.5 }, { food: 'greens', n: 1 }] },
};
export const mealRange = (id: MealId) => total(MEALS[id].items);

/* ---------------- reading a sentence ---------------- */

export type Piece = Readonly<{ text: string; item?: Item; unknown?: boolean }>;
const COUNT: Readonly<Record<string, number>> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5, couple: 2 };
const PLAIN = new Set(('i had have ate was were some with and of the my on in for then plus also a an one two three four five six half couple big large small little bowl cup glass can slice slices piece plate pot handful spoon fillet two '
  + 'breakfast lunch dinner snack today same usual again leftover homemade warm hot cold coffee tea water juice tomato sauce onion garlic olive oil butter jam honey lettuce soup stew sandwich late early about maybe just not much hungry it to at').split(' '));
/**
 * Splits a sentence into the words as written, marking each food it knows with a first guess at how much. A word it does
 * not know is kept and marked, never dropped: the sentence is a complete entry with or without a guess.
 */
export function read(sentence: string): readonly Piece[] {
  const phrases = list.flatMap((f) => f.says.map((s) => ({ s, f }))).sort((a, b) => b.s.length - a.s.length);
  const out: Piece[] = [], text = sentence.trim();
  let at = 0, plain = '', count: number | null = null, sized = 1;
  const flush = () => { if (plain) out.push({ text: plain }); plain = ''; };
  while (at < text.length) {
    const rest = text.slice(at), lower = rest.toLowerCase(), hit = phrases.find(({ s }) => lower.startsWith(s) && !/[a-z]/.test(lower.charAt(s.length)));
    if (hit) {
      flush();
      out.push({ text: rest.slice(0, hit.s.length), item: { food: hit.f.id, n: (count ?? 1) * sized, ...(count && hit.f.counted ? { sure: true } : null) } });
      at += hit.s.length; count = null; sized = 1;
      continue;
    }
    const word = /^[\p{L}’']+|^\d+|^[^\p{L}\d]+/u.exec(rest)?.[0] ?? rest.charAt(0), key = word.toLowerCase();
    if (key in COUNT) count = key === 'half' && count ? 0.5 : COUNT[key]; else if (/^\d+$/.test(key)) count = Math.min(12, Number(key)); else if (key === 'big' || key === 'large') sized = 1.5; else if (key === 'small' || key === 'little') sized = 0.5;
    if (/^\p{L}{3,}/u.test(word) && !PLAIN.has(key)) { flush(); out.push({ text: word, unknown: true }); } else plain += word;
    at += word.length;
  }
  flush();
  return out;
}
export const itemsOf = (pieces: readonly Piece[]): readonly Item[] => pieces.flatMap((p) => (p.item ? [p.item] : []));

/* ---------------- one step back ---------------- */

/** What a version remembers. `view` and `open` only say where you are; Undo never moves you. */
export type Base = Readonly<{ prefs: Prefs; view: string; open?: string | null }>;
export type Said = Readonly<{ /** The place it happened, so Undo shows beside it. */ at: string; text: string }>;
export type History<S> = Readonly<{ now: S; back: S | null; said: Said | null }>;
export const begin = <S extends Base>(now: S): History<S> => ({ now, back: null, said: null });
export function step<S extends Base>(h: History<S>, patch: Partial<S>, said?: Said): History<S> {
  const now = { ...h.now, ...patch };
  if (said) return { now, back: h.now, said };
  const looking = Object.keys(patch).every((k) => k === 'view' || k === 'open');
  return looking ? { ...h, now } : { now, back: null, said: null };
}
export function takeBack<S extends Base>(h: History<S>): History<S> { return h.back ? begin({ ...h.back, view: h.now.view, open: h.now.open }) : h; }

/* ---------------- a shop for the week ---------------- */

export type Staple = Readonly<{ id: string; name: string; pack: string; /** Protein in the pack, grams. */ protein: number; aisle: string; keeps: 'soon' | 'week' | 'long'; also: readonly string[] }>;
/** Packs as sold, protein from the same table (raw weights where the pack is raw). */
export const STAPLES: readonly Staple[] = [
  { id: 'eggs', name: 'Eggs', pack: 'a dozen', protein: 75, aisle: 'Dairy and eggs', keeps: 'long', also: ['Tofu', 'Cottage cheese'] },
  { id: 'chicken', name: 'Chicken thighs', pack: '1 lb', protein: 89, aisle: 'Meat and fish', keeps: 'soon', also: ['Turkey', 'White fish'] },
  { id: 'salmon', name: 'Salmon', pack: '2 fillets', protein: 50, aisle: 'Meat and fish', keeps: 'soon', also: ['White fish', 'Canned salmon'] },
  { id: 'tuna', name: 'Canned tuna', pack: '4 cans', protein: 88, aisle: 'Cans and dry goods', keeps: 'long', also: ['Canned salmon', 'Chickpeas'] },
  { id: 'lentils', name: 'Lentils', pack: '1 lb, dry', protein: 112, aisle: 'Cans and dry goods', keeps: 'long', also: ['Black beans', 'Chickpeas'] },
  { id: 'tofu', name: 'Firm tofu', pack: '1 block', protein: 52, aisle: 'Dairy and eggs', keeps: 'week', also: ['Eggs', 'Edamame'] },
  { id: 'beans', name: 'Black beans', pack: '3 cans', protein: 66, aisle: 'Cans and dry goods', keeps: 'long', also: ['Lentils', 'Chickpeas'] },
];
/** How many meals a basket covers, at about a palm of protein each for everyone eating. */
export const covers = (s: Staple, people: number) => Math.max(1, Math.floor(s.protein / (PALM * people)));

/* ---------------- the last two weeks, invented ---------------- */

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const TODAY = 3;
/** Monday to Wednesday of this week, and the four days before, as noted. An empty day is only an empty day. */
export const WEEK: readonly Readonly<{ day: string; meals: readonly MealId[] }>[] = [
  { day: 'Friday', meals: ['yogurt', 'tuna', 'pasta'] }, { day: 'Saturday', meals: ['eggs', 'chicken'] }, { day: 'Sunday', meals: [] },
  { day: 'Monday', meals: ['yogurt', 'lentil', 'tofu'] }, { day: 'Tuesday', meals: ['yogurt', 'lentil', 'salmon'] }, { day: 'Wednesday', meals: ['oats', 'chicken', 'pasta'] },
];
export const TUESDAY = WEEK[4].meals;
export const TRAINING = { today: 'Lower body', minutes: 35, at: '5:45 PM' } as const;
export const CARE = 'With kidney disease or a prescribed diet, ask your doctor or dietitian first.';
export const TABLE = 'Guesses use ordinary portions from USDA FoodData Central.';
