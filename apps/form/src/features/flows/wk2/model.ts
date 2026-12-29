// The workout behind the two-sided panel: what is planned, what has been logged, and which side each exercise was left on.
export type Side = 'move' | 'cues';
export type Entry = { reps: number; /** Pounds. 0 means bodyweight. */ weight: number };
export type Cue = { say: string; how: string };
export type Exercise = {
  id: string; name: string; sets: number; plan: Entry; last: string; cues: readonly Cue[];
  view: readonly [yaw: number, pitch: number, zoom: number]; /** The far end of the movement, as a share of one rep. */ far: number;
};

export const WORKOUT = { name: 'Tuesday strength', minutes: 30 } as const;
export const REST_MS = 90_000;
export const EXERCISES: readonly Exercise[] = [
  { id: 'back-squat', name: 'Back squat', sets: 3, plan: { reps: 8, weight: 95 }, last: '8, 8, 7 at 95 lb', view: [0.72, 0.12, 1.04], far: 0.56, cues: [
    { say: 'Sit down between your feet', how: 'Hips and knees bend together, as if you were reaching for a low chair.' },
    { say: 'Knees point where your toes point', how: 'If they drift in on the way up, press them gently out.' },
    { say: 'Keep your whole foot down', how: 'Feel the heel, the big toe and the little toe, all the way up.' }] },
  { id: 'push-up', name: 'Push-up', sets: 3, plan: { reps: 10, weight: 0 }, last: '10, 9, 8', view: [0.95, 0.2, 1.06], far: 0.56, cues: [
    { say: 'One long line, head to heels', how: 'When your hips start to sag, end the set there.' },
    { say: 'Elbows angle back', how: 'About halfway between your ribs and straight out.' },
    { say: 'Push the floor away', how: 'Finish with straight arms and your shoulder blades spread.' }] },
  { id: 'bent-over-row', name: 'Bent-over row', sets: 3, plan: { reps: 10, weight: 65 }, last: '10, 10, 10 at 60 lb', view: [2.15, 0.16, 1.02], far: 0.48, cues: [
    { say: 'Pull the bar to your belly', how: 'Elbows stay close to your ribs.' },
    { say: 'Keep your back at one angle', how: 'Only your arms move. If you have to stand up to lift it, go lighter.' },
    { say: 'Lower it slowly', how: 'Let your arms get long before the next one.' }] },
];
export const exerciseAt = (i: number): Exercise => EXERCISES[Math.min(Math.max(i, 0), EXERCISES.length - 1)];

export type State = {
  screen: 'list' | 'set' | 'done'; started: boolean; at: number;
  /** One place per set of each exercise; null is still to do. */ sets: readonly (readonly (Entry | null)[])[];
  draft: Entry; /** A logged set that is being changed. */ editing: number | null;
  /** The last change to a set, and what to go back to. */ undo: { set: number; before: State } | null;
  restUntil: number | null;
  /** The side each exercise was last left on. It outlives the workout. */ side: Readonly<Record<string, Side>>;
  /** Exercises that open on a side chosen in an earlier workout. */ kept: readonly string[];
};
const blank = () => EXERCISES.map((e) => Array<Entry | null>(e.sets).fill(null));
export const launch = (side: State['side'] = { 'push-up': 'cues' }): State =>
  ({ screen: 'list', started: false, at: 0, sets: blank(), draft: EXERCISES[0].plan, editing: null, undo: null, restUntil: null, side, kept: Object.keys(side) });

export const setNow = (st: State): number => st.sets[st.at].indexOf(null);
export const doneIn = (st: State, i: number): number => st.sets[i].filter(Boolean).length;
export const doneAll = (st: State): number => EXERCISES.reduce((n, _, i) => n + doneIn(st, i), 0);
export const setsAll = (st: State): number => st.sets.reduce((n, list) => n + list.length, 0);
/** The next exercise with a set left, looking onward first, or -1. */
export function nextUp(st: State): number {
  const n = EXERCISES.length;
  for (let k = 1; k < n; k += 1) { const i = (st.at + k) % n; if (st.sets[i].includes(null)) return i; }
  return -1;
}
export const sideOf = (st: State): Side => st.side[exerciseAt(st.at).id] ?? 'move';
export const short = (e: Entry): string => (e.weight ? `${e.reps} × ${e.weight}` : `${e.reps} reps`);
export const load = (e: Entry): string => (e.weight ? `${e.weight} lb` : 'bodyweight');
/** "8, 8, 7 at 95 lb", or each set with its own weight when they differ. */
export function told(list: readonly (Entry | null)[]): string {
  const done = list.filter((e): e is Entry => !!e);
  if (!done.length) return 'Not done';
  if (done.some((e) => e.weight !== done[0].weight)) return done.map((e) => `${e.reps} at ${load(e)}`).join(', ');
  const reps = done.map((e) => e.reps).join(', ');
  return done[0].weight ? `${reps} at ${load(done[0])}` : `${reps}, bodyweight`;
}

/** What the controls offer for the set that comes next: the weight used last, the planned reps. */
function draftFor(st: State, at: number): Entry {
  const done = st.sets[at].filter((e): e is Entry => !!e), plan = exerciseAt(at).plan;
  return done.length ? { reps: plan.reps, weight: done[done.length - 1].weight } : plan;
}
/** What an Undo goes back to: the sets as they were, and nothing being changed. */
const settled = (st: State): State => ({ ...st, undo: null, editing: null, draft: st.editing === null ? st.draft : draftFor(st, st.at) });
const write = (st: State, set: number, entry: Entry | null) => st.sets.map((list, i) => (i === st.at ? list.map((e, j) => (j === set ? entry : e)) : list));
const limit = (e: Entry): Entry => ({ reps: Math.min(99, Math.max(1, Math.round(e.reps))), weight: Math.min(995, Math.max(0, Math.round(e.weight))) });

export type Action = { type: 'start' } | { type: 'open'; at: number } | { type: 'list' } | { type: 'turn'; side: Side }
  | { type: 'step'; field: keyof Entry; by: number } | { type: 'put'; field: keyof Entry; value: number }
  | { type: 'log'; now: number } | { type: 'edit'; set: number } | { type: 'leave-edit' } | { type: 'clear' } | { type: 'undo' } | { type: 'add' }
  | { type: 'more-rest'; now: number } | { type: 'skip-rest' } | { type: 'next' } | { type: 'finish' } | { type: 'reopen' } | { type: 'close' };

export function reducer(st: State, a: Action): State {
  switch (a.type) {
    case 'start': return { ...st, screen: 'set', started: true };
    case 'open': return a.at === st.at ? { ...st, screen: 'set', started: true } : { ...st, screen: 'set', started: true, at: a.at, draft: draftFor(st, a.at), editing: null, undo: null };
    case 'list': return st.editing === null ? { ...st, screen: 'list' } : { ...st, screen: 'list', editing: null, draft: draftFor(st, st.at) };
    case 'turn': { const { id } = exerciseAt(st.at); return { ...st, side: { ...st.side, [id]: a.side }, kept: st.kept.filter((k) => k !== id) }; }
    case 'step': return { ...st, draft: limit({ ...st.draft, [a.field]: st.draft[a.field] + a.by }) };
    case 'put': return { ...st, draft: limit({ ...st.draft, [a.field]: a.value }) };
    case 'log': {
      const set = st.editing ?? setNow(st);
      if (set < 0) return st;
      const next: State = { ...st, sets: write(st, set, st.draft), editing: null, undo: { set, before: settled(st) }, restUntil: st.editing === null ? a.now + REST_MS : st.restUntil };
      return { ...next, draft: draftFor(next, next.at) };
    }
    case 'edit': { const entry = st.sets[st.at][a.set]; return entry ? { ...st, editing: a.set, draft: entry, undo: null } : st; }
    case 'leave-edit': return { ...st, editing: null, draft: draftFor(st, st.at) };
    case 'clear': return st.editing === null ? st : { ...st, sets: write(st, st.editing, null), editing: null, undo: { set: st.editing, before: settled(st) } };
    // The side you chose since then stays as you chose it.
    case 'undo': return st.undo ? { ...st.undo.before, side: st.side, kept: st.kept } : st;
    case 'add': return { ...st, sets: st.sets.map((list, i) => (i === st.at ? [...list, null] : list)), undo: { set: st.sets[st.at].length, before: settled(st) } };
    case 'more-rest': return { ...st, restUntil: Math.max(a.now, st.restUntil ?? a.now) + 30_000 };
    case 'skip-rest': return { ...st, restUntil: null };
    case 'next': { const to = nextUp(st); return to < 0 ? { ...st, screen: 'done', restUntil: null, undo: null } : { ...st, at: to, draft: draftFor(st, to), editing: null, undo: null }; }
    case 'finish': return { ...st, screen: 'done', restUntil: null, editing: null, undo: null };
    case 'reopen': return { ...st, screen: 'list' };
    case 'close': return launch(st.side);
  }
}

/** Opens one state directly, for a link. */
export function stateNamed(name: string | null, now: number): State {
  const run = (...list: Action[]) => list.reduce(reducer, launch());
  const start: Action = { type: 'start' }, log: Action = { type: 'log', now }, next: Action = { type: 'next' }, rested: Action = { type: 'skip-rest' };
  switch (name) {
    case 'set': return run(start);
    case 'cues': return run(start, { type: 'turn', side: 'cues' });
    case 'rest': return run(start, log);
    case 'rest-cues': return run(start, { type: 'turn', side: 'cues' }, log);
    case 'change': return run(start, log, log, rested, { type: 'edit', set: 0 });
    case 'last-set': return run(start, log, log, log);
    case 'remembered': return run(start, log, log, log, next, rested);
    case 'bodyweight': return run(start, log, log, log, next, rested, { type: 'turn', side: 'move' });
    case 'list': return run(start, log, { type: 'list' });
    case 'done': return run(start, log, log, log, next, log, log, log, next, log, log, log, next);
    default: return launch();
  }
}
/** The name of what is on screen, for the page that frames this one. */
export function screenName(st: State, resting: boolean): string {
  if (st.screen === 'done') return 'done';
  if (st.screen === 'list') return st.started ? 'list' : 'start';
  const cues = sideOf(st) === 'cues';
  if (st.editing !== null) return 'change';
  if (setNow(st) < 0) return 'last-set';
  if (resting) return cues ? 'rest-cues' : 'rest';
  if (cues && st.kept.includes(exerciseAt(st.at).id)) return 'remembered';
  return cues ? 'cues' : exerciseAt(st.at).plan.weight ? 'set' : 'bodyweight';
}
