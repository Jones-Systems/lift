// Arranging a workout by hand: the exercises, the sample plan, and every edit as a plain function from one workout to the
// next. Nothing here draws. One reference runs through all of it: the weekly plan. "Changed", "was" and "put back" always
// mean compared with the plan, whether or not today's version has been kept.
import type { MoveId } from '../../../variants/d/moves';

export type Kind = 'legs' | 'push' | 'pull' | 'core';
export const KINDS: readonly Kind[] = ['legs', 'push', 'pull', 'core'];
export const KIND_NAME: Record<Kind, string> = { legs: 'Legs', push: 'Push', pull: 'Pull', core: 'Core' };

export type Exercise = Readonly<{
  id: string; name: string; kind: Kind; /** What it needs, in the words of the list. */ gear: string;
  /** Muscles in everyday words. Search reads them too. */ works: string; cue: string;
  sets: number; amount: number; unit: 'reps' | 'sec'; /** Each side is done in turn, so a set takes twice as long. */ sides?: boolean;
  /** Pounds. 0 means bodyweight where `loadFrom` is 0. */ load: number; loadFrom: number; loadStep: number;
  /** Seconds: getting ready once, and resting after each set. */ setup: number; rest: number;
  /** The movement the 3D person can show. The rest are described in words, never with a stand-in. */ shows?: MoveId;
}>;

const make = (id: string, name: string, kind: Kind, gear: string, works: string, cue: string, plan: readonly [sets: number, amount: number, load: number], more: Partial<Exercise> = {}): Exercise => {
  const bar = gear === 'Barbell';
  return { id, name, kind, gear, works, cue, sets: plan[0], amount: plan[1], load: plan[2], unit: 'reps', loadFrom: bar ? 45 : gear === 'Bodyweight' ? 0 : 5, loadStep: 5, setup: bar ? 120 : 60, rest: bar ? 90 : 60, ...more };
};

export const LIBRARY: readonly Exercise[] = [
  make('back-squat', 'Back squat', 'legs', 'Barbell', 'Thighs and glutes', 'Sit down between your feet and keep your whole foot on the floor.', [3, 8, 95], { shows: 'back-squat' }),
  make('goblet-squat', 'Goblet squat', 'legs', 'Dumbbell', 'Thighs and glutes', 'Hold the weight close to your chest and sit straight down.', [3, 10, 30]),
  make('reverse-lunge', 'Reverse lunge', 'legs', 'Bodyweight', 'Thighs and glutes', 'Step back, drop straight down, then push through the front foot.', [2, 10, 0], { shows: 'reverse-lunge', sides: true }),
  make('step-up', 'Step-up', 'legs', 'Bodyweight', 'Thighs and glutes', 'Put your whole foot on the step and stand up tall.', [3, 8, 0], { sides: true }),
  make('sit-to-stand', 'Sit to stand', 'legs', 'Bodyweight', 'Thighs and glutes', 'Lean forward a little, then stand without using your hands.', [3, 10, 0]),
  make('romanian-deadlift', 'Romanian deadlift', 'legs', 'Barbell', 'Hamstrings and glutes', 'Send your hips back and keep the bar close to your legs.', [3, 8, 85], { shows: 'romanian-deadlift' }),
  make('deadlift', 'Deadlift', 'legs', 'Barbell', 'Glutes, hamstrings and back', 'Push the floor away and stand up with the bar close.', [3, 5, 115], { shows: 'deadlift' }),
  make('glute-bridge', 'Glute bridge', 'legs', 'Bodyweight', 'Glutes', 'Press through your heels and pause at the top.', [3, 12, 0]),
  make('calf-raise', 'Calf raise', 'legs', 'Bodyweight', 'Calves', 'Rise, pause, then lower slowly.', [3, 12, 0], { shows: 'calf-raise', rest: 45 }),
  make('bench-press', 'Bench press', 'push', 'Barbell', 'Chest and triceps', 'Lower the bar with control, then press up.', [3, 8, 75], { shows: 'bench-press' }),
  make('floor-press', 'Dumbbell floor press', 'push', 'Dumbbells', 'Chest and triceps', 'Let your upper arms touch the floor, then press.', [3, 10, 25]),
  make('push-up', 'Push-up', 'push', 'Bodyweight', 'Chest and triceps', 'Keep one long line from your head to your heels.', [3, 8, 0], { shows: 'push-up' }),
  make('incline-push-up', 'Incline push-up', 'push', 'Bodyweight', 'Chest and triceps', 'Hands on a bench or counter. Keep your body in one line.', [3, 10, 0]),
  make('overhead-press', 'Overhead press', 'push', 'Barbell', 'Shoulders and triceps', 'Keep your ribs down and your legs still.', [3, 8, 50], { shows: 'overhead-press' }),
  make('lateral-raise', 'Lateral raise', 'push', 'Dumbbells', 'Side of the shoulders', 'Lift out to the side and stop at shoulder height.', [3, 12, 10], { shows: 'lateral-raise', rest: 45 }),
  make('press-down', 'Triceps press-down', 'push', 'Cable', 'Triceps', 'Keep your elbows by your sides.', [3, 12, 30], { rest: 45 }),
  make('bent-over-row', 'Bent-over row', 'pull', 'Barbell', 'Upper back and biceps', 'Hold your back still and pull toward your belly.', [3, 8, 65], { shows: 'bent-over-row' }),
  make('one-arm-row', 'One-arm dumbbell row', 'pull', 'Dumbbell', 'Upper back and biceps', 'Rest one hand on a bench and pull your elbow back.', [3, 10, 30], { sides: true, rest: 45 }),
  make('lat-pulldown', 'Lat pulldown', 'pull', 'Cable', 'Upper back and biceps', 'Pull your elbows down toward your ribs.', [3, 10, 70]),
  make('cable-row', 'Seated cable row', 'pull', 'Cable', 'Upper back and biceps', 'Sit tall and pull the handle to your belly.', [3, 10, 60]),
  make('pull-up', 'Pull-up', 'pull', 'Bodyweight', 'Upper back and biceps', 'Drive your elbows down toward your sides.', [3, 5, 0], { shows: 'pull-up', rest: 90 }),
  make('biceps-curl', 'Biceps curl', 'pull', 'Dumbbells', 'Biceps', 'Lower more slowly than you lift.', [3, 10, 15], { shows: 'biceps-curl', rest: 45 }),
  make('face-pull', 'Face pull', 'pull', 'Cable', 'Rear of the shoulders and upper back', 'Pull the rope toward your face with your elbows high.', [3, 12, 25], { rest: 45 }),
  make('plank', 'Plank', 'core', 'Bodyweight', 'Stomach and back', 'Squeeze your glutes and keep breathing.', [3, 30, 0], { unit: 'sec', rest: 45, setup: 30 }),
  make('side-plank', 'Side plank', 'core', 'Bodyweight', 'Side of the stomach', 'Stack your shoulders and lift your hips.', [2, 20, 0], { unit: 'sec', sides: true, rest: 45, setup: 30 }),
  make('dead-bug', 'Dead bug', 'core', 'Bodyweight', 'Stomach', 'Keep your lower back on the floor while an arm and a leg reach away.', [3, 8, 0], { rest: 45, setup: 30 }),
  make('carry', 'Farmer carry', 'core', 'Dumbbells', 'Stomach, back and grip', 'Walk tall with a weight in each hand.', [3, 30, 30], { unit: 'sec' }),
];
const BY_ID = new Map(LIBRARY.map((e) => [e.id, e]));
export const exercise = (id: string): Exercise => { const e = BY_ID.get(id); if (!e) throw new Error(`Unknown exercise ${id}`); return e; };

/* ---------------- a workout ---------------- */

export type SetPlan = Readonly<{ amount: number; load: number }>;
export type Item = Readonly<{ id: string; sets: readonly SetPlan[] }>;
export type Workout = readonly Item[];
export const MAX_SETS = 8;

export const fresh = (id: string): Item => { const e = exercise(id); return { id, sets: Array.from({ length: e.sets }, () => ({ amount: e.amount, load: e.load })) }; };
export const PLAN: Workout = ['back-squat', 'bench-press', 'bent-over-row', 'reverse-lunge', 'calf-raise'].map(fresh);
export const NAME = 'Full body', DAY = 'Tuesday', DATE = 'Tuesday, December 29', TIME_SET_ASIDE = 45;

/* ---------------- time and balance ---------------- */

const PER_REP = 4;
/** Whole minutes for one exercise. The total is the sum of these, so the rows always add up to the number on top. */
export function minutes(item: Item): number {
  const e = exercise(item.id), work = item.sets.reduce((n, s) => n + s.amount * (e.unit === 'sec' ? 1 : PER_REP) * (e.sides ? 2 : 1) + e.rest, 0);
  return Math.max(1, Math.round((e.setup + work) / 60));
}
export const total = (w: Workout): number => w.reduce((n, i) => n + minutes(i), 0);
export function balance(w: Workout): Record<Kind, number> {
  const sum: Record<Kind, number> = { legs: 0, push: 0, pull: 0, core: 0 };
  for (const i of w) sum[exercise(i.id).kind] += minutes(i);
  return sum;
}
/** One plain sentence about the balance, and the kind of exercise that would even it out. */
export function verdict(w: Workout): { text: string; add: Kind | null } {
  const b = balance(w);
  if (!w.length) return { text: 'Nothing in this workout yet', add: null };
  for (const kind of ['legs', 'push', 'pull'] as const) if (!b[kind]) return { text: `No ${kind === 'legs' ? 'leg' : kind} exercises`, add: kind };
  if (b.pull < b.push * 0.65) return { text: 'More push than pull', add: 'pull' };
  if (b.push < b.pull * 0.65) return { text: 'More pull than push', add: 'push' };
  if (b.legs < (b.push + b.pull) * 0.35) return { text: 'Light on legs', add: 'legs' };
  return { text: 'Push and pull are about even', add: null };
}

/** Single edits that make a long workout shorter: one fewer set where there are three or more, or the last exercises taken out. Longest saving first. */
export type Trim = Readonly<{ kind: 'set' | 'out'; id: string; saves: number }>;
export function trims(w: Workout): Trim[] {
  const sets = w.filter((i) => i.sets.length > 2).map((i): Trim => ({ kind: 'set', id: i.id, saves: minutes(i) - minutes({ ...i, sets: i.sets.slice(0, -1) }) })).filter((t) => t.saves > 0).sort((a, b) => b.saves - a.saves).slice(0, 3);
  return [...sets, ...w.slice(1).slice(-2).map((i): Trim => ({ kind: 'out', id: i.id, saves: minutes(i) }))];
}
/** One fewer set and taking the same exercise out can both be chosen; taking it out wins. */
export const trim = (w: Workout, t: Trim): Workout => (t.kind === 'out' ? w.filter((i) => i.id !== t.id) : w.map((i) => (i.id === t.id && i.sets.length > 1 ? { ...i, sets: i.sets.slice(0, -1) } : i)));

/* ---------------- words ---------------- */

const span = (values: readonly number[]): string => { const lo = Math.min(...values), hi = Math.max(...values); return lo === hi ? `${lo}` : `${lo} to ${hi}`; };
export const loadText = (e: Exercise, loads: readonly number[]): string => {
  if (e.loadFrom === 0 && !Math.max(...loads)) return 'bodyweight';
  return e.loadFrom === 0 ? `${span(loads)} lb added` : `${span(loads)} lb`;
};
export function describe(item: Item): string {
  const e = exercise(item.id), n = item.sets.length;
  return `${n} ${n === 1 ? 'set' : 'sets'} of ${span(item.sets.map((s) => s.amount))}${e.unit === 'sec' ? ' sec' : ''}${e.sides ? ' a side' : ''}, ${loadText(e, item.sets.map((s) => s.load))}`;
}
export const place = (index: number): string => ['1st', '2nd', '3rd'][index] ?? `${index + 1}th`;
export const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/* ---------------- edits ---------------- */

const change = (w: Workout, id: string, f: (sets: readonly SetPlan[]) => readonly SetPlan[]): Workout => w.map((i) => (i.id === id ? { ...i, sets: f(i.sets) } : i));
/** `at` is one set, or null for every set. */
export const addSet = (w: Workout, id: string, at: number | null): Workout => change(w, id, (sets) => (sets.length >= MAX_SETS ? sets : at === null ? [...sets, sets[sets.length - 1]] : [...sets.slice(0, at + 1), sets[at], ...sets.slice(at + 1)]));
export const removeSet = (w: Workout, id: string, at: number | null): Workout => change(w, id, (sets) => (sets.length <= 1 ? sets : sets.filter((_, i) => i !== (at ?? sets.length - 1))));
const amountStep = (e: Exercise) => (e.unit === 'sec' ? 5 : 1);
export const stepAmount = (w: Workout, id: string, at: number | null, by: 1 | -1): Workout => { const step = amountStep(exercise(id)); return change(w, id, (sets) => sets.map((s, i) => (at === null || at === i ? { ...s, amount: Math.min(120, Math.max(step, s.amount + by * step)) } : s))); };
export const stepLoad = (w: Workout, id: string, at: number | null, by: 1 | -1): Workout => { const e = exercise(id); return change(w, id, (sets) => sets.map((s, i) => (at === null || at === i ? { ...s, load: Math.min(600, Math.max(e.loadFrom, s.load + by * e.loadStep)) } : s))); };
export const remove = (w: Workout, id: string): Workout => w.filter((i) => i.id !== id);
export const add = (w: Workout, id: string): Workout => (w.some((i) => i.id === id) ? w : [...w, fresh(id)]);
export function move(w: Workout, from: number, to: number): Workout { const next = [...w], [item] = next.splice(from, 1); next.splice(Math.min(next.length, Math.max(0, to)), 0, item); return next; }

const sameSets = (a: Item, b: Item) => a.sets.length === b.sets.length && a.sets.every((s, i) => s.amount === b.sets[i].amount && s.load === b.sets[i].load);
export const same = (a: Workout, b: Workout): boolean => a.length === b.length && a.every((i, n) => i.id === b[n].id && sameSets(i, b[n]));

/* ---------------- what is different from the plan ---------------- */

export type Change = Readonly<{ kind: 'added' | 'removed' | 'edited' | 'moved'; id: string; now: string; was: string }>;

/** The exercises that left their place: everything outside the longest run still in plan order. `hands` are the ones the person moved, latest last, so a swap of two names the right one. */
function moved(plan: Workout, w: Workout, hands: readonly string[]): string[] {
  const at = new Map(plan.map((i, n) => [i.id, n] as const)), kept = w.filter((i) => at.has(i.id)).map((i) => i.id);
  const worth = kept.map((id): number => 1.01 - (hands.indexOf(id) + 1) / 1000), best = [...worth], from = kept.map(() => -1);
  for (let i = 0; i < kept.length; i += 1) for (let j = 0; j < i; j += 1) if (at.get(kept[j])! < at.get(kept[i])! && best[j] + worth[i] > best[i]) { best[i] = best[j] + worth[i]; from[i] = j; }
  const stay = new Set<string>(); for (let i = best.indexOf(Math.max(...best)); i >= 0; i = from[i]) stay.add(kept[i]);
  return kept.filter((id) => !stay.has(id));
}
/** The part of an edit that is new, against the same part of the plan. */
function edit(was: Item, now: Item): [now: string, was: string] {
  const e = exercise(now.id), uniform = (i: Item, k: keyof SetPlan) => i.sets.every((s) => s[k] === i.sets[0][k]);
  const sets = was.sets.length !== now.sets.length, amounts = span(was.sets.map((s) => s.amount)) !== span(now.sets.map((s) => s.amount)), loads = span(was.sets.map((s) => s.load)) !== span(now.sets.map((s) => s.load));
  const unit = e.unit === 'sec' ? 'sec' : 'reps', all = uniform(was, 'amount') && uniform(now, 'amount');
  if (sets && !amounts && !loads) return [count(now.sets.length, 'set'), `${was.sets.length}`];
  if (amounts && !sets && !loads) return [`${span(now.sets.map((s) => s.amount))} ${unit}`, all ? `${was.sets[0].amount}` : span(was.sets.map((s) => s.amount))];
  if (loads && !sets && !amounts) return [loadText(e, now.sets.map((s) => s.load)), loadText(e, was.sets.map((s) => s.load))];
  return [describe(now), describe(was)];
}
export function changes(plan: Workout, w: Workout, hands: readonly string[] = []): Change[] {
  const list: Change[] = [], away = moved(plan, w, hands);
  w.forEach((item, n) => {
    const was = plan.find((i) => i.id === item.id);
    if (!was) { list.push({ kind: 'added', id: item.id, now: `Added: ${describe(item)}`, was: '' }); return; }
    if (!sameSets(was, item)) { const [now, before] = edit(was, item); list.push({ kind: 'edited', id: item.id, now, was: before }); }
    if (away.includes(item.id)) list.push({ kind: 'moved', id: item.id, now: n ? `Moved, now after ${exercise(w[n - 1].id).name.toLowerCase()}` : 'Moved, now first', was: '' });
  });
  for (const was of plan) if (!w.some((i) => i.id === was.id)) list.push({ kind: 'removed', id: was.id, now: 'Removed', was: '' });
  return list;
}
/** Returns an exercise to its planned place: right after the nearest exercise that comes before it in the plan. */
function home(plan: Workout, w: Workout, item: Item): Workout {
  const rest = remove(w, item.id), at = plan.findIndex((i) => i.id === item.id);
  for (let n = at - 1; n >= 0; n -= 1) { const k = rest.findIndex((i) => i.id === plan[n].id); if (k >= 0) return [...rest.slice(0, k + 1), item, ...rest.slice(k + 1)]; }
  return [item, ...rest];
}
export function putBack(plan: Workout, w: Workout, c: Pick<Change, 'kind' | 'id'>): Workout {
  if (c.kind === 'added') return remove(w, c.id);
  const was = plan.find((i) => i.id === c.id); if (!was) return w;
  if (c.kind === 'edited') return w.map((i) => (i.id === c.id ? was : i));
  return home(plan, w, w.find((i) => i.id === c.id) ?? was);
}

/* ---------------- finding an exercise ---------------- */

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ');
/** Words people use for the same thing. */
const ALSO: Record<string, string> = { abs: 'stomach', core: 'stomach', quads: 'thighs', legs: 'thighs', butt: 'glutes', hips: 'glutes', arms: 'biceps triceps', lats: 'upper back', chair: 'sit to stand', db: 'dumbbell' };
export function find(query: string, kind: Kind | null): Exercise[] {
  const words = plain(query).split(' ').filter(Boolean);
  return LIBRARY.filter((e) => {
    if (kind && e.kind !== kind) return false;
    const text = ` ${plain(`${e.name} ${e.kind} ${e.gear} ${e.works}`)}`;
    return words.every((w) => text.includes(` ${w}`) || (ALSO[w] ?? '').split(' ').some((a) => a && text.includes(` ${a}`)));
  });
}
