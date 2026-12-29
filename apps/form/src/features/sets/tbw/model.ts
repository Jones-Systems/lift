// The data and the rules the ten takes share: movements, a workout, its minutes, what is missing from it, how it grows
// over weeks, and how written words are read. Pure, so one test covers it. Everything is invented and kept in memory.
export type Kind = 'pull' | 'push' | 'legs' | 'hips' | 'trunk';
export type Area = 'shoulders' | 'arms' | 'back' | 'chest' | 'middle' | 'hips' | 'legs';
export type Small = 'shoulders' | 'hips' | 'feet';
export type Figure = 'back-squat' | 'reverse-lunge' | 'calf-raise' | 'deadlift' | 'romanian-deadlift' | 'bench-press' | 'push-up' | 'overhead-press' | 'lateral-raise' | 'bent-over-row' | 'pull-up' | 'biceps-curl';
export type Move = {
  id: string; name: string; /** The name inside a sentence. */ low: string; kind: Kind; areas: readonly Area[]; /** Works the small muscles round a joint. */ small?: Small;
  /** Counted in seconds. */ hold?: boolean; /** Done once on each side. */ sides?: boolean; load: 'lb' | 'body' | 'band';
  sets: number; amount: number; rest: number; /** What it is, in one plain line. */ about: string; figure?: Figure; aka: readonly string[];
};
/** For the middle of a sentence. Proper nouns keep their capital. */
export const lower = (s: string): string => (s.startsWith('Romanian') ? s : s.toLowerCase());
const m = (id: string, name: string, kind: Kind, areas: Area[], load: Move['load'], nums: [number, number, number], about: string, aka: string[], more: Partial<Move> = {}): Move =>
  ({ id, name, low: lower(name), kind, areas, load, sets: nums[0], amount: nums[1], rest: nums[2], about, aka, ...more });

export const MOVES: readonly Move[] = [
  m('romanian-deadlift', 'Romanian deadlift', 'hips', ['hips', 'back'], 'lb', [3, 10, 90], 'Send your hips back with a weight close to your legs.', ['rdl', 'romanian'], { figure: 'romanian-deadlift' }),
  m('glute-bridge', 'Glute bridge', 'hips', ['hips'], 'body', [3, 12, 60], 'Lie on your back and lift your hips.', ['bridge', 'hip bridge']),
  m('side-leg-raise', 'Side-lying leg raise', 'hips', ['hips'], 'body', [2, 12, 30], 'Lie on your side and lift the top leg.', ['side leg', 'leg raise', 'side leg raise', 'hip abd', 'abduction'], { small: 'hips', sides: true }),
  m('band-walk', 'Side steps with a band', 'hips', ['hips'], 'band', [2, 12, 30], 'Small steps sideways with a band above your knees.', ['band walk', 'monster walk', 'side step'], { small: 'hips', sides: true }),
  m('goblet-squat', 'Goblet squat', 'legs', ['legs', 'hips'], 'lb', [3, 10, 90], 'Hold one weight at your chest and sit down between your feet.', ['goblet']),
  m('back-squat', 'Back squat', 'legs', ['legs', 'hips'], 'lb', [3, 8, 120], 'A bar across your upper back, down and up.', ['squat', 'squats'], { figure: 'back-squat' }),
  m('reverse-lunge', 'Reverse lunge', 'legs', ['legs', 'hips'], 'lb', [3, 8, 60], 'Step back, lower, and stand up again.', ['lunge', 'lunges'], { figure: 'reverse-lunge', sides: true }),
  m('step-up', 'Step-up', 'legs', ['legs', 'hips'], 'lb', [3, 8, 60], 'Step onto a low box and come down slowly.', ['step ups'], { sides: true }),
  m('calf-raise', 'Calf raise', 'legs', ['legs'], 'lb', [2, 15, 45], 'Rise onto your toes, pause, and lower.', ['calf', 'calves', 'calf raises'], { figure: 'calf-raise' }),
  m('toe-raise', 'Toe raise', 'legs', ['legs'], 'body', [2, 15, 30], 'Back to a wall, lift the front of your feet.', ['toe raises', 'shin raise'], { small: 'feet' }),
  m('push-up', 'Push-up', 'push', ['chest', 'arms', 'shoulders'], 'body', [3, 10, 60], 'Hands on the floor or a bench, one long line.', ['pushup', 'pushups', 'push ups'], { figure: 'push-up' }),
  m('bench-press', 'Bench press', 'push', ['chest', 'arms'], 'lb', [3, 8, 120], 'Lie on a bench and press the weight up.', ['bench', 'chest press', 'incl press', 'incline'], { figure: 'bench-press' }),
  m('overhead-press', 'Overhead press', 'push', ['shoulders', 'arms'], 'lb', [3, 8, 90], 'Press the weight from your shoulders to overhead.', ['shoulder press', 'shldr press', 'ohp', 'press'], { figure: 'overhead-press' }),
  m('lateral-raise', 'Lateral raise', 'push', ['shoulders'], 'lb', [2, 12, 45], 'Lift both arms out to the side.', ['side raise', 'lat raise', 'laterals'], { figure: 'lateral-raise' }),
  m('triceps-press-down', 'Triceps press-down', 'push', ['arms'], 'lb', [3, 12, 45], 'Elbows still, straighten your arms.', ['triceps', 'tri', 'pressdown', 'press down']),
  m('bent-over-row', 'Bent-over row', 'pull', ['back', 'arms'], 'lb', [3, 10, 90], 'Lean forward and pull the weight to your belly.', ['row', 'rows', 'db row', 'dumbbell row'], { figure: 'bent-over-row' }),
  m('seated-row', 'Seated row', 'pull', ['back', 'arms'], 'lb', [3, 10, 75], 'Sit tall and pull the handle toward you.', ['cable row', 'seated row']),
  m('pull-up', 'Pull-up', 'pull', ['back', 'arms'], 'body', [3, 5, 120], 'Hang from a bar and pull yourself up.', ['pullup', 'pull ups', 'chin up'], { figure: 'pull-up' }),
  m('biceps-curl', 'Biceps curl', 'pull', ['arms'], 'lb', [3, 12, 45], 'Bend your elbows without swinging.', ['curl', 'curls', 'biceps'], { figure: 'biceps-curl' }),
  m('band-pull-apart', 'Band pull-apart', 'pull', ['shoulders', 'back'], 'band', [2, 15, 30], 'Arms straight ahead, pull a light band apart.', ['pull apart', 'pull aparts'], { small: 'shoulders' }),
  m('band-turn-out', 'Band turn-out', 'pull', ['shoulders'], 'band', [2, 12, 30], 'Elbow at your side, turn your hand outward.', ['external rotation', 'ext rot', 'band er', 'rotator', 'turn out'], { small: 'shoulders', sides: true }),
  m('plank', 'Plank', 'trunk', ['middle'], 'body', [3, 30, 45], 'Hold one long line on your forearms.', ['plank'], { hold: true }),
  m('side-plank', 'Side plank', 'trunk', ['middle', 'hips'], 'body', [2, 20, 30], 'On one forearm, hips off the floor.', ['side plank'], { hold: true, sides: true }),
  m('dead-bug', 'Dead bug', 'trunk', ['middle'], 'body', [2, 10, 45], 'On your back, lower one arm and the other leg.', ['deadbug'], { sides: true }),
  m('farmer-carry', 'Farmer carry', 'trunk', ['middle', 'arms'], 'lb', [3, 40, 60], 'Walk tall with a weight in each hand.', ['farmer', 'farmers', 'carry'], { hold: true }),
];
export const moveOf = (id: string): Move => { const found = MOVES.find((x) => x.id === id); if (!found) throw new Error(`Unknown movement ${id}`); return found; };
export const AREAS: readonly { id: Area; name: string }[] = [{ id: 'shoulders', name: 'Shoulders' }, { id: 'arms', name: 'Arms' }, { id: 'chest', name: 'Chest' }, { id: 'back', name: 'Back' }, { id: 'middle', name: 'Middle' }, { id: 'hips', name: 'Hips' }, { id: 'legs', name: 'Legs' }];

/* ---------------- a workout ---------------- */

export type Item = { key: string; move: string; sets: number; amount: number; /** Pounds; null is "decide on the day". */ load: number | null; rest: number; /** Shares its letter with the movement it is done back to back with. */ pair?: string; /** The words it was read from. */ words?: string };
export type Rule = 'same' | 'reps' | 'load' | 'sets';
export type Day = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
export type Draft = { name: string; items: readonly Item[]; day: Day | null; weeks: number; rule: Rule };
let count = 0;
export function item(move: string, over: Partial<Item> = {}): Item { const x = moveOf(move); count += 1; return { key: `i${count}`, move, sets: x.sets, amount: x.amount, load: null, rest: x.rest, ...over }; }
export const draft = (over: Partial<Draft> = {}): Draft => ({ name: '', items: [], day: null, weeks: 1, rule: 'same', ...over });

const single = (x: Item): Item => { const { pair: _, ...alone } = x; return alone; };
/** A pair is always two neighbours. Anything that separates them ends it. */
export function tidy(items: readonly Item[]): Item[] { return items.map((x, i) => (!x.pair || items[i - 1]?.pair === x.pair || items[i + 1]?.pair === x.pair ? x : single(x))); }
export const add = (items: readonly Item[], move: string, over: Partial<Item> = {}, at = items.length): Item[] => { const next = [...items]; next.splice(at, 0, item(move, over)); return tidy(next); };
export const remove = (items: readonly Item[], key: string): Item[] => tidy(items.filter((x) => x.key !== key));
export const patch = (items: readonly Item[], key: string, over: Partial<Item>): Item[] => items.map((x) => (x.key === key ? { ...x, ...over } : x));
export function shift(items: readonly Item[], from: number, to: number): Item[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items];
  const next = [...items], [one] = next.splice(from, 1); next.splice(to, 0, one); return tidy(next);
}
/** Joins a movement to the next one, or ends the pair they already are. */
export function join(items: readonly Item[], key: string): Item[] {
  const i = items.findIndex((x) => x.key === key), a = items[i], b = items[i + 1]; if (!a || !b) return [...items];
  if (a.pair && a.pair === b.pair) return items.map((x) => (x.pair === a.pair ? single(x) : x));
  const id = `p${a.key}`; return tidy(items.map((x) => (x.key === a.key || x.key === b.key ? { ...x, pair: id, sets: a.sets } : x)));
}
export const joined = (items: readonly Item[], i: number): boolean => !!items[i]?.pair && items[i]?.pair === items[i + 1]?.pair;
export type Field = 'sets' | 'amount' | 'load' | 'rest';
export function step(items: readonly Item[], key: string, field: Field, by: 1 | -1): Item[] {
  const x = items.find((i) => i.key === key); if (!x) return [...items];
  const mv = moveOf(x.move), clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  // Two movements taken back to back are done in rounds, so they always have the same number of sets.
  if (field === 'sets') { const sets = clamp(x.sets + by, 1, 6); return items.map((i) => (i.key === key || (x.pair && i.pair === x.pair) ? { ...i, sets } : i)); }
  if (field === 'amount') return patch(items, key, { amount: clamp(x.amount + by * (mv.hold ? 5 : 1), mv.hold ? 5 : 1, mv.hold ? 120 : 30) });
  if (field === 'rest') return patch(items, key, { rest: clamp(x.rest + by * 15, 0, 240) });
  return patch(items, key, { load: x.load === null ? (by > 0 ? 5 : null) : x.load + by * 5 < 5 ? null : x.load + by * 5 });
}

/* ---------------- in words ---------------- */

export const unit = (x: Item): string => (moveOf(x.move).hold ? 'sec' : 'reps');
export const restSay = (s: number): string => (s === 0 ? 'no rest' : s < 60 ? `${s} sec` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60}` : `${s / 60} min`);
export function weigh(x: Item, open = 'weight on the day'): string { const l = moveOf(x.move).load; return l === 'body' ? 'no weight' : l === 'band' ? 'a light band' : x.load === null ? open : `${x.load}\u00a0lb`; }
export function short(x: Item): string { const mv = moveOf(x.move); return `${x.sets}\u00a0×\u00a0${x.amount}${mv.hold ? ' sec' : ''}${mv.sides ? ' each side' : ''}`; }
/** "3 × 10 · 65 lb". Says nothing about a weight that does not apply. */
export const say = (x: Item, open?: string): string => (moveOf(x.move).load === 'lb' ? `${short(x)} · ${weigh(x, open)}` : short(x));
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const inWords = (n: number): string => NUMBER[n] ?? String(n);
export const movementCount = (n: number) => `${inWords(n)} ${n === 1 ? 'movement' : 'movements'}`;
export const Cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
export const list = (words: readonly string[]): string => (words.length < 2 ? words[0] ?? '' : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/* ---------------- minutes ---------------- */

const work = (x: Item): number => { const mv = moveOf(x.move); return x.amount * (mv.hold ? 1 : 4) * (mv.sides ? 2 : 1); };
/** Seconds one movement takes on its own: getting ready, every set, and the rests between them. */
export const secondsOf = (x: Item): number => 60 + x.sets * work(x) + (x.sets - 1) * x.rest;
/** The movements as they are done: one at a time, or two taken back to back. */
export function groups(items: readonly Item[]): Item[][] { const out: Item[][] = []; items.forEach((x, i) => { if (i && joined(items, i - 1)) out[out.length - 1].push(x); else out.push([x]); }); return out; }
/** Back to back, one movement is the other's rest, so only the longer rest is kept and it is shorter. */
export function secondsIn(g: readonly Item[]): number {
  if (g.length < 2) return secondsOf(g[0]); const rounds = Math.max(...g.map((x) => x.sets));
  return 80 + rounds * g.reduce((n, x) => n + work(x) + 10, 0) + (rounds - 1) * Math.max(...g.map((x) => x.rest)) * 0.5;
}
/** From the last set of one movement to the first of the next. */
const CHANGE = 45;
export const seconds = (items: readonly Item[]): number => { const g = groups(items); return g.reduce((n, x) => n + secondsIn(x), 0) + Math.max(0, g.length - 1) * CHANGE; };
export const minutes = (items: readonly Item[]): number => Math.round(seconds(items) / 60);
export const about = (items: readonly Item[]): string => `about ${minutes(items)} min`;

/* ---------------- what is in it, and what is not ---------------- */

export type GapId = 'pull' | 'push' | 'small-shoulders' | 'small-hips' | 'legs';
export const GAPS: Record<GapId, { /** "Nothing here ___." */ verb: string; /** Said whole, about one workout. */ miss: string; moves: readonly string[] }> = {
  pull: { verb: 'pulls toward you', miss: 'There is no row or pull-up in it.', moves: ['bent-over-row', 'seated-row', 'pull-up'] },
  push: { verb: 'pushes', miss: 'There is no pushing in it.', moves: ['push-up', 'overhead-press'] },
  'small-shoulders': { verb: 'works the small muscles around the shoulders', miss: 'It leaves out the small muscles around the shoulders.', moves: ['band-turn-out', 'band-pull-apart'] },
  'small-hips': { verb: 'works the small muscles around the hips', miss: 'It leaves out the small muscles around the hips.', moves: ['side-leg-raise', 'band-walk'] },
  legs: { verb: 'works the legs', miss: 'It leaves the legs alone.', moves: ['goblet-squat', 'reverse-lunge'] },
};
/** What a workout leaves out, most telling first. A note about what is there, not a verdict. */
const pulls = (x: Move) => x.kind === 'pull' && !x.small && x.areas.includes('back');
export function gaps(items: readonly Item[]): GapId[] {
  const all = items.map((x) => moveOf(x.move)), has = (test: (x: Move) => boolean) => all.some(test), out: GapId[] = []; if (all.length < 2) return out;
  if (!has(pulls)) out.push('pull');
  if (!has((x) => x.kind === 'push')) out.push('push');
  if (has((x) => x.areas.includes('shoulders') || x.areas.includes('chest')) && !has((x) => x.small === 'shoulders')) out.push('small-shoulders');
  if (has((x) => x.kind === 'hips' || x.kind === 'legs') && !has((x) => x.small === 'hips')) out.push('small-hips');
  if (!has((x) => x.kind === 'legs' || x.kind === 'hips')) out.push('legs');
  return out;
}
export type Tally = { push: number; pull: number; hips: number; legs: number; trunk: number; small: number };
/** Sets of each kind of work. Curls and light bands do not count as pulling. The small-muscle count overlaps the others. */
export function setsBy(items: readonly Item[]): Tally {
  const n: Tally = { push: 0, pull: 0, hips: 0, legs: 0, trunk: 0, small: 0 }; for (const x of items) { const mv = moveOf(x.move); if (mv.kind !== 'pull' || pulls(mv)) n[mv.kind] += x.sets; if (mv.small) n.small += x.sets; } return n;
}

/* ---------------- weeks ---------------- */

/** One movement in a later week. Week 1 is the workout as written. */
export function inWeek(x: Item, week: number, rule: Rule): Item {
  const n = week - 1, mv = moveOf(x.move); if (n <= 0 || rule === 'same') return x;
  if (rule === 'reps') return { ...x, amount: x.amount + n * (mv.hold ? 5 : 1) };
  if (rule === 'sets') return { ...x, sets: Math.min(6, x.sets + (week >= 3 ? 1 : 0)) };
  return x.load === null ? x : { ...x, load: x.load + n * 5 };
}
export const RULES: readonly { id: Rule; name: string; say: string }[] = [
  { id: 'same', name: 'Same every week', say: 'the same every week' }, { id: 'reps', name: 'One more rep each week', say: 'one more rep each week' },
  { id: 'load', name: '5 pounds more each week', say: '5 pounds more each week' }, { id: 'sets', name: 'One more set from week 3', say: 'one more set from week 3' },
];
export const ruleSay = (r: Rule): string => RULES.find((x) => x.id === r)?.say ?? '';
export const DAYS: readonly { id: Day; name: string; date: string; /** What is already on that day. */ has?: string }[] = [
  { id: 'Mon', name: 'Monday', date: 'Jan 11', has: 'Full body' }, { id: 'Tue', name: 'Tuesday', date: 'Jan 12' }, { id: 'Wed', name: 'Wednesday', date: 'Jan 13' }, { id: 'Thu', name: 'Thursday', date: 'Jan 14' },
  { id: 'Fri', name: 'Friday', date: 'Jan 15' }, { id: 'Sat', name: 'Saturday', date: 'Jan 16', has: 'Long walk' }, { id: 'Sun', name: 'Sunday', date: 'Jan 17' },
];
export const dayOf = (id: Day) => DAYS.find((d) => d.id === id) ?? DAYS[0];
const MONTH = [31, 28, 31, 30], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr'];
/** The date of a day some weeks after this one, such as "Feb 4". */
export function dateIn(day: Day, week: number): string { let n = 11 + DAYS.findIndex((d) => d.id === day) + (week - 1) * 7, mo = 0; while (mo < MONTH.length - 1 && n > MONTH[mo]) { n -= MONTH[mo]; mo += 1; } return `${MONTHS[mo]} ${n}`; }

/* ---------------- reading written words ---------------- */

export type Read = { words: string; move: string | null; sets: number | null; amount: number | null; load: number | null; rest: number | null; pair: boolean; ask: Ask | null };
export type Ask = { id: 'which' | 'amount' | 'unit'; text: string; answers: readonly { label: string; to: Partial<Read> }[] };
const clean = (s: string) => ` ${s.toLowerCase().replace(/[-–]/g, ' ').replace(/[^a-z0-9×@+?/ ]/g, ' ').replace(/\s+/g, ' ').trim()} `;
/** The movement a line names. The longest name wins, so "side plank" is not a plank. */
export function findMove(words: string): string | null {
  const t = clean(words); let best: string | null = null, long = 0;
  for (const x of MOVES) for (const name of [clean(x.name).trim(), ...x.aka]) if (name.length > long && t.includes(` ${name} `)) { best = x.id; long = name.length; }
  return best;
}
/** Movements whose name or everyday name starts like what was typed. */
export function suggest(words: string, not: readonly string[] = []): Move[] {
  const t = clean(words).trim().replace(/^\+\s*/, '').replace(/\s*\d.*$/, ''); if (t.length < 2) return [];
  return MOVES.filter((x) => !not.includes(x.id) && [clean(x.name).trim(), ...x.aka].some((n) => n.startsWith(t) || n.includes(` ${t}`))).slice(0, 3);
}
const LIKELY: readonly [RegExp, readonly string[]][] = [
  [/band.*shoulder|shoulder.*band/, ['band-turn-out', 'band-pull-apart']], [/band/, ['band-walk', 'band-pull-apart', 'band-turn-out']], [/hip/, ['glute-bridge', 'side-leg-raise', 'band-walk']],
  [/shoulder/, ['overhead-press', 'lateral-raise']], [/leg/, ['goblet-squat', 'reverse-lunge']], [/back/, ['bent-over-row', 'seated-row']], [/arm/, ['biceps-curl', 'triceps-press-down']],
];
/** Reads one line. Whatever is not clear comes back as a question with answers; nothing is filled in silently. */
export function read(words: string): Read {
  const t = clean(words), move = findMove(words), pair = /^\s*\+/.test(words), nums = /(\d+)\s*(?:x|×|sets of)\s*(\d+|\?)?/.exec(t), one = /(\d+)\s*(?:reps|times)/.exec(t);
  const sets = nums ? Number(nums[1]) : null, amount = nums?.[2] && nums[2] !== '?' ? Number(nums[2]) : !nums && one ? Number(one[1]) : null;
  const after = nums ? t.slice(nums.index + nums[0].length) : t, weight = /(\d+)\s*(?:lbs?|pounds)\b/.exec(t) ?? /@\s*(\d+)/.exec(after) ?? /^\s+(\d+)\b(?!\s*(?:s\b|sec|m\b|min|each|reps))/.exec(after), rest = /rest\s*(\d+)\s*(min|m\b|s|sec)?/.exec(t);
  const base: Read = { words, move, sets, amount, load: weight ? Number(weight[1]) : null, rest: rest ? Number(rest[1]) * (rest[2]?.startsWith('m') ? 60 : 1) : null, pair, ask: null };
  if (!move) {
    const near = LIKELY.find(([test]) => test.test(t))?.[1] ?? ['bent-over-row', 'goblet-squat'];
    return { ...base, ask: { id: 'which', text: 'Which movement is this?', answers: near.map((id) => ({ label: moveOf(id).name, to: { move: id } })) } };
  }
  const mv = moveOf(move), said = /sec|second|\ds\b/.test(t);
  if (mv.id === 'farmer-carry' && amount && !said) return { ...base, ask: { id: 'unit', text: `${amount} what?`, answers: [{ label: `${amount} seconds`, to: { amount } }, { label: `${amount} pounds, for 30 seconds`, to: { load: amount, amount: 30 } }] } };
  if (nums && amount === null) return { ...base, ask: { id: 'amount', text: mv.hold ? 'Hold it for how long?' : 'How many each set?', answers: (mv.hold ? [20, 30, 45] : [8, 10, 12]).map((n) => ({ label: mv.hold ? `${n} seconds` : String(n), to: { amount: n } })) } };
  return base;
}
export const settle = (r: Read, to: Partial<Read>): Read => ({ ...r, ...to, ask: null });
export function fromRead(r: Read, over: Partial<Item> = {}): Item {
  if (!r.move) throw new Error('A line without a movement cannot be added');
  const mv = moveOf(r.move); return item(r.move, { sets: r.sets ?? mv.sets, amount: r.amount ?? mv.amount, load: mv.load === 'lb' ? r.load : null, rest: r.rest ?? mv.rest, words: r.words, ...over });
}
/** Reads "thu, 4 weeks, +1 rep". Parts it does not know come back in `unknown`. */
export function readWhen(words: string): { day: Day | null; weeks: number; rule: Rule; unknown: string | null } {
  const parts = words.toLowerCase().split(/[,;]| for /).map((p) => p.trim()).filter(Boolean); let day: Day | null = null, weeks = 1, rule: Rule = 'same'; const unknown: string[] = [];
  for (const p of parts) {
    const d = DAYS.find((x) => new RegExp(`\\b${x.id.toLowerCase()}`).test(p)), w = /(\d+|one|two|three|four|five|six|eight)\s*(?:weeks?|wks?|w)\b/.exec(p); let hit = false;
    if (d) { day = d.id; hit = true; }
    if (w) { weeks = Number(w[1]) || Math.max(1, NUMBER.indexOf(w[1])); hit = true; }
    if (/\brep/.test(p)) { rule = 'reps'; hit = true; } else if (/lb|pound/.test(p)) { rule = 'load'; hit = true; } else if (/\bset/.test(p)) { rule = 'sets'; hit = true; } else if (/same|once/.test(p)) hit = true;
    if (!hit) unknown.push(p);
  }
  return { day, weeks: Math.min(12, weeks), rule, unknown: unknown.length ? unknown.join(', ') : null };
}

/* ---------------- what Coach can do with a typed answer ---------------- */

export type Act = { do: 'add'; move: string } | { do: 'drop'; key: string } | { do: 'shorter' } | { do: 'none' };
export type Heard = { says: string; answers: readonly { label: string; act: Act }[] };
const NONE: Act = { do: 'none' };
export function hear(text: string, items: readonly Item[]): Heard {
  const t = text.toLowerCase();
  if (/pain|hurt|ache|aching|sore|dizz|numb|injur|swollen|swell/.test(t)) return { says: 'Something that hurts is worth showing to a doctor or a physical therapist before you train it. Your workout is kept as it is.', answers: [{ label: 'Keep it for later', act: NONE }] };
  if (/short|less time|too long|quick/.test(t) && items.length) return { says: `It is ${about(items)} now. One set less of the longest movement would shorten it.`, answers: [{ label: 'Take a set off', act: { do: 'shorter' } }, { label: 'Leave it', act: NONE }] };
  const found = findMove(text), mine = found ? items.find((x) => x.move === found) : undefined;
  if (found && mine && /no |without|remove|take|drop|out/.test(t)) return { says: `Take ${moveOf(found).low} out?`, answers: [{ label: 'Take it out', act: { do: 'drop', key: mine.key } }, { label: 'Keep it', act: NONE }] };
  if (found && mine) return { says: `${moveOf(found).name} is already in here.`, answers: [{ label: 'All right', act: NONE }] };
  if (found) return { says: `Add ${moveOf(found).low}, ${short(item(found))}?`, answers: [{ label: 'Add it', act: { do: 'add', move: found } }, { label: 'No', act: NONE }] };
  const area = AREAS.find((a) => t.includes(a.name.toLowerCase().replace(/s$/, ''))), near = MOVES.filter((x) => !!area && x.areas[0] === area.id && !items.some((i) => i.move === x.id)).slice(0, 2);
  if (near.length) return { says: `Two for the ${area?.name.toLowerCase()}:`, answers: near.map((x) => ({ label: x.name, act: { do: 'add', move: x.id } })) };
  const gap = gaps(items)[0], first = gap ? GAPS[gap].moves[0] : null;
  return { says: 'I did not get that. I can add a movement, take one out, or make it shorter.', answers: [...(first ? [{ label: `Add ${moveOf(first).low}`, act: { do: 'add', move: first } as Act }] : []), { label: 'Never mind', act: NONE }] };
}
export function doAct(items: readonly Item[], act: Act): Item[] {
  if (act.do === 'add') return add(items, act.move); if (act.do === 'drop') return remove(items, act.key); if (act.do === 'none') return [...items];
  const long = [...items].filter((x) => x.sets > 1).sort((a, b) => secondsOf(b) - secondsOf(a))[0]; return long ? step(items, long.key, 'sets', -1) : [...items];
}

/* ---------------- from parts of the body and minutes to a workout ---------------- */

const LEAD: Record<Area, readonly string[]> = {
  hips: ['romanian-deadlift', 'side-leg-raise', 'glute-bridge', 'band-walk'], arms: ['overhead-press', 'biceps-curl', 'triceps-press-down', 'push-up'], legs: ['goblet-squat', 'reverse-lunge', 'calf-raise', 'toe-raise'],
  shoulders: ['overhead-press', 'band-turn-out', 'lateral-raise', 'band-pull-apart'], back: ['bent-over-row', 'band-pull-apart', 'seated-row', 'pull-up'], chest: ['push-up', 'bench-press'], middle: ['side-plank', 'dead-bug', 'farmer-carry', 'plank'],
};
/** A workout for some parts of the body in some minutes. The parts take turns, and the first one leads. */
export function compose(areas: readonly Area[], mins: number, o: { pairs?: boolean; without?: readonly string[]; plus?: readonly string[] } = {}): Item[] {
  const skip = new Set(o.without ?? []);
  const settled = (l: Item[]) => { let out = l; if (o.pairs) for (let i = 0; i + 1 < out.length; i += 2) if (!joined(out, i)) out = join(out, out[i].key); return out; };
  let items: Item[] = (o.plus ?? []).filter((id) => !skip.has(id)).map((id) => item(id));
  for (let row = 0; row < 4; row += 1) for (const a of areas) { const id = LEAD[a][row]; if (!id || skip.has(id) || items.some((x) => x.move === id)) continue; const next = [...items, item(id)]; if (!items.length || minutes(settled(next)) <= mins + 1) items = next; }
  return settled(items);
}

/* ---------------- the sample person's own things ---------------- */

export type Done = { move: string; sets: number; amount: number; load: number | null };
export type Session = { id: string; day: string; date: string; name: string; did: readonly Done[] };
export const PAST: readonly Session[] = [
  { id: 's1', day: 'Saturday', date: 'Jan 9', name: 'Hips and shoulders', did: [{ move: 'romanian-deadlift', sets: 3, amount: 10, load: 65 }, { move: 'overhead-press', sets: 3, amount: 8, load: 20 }, { move: 'side-leg-raise', sets: 2, amount: 12, load: null }, { move: 'band-turn-out', sets: 2, amount: 12, load: null }] },
  { id: 's2', day: 'Thursday', date: 'Jan 7', name: 'Upper body', did: [{ move: 'bent-over-row', sets: 3, amount: 10, load: 45 }, { move: 'push-up', sets: 3, amount: 9, load: null }, { move: 'biceps-curl', sets: 3, amount: 12, load: 15 }, { move: 'side-plank', sets: 2, amount: 20, load: null }] },
  { id: 's3', day: 'Monday', date: 'Jan 4', name: 'Full body', did: [{ move: 'goblet-squat', sets: 3, amount: 10, load: 35 }, { move: 'bench-press', sets: 3, amount: 8, load: 55 }, { move: 'farmer-carry', sets: 3, amount: 40, load: 30 }, { move: 'calf-raise', sets: 2, amount: 15, load: 30 }] },
];
/** What a page in a notebook might say. Two lines need a question. */
export const NOTE: readonly string[] = ['rdl 3x10 65', '+ side leg raise 3x12 each side', 'shoulder press 3x8 20', 'curls 3x?', 'that band thing for shoulders 2x15', 'plank 3 x 30 sec'];
export type CardLine = { id: string; label: string; text: string; numbers: string; at: string; /** Reps the card gives for each week. */ weeks: readonly number[]; smudged?: boolean };
/** A trainer's printed card, with one smudge, one shorthand and one bare number. */
export const CARD: readonly CardLine[] = [
  { id: 'c1', label: 'A', text: 'DB ROW', numbers: '3x10', at: '45', weeks: [10, 10, 12, 8] }, { id: 'c2', label: 'B', text: 'SHLDR PRESS', numbers: '3x8', at: '2', weeks: [8, 8, 10, 6], smudged: true },
  { id: 'c3', label: 'C1', text: 'RDL', numbers: '3x10', at: '65', weeks: [10, 10, 12, 8] }, { id: 'c4', label: 'C2', text: 'HIP ABD. EA', numbers: '3x12', at: 'BW', weeks: [12, 12, 15, 12] },
  { id: 'c5', label: 'D', text: 'FARMER', numbers: '3x40', at: '30', weeks: [40, 40, 50, 30] },
];
export const SAVED: readonly { id: string; name: string; when: string; moves: readonly string[] }[] = [
  { id: 'w1', name: 'Full body', when: 'Mondays', moves: ['goblet-squat', 'bench-press', 'farmer-carry', 'calf-raise'] }, { id: 'w2', name: 'Short and easy', when: 'Any day', moves: ['glute-bridge', 'dead-bug', 'band-pull-apart'] },
];
