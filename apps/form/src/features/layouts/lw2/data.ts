// The one sample workout behind all ten versions, and what can happen in it. Everything here is invented; nothing is sent
// or kept. Each version only arranges this state differently.
import type { MoveId } from '../../../variants/d/moves';

export type Move = {
  id: MoveId; name: string; /** How to stand before the first repetition. */ ready: string; cues: readonly [string, string, string];
  /** Kilograms to begin with, or null for bodyweight. */ kg: number | null; each: boolean; step: number; view: readonly [number, number, number]; /** The far end of the movement. */ far: number;
  swaps: readonly (readonly [MoveId, string])[]; /** The sample person's previous visit. */ last: { day: string; reps: readonly number[] };
};

const move = (id: MoveId, name: string, ready: string, cues: Move['cues'], kg: number | null, each: boolean, step: number, view: Move['view'], far: number, swaps: Move['swaps'], reps: number[]): Move =>
  ({ id, name, ready, cues, kg, each, step, view, far, swaps, last: { day: 'Monday', reps } });

export const MOVES: Partial<Record<MoveId, Move>> = Object.fromEntries([
  move('reverse-lunge', 'Reverse lunge', 'Stand tall with a dumbbell in each hand.', ['Step one foot back and keep the front foot flat.', 'Lower straight down between both feet.', 'Press through the front foot to stand.'], 6, true, 1, [1.0, 0.14, 1.04], 0.57,
    [['back-squat', 'Both feet stay in place, so balance is easier.'], ['romanian-deadlift', 'The hips do more and the knees bend less.']], [8, 8, 7]),
  move('push-up', 'Push-up', 'Place your hands a little wider than your shoulders.', ['Keep your head, hips and heels in one line.', 'Let your elbows angle back, not straight out.', 'Breathe out as you press the floor away.'], null, false, 1, [0.86, 0.2, 1.04], 0.56,
    [['bench-press', 'The same press, lying on a bench.'], ['overhead-press', 'You stand, and press above your head.']], [8, 7, 7]),
  move('lateral-raise', 'Lateral raise', 'Stand tall with a dumbbell at each side.', ['Raise your arms a little in front of your body.', 'Stop when your hands reach shoulder height.', 'Keep your shoulders away from your ears.'], 4, true, 1, [0.45, 0.12, 1.04], 0.42,
    [['overhead-press', 'Both arms press one bar above your head.'], ['biceps-curl', 'Lighter on the shoulders, more for the arms.']], [10, 10]),
  move('calf-raise', 'Calf raise', 'Stand with your feet under your hips.', ['Rise over your big toe and second toe.', 'Pause for a moment at the top.', 'Lower until both heels touch the floor.'], 8, true, 1, [0.7, 0.14, 1.04], 0.42,
    [['romanian-deadlift', 'Works the back of the leg from the hip.'], ['back-squat', 'Works the whole leg at once.']], [12, 12]),
  move('back-squat', 'Back squat', 'Rest the bar across your upper back.', ['Sit down between your feet.', 'Keep your whole foot on the floor.', 'Stand up with your chest and hips together.'], 20, false, 2.5, [0.62, 0.16, 1.02], 0.56, [], [8, 8]),
  move('romanian-deadlift', 'Romanian deadlift', 'Hold the bar against your thighs.', ['Send your hips back and keep the bar close.', 'Keep your back long and your knees soft.', 'Stand tall by bringing your hips forward.'], 20, false, 2.5, [0.9, 0.18, 1], 0.55, [], [8, 8]),
  move('bench-press', 'Bench press', 'Lie with your eyes below the bar.', ['Lower the bar slowly to your chest.', 'Keep both feet on the floor.', 'Press until your arms are straight.'], 20, false, 2.5, [2.55, 0.55, 1.06], 0.55, [], [8, 8]),
  move('overhead-press', 'Overhead press', 'Hold the bar at your shoulders.', ['Keep your ribs down and your legs still.', 'Press the bar straight up past your face.', 'Lower it slowly to your shoulders.'], 15, false, 2.5, [0.55, 0.12, 1], 0.5, [], [8, 8]),
  move('biceps-curl', 'Biceps curl', 'Stand tall with a dumbbell in each hand.', ['Keep your elbows beside your ribs.', 'Turn your palms up as you lift.', 'Lower more slowly than you lift.'], 5, true, 1, [0.6, 0.12, 1.04], 0.48, [], [10, 10]),
].map((m) => [m.id, m]));
/** A bar with plates is wider than the person and needs more room. */
export const withBar = (id: MoveId): boolean => ['back-squat', 'romanian-deadlift', 'bench-press', 'overhead-press'].includes(id);
export const moveOf = (id: MoveId): Move => MOVES[id]!;

export type Feel = 'easy' | 'right' | 'hard';
export type Log = { reps: number; kg: number | null; feel?: Feel };
export type Item = { move: MoveId; sets: number; reps: number; done: Log[] };
export type Phase = 'start' | 'set' | 'rest' | 'done' | 'saved';
export type Panel = 'swap' | 'coach' | 'plan' | 'end' | null;
export type Said = { who: 'you' | 'coach'; text: string };
/** One change that can be taken back, and the place on the screen where it happened. */
export type Undo = { text: string; where: 'log' | 'exercise' | 'weight'; before: State };
export type State = {
  phase: Phase; items: Item[]; at: number; draft: { reps: number; kg: number | null }; panel: Panel; paused: boolean; seconds: number; rest: number; undo: Undo | null; said: Said[]; notes: Partial<Record<MoveId, string>>;
};
export type Action =
  | { type: 'begin' } | { type: 'reps'; to: number } | { type: 'kg'; to: number } | { type: 'log' } | { type: 'more-rest' } | { type: 'ready' } | { type: 'feel'; feel: Feel }
  | { type: 'panel'; to: Panel } | { type: 'pause' } | { type: 'resume' } | { type: 'swap'; to: MoveId } | { type: 'later' } | { type: 'undo' } | { type: 'ask'; text: string } | { type: 'note'; text: string } | { type: 'finish' } | { type: 'save' } | { type: 'again' } | { type: 'tick' };

export const WORKOUT = { name: 'Steady strength', minutes: 35, rest: 75 } as const;
const item = (id: MoveId, sets: number, reps: number): Item => ({ move: id, sets, reps, done: [] });
const fresh = (): Item[] => [item('reverse-lunge', 3, 8), item('push-up', 3, 8), item('lateral-raise', 2, 10), item('calf-raise', 2, 12)];
export const start = (): State => ({ phase: 'start', items: fresh(), at: 0, draft: { reps: 8, kg: 6 }, panel: null, paused: false, seconds: 0, rest: 0, undo: null, said: [], notes: { 'reverse-lunge': 'A shorter step felt better on the left.' } });

export const current = (s: State): Item => s.items[Math.min(s.at, s.items.length - 1)];
export const setNumber = (s: State): number => Math.min(current(s).done.length + 1, current(s).sets);
export const lastLog = (i: Item): Log | undefined => i.done[i.done.length - 1];
export const setsDone = (s: State): number => s.items.reduce((n, i) => n + i.done.length, 0);
export const setsAll = (s: State): number => s.items.reduce((n, i) => n + i.sets, 0);
export const isOver = (i: Item): boolean => i.done.length >= i.sets;
export const kilos = (kg: number): string => `${kg} kg`;
export const weight = (kg: number | null, each: boolean): string => (kg === null ? 'bodyweight' : `${kilos(kg)}${each ? ' in each hand' : ''}`);
/** The same, short enough for one line. */
export const brief = (l: Log, each: boolean): string => `${l.reps} ${l.reps === 1 ? 'rep' : 'reps'}, ${l.kg === null ? 'bodyweight' : `${kilos(l.kg)}${each ? ' each' : ''}`}`;
export const logged = (l: Log, each: boolean): string => `${l.reps} ${l.reps === 1 ? 'rep' : 'reps'}, ${weight(l.kg, each)}`;
export const planned = (i: Item): string => { const m = moveOf(i.move); return `${i.sets} sets of ${i.reps}, ${weight(m.kg, m.each)}`; };
export const clock = (n: number): string => `${Math.floor(n / 60)}:${String(Math.max(0, n) % 60).padStart(2, '0')}`;
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const word = (n: number): string => WORDS[n] ?? String(n);
export const capital = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
export const setsLeft = (s: State): string => { const n = setsAll(s) - setsDone(s); return n === 1 ? 'One set left' : `${capital(word(n))} sets left`; };

const draftFor = (i: Item): State['draft'] => ({ reps: i.reps, kg: i.done.length ? lastLog(i)!.kg : moveOf(i.move).kg });
/** Where to go on: the next exercise with sets left, looking forward first. */
const following = (items: Item[], from: number): number => { for (let k = 0; k < items.length; k += 1) { const n = (from + k) % items.length; if (!isOver(items[n])) return n; } return -1; };
const keep = (s: State, text: string, where: Undo['where']): Undo => ({ text, where, before: { ...s, undo: null } });

export function reducer(s: State, a: Action): State {
  const i = current(s), m = moveOf(i.move);
  switch (a.type) {
    case 'begin': return s.phase === 'start' ? { ...s, phase: 'set' } : s;
    case 'reps': return { ...s, draft: { ...s.draft, reps: Math.min(40, Math.max(0, a.to)) } };
    case 'kg': return s.draft.kg === null ? s : { ...s, draft: { ...s.draft, kg: Math.min(200, Math.max(0, a.to)) } };
    case 'log': {
      if (s.phase !== 'set') return s;
      const log: Log = { ...s.draft }, items = s.items.map((x, n) => (n === s.at ? { ...x, done: [...x.done, log] } : x)), next = following(items, s.at);
      const undo = keep(s, `Set ${i.done.length + 1} saved: ${brief(log, m.each)}.`, 'log');
      return next < 0 ? { ...s, items, phase: 'done', undo, panel: null } : { ...s, items, at: next, phase: 'rest', rest: WORKOUT.rest, draft: draftFor(items[next]), undo, panel: null };
    }
    case 'feel': {
      if (s.phase !== 'rest') return s;
      const n = s.items.findIndex((x) => x === lastWorked(s)), x = s.items[n]; if (!x) return s;
      const old = lastLog(x)!, items = s.items.map((y, k) => (k === n ? { ...y, done: [...y.done.slice(0, -1), { ...old, feel: a.feel }] } : y)), stay = n === s.at && old.kg !== null, mv = moveOf(x.move);
      const to = stay ? Math.max(0, old.kg! + (a.feel === 'easy' ? mv.step : a.feel === 'hard' ? -mv.step : 0)) : s.draft.kg;
      return { ...s, items, draft: { ...s.draft, kg: to }, undo: stay && a.feel !== 'right' ? keep(s, `Next set: ${kilos(to!)}, ${to! > old.kg! ? 'up' : 'down'} from ${kilos(old.kg!)}.`, 'weight') : s.undo };
    }
    case 'more-rest': return { ...s, rest: s.rest + 30 };
    case 'ready': return s.phase === 'rest' ? { ...s, phase: 'set', undo: null, rest: 0 } : s;
    case 'panel': return { ...s, panel: a.to };
    case 'pause': return { ...s, paused: true, panel: null };
    case 'resume': return { ...s, paused: false };
    case 'swap': {
      const to = moveOf(a.to), left = i.sets - i.done.length, next: Item = { move: a.to, sets: left, reps: i.reps, done: [] };
      const items = i.done.length ? [...s.items.slice(0, s.at), { ...i, sets: i.done.length }, next, ...s.items.slice(s.at + 1)] : s.items.map((x, n) => (n === s.at ? next : x)), at = i.done.length ? s.at + 1 : s.at;
      return { ...s, items, at, draft: draftFor(next), panel: null, undo: keep({ ...s, panel: null }, `${to.name} replaces ${m.name.toLowerCase()}.`, 'exercise') };
    }
    case 'later': {
      const items = [...s.items.slice(0, s.at), ...s.items.slice(s.at + 1), i], at = following(items, s.at); if (items[at] === i) return s;
      return { ...s, items, at, draft: draftFor(items[at]), panel: null, undo: keep({ ...s, panel: null }, `${m.name} moves to the end.`, 'exercise') };
    }
    case 'undo': return s.undo ? { ...s.undo.before, seconds: s.seconds } : s;
    case 'ask': return { ...s, said: [...s.said, { who: 'you', text: a.text }, { who: 'coach', text: answer(a.text, s) }] };
    case 'note': return { ...s, notes: { ...s.notes, [i.move]: a.text } };
    case 'finish': return { ...s, phase: 'done', paused: false, panel: null, undo: keep({ ...s, panel: null, paused: false }, 'The workout ends here.', 'log') };
    case 'save': return { ...s, phase: 'saved', undo: null };
    case 'again': return start();
    case 'tick': return s.paused || (s.phase !== 'set' && s.phase !== 'rest') ? s : { ...s, seconds: s.seconds + 1, rest: s.phase === 'rest' ? Math.max(0, s.rest - 1) : 0 };
    default: return s;
  }
}
/** The exercise the latest set belongs to. It differs from the current one while resting before a new exercise. */
export function lastWorked(s: State): Item | undefined {
  if (!setsDone(s)) return undefined;
  const i = current(s); if (i.done.length) return i;
  const before = s.undo?.where === 'log' ? s.undo.before : null;
  return (before && s.items.find((x) => x.move === current(before).move && x.done.length)) ?? [...s.items].reverse().find((x) => x.done.length);
}

export const QUESTIONS = ['Something feels uncomfortable', 'How heavy should this be?', 'Show me another exercise'] as const;
/** Sample answers, written ahead. They offer a next step and never diagnose. */
export function answer(text: string, s: State): string {
  const t = text.toLowerCase(), m = moveOf(current(s).move);
  if (/pain|hurt|uncomfort|sore|knee|back|shoulder|dizzy/.test(t)) return 'Please stop this set. You can try a smaller movement or a lighter weight, choose another exercise, or end here. What you have done is saved. If it is sharp or does not pass, please speak to a professional.';
  if (/heavy|weight|light|kg/.test(t)) return m.kg === null ? 'This one uses bodyweight. Stop while you could still do about two more good repetitions.' : `You have ${weight(s.draft.kg, m.each)} ready. A good weight leaves about two more repetitions in you at the end.`;
  if (/another|swap|different|instead|change/.test(t)) return `Of course. Choose “Use another exercise” below, and your sets stay as they are.`;
  if (/rest|tired|break|breath/.test(t)) return 'Take as long as you like. The next set only begins when you say so.';
  return `Here is the main thing for this exercise: ${m.cues[1].charAt(0).toLowerCase()}${m.cues[1].slice(1)} You can also ask about the weight or another exercise.`;
}
/** Reads a set out of ordinary words, such as "9 reps with 7 kg". */
export function readSet(text: string): { reps: number; kg: number | null } | null {
  const kg = /(\d+(?:[.,]\d+)?)\s*(?:kg|kilos?)/i.exec(text), rest = kg ? text.replace(kg[0], ' ') : text;
  const named = /(\d+)/.exec(rest)?.[1] ?? (() => { const n = WORDS.findIndex((w, k) => k > 0 && new RegExp(`\\b${w}\\b`, 'i').test(rest)); return n > 0 ? String(n) : undefined; })();
  return named === undefined || Number(named) > 40 ? null : { reps: Number(named), kg: kg ? Number(kg[1].replace(',', '.')) : null };
}

/** The main states an address can open: `&state=rest`. */
export function launch(name: string | null | undefined): State {
  const s = start(), go = (...list: Action[]) => list.reduce(reducer, s), begin: Action = { type: 'begin' }, log: Action = { type: 'log' }, ready: Action = { type: 'ready' };
  switch (name) {
    case 'set': return go(begin);
    case 'rest': return { ...go(begin, log), rest: 52, seconds: 96 };
    case 'next': return { ...go(begin, log, ready, log, ready, log), rest: 60, seconds: 420 };
    case 'swap': case 'coach': case 'plan': return go(begin, { type: 'panel', to: name });
    case 'swapped': return go(begin, { type: 'swap', to: 'back-squat' });
    case 'pause': return { ...go(begin, log, ready, { type: 'pause' }), seconds: 251 };
    case 'done': return { ...Array.from({ length: 10 }).reduce<State>((x) => reducer(reducer(x, log), ready), go(begin)), seconds: 2040 };
    default: return s;
  }
}
