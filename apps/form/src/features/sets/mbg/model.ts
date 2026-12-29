// The shared workout behind the ten versions of "when the workout has to change halfway". Two squat sets are saved, bench
// press is next and the bench is busy, with about twelve minutes left. Everything is invented and stays on the page.
//
// The plan is worked out from what the person chose and what they saved, and is never edited in place. So a change can be
// undone on its own, and nothing that changes the plan can reach a saved set.

export type Slot = 'back-squat' | 'bench-press' | 'bent-over-row' | 'romanian-deadlift' | 'calf-raise';
export type Move = Slot | 'push-up' | 'overhead-press' | 'lateral-raise';
export type Gear = 'rack' | 'bench' | 'bar' | 'dumbbells' | 'floor';
export type Last = { when: string; reps: number; kg: number | null };
export type Info = {
  id: Move; name: string; /** In the middle of a sentence. */ many: string; short: string; gear: string; uses: readonly Gear[];
  place: string; support: string; space: string; onFloor?: boolean;
  reps: number; kg: number | null; each?: boolean; step: number; /** The last matching set, or null the first time. */ last: Last | null; cue: string;
};

export const INFO: Record<Move, Info> = {
  'back-squat': { id: 'back-squat', name: 'Back squat', many: 'back squats', short: 'Squat', gear: 'Rack, bar and two 10 kg plates', uses: ['rack', 'bar'], place: 'Standing', support: 'The rack holds the bar', space: 'One rack', reps: 10, kg: 40, step: 2.5, last: { when: '22 Dec', reps: 10, kg: 40 }, cue: 'Sit between your feet.' },
  'bench-press': { id: 'bench-press', name: 'Bench press', many: 'bench press', short: 'Bench', gear: 'Bench, bar and two 5 kg plates', uses: ['bench', 'bar'], place: 'Lying on your back', support: 'The bench holds you', space: 'One bench', reps: 10, kg: 30, step: 2.5, last: { when: '22 Dec', reps: 10, kg: 30 }, cue: 'Lower with control.' },
  'bent-over-row': { id: 'bent-over-row', name: 'Bent-over row', many: 'rows', short: 'Row', gear: 'Bar and two 5 kg plates', uses: ['bar'], place: 'Standing, leaning over', support: 'None', space: 'Room for the bar, about 2 m wide', reps: 12, kg: 30, step: 2.5, last: { when: '22 Dec', reps: 12, kg: 30 }, cue: 'Pull toward your belly.' },
  'romanian-deadlift': { id: 'romanian-deadlift', name: 'Romanian deadlift', many: 'Romanian deadlifts', short: 'Deadlift', gear: 'Bar and two 10 kg plates', uses: ['bar'], place: 'Standing, hips back', support: 'None', space: 'Room for the bar, about 2 m wide', reps: 10, kg: 40, step: 2.5, last: { when: '22 Dec', reps: 10, kg: 40 }, cue: 'Send your hips back.' },
  'calf-raise': { id: 'calf-raise', name: 'Calf raise', many: 'calf raises', short: 'Calf', gear: 'Two 8 kg dumbbells', uses: ['dumbbells'], place: 'Standing', support: 'Near a wall, if you like', space: 'One step around you', reps: 12, kg: 8, each: true, step: 1, last: { when: '22 Dec', reps: 12, kg: 8 }, cue: 'Rise, pause, lower.' },
  'push-up': { id: 'push-up', name: 'Push-up', many: 'push-ups', short: 'Push-up', gear: 'Nothing but floor', uses: ['floor'], place: 'Hands and toes on the floor', support: 'None', space: 'Clear floor, about 2 m by 1 m', onFloor: true, reps: 10, kg: null, step: 1, last: { when: '10 Dec', reps: 9, kg: null }, cue: 'Keep one long line.' },
  'overhead-press': { id: 'overhead-press', name: 'Overhead press', many: 'overhead press', short: 'Press', gear: 'Bar and two 2.5 kg plates', uses: ['bar'], place: 'Standing', support: 'None', space: 'Clear space above your head', reps: 8, kg: 25, step: 2.5, last: null, cue: 'Ribs down, legs still.' },
  'lateral-raise': { id: 'lateral-raise', name: 'Lateral raise', many: 'lateral raises', short: 'Raise', gear: 'Two 4 kg dumbbells', uses: ['dumbbells'], place: 'Standing', support: 'None', space: 'Both arms out to the sides', reps: 12, kg: 4, each: true, step: 1, last: { when: '3 Dec', reps: 12, kg: 4 }, cue: 'Stop at shoulder height.' },
};
export const USUAL: readonly { slot: Slot; sets: number }[] = [
  { slot: 'back-squat', sets: 2 }, { slot: 'bench-press', sets: 3 }, { slot: 'bent-over-row', sets: 3 }, { slot: 'romanian-deadlift', sets: 2 }, { slot: 'calf-raise', sets: 1 },
];
export const NEXT_DAY = 'Friday';

/** What can stand in for bench press, and what that keeps and changes. Never offered as an answer to pain. */
export const SWAPS: readonly { move: Move; keeps: string; changes: string }[] = [
  { move: 'push-up', keeps: 'The same push, with chest, shoulders and arms.', changes: 'Your body is the weight, and you’re on the floor.' },
  { move: 'overhead-press', keeps: 'Still a push with the bar, and you stay standing.', changes: 'Shoulders do more, chest does less. The bar is lighter.' },
  { move: 'lateral-raise', keeps: 'Your shoulders still work, and you stay standing.', changes: 'It isn’t a push, so your chest rests today.' },
];
export const swapInfo = (move: Move) => SWAPS.find((s) => s.move === move);

export type Way = 'main' | 'each';
export type Choices = { swaps: Partial<Record<Slot, Move>>; minutes: number | null; way: Way; /** Most sets of a movement today, saved ones included. */ limit: Partial<Record<Slot, number>> | null; rest: number; order: readonly Slot[]; /** Two movements that take turns, so one rests while the other works. */ pair: readonly [Slot, Slot] | null; /** How many sets were saved when the minutes were set. */ since: number };
export type Saved = { id: number; slot: Slot; move: Move; reps: number; kg: number | null };
export type Line = { slot: Slot; usual: Move; move: Move; done: readonly Saved[]; todo: number; /** Sets that wait for another day. */ out: number };

export const REST = 90, WORK = 40, SETUP = 60, /** Between two movements that take turns. */ TURN = 45;
export const RESTS = [60, 90, 120] as const;
export const USUAL_CHOICES: Choices = { swaps: {}, minutes: null, way: 'main', limit: null, rest: REST, order: USUAL.map((u) => u.slot), pair: null, since: 2 };
export const usualSets = (slot: Slot) => USUAL.find((u) => u.slot === slot)?.sets ?? 0;

/** What is left to do, movement by movement. Saved sets go in as they are and come out as they are. */
export function linesOf(c: Choices, saved: readonly Saved[]): Line[] {
  return c.order.map((slot) => {
    const done = saved.filter((x) => x.slot === slot), usual = usualSets(slot), most = c.limit ? c.limit[slot] ?? 0 : usual, todo = Math.max(0, Math.min(usual, most) - done.length);
    return { slot, usual: slot, move: c.swaps[slot] ?? slot, done, todo, out: Math.max(0, usual - done.length - todo) };
  });
}
/** Seconds the rest of the workout takes: getting ready once a movement, each set, and the rests between them. */
export function secondsOf(lines: readonly Pick<Line, 'done' | 'todo'>[], rest: number): number {
  const sets = lines.reduce((n, l) => n + l.todo, 0), starts = lines.filter((l) => l.todo > 0 && l.done.length === 0).length;
  return sets === 0 ? 0 : starts * SETUP + sets * WORK + (sets - 1) * rest;
}
/** What comes next: the first movement with sets left, or whichever of a pair has its turn. */
export function nextLine(c: Choices, saved: readonly Saved[]): Line | null {
  const open = linesOf(c, saved).filter((l) => l.todo > 0), turn = open.filter((l) => c.pair?.includes(l.slot));
  if (turn.length === 2 && turn[0] === open[0]) return turn[1].done.length < turn[0].done.length ? turn[1] : turn[0];
  return open[0] ?? null;
}
/** The sets still to do, one after another. */
export function inOrder(c: Choices, saved: readonly Saved[]): { slot: Slot; move: Move; fresh: boolean; /** Seconds of rest before it. */ rest: number }[] {
  const out: ReturnType<typeof inOrder> = []; let now = [...saved];
  for (let l = nextLine(c, now); l; l = nextLine(c, now)) {
    out.push({ slot: l.slot, move: l.move, fresh: l.done.length === 0, rest: out.length ? restBetween(c, now[now.length - 1]?.slot, l.slot) : 0 });
    now = [...now, { id: 0, slot: l.slot, move: l.move, reps: INFO[l.move].reps, kg: INFO[l.move].kg }];
  }
  return out;
}
/** Taking turns shortens only the wait between two different movements. The same movement always gets its full rest. */
export const restBetween = (c: Choices, was: Slot | undefined, next: Slot | undefined) => (c.pair && was && next && was !== next && c.pair.includes(was) && c.pair.includes(next) ? TURN : c.rest);
export const secondsFor = (c: Choices, saved: readonly Saved[]) => (c.pair ? inOrder(c, saved).reduce((n, x) => n + x.rest + WORK + (x.fresh ? SETUP : 0), 0) : secondsOf(linesOf(c, saved), c.rest));
export const minutesOf = (seconds: number) => Math.round(seconds / 60);
export const setsIn = (lines: readonly Line[]) => lines.reduce((n, l) => n + l.todo, 0);
export const outIn = (lines: readonly Line[]) => lines.reduce((n, l) => n + l.out, 0);

/** Fills the minutes, first movements first. `main` finishes a movement before the next; `each` gives every movement a set first. */
export function fit(c: Choices, saved: readonly Saved[], minutes: number | null, way: Way = c.way): Choices {
  if (minutes === null) return { ...c, minutes, way, limit: null, since: saved.length };
  const open = linesOf({ ...c, limit: null }, saved), take: Record<string, number> = {}, budget = minutes * 60;
  const room = (slot: Slot) => {
    const trial = Object.fromEntries(open.map((l) => [l.slot, l.done.length + (take[l.slot] ?? 0) + (l.slot === slot ? 1 : 0)])) as Choices['limit'];
    return (take[slot] ?? 0) < (open.find((l) => l.slot === slot)?.todo ?? 0) && secondsFor({ ...c, limit: trial }, saved) <= budget;
  };
  if (c.pair) for (let round = 0; round < 3; round += 1) for (const slot of c.pair) if ((take[slot] ?? 0) === round && room(slot)) take[slot] = round + 1;
  if (way === 'main') for (const l of open) while (room(l.slot)) take[l.slot] = (take[l.slot] ?? 0) + 1;
  else for (let round = 0; round < 3; round += 1) for (const l of open) if ((take[l.slot] ?? 0) === round && room(l.slot)) take[l.slot] = round + 1;
  return { ...c, minutes, way, since: saved.length, limit: Object.fromEntries(open.map((l) => [l.slot, l.done.length + (take[l.slot] ?? 0)])) as Choices['limit'] };
}
/** What is left of the minutes, once the sets saved since then have used some of them. */
export function minutesNow(c: Choices, saved: readonly Saved[]): number | null {
  return c.minutes === null ? null : Math.max(0, c.minutes - usedSince(c, saved, c.since));
}
/** Minutes the sets after the first `since` took. */
export function usedSince(c: Choices, saved: readonly Saved[], since = 2): number {
  const later = saved.slice(since), before = new Set(saved.slice(0, since).map((x) => x.slot)), fresh = new Set(later.map((x) => x.slot).filter((x) => !before.has(x))).size;
  return Math.floor((later.length * (WORK + (c.pair ? TURN : c.rest)) + fresh * SETUP) / 60);
}
/** The same choices with the minutes filled again, after something else changed. */
export function refit(c: Choices, saved: readonly Saved[]): Choices { return c.minutes === null ? c : { ...fit(c, saved, minutesNow(c, saved)), minutes: c.minutes, since: c.since }; }
export const swapped = (c: Choices, slot: Slot, move: Move): Choices => ({ ...c, swaps: { ...c.swaps, [slot]: move === slot ? undefined : move } });
/** Puts a movement right after the ones that are finished. */
export const first = (c: Choices, slot: Slot): Choices => ({ ...c, order: ['back-squat', slot, ...c.order.filter((s) => s !== slot && s !== 'back-squat')] });

/* ---------------- words ---------------- */

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const count = (n: number) => COUNT[n] ?? String(n);
export const Count = (n: number) => count(n).replace(/^./, (x) => x.toUpperCase());
export const Many = (move: Move) => INFO[move].many.replace(/^./, (x) => x.toUpperCase());
export const setWord = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
export const load = (kg: number | null, each?: boolean) => (kg === null ? 'body weight' : `${kg} kg${each ? ' each' : ''}`);
export const spec = (move: Move) => `${INFO[move].reps} reps, ${load(INFO[move].kg, INFO[move].each)}`;
export const lastText = (move: Move) => { const i = INFO[move]; return i.last ? `${i.last.reps} reps${i.last.kg === null ? '' : ` at ${load(i.last.kg, i.each)}`} on ${i.last.when}` : null; };
export const joined = (parts: readonly string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
/** "one row, two Romanian deadlifts and one calf raise": every set that waits, by name. */
export const outText = (lines: readonly Line[]) => joined(lines.filter((l) => l.out > 0).map((l) => {
  const { many } = INFO[l.move], name = l.out === 1 && many.endsWith('s') && !many.endsWith('ss') ? many.slice(0, -1) : many;
  return name.endsWith('press') ? `${count(l.out)} ${l.out === 1 ? 'set' : 'sets'} of ${name}` : `${count(l.out)} ${name}`;
}));
export const clock = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, Math.round(seconds)) % 60).padStart(2, '0')}`;
/** The phone says 9:41 when the page opens. */
export const leaveBy = (minutes: number) => { const at = 9 * 60 + 41 + minutes; return `${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`; };

/* ---------------- plain words from the person ---------------- */

export type Heard = { minutes?: number; busy?: 'bench'; stand?: boolean; hurt?: boolean };
const NUMBERS: Record<string, number> = { five: 5, eight: 8, ten: 10, twelve: 12, fifteen: 15, twenty: 20 };
/** Picks out the few things this demo understands. Pain wins over everything else. */
export function understand(text: string): Heard {
  const said = text.toLowerCase();
  if (/\b(hurts?|pains?|painful|dizzy|faint|numb|injur\w*)\b/.test(said)) return { hurt: true };
  const digits = /\b(\d{1,2})\s*(?:m\b|min)/.exec(said) ?? /\b(\d{1,2})\b/.exec(said), word = Object.keys(NUMBERS).find((n) => new RegExp(`\\b${n}\\b`).test(said)), minutes = digits ? Number(digits[1]) : word ? NUMBERS[word] : undefined, heard: Heard = {};
  if (minutes && minutes >= 3 && minutes <= 60) heard.minutes = minutes;
  if (/\bbench\b/.test(said)) heard.busy = 'bench';
  if (/\b(stand|standing|floor|kneel)\b/.test(said)) heard.stand = true;
  return heard;
}

/* ---------------- the workout ---------------- */

export type Kind = 'swap' | 'time' | 'rest' | 'order' | 'pair';
export type Change = { id: number; kind: Kind; text: string; before: Choices };
export type Draft = { reps: number; kg: number | null; from: 'plan' | 'last' | 'you' };
export type Phase = 'set' | 'check' | 'rest' | 'ready' | 'done' | 'saved' | 'next' | 'hurt';
export type Flow = { choices: Choices; changes: readonly Change[]; saved: readonly Saved[]; ids: number; draft: Draft; beforeFill: Draft | null; phase: Phase; back: Phase; restEnds: number | null; restLeft: number };
export type Action =
  | { type: 'change'; kind: Kind; text: string; to: Choices; /** One more step of the same change, so one Undo takes all of it back. */ more?: boolean } | { type: 'undo'; id: number; /** Fill the minutes again afterwards. */ refill?: boolean } | { type: 'fill' } | { type: 'unfill' } | { type: 'step'; field: 'reps' | 'kg'; by: 1 | -1 } | { type: 'set-reps'; reps: number }
  | { type: 'did' } | { type: 'not-yet' } | { type: 'save'; now: number } | { type: 'correct'; by: 1 | -1 } | { type: 'rest-by'; seconds: number; now: number } | { type: 'rest-over' } | { type: 'begin' }
  | { type: 'hurt' } | { type: 'not-hurt' } | { type: 'finish' } | { type: 'next-time' } | { type: 'again'; /** Begin in the rest. */ now?: number };

export const plan = (f: Flow) => linesOf(f.choices, f.saved);
export const current = (f: Flow): Line | null => nextLine(f.choices, f.saved);
/** Which set this is of its movement, and of how many today. */
export const place = (l: Line) => ({ n: l.done.length + 1, of: l.done.length + l.todo });
const draftFor = (f: Pick<Flow, 'choices' | 'saved'>): Draft => {
  const l = nextLine(f.choices, f.saved), move = l?.move ?? 'back-squat', own = l?.done.filter((x) => x.move === move) ?? [], prior = own[own.length - 1];
  return prior ? { reps: prior.reps, kg: prior.kg, from: 'you' } : { reps: INFO[move].reps, kg: INFO[move].kg, from: 'plan' };
};
const SQUATS: readonly Saved[] = [{ id: 1, slot: 'back-squat', move: 'back-squat', reps: 10, kg: 40 }, { id: 2, slot: 'back-squat', move: 'back-squat', reps: 10, kg: 40 }];
export const START: Flow = { choices: USUAL_CHOICES, changes: [], saved: SQUATS, ids: 2, draft: { reps: 10, kg: 30, from: 'plan' }, beforeFill: null, phase: 'set', back: 'set', restEnds: null, restLeft: REST };

/** The part of the choices each kind of change owns, so that one can be undone and leave the others alone. */
function restore(c: Choices, { kind, before }: Change): Choices {
  if (kind === 'swap') return { ...c, swaps: before.swaps };
  if (kind === 'rest') return { ...c, rest: before.rest };
  if (kind === 'order') return { ...c, order: before.order };
  if (kind === 'pair') return { ...c, pair: before.pair };
  return { ...c, since: before.since, minutes: before.minutes, way: before.way, limit: before.limit };
}
const settle = (f: Flow, choices: Choices): Flow => {
  const was = current(f), next = { ...f, choices }, now = current(next), same = was?.move === now?.move && was?.slot === now?.slot;
  // A rest that was over because nothing was left can go on again, and the other way round.
  const phase: Phase = !now && (f.phase === 'set' || f.phase === 'ready' || f.phase === 'rest') ? 'done' : now && f.phase === 'done' ? 'ready' : f.phase;
  return { ...next, phase, draft: same ? f.draft : draftFor(next), beforeFill: same ? f.beforeFill : null };
};
const within = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

export function reducer(f: Flow, a: Action): Flow {
  const line = current(f), move = line?.move ?? 'back-squat';
  switch (a.type) {
    case 'change': {
      const same = a.more ? f.changes.find((c) => c.kind === a.kind) : undefined, next = settle(f, a.to);
      return same ? { ...next, changes: f.changes.map((c) => (c === same ? { ...c, text: a.text } : c)) } : { ...next, changes: [...f.changes, { id: f.ids + 1, kind: a.kind, text: a.text, before: f.choices }], ids: f.ids + 1 };
    }
    case 'undo': { const c = f.changes.find((x) => x.id === a.id); if (!c) return f; const to = restore(f.choices, c); return { ...settle(f, a.refill ? refit(to, f.saved) : to), changes: f.changes.filter((x) => x.id !== a.id) }; }
    case 'fill': { const { last } = INFO[move]; return last ? { ...f, beforeFill: f.beforeFill ?? f.draft, draft: { reps: last.reps, kg: last.kg, from: 'last' } } : f; }
    case 'unfill': return f.beforeFill ? { ...f, draft: f.beforeFill, beforeFill: null } : f;
    case 'step': return { ...f, draft: { reps: a.field === 'reps' ? within(f.draft.reps + a.by, 1, 50) : f.draft.reps, kg: a.field === 'kg' && f.draft.kg !== null ? within(f.draft.kg + a.by * INFO[move].step, 0, 200) : f.draft.kg, from: 'you' } };
    case 'set-reps': return { ...f, draft: { ...f.draft, reps: within(a.reps, 1, 50), from: 'you' } };
    case 'did': return f.phase === 'set' ? { ...f, phase: 'check' } : f;
    case 'not-yet': return f.phase === 'check' ? { ...f, phase: 'set' } : f;
    case 'save': {
      if (!line || (f.phase !== 'check' && f.phase !== 'set')) return f;
      const next = { ...f, saved: [...f.saved, { id: f.ids + 1, slot: line.slot, move, reps: f.draft.reps, kg: f.draft.kg }], ids: f.ids + 1, beforeFill: null };
      const then = current(next), rest = restBetween(f.choices, line.slot, then?.slot);
      return { ...next, draft: draftFor(next), phase: then ? 'rest' : 'done', restEnds: a.now + rest * 1000, restLeft: rest };
    }
    // Only the person corrects a saved set, and only the one just saved.
    case 'correct': return { ...f, saved: f.saved.map((x, i) => (i === f.saved.length - 1 && x.id > 2 ? { ...x, reps: within(x.reps + a.by, 1, 50) } : x)) };
    case 'rest-by': return f.restEnds === null && a.seconds < 0 ? f : { ...f, restEnds: Math.max(a.now, (f.restEnds ?? a.now) + a.seconds * 1000), phase: 'rest' };
    case 'rest-over': return f.phase === 'rest' ? { ...f, phase: 'ready', restEnds: null } : f;
    case 'begin': return line ? { ...f, phase: 'set', restEnds: null, draft: draftFor(f) } : { ...f, phase: 'done' };
    case 'hurt': return { ...f, phase: 'hurt', back: f.phase === 'hurt' ? f.back : f.phase, restEnds: null };
    case 'not-hurt': return { ...f, phase: f.back === 'rest' ? 'ready' : f.back };
    case 'finish': return { ...f, phase: 'saved', restEnds: null };
    case 'next-time': return { ...f, phase: 'next', restEnds: null };
    case 'again': return a.now === undefined ? START : { ...START, phase: 'rest', restEnds: a.now + REST * 1000 };
  }
}

/* ---------------- opening on a state ---------------- */

export const STATES = ['start', 'changed', 'set', 'check', 'rest', 'back', 'short', 'first', 'done', 'saved', 'next', 'hurt'] as const;
export type StateName = (typeof STATES)[number];
const PUSH = swapped(USUAL_CHOICES, 'bench-press', 'push-up');
const TWELVE = (): Choices => fit(PUSH, SQUATS, 12);
const run = (f: Flow, ...actions: Action[]) => actions.reduce(reducer, f);
const TURNS: Choices = { ...PUSH, pair: ['bench-press', 'bent-over-row'] };
export const changedFlow = (turns = false): Flow => run(START, { type: 'change', kind: 'swap', text: 'Push-ups instead of bench press', to: PUSH }, ...(turns ? [{ type: 'change', kind: 'pair', text: 'Taking turns with rows', to: TURNS } as const] : []), { type: 'change', kind: 'time', text: '12 minutes', to: turns ? fit(TURNS, SQUATS, 12) : TWELVE() });
/** The workout as each named state finds it. `resting` starts in the rest after the second set, `turns` has the two movements taking turns. A version opens its own page on top. */
export function flowFor(state: StateName, now: number, { resting = false, turns = false }: { resting?: boolean; turns?: boolean } = {}): Flow {
  const oneSet = (f: Flow) => run(f, { type: 'fill' }, { type: 'did' }, { type: 'save', now });
  if (state === 'set') return changedFlow(turns);
  if (state === 'check') return run(changedFlow(turns), { type: 'fill' }, { type: 'did' });
  if (state === 'rest' || state === 'back') return oneSet(changedFlow(turns));
  if (state === 'first') { const c = swapped(USUAL_CHOICES, 'bench-press', 'overhead-press'); return run(START, { type: 'change', kind: 'swap', text: 'Overhead press instead of bench press', to: c }); }
  if (state === 'hurt') return run(START, { type: 'hurt' });
  if (state === 'done' || state === 'saved' || state === 'next') {
    let f = changedFlow(turns); while (current(f)) f = run(f, { type: 'did' }, { type: 'save', now }, { type: 'begin' });
    return state === 'done' ? f : run(f, { type: 'finish' }, ...(state === 'next' ? [{ type: 'next-time' } as const] : []));
  }
  return resting ? { ...START, phase: 'rest', restEnds: now + REST * 1000 } : START;
}
