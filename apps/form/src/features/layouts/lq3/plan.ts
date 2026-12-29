// The one plan, sample log and set of rules behind all ten versions. No drawing and no clock of its own.
export type MoveId = 'back-squat' | 'bent-over-row' | 'push-up' | 'reverse-lunge' | 'overhead-press';
export type Part = 'feet' | 'knees' | 'hips' | 'back' | 'chest' | 'elbows' | 'shoulders' | 'head';
export type Cue = Readonly<{ /** Short enough to remember with a weight in your hands. */ say: string; /** One line more, for whoever wants it. */ more: string; part: Part }>;
export type Logged = Readonly<{ reps: number; /** Pounds. 0 is bodyweight. */ weight: number }>;
export type Move = Readonly<{
  id: MoveId; name: string; works: string; part: Part; reps: number; weight: number; eachSide?: boolean; hold: 'bar' | 'hands' | 'none'; cues: readonly [Cue, Cue, Cue]; last: string;
}>;
export type Ex = Move & Readonly<{ sets: number; /** Left out today, before the start. */ out?: boolean; logged: readonly Logged[]; draft: Logged }>;
export type PlanId = 'full' | 'short' | 'upper';
export type Phase = 'ready' | 'on' | 'half' | 'moved' | 'done' | 'saved';
type Undo = Readonly<{ words: string; about: 'plan' | 'set'; was: State }>;
export type State = Readonly<{
  phase: Phase; plan: PlanId; exs: readonly Ex[]; /** The other choices for today are open. */ choosing: boolean;
  restEnds: number | null; leftAt: number | null; undo: Undo | null;
}>;
export type Action =
  | { type: 'start' } | { type: 'choose'; open: boolean } | { type: 'pick'; pick: PlanId | 'tomorrow' } | { type: 'fit'; sets: number } | { type: 'skip'; id: MoveId }
  | { type: 'step'; field: 'reps' | 'weight'; by: 1 | -1 } | { type: 'log'; now: number; reps?: number } | { type: 'rest-over' } | { type: 'later' }
  | { type: 'leave'; now: number } | { type: 'carry-on' } | { type: 'again' } | { type: 'save' } | { type: 'today' } | { type: 'undo' };
export type Act = (a: Action) => void;

export const REST_SECONDS = 90, MINUTES_PER_SET = 3.5, LB_STEP = 5, BAR = 45;

const cue = (say: string, part: Part, more: string): Cue => ({ say, part, more });
export const MOVES: Readonly<Record<MoveId, Move>> = {
  'back-squat': { id: 'back-squat', name: 'Back squat', works: 'Legs', part: 'knees', reps: 8, weight: 95, hold: 'bar', last: '8, 8, 7 at 95 lb', cues: [
    cue('Sit down between your feet', 'hips', 'Knees go the way your toes point.'), cue('Push the floor away', 'feet', 'Your whole foot stays flat.'), cue('Keep the bar over mid-foot', 'shoulders', 'It travels straight down and straight up.')] },
  'bent-over-row': { id: 'bent-over-row', name: 'Bent-over row', works: 'Back', part: 'back', reps: 10, weight: 65, hold: 'bar', last: '10, 10, 9 at 65 lb', cues: [
    cue('Pull toward your belly', 'elbows', 'Elbows stay close to your ribs.'), cue('Keep your back at one angle', 'back', 'Only your arms move.'), cue('Lead with your elbows', 'elbows', 'Your hands just hold on.')] },
  'push-up': { id: 'push-up', name: 'Push-up', works: 'Chest and arms', part: 'chest', reps: 8, weight: 0, hold: 'none', last: '8, 7', cues: [
    cue('Keep one long line', 'hips', 'Head, hips and heels move together.'), cue('Angle your elbows back', 'elbows', 'About halfway between your ribs and straight out.'), cue('Lower as slowly as you rise', 'chest', 'Stop just above the floor.')] },
  'reverse-lunge': { id: 'reverse-lunge', name: 'Reverse lunge', works: 'Legs and hips', part: 'hips', reps: 8, weight: 15, eachSide: true, hold: 'hands', last: '8, 8 with 15 lb each hand', cues: [
    cue('Drop straight down', 'hips', 'Between both feet, not forward.'), cue('Keep your front foot flat', 'feet', 'Push through the whole foot to stand.'), cue('Front knee follows your toes', 'knees', 'Slow down if it drifts in.')] },
  'overhead-press': { id: 'overhead-press', name: 'Overhead press', works: 'Shoulders', part: 'shoulders', reps: 8, weight: 55, hold: 'bar', last: '8, 8, 8 at 50 lb', cues: [
    cue('Keep your ribs down', 'chest', 'Your legs stay still.'), cue('Move your head back, then through', 'head', 'The bar goes up in a straight line.'), cue('Finish over your shoulders', 'elbows', 'Arms straight, bar above mid-foot.')] },
};

/** What each number of sets keeps, longest first. The first exercises always stay. */
const FULL: Readonly<Record<number, readonly number[]>> = { 10: [3, 3, 2, 2], 9: [3, 3, 2, 1], 8: [3, 2, 2, 1], 7: [2, 2, 2, 1], 6: [2, 2, 1, 1], 5: [2, 2, 1, 0], 4: [2, 2, 0, 0] };
export const LEAST_SETS = 4, MOST_SETS = 10;
const ex = (id: MoveId, sets: number): Ex => ({ ...MOVES[id], sets, logged: [], draft: { reps: MOVES[id].reps, weight: MOVES[id].weight } });
const full = (sets: number): Ex[] => (['back-squat', 'bent-over-row', 'push-up', 'reverse-lunge'] as const).map((id, i) => ex(id, FULL[sets][i])).filter((x) => x.sets > 0);
export const exsOf = (plan: PlanId): Ex[] => (plan === 'upper' ? [ex('overhead-press', 3), ex('bent-over-row', 3), ex('push-up', 2)] : full(plan === 'short' ? 5 : 10));
export const NAME: Readonly<Record<PlanId, string>> = { full: 'Full-body strength', short: 'Full-body strength', upper: 'Upper-body strength' };
export const START: State = { phase: 'ready', plan: 'full', exs: exsOf('full'), choosing: false, restEnds: null, leftAt: null, undo: null };

/* ---- reading the state ---- */
export const leftIn = (x: Ex): number => (x.out ? 0 : Math.max(0, x.sets - x.logged.length));
export const setsOf = (exs: readonly Ex[]): number => exs.reduce((n, x) => n + leftIn(x), 0);
export const setsLeft = (s: State): number => setsOf(s.exs);
export const setsDone = (s: State): number => s.exs.reduce((n, x) => n + x.logged.length, 0);
export const atOf = (s: State): number => { const i = s.exs.findIndex((x) => leftIn(x) > 0); return i < 0 ? s.exs.length - 1 : i; };
export const nowOf = (s: State): Ex => s.exs[atOf(s)];
export const setNow = (x: Ex): number => Math.min(x.logged.length, x.sets - 1);
/** Each set brings its own cue, so the next cue arrives with the next set. */
export const cueOf = (x: Ex, set = setNow(x)): Cue => x.cues[set % 3];
/** What follows the set on screen: another set, another exercise, or nothing. */
export function nextOf(s: State): { ex: Ex; set: number; fresh: boolean } | null {
  const i = atOf(s), x = s.exs[i], set = x.logged.length + 1;
  if (set < x.sets) return { ex: x, set, fresh: false };
  const next = s.exs.slice(i + 1).find((e) => leftIn(e) > 0);
  return next ? { ex: next, set: next.logged.length, fresh: true } : null;
}
export const minutes = (sets: number): number => Math.max(5, Math.round(sets * MINUTES_PER_SET / 5) * 5);
export const restLeft = (s: State, now: number): number => (s.restEnds ? Math.max(0, Math.ceil((s.restEnds - now) / 1000)) : 0);

/* ---- words ---- */
export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const weightWords = (x: Move, weight = x.weight): string => (weight > 0 ? `${weight} lb${x.hold === 'hands' ? ' each hand' : ''}` : 'bodyweight');
export const repWords = (x: Move, reps = x.reps): string => `${reps}${x.eachSide ? ' each side' : ''}`;
export const planWords = (x: Ex): string => `${plural(x.sets, 'set')} of ${repWords(x)}, ${weightWords(x)}`;
export const doneWords = (x: Move, l: Logged): string => (l.weight > 0 ? `${l.reps} at ${l.weight} lb` : `${plural(l.reps, 'rep')}`);
export const totalWords = (s: State): string => `${plural(s.exs.filter((x) => !x.out).length, 'exercise')}, about ${minutes(setsLeft(s))} minutes`;
export const listWords = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
/** What to put on the bar or pick up, worked out from the weight. */
export function loadWords(x: Move, weight = x.weight): string {
  if (x.hold === 'none' || weight <= 0) return 'No weight needed';
  if (x.hold === 'hands') return `One ${weight} lb dumbbell in each hand`;
  if (weight < BAR) return 'A lighter bar';
  let side = (weight - BAR) / 2; const plates: number[] = [];
  for (const p of [45, 35, 25, 10, 5, 2.5]) while (side >= p) { plates.push(p); side -= p; }
  return plates.length ? `${listWords(plates.map(String))} lb on each side of the bar` : 'Just the bar';
}
export const agoWords = (from: number | null, now: number): string => { const m = from ? Math.round((now - from) / 60_000) : 0; return m < 2 ? 'just now' : `${m} minutes ago`; };
export const tomorrow = (now: number): string => new Date(now + 86_400_000).toLocaleDateString('en-US', { weekday: 'long' });
export const timeWords = (at: number): string => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ [AP]M$/i, '');

export type Choice = Readonly<{ pick: PlanId | 'tomorrow'; say: string; more: string }>;
/** Three ways out of today's plan, all of which can be undone. */
export const choicesOf = (s: State): readonly Choice[] => {
  const back: Choice = { pick: 'full', say: 'The full one', more: '10 sets, about 35 minutes' };
  return [
    s.plan === 'short' ? back : { pick: 'short', say: 'Make it shorter', more: '5 sets, about 20 minutes' },
    s.plan === 'upper' ? back : { pick: 'upper', say: 'Upper body instead', more: '8 sets, about 30 minutes' },
    { pick: 'tomorrow', say: 'Do it tomorrow', more: 'It keeps its place in your plan' },
  ];
};

/* ---- rules ---- */
const swapAt = (s: State, patch: Partial<Ex>): readonly Ex[] => { const i = atOf(s); return s.exs.map((x, j) => (j === i ? { ...x, ...patch } : x)); };
const remember = (s: State, words: string, about: Undo['about']): Undo => ({ words, about, was: { ...s, undo: null, choosing: false } });

export function reduce(s: State, a: Action): State {
  const x = nowOf(s);
  switch (a.type) {
    case 'start': return s.phase === 'ready' ? { ...s, phase: 'on', exs: s.exs.filter((e) => !e.out), choosing: false, undo: null } : s;
    case 'choose': return { ...s, choosing: a.open };
    case 'pick':
      if (a.pick === 'tomorrow') return { ...s, phase: 'moved', choosing: false, undo: remember(s, 'Moved to tomorrow', 'plan') };
      return { ...s, plan: a.pick, exs: exsOf(a.pick), choosing: false, undo: remember(s, a.pick === 'short' ? 'Made shorter' : a.pick === 'upper' ? 'Changed to upper body' : 'Back to the full one', 'plan') };
    case 'fit': {
      const sets = Math.min(MOST_SETS, Math.max(LEAST_SETS, a.sets));
      return s.phase === 'ready' && sets !== setsLeft(s) ? { ...s, plan: 'full', exs: full(sets), undo: { ...remember(s, sets < setsLeft(s) ? 'Made shorter' : 'Made longer', 'plan') } } : s;
    }
    case 'skip': {
      const e = s.exs.find((o) => o.id === a.id), others = s.exs.filter((o) => !o.out && o.id !== a.id).length;
      if (!e || s.phase !== 'ready' || (!e.out && !others)) return s;
      return { ...s, exs: s.exs.map((o) => (o === e ? { ...o, out: !o.out } : o)), undo: { ...remember(s, e.out ? `${e.name} is back` : `${e.name} left out`, 'plan'), was: { ...s, undo: null } } };
    }
    case 'step': {
      const d = x.draft;
      return { ...s, exs: swapAt(s, { draft: a.field === 'reps' ? { ...d, reps: Math.min(40, Math.max(1, d.reps + a.by)) } : { ...d, weight: Math.min(600, Math.max(0, d.weight + a.by * LB_STEP)) } }) };
    }
    case 'log': {
      if (s.phase !== 'on' || !leftIn(x)) return s;
      const set: Logged = { reps: a.reps ?? x.draft.reps, weight: x.draft.weight };
      const after: State = { ...s, exs: swapAt(s, { logged: [...x.logged, set], draft: { reps: x.reps, weight: x.draft.weight } }), undo: remember(s, `Set ${x.logged.length + 1}: ${doneWords(x, set)}`, 'set') };
      return setsLeft(after) ? { ...after, restEnds: a.now + REST_SECONDS * 1000 } : { ...after, phase: 'done', restEnds: null };
    }
    case 'rest-over': return { ...s, restEnds: null };
    case 'later': return s.exs.filter((e) => leftIn(e) > 0).length > 1 ? { ...s, exs: [...s.exs.filter((e) => e !== x), x], undo: remember(s, `${x.name} moved to the end`, 'set') } : s;
    case 'leave': return s.phase === 'on' ? { ...s, phase: setsDone(s) ? 'half' : 'ready', restEnds: null, leftAt: a.now, undo: null } : s;
    case 'carry-on': return { ...s, phase: 'on', leftAt: null, undo: null, choosing: false };
    case 'again': return { ...s, phase: 'ready', exs: s.exs.map((e) => ({ ...e, logged: [], draft: { reps: e.reps, weight: e.weight } })), choosing: false, restEnds: null, undo: remember(s, 'Cleared, ready to start again', 'plan') };
    case 'save': return { ...s, phase: 'saved', choosing: false, restEnds: null, undo: remember(s, 'Workout saved', 'plan') };
    case 'today': return { ...s, phase: 'ready', undo: null };
    case 'undo': return s.undo ? s.undo.was : s;
  }
}

export const SCENES = ['ready', 'change', 'shorter', 'moved', 'first', 'logged', 'next', 'back', 'done', 'saved'] as const;
/** Opens part way through by doing what a person would do, so no scene shows something tapping cannot reach. */
export function sceneOf(name: string | null | undefined, now: number): State {
  const run = (from: State, ...list: Action[]) => list.reduce(reduce, from), log: Action = { type: 'log', now }, on = run(START, { type: 'start' });
  switch (name) {
    case 'change': return run(START, { type: 'choose', open: true });
    case 'shorter': return run(START, { type: 'pick', pick: 'short' });
    case 'moved': return run(START, { type: 'pick', pick: 'tomorrow' });
    case 'first': return on;
    case 'logged': return run(on, log);
    case 'next': return run(on, log, log, log);
    case 'back': return run(on, log, log, log, log, { type: 'leave', now: now - 40 * 60_000 });
    case 'done': return run(on, ...Array.from({ length: 10 }, () => log));
    case 'saved': return run(on, ...Array.from({ length: 10 }, () => log), { type: 'save' });
    default: return START;
  }
}
