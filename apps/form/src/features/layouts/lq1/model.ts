// The one workout, its cues and its rules, shared by all ten versions. No React in here, so the logic can be tested alone.
export type MoveId = 'back-squat' | 'bench-press' | 'bent-over-row' | 'reverse-lunge' | 'push-up';
/** The part of the body a cue is about. */
export type Spot = 'bar' | 'feet' | 'knees' | 'hips' | 'back' | 'elbows' | 'shoulders';
export type Cue = {
  /** The part of the rep it belongs to. */ when: string; say: string; more: string; /** The same thing in other words. */ other: string;
  /** Where in the rep the body shows it, 0 to 1. */ at: number; spot: Spot;
};
export type Move = {
  id: MoveId; name: string; reps: number; load: number | null; /** What the weight is counted in. */ unit: string; step: number; rest: number;
  /** Minutes: once for getting ready, then for each set. */ ready: number; each: number; last: { load: number | null; reps: readonly number[] };
  /** Lighter sets on the way to the working weight. */ ramp: readonly { load: number; reps: number }[]; cues: readonly [Cue, Cue, Cue];
};

export const MOVES: readonly Move[] = [
  { id: 'back-squat', name: 'Back squat', reps: 6, load: 135, unit: 'lb', step: 5, rest: 120, ready: 5, each: 3, last: { load: 130, reps: [6, 6, 6] },
    ramp: [{ load: 45, reps: 8 }, { load: 95, reps: 5 }, { load: 115, reps: 3 }],
    cues: [
      { when: 'Set up', say: 'Bar over the middle of your foot', more: 'Feet a little wider than your hips. Breathe in and brace.', other: 'Feel the weight over your laces', at: 0, spot: 'bar' },
      { when: 'Down', say: 'Knees follow your toes', more: 'Sit between your feet. Take two seconds.', other: 'Spread the floor with your feet', at: 0.52, spot: 'knees' },
      { when: 'Up', say: 'Whole foot stays flat', more: 'Push the floor away with heel and toe together.', other: 'Leave a full footprint', at: 0.78, spot: 'feet' },
    ] },
  { id: 'bench-press', name: 'Bench press', reps: 8, load: 95, unit: 'lb', step: 5, rest: 90, ready: 0, each: 3, last: { load: 95, reps: [8, 8, 7] },
    ramp: [{ load: 45, reps: 10 }, { load: 75, reps: 5 }],
    cues: [
      { when: 'Set up', say: 'Shoulder blades back and down', more: 'Keep them on the bench for the whole set.', other: 'Tuck them into your back pockets', at: 0, spot: 'shoulders' },
      { when: 'Down', say: 'Elbows halfway out', more: 'Between your sides and straight out. Bar to the lower chest.', other: 'Make an arrow, not a T', at: 0.5, spot: 'elbows' },
      { when: 'Up', say: 'Forearms stay upright', more: 'Press until the bar is over your shoulders.', other: 'Knuckles to the ceiling', at: 0.8, spot: 'bar' },
    ] },
  { id: 'bent-over-row', name: 'Bent-over row', reps: 10, load: 75, unit: 'lb', step: 5, rest: 90, ready: 0, each: 3, last: { load: 70, reps: [10, 10, 10] },
    ramp: [{ load: 45, reps: 8 }],
    cues: [
      { when: 'Set up', say: 'Set your back and hold it', more: 'The angle of your body stays the same from first rep to last.', other: 'Long from head to hips', at: 0, spot: 'back' },
      { when: 'Up', say: 'Pull to your belly', more: 'Lead with your elbows, close to the ribs.', other: 'Elbows to the wall behind you', at: 0.48, spot: 'elbows' },
      { when: 'Down', say: 'Squeeze, then lower slowly', more: 'Let your arms go long before the next pull.', other: 'Set it down, don’t drop it', at: 0.8, spot: 'bar' },
    ] },
  { id: 'reverse-lunge', name: 'Reverse lunge', reps: 8, load: 20, unit: 'lb each hand', step: 5, rest: 90, ready: 0, each: 3, last: { load: 20, reps: [8, 7] },
    ramp: [],
    cues: [
      { when: 'Set up', say: 'Front foot stays flat', more: 'Step back far enough to keep the heel down.', other: 'Weight in the front foot', at: 0.12, spot: 'feet' },
      { when: 'Down', say: 'Drop straight down', more: 'Your hips go down between both feet.', other: 'Like a lift, not a slide', at: 0.55, spot: 'hips' },
      { when: 'Up', say: 'Front knee over the toes', more: 'Push through the front foot to stand.', other: 'Knee points where the toes point', at: 0.7, spot: 'knees' },
    ] },
  { id: 'push-up', name: 'Push-up', reps: 12, load: null, unit: 'bodyweight', step: 0, rest: 60, ready: 0, each: 2, last: { load: null, reps: [12, 10] },
    ramp: [],
    cues: [
      { when: 'Set up', say: 'Head, hips and heels in one line', more: 'Hands under your shoulders. Squeeze your legs.', other: 'One long plank', at: 0, spot: 'hips' },
      { when: 'Down', say: 'Elbows angle back', more: 'About 45 degrees from the ribs.', other: 'Make an arrow, not a T', at: 0.52, spot: 'elbows' },
      { when: 'Up', say: 'Push the floor away', more: 'Shoulder blades glide apart at the top.', other: 'Grow tall between your hands', at: 0.8, spot: 'shoulders' },
    ] },
];
export const moveOf = (id: MoveId): Move => MOVES.find((m) => m.id === id) ?? MOVES[0];

export type PlanId = 'full' | 'short' | 'upper';
export type Slot = { id: MoveId; sets: number };
export const PLANS: Record<PlanId, { name: string; why: string; slots: readonly Slot[] }> = {
  full: { name: 'Full body strength', why: 'Today’s plan', slots: [{ id: 'back-squat', sets: 3 }, { id: 'bench-press', sets: 3 }, { id: 'bent-over-row', sets: 3 }, { id: 'reverse-lunge', sets: 2 }, { id: 'push-up', sets: 2 }] },
  short: { name: 'Three main lifts', why: 'Shorter', slots: [{ id: 'back-squat', sets: 3 }, { id: 'bench-press', sets: 2 }, { id: 'bent-over-row', sets: 2 }] },
  upper: { name: 'Upper body', why: 'Rest the legs', slots: [{ id: 'bench-press', sets: 3 }, { id: 'bent-over-row', sets: 3 }, { id: 'push-up', sets: 3 }] },
};
export const PLAN_IDS: readonly PlanId[] = ['full', 'short', 'upper'];

export type Log = { reps: number; load: number | null };
/** Where on the screen a change happened, so Undo can stand beside it. */
export type Where = 'log' | 'plan' | 'cue' | 'order';
export type Panel = 'change' | 'list' | null;
type Core = {
  stage: 'open' | 'work' | 'later' | 'done'; plan: PlanId; slots: readonly Slot[]; logs: Partial<Record<MoveId, readonly Log[]>>;
  at: MoveId; cue: number; /** The cue is shown in its other words. */ other: boolean; draft: Log; rest: { ends: number; whole: number } | null;
  /** A cue that was just tried, until you say whether it held. */ ask: { move: MoveId; cue: number } | null; /** Lighter sets already done, by exercise. */ warm: Partial<Record<MoveId, number>>;
  /** The cue to open with next time. */ keep: { move: MoveId; cue: number } | null; panel: Panel;
};
export type State = Core & { undo: { say: string; where: Where; before: Core } | null };
export type Action =
  | { type: 'start' | 'leave' | 'close' | 'later' | 'today' | 'restart' | 'undo' | 'rested' | 'words' | 'skip' } | { type: 'panel'; panel: Panel } | { type: 'plan'; plan: PlanId } | { type: 'first'; move: MoveId }
  | { type: 'cue'; cue: number } | { type: 'reps'; reps: number } | { type: 'load'; load: number } | { type: 'log'; now: number } | { type: 'held'; held: boolean } | { type: 'warm'; done: number; now: number } | { type: 'keep'; move: MoveId; cue: number };

const planned = (id: MoveId): Log => { const m = moveOf(id); return { reps: m.reps, load: m.load }; };
export const START: State = {
  stage: 'open', plan: 'full', slots: PLANS.full.slots, logs: {}, at: 'back-squat', cue: 0, other: false, draft: planned('back-squat'), rest: null, ask: null, warm: {}, keep: null, panel: null, undo: null,
};

export const logsOf = (s: Pick<Core, 'logs'>, id: MoveId): readonly Log[] => s.logs[id] ?? [];
export const setsOf = (s: Pick<Core, 'slots'>, id: MoveId): number => s.slots.find((x) => x.id === id)?.sets ?? 0;
export const totalSets = (s: Pick<Core, 'slots'>): number => s.slots.reduce((n, x) => n + x.sets, 0);
export const doneSets = (s: Pick<Core, 'slots' | 'logs'>): number => s.slots.reduce((n, x) => n + Math.min(x.sets, logsOf(s, x.id).length), 0);
export const isDone = (s: Pick<Core, 'slots' | 'logs'>, id: MoveId): boolean => logsOf(s, id).length >= setsOf(s, id);
/** The exercise after this one, or null when nothing else is left. */
export function nextMove(s: Core): MoveId | null {
  const from = s.slots.findIndex((x) => x.id === s.at), left = s.slots.filter((x) => x.id !== s.at && !isDone(s, x.id));
  return (left.find((x) => s.slots.indexOf(x) > from) ?? left[0])?.id ?? null;
}
export const minutesOf = (slots: readonly Slot[]): number => slots.reduce((n, x) => n + moveOf(x.id).ready + x.sets * moveOf(x.id).each, 0);
export const minutesLeft = (s: Pick<Core, 'slots' | 'logs'>): number => s.slots.reduce((n, x) => {
  const did = logsOf(s, x.id).length; return n + (did ? 0 : moveOf(x.id).ready) + Math.max(0, x.sets - did) * moveOf(x.id).each;
}, 0);
/** Pounds moved so far. A lunge holds one weight in each hand. */
export const liftedOf = (s: Pick<Core, 'slots' | 'logs'>): number => s.slots.reduce((n, x) => n + logsOf(s, x.id).reduce((k, l) => k + l.reps * (l.load ?? 0) * (x.id === 'reverse-lunge' ? 2 : 1), 0), 0);
export const restLeft = (s: Pick<Core, 'rest'>, now: number): number => (s.rest ? Math.max(0, Math.ceil((s.rest.ends - now) / 1000)) : 0);
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export const loadText = (load: number | null, unit: string): string => (load === null ? 'bodyweight' : `${load} ${unit}`);
export const setText = (l: Log): string => (l.load === null ? `${l.reps} bodyweight` : `${l.reps} × ${l.load}`);
/** Sets already done, as short as they can be said: 6, 6, 6 × 135. */
export const didText = (logs: readonly Log[]): string => (logs.every((l) => l.load === logs[0].load) ? `${logs.map((l) => l.reps).join(', ')}${logs[0].load === null ? '' : ` × ${logs[0].load}`}` : logs.map(setText).join(', '));
export const planText = (m: Move, sets: number): string => (m.load === null ? `${sets} × ${m.reps} bodyweight` : `${sets} × ${m.reps} · ${m.load} ${m.unit}`);
/** Today against last time, in the fewest words that are still true. */
export function against(l: Log, m: Move): string {
  if (l.load === null || m.last.load === null) return `Last time ${m.last.reps.join(', ')}`;
  const d = l.load - m.last.load; return d === 0 ? 'Same weight as last time' : `${d > 0 ? '+' : '−'}${Math.abs(d)} lb from last time`;
}
/** Plates for each side of a 45 lb bar, heaviest first. */
export function platesFor(load: number): readonly number[] {
  let side = (load - 45) / 2; const out: number[] = [];
  for (const p of [45, 25, 10, 5, 2.5]) while (side >= p) { out.push(p); side -= p; }
  return out;
}
export const platesText = (load: number): string => { const p = platesFor(load); return p.length ? `${p.join(' + ')} each side` : 'Empty bar'; };

const turnTo = (s: Core, id: MoveId): Core => {
  const did = logsOf(s, id); return { ...s, at: id, cue: Math.min(2, did.length), other: false, draft: did.length ? { ...did[did.length - 1] } : planned(id) };
};
const firstOpen = (s: Core): MoveId | null => s.slots.find((x) => !isDone(s, x.id))?.id ?? null;
function core(s: State): Core { const { undo: _, ...rest } = s; return rest; }
/** Undo goes back to the page, never to the open sheet the change was made in. */
const changed = (s: State, next: Core, say: string, where: Where): State => ({ ...next, undo: { say, where, before: { ...core(s), panel: null } } });

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'start': return { ...s, stage: 'work', panel: null, undo: s.undo?.where === 'order' ? s.undo : null };
    case 'leave': return { ...s, stage: 'open', panel: null, rest: null, undo: null, ask: null };
    case 'panel': return { ...s, panel: a.panel };
    case 'plan': {
      if (a.plan === s.plan) return { ...s, panel: null, undo: null };
      const { slots, name } = PLANS[a.plan]; return changed(s, turnTo({ ...core(s), plan: a.plan, slots, panel: null, stage: 'open' }, slots[0].id), `Changed to ${name}`, 'plan');
    }
    case 'first': {
      // Do this one now; the others keep their order behind it.
      const slot = s.slots.find((x) => x.id === a.move); if (a.move === s.at || !slot || isDone(s, a.move)) return s;
      const others = s.slots.filter((x) => x.id !== a.move), open = others.findIndex((x) => !isDone(s, x.id)), to = open < 0 ? others.length : open;
      return changed(s, turnTo({ ...core(s), slots: [...others.slice(0, to), slot, ...others.slice(to)], panel: null, ask: null }, a.move), `${moveOf(a.move).name} moved up`, 'order');
    }
    case 'later': return changed(s, { ...core(s), stage: 'later', panel: null }, 'Moved to tomorrow', 'plan');
    case 'today': return { ...s, stage: 'open', undo: null };
    case 'restart': { const { slots } = PLANS[s.plan]; return changed(s, turnTo({ ...core(START), plan: s.plan, slots }, slots[0].id), 'Starting over', 'plan'); }
    // The next workout opens with the cue that was chosen for it.
    case 'close': return { ...START, keep: s.keep, cue: s.keep?.move === START.at ? s.keep.cue : 0 };
    case 'cue': return { ...s, cue: Math.min(2, Math.max(0, a.cue)), other: false };
    case 'words': return { ...s, other: !s.other };
    case 'reps': return { ...s, draft: { ...s.draft, reps: Math.min(30, Math.max(0, a.reps)) } };
    case 'load': return s.draft.load === null ? s : { ...s, draft: { ...s.draft, load: Math.min(500, Math.max(0, a.load)) } };
    case 'log': {
      if (s.stage !== 'work') return s;
      const m = moveOf(s.at), n = logsOf(s, s.at).length + 1, logged: Core = { ...core(s), logs: { ...s.logs, [s.at]: [...logsOf(s, s.at), { ...s.draft }] }, panel: null };
      const say = `Set ${n} logged: ${setText(s.draft)}`, to = n >= setsOf(s, s.at) ? nextMove(logged) : s.at;
      if (!to) return changed(s, { ...logged, stage: 'done', rest: null, ask: null }, say, 'log');
      return changed(s, { ...turnTo(logged, to), rest: { ends: a.now + m.rest * 1000, whole: m.rest }, ask: { move: s.at, cue: s.cue } }, say, 'log');
    }
    case 'held': {
      // A cue that didn't hold comes again, in other words. One that did makes room for the next.
      const { ask } = s; if (!ask) return s;
      return a.held || ask.move !== s.at ? { ...s, ask: null } : { ...s, ask: null, cue: ask.cue, other: true };
    }
    case 'warm': {
      const all = moveOf(s.at).ramp.length, was = s.warm[s.at] ?? 0, done = Math.min(all, Math.max(0, a.done)); if (done === was) return s;
      const next: Core = { ...core(s), warm: { ...s.warm, [s.at]: done }, cue: Math.min(2, done), other: false, rest: { ends: a.now + 45_000, whole: 45 } };
      return changed(s, next, done === all && done - was > 1 ? 'Warm-up skipped' : `Warm-up ${done} done`, 'log');
    }
    case 'skip': {
      const slots = s.slots.map((x) => (x.id === s.at ? { ...x, sets: logsOf(s, s.at).length } : x)).filter((x) => x.sets > 0), next: Core = { ...core(s), slots, panel: null, ask: null }, to = firstOpen(next);
      return changed(s, to ? turnTo(next, to) : { ...next, stage: 'done', rest: null }, `${moveOf(s.at).name} skipped`, 'order');
    }
    case 'rested': return { ...s, rest: null };
    case 'keep': return { ...s, keep: s.keep?.move === a.move && s.keep.cue === a.cue ? null : { move: a.move, cue: a.cue } };
    case 'undo': return s.undo ? { ...s.undo.before, undo: null } : s;
    default: return s;
  }
}

/** The states each version can be opened in, with `&state=<name>`. */
export const OPENINGS = ['start', 'change', 'work', 'logged', 'resume', 'done'] as const;
export function openAt(name: string | null, now: number): State {
  const log = (s: State, times: number) => { let x = s; for (let i = 0; i < times; i += 1) x = reduce(x, { type: 'log', now }); return x; };
  const work = reduce(START, { type: 'start' });
  switch (name) {
    case 'change': return { ...START, panel: 'change' };
    case 'work': return work;
    case 'logged': return log(work, 1);
    case 'resume': return reduce(log(work, 5), { type: 'leave' });
    case 'done': return log(work, totalSets(START));
    default: return START;
  }
}

/** Reads a typed answer such as "5 at 130", "8 reps" or "130". Null when it holds no set. */
export function readSet(text: string, draft: Log): Log | null {
  const n = (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number); if (!n.length) return null;
  if (n.length === 1) return n[0] > 30 && draft.load !== null ? { ...draft, load: n[0] } : { ...draft, reps: n[0] };
  const [a, b] = n; if (draft.load === null) return { ...draft, reps: a };
  return a > 30 ? { reps: b, load: a } : { reps: a, load: b };
}
