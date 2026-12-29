// One self-check, shared by every version: what someone looked at, what they counted on each side, the one explanation that
// follows, the few small exercises, where those go and when to look again. All people, numbers and dates here are samples.
export type Side = 'L' | 'R';
export const SIDES: readonly Side[] = ['L', 'R'];
export const sideWord = (s: Side) => (s === 'L' ? 'Left' : 'Right');
export const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');

export type LookId = 'head' | 'shoulders' | 'hips' | 'knees' | 'feet';
export type Answer = 'even' | 'forward' | Side | 'skip';
export type Look = Readonly<{ id: LookId; view: 'front' | 'side'; name: string; ask: string; how: string; options: readonly (readonly [Answer, string])[]; say: Readonly<Partial<Record<Answer, string>>> }>;
export const LOOKS: readonly Look[] = [
  { id: 'head', view: 'side', name: 'Head', ask: 'Is your ear over your shoulder?', how: 'Side on to the mirror, looking straight ahead.', options: [['even', 'Over it'], ['forward', 'A little forward'], ['skip', 'Can’t tell']], say: { even: 'Over the shoulder', forward: 'A little forward' } },
  { id: 'shoulders', view: 'front', name: 'Shoulders', ask: 'Are your shoulders level?', how: 'Face the mirror with your arms loose.', options: [['L', 'Left higher'], ['even', 'Level'], ['R', 'Right higher'], ['skip', 'Can’t tell']], say: { even: 'Level', L: 'Left a little higher', R: 'Right a little higher' } },
  { id: 'hips', view: 'front', name: 'Hips', ask: 'Are your hips level?', how: 'Rest a finger on each hip bone.', options: [['L', 'Left higher'], ['even', 'Level'], ['R', 'Right higher'], ['skip', 'Can’t tell']], say: { even: 'Level', L: 'Left a little higher', R: 'Right a little higher' } },
  { id: 'knees', view: 'front', name: 'Knees', ask: 'Bend a little. Do your knees stay over your toes?', how: 'A quarter squat, slowly, three times.', options: [['L', 'Left drifts in'], ['even', 'Both do'], ['R', 'Right drifts in'], ['skip', 'Can’t tell']], say: { even: 'Both over the toes', L: 'Left drifts in', R: 'Right drifts in' } },
  { id: 'feet', view: 'front', name: 'Feet', ask: 'Where is your weight?', how: 'Close your eyes for a moment and feel it.', options: [['L', 'More left'], ['even', 'Even'], ['R', 'More right'], ['skip', 'Can’t tell']], say: { even: 'Even', L: 'More on the left', R: 'More on the right' } },
];
export const lookOf = (id: LookId) => LOOKS.find((l) => l.id === id)!;

export type CountId = 'stand' | 'heel';
export const COUNTS = {
  stand: { id: 'stand', name: 'One-leg stand', unit: 's', units: 'seconds', how: 'Eyes open, hands free. Stop when the other foot touches down.', most: 60, last: { L: 30, R: 14 }, sample: { L: 31, R: 19 }, later: { L: 33, R: 27 } },
  heel: { id: 'heel', name: 'One-leg heel raises', unit: 'reps', units: 'reps', how: 'Fingertips on a wall. Stop when your heel no longer rises as high.', most: 40, last: { L: 20, R: 13 }, sample: { L: 21, R: 16 }, later: { L: 22, R: 20 } },
} as const;
export const COUNT_IDS: readonly CountId[] = ['stand', 'heel'];

export type MuscleId = 'hip' | 'calf' | 'blade' | 'neck';
/** The small muscles, in plain words first. `group` is the name the 3D body uses. */
export const MUSCLES: Record<MuscleId, Readonly<{ id: MuscleId; name: string; latin: string; group: string; job: string }>> = {
  hip: { id: 'hip', name: 'Outer hip', latin: 'gluteus medius', group: 'gluteMed', job: 'Keeps your pelvis level while you stand on one leg.' },
  calf: { id: 'calf', name: 'Calf and foot', latin: 'soleus, foot muscles', group: 'calves', job: 'Steadies the ankle in every step and every squat.' },
  blade: { id: 'blade', name: 'Lower shoulder blade', latin: 'lower trapezius', group: 'trapLower', job: 'Holds the shoulder blade down while your arm goes up.' },
  neck: { id: 'neck', name: 'Front of the neck', latin: 'deep neck flexors', group: 'neck', job: 'Carries your head over your shoulders.' },
};
export const MUSCLE_IDS: readonly MuscleId[] = ['hip', 'calf', 'blade', 'neck'];

export type MoveId = 'hipstand' | 'heel' | 'yraise' | 'chin';
export type Move = Readonly<{ id: MoveId; name: string; /** For a tab. */ short: string; muscle: MuscleId; sets: number; n: number; unit: 's' | 'reps'; step: number; each: boolean; min: number; cues: readonly [string, string]; lifts: readonly string[] }>;
export const MOVES: Record<MoveId, Move> = {
  hipstand: { id: 'hipstand', name: 'One-leg stand', short: 'Stand', muscle: 'hip', sets: 3, n: 20, unit: 's', step: 5, each: true, min: 2, cues: ['Press the floor away', 'Keep both hip bones level'], lifts: ['Back squat', 'Reverse lunge'] },
  heel: { id: 'heel', name: 'Slow heel raise', short: 'Heel raise', muscle: 'calf', sets: 2, n: 10, unit: 'reps', step: 1, each: true, min: 2, cues: ['Up in one second, down in three', 'Stay over the big toe'], lifts: ['Back squat', 'Reverse lunge'] },
  yraise: { id: 'yraise', name: 'Y raise', short: 'Y raise', muscle: 'blade', sets: 2, n: 8, unit: 'reps', step: 1, each: false, min: 1, cues: ['Thumbs up, arms in a wide Y', 'Shoulder blades slide down as you reach'], lifts: ['Overhead press', 'Bent-over row'] },
  chin: { id: 'chin', name: 'Chin draw-back', short: 'Chin', muscle: 'neck', sets: 2, n: 6, unit: 'reps', step: 1, each: false, min: 1, cues: ['Slide your head straight back', 'Eyes stay level'], lifts: ['Romanian deadlift', 'Bent-over row'] },
};
/** The name inside a sentence. */
export const inline = (id: MoveId) => (id === 'yraise' ? 'Y raise' : MOVES[id].name.toLowerCase());
export const MOVE_IDS: readonly MoveId[] = ['hipstand', 'heel', 'yraise', 'chin'];

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type WorkoutDay = Readonly<{ day: number; name: string; lifts: readonly string[] }>;
export const WEEK: readonly WorkoutDay[] = [
  { day: 1, name: 'Lower body', lifts: ['Back squat', 'Romanian deadlift', 'Reverse lunge'] },
  { day: 3, name: 'Upper body', lifts: ['Bench press', 'Bent-over row', 'Overhead press'] },
  { day: 5, name: 'Full body', lifts: ['Back squat', 'Bent-over row', 'Push-up'] },
];
export type PlaceId = 'warmup' | 'rests' | 'snack';
export const PLACES: Record<PlaceId, Readonly<{ id: PlaceId; name: string; short: string; line: string; days: readonly number[] }>> = {
  warmup: { id: 'warmup', name: 'In my warm-ups', short: 'Warm-up', line: 'Before the first lift', days: [1, 3, 5] },
  rests: { id: 'rests', name: 'Between sets', short: 'Between sets', line: 'While you rest from the lifts', days: [1, 3, 5] },
  snack: { id: 'snack', name: 'As a snack', short: 'Snack', line: 'Weekdays at 12:30', days: [0, 1, 2, 3, 4] },
};
export const PLACE_IDS: readonly PlaceId[] = ['warmup', 'rests', 'snack'];
/** When the next check falls: counted from today, and from Jan 26 once that check is done. */
const AGAIN = { 1: { 2: 'Tue, Jan 12', 4: 'Tue, Jan 26', 6: 'Tue, Feb 9' }, 2: { 2: 'Tue, Feb 9', 4: 'Tue, Feb 23', 6: 'Tue, Mar 9' } } as const;
export type Weeks = 2 | 4 | 6;
export const WEEKS: readonly Weeks[] = [2, 4, 6];
export const LAST = 'Dec 1', TODAY = 'Dec 29';

/** Said the same way in every version. It never waits behind a result. */
export const SEE = {
  title: 'When to see someone', lead: 'This check can’t tell you what is wrong. A doctor or physical therapist can look properly.',
  soon: ['Pain that is sharp, wakes you or hasn’t eased in two weeks', 'Numbness or tingling in an arm or leg', 'A change that came on after a fall', 'New trouble with balance or walking'],
  now: 'Sudden weakness or numbness on one side, a drooping face or trouble speaking: call emergency services now.',
} as const;

export type Step = 'look' | 'count' | 'noticed' | 'why' | 'moves' | 'place' | 'done';
export type Pair = Readonly<Record<Side, number | null>>;
type Core = Readonly<{
  round: 1 | 2; step: Step; looks: Readonly<Record<LookId, Answer | null>>; counts: Readonly<Record<CountId, Pair>>; before: Readonly<Record<CountId, Pair>>;
  moves: readonly MoveId[]; dose: Readonly<Partial<Record<MoveId, Readonly<{ sets: number; n: number }>>>>; place: PlaceId; days: readonly number[]; weeks: Weeks; added: boolean; hurt: MoveId | null;
}>;
export type State = Core & Readonly<{ undo: Readonly<{ at: string; label: string; back: Core }> | null }>;
const NONE: Record<CountId, Pair> = { stand: { L: null, R: null }, heel: { L: null, R: null } };
const UNSEEN: Record<LookId, Answer | null> = { head: null, shoulders: null, hips: null, knees: null, feet: null };
export const START: State = {
  round: 1, step: 'look', looks: UNSEEN, counts: NONE, before: { stand: COUNTS.stand.last, heel: COUNTS.heel.last },
  moves: ['hipstand', 'heel', 'yraise'], dose: {}, place: 'warmup', days: PLACES.warmup.days, weeks: 4, added: false, hurt: null, undo: null,
};

export type Action =
  | { type: 'step'; to: Step } | { type: 'look'; id: LookId; answer: Answer | null } | { type: 'count'; id: CountId; side: Side; n: number | null }
  | { type: 'swap'; from: MoveId; to: MoveId } | { type: 'drop'; id: MoveId } | { type: 'add'; id: MoveId } | { type: 'dose'; id: MoveId; by: 1 | -1; what?: 'n' | 'sets' }
  | { type: 'place'; id: PlaceId } | { type: 'day'; day: number } | { type: 'weeks'; weeks: Weeks } | { type: 'commit' } | { type: 'remove' }
  | { type: 'hurt'; id: MoveId } | { type: 'undo' } | { type: 'settle' } | { type: 'fill' } | { type: 'recheck' } | { type: 'restart' };

export const doseOf = (s: Core, id: MoveId) => s.dose[id] ?? { sets: MOVES[id].sets, n: MOVES[id].n };
export const doseWords = (s: Core, id: MoveId) => { const d = doseOf(s, id), m = MOVES[id]; return `${d.sets} × ${d.n}${m.unit === 's' ? ' s' : ''}${m.each ? ' each side' : ''}`; };
export const minutesOf = (s: Core) => s.moves.reduce((n, id) => n + MOVES[id].min, 0);
export const spares = (s: Core): MoveId[] => MOVE_IDS.filter((id) => !s.moves.includes(id) && id !== s.hurt);
const coreOf = ({ undo: _undo, ...core }: State): Core => core;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Everything the check says comes from the answers and counts themselves. */
export type Finding = Readonly<{ key: MuscleId | 'close'; side: Side | null; gap: number; count: CountId; title: string; why: string; short: string }>;
const share = (p: Pair) => (p.L === null || p.R === null || Math.max(p.L, p.R) === 0 ? 0 : Math.abs(p.L - p.R) / Math.max(p.L, p.R));
export const lower = (p: Pair): Side | null => (p.L === null || p.R === null || p.L === p.R ? null : p.L < p.R ? 'L' : 'R');
export const gapOf = (p: Pair) => (p.L === null || p.R === null ? 0 : Math.abs(p.L - p.R));
export function findingOf(s: Core): Finding {
  const { stand, heel } = s.counts, a = share(stand), b = share(heel), most = Math.max(a, b);
  if (most >= 0.15) {
    const count: CountId = a >= b ? 'stand' : 'heel', side = lower(s.counts[count])!, w = sideWord(side).toLowerCase(), gap = gapOf(s.counts[count]);
    return count === 'stand'
      ? { key: 'hip', side, gap, count, title: `Your ${w} outer hip tires first`, short: `${sideWord(side)} outer hip`, why: `On one leg, a small muscle at the side of the hip keeps your pelvis level. On the ${w} it runs out ${gap} seconds sooner, and bigger muscles take over.` }
      : { key: 'calf', side, gap, count, title: `Your ${w} calf tires first`, short: `${sideWord(side)} calf and foot`, why: `The deep calf and the small muscles of the foot steady your ankle. On the ${w} they run out ${gap} reps sooner, and the ankle starts to wander.` };
  }
  if (s.looks.head === 'forward') return { key: 'neck', side: null, gap: 0, count: 'stand', title: 'Your head sits a little forward', short: 'Front of the neck', why: 'The small muscles at the front of the neck carry your head over your shoulders. When they get little to do, the bigger ones behind take the load.' };
  const sh = s.looks.shoulders;
  if (sh === 'L' || sh === 'R') return { key: 'blade', side: sh, gap: 0, count: 'stand', title: `Your ${sideWord(sh).toLowerCase()} shoulder sits higher`, short: 'Lower shoulder blade', why: 'A small muscle below the shoulder blade holds it down while the arm works. When it gets little to do, the top of the shoulder lifts instead.' };
  return { key: 'close', side: null, gap: 0, count: 'stand', title: 'Left and right came out close', short: 'Close on both sides', why: 'Nothing stood out today. These exercises keep the small muscles in practice while you train the big ones.' };
}
export const COMMON = 'Most people differ a little from side to side. It isn’t a fault, and this isn’t a diagnosis.';
const FIRST: Record<Finding['key'], readonly MoveId[]> = { hip: ['hipstand', 'heel', 'yraise'], calf: ['heel', 'hipstand', 'chin'], neck: ['chin', 'yraise', 'hipstand'], blade: ['yraise', 'chin', 'hipstand'], close: ['hipstand', 'yraise', 'chin'] };

export const looksDone = (s: Core) => LOOKS.filter((l) => s.looks[l.id] !== null).length;
export const countsDone = (s: Core) => COUNT_IDS.reduce((n, id) => n + SIDES.filter((x) => s.counts[id][x] !== null).length, 0);
export const checked = (s: Core) => looksDone(s) === LOOKS.length && countsDone(s) === 4;
export const nextLook = (s: Core): LookId | null => LOOKS.find((l) => s.looks[l.id] === null)?.id ?? null;
/** The next side to count. The side that did less last time goes first, while you are fresh. */
export const nextCount = (s: Core): Readonly<{ id: CountId; side: Side }> | null => {
  for (const id of COUNT_IDS) { const first = lower(s.before[id]) ?? 'L'; for (const side of [first, other(first)]) if (s.counts[id][side] === null) return { id, side }; }
  return null;
};
export const lineOf = (s: Core, id: LookId) => { const a = s.looks[id]; return a === null ? null : a === 'skip' ? 'Couldn’t tell' : lookOf(id).say[a] ?? null; };
/** What someone noticed that isn’t level or lined up. */
export const noticed = (s: Core) => LOOKS.filter((l) => { const a = s.looks[l.id]; return a !== null && a !== 'even' && a !== 'skip'; });
export const placeWords = (s: Core) => `${PLACES[s.place].name.replace('my', 'your')}, ${s.place === 'snack' && s.days.length === 5 ? 'weekdays' : s.days.map((d) => DAYS[d]).join(', ')}`;
export const againOn = (s: Core, weeks: Weeks = s.weeks) => AGAIN[s.round][weeks];
/** What it costs a day of training. */
export const extraMinutes = (s: Core) => (s.place === 'rests' ? 0 : minutesOf(s));

const step = (s: State, patch: Partial<Core>, undo?: { at: string; label: string }): State => ({ ...s, ...patch, undo: undo ? { ...undo, back: coreOf(s) } : null });
export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'step': return step(s, { step: a.to, moves: a.to === 'moves' || a.to === 'why' ? fitted(s) : s.moves });
    case 'look': { const was = s.looks[a.id], changed = was !== null && a.answer !== was; return step(s, { looks: { ...s.looks, [a.id]: a.answer } }, changed ? { at: `look-${a.id}`, label: `${lookOf(a.id).name} changed` } : undefined); }
    case 'count': { const was = s.counts[a.id][a.side], n = a.n === null ? null : clamp(Math.round(a.n), 0, 99); return { ...s, counts: { ...s.counts, [a.id]: { ...s.counts[a.id], [a.side]: n } }, undo: a.n === null && was !== null ? { at: `count-${a.id}-${a.side}`, label: `${sideWord(a.side)} cleared`, back: coreOf(s) } : null }; }
    case 'swap': return s.moves.includes(a.from) && !s.moves.includes(a.to) ? step(s, { moves: s.moves.map((m) => (m === a.from ? a.to : m)) }, { at: `move-${a.to}`, label: `Swapped for ${inline(a.to)}` }) : s;
    case 'drop': return s.moves.length > 1 ? step(s, { moves: s.moves.filter((m) => m !== a.id) }, { at: 'moves', label: `${MOVES[a.id].name} left out` }) : s;
    case 'add': return s.moves.includes(a.id) ? s : step(s, { moves: [...s.moves, a.id], hurt: s.hurt === a.id ? null : s.hurt }, { at: `move-${a.id}`, label: `${MOVES[a.id].name} added` });
    case 'dose': { const d = doseOf(s, a.id), m = MOVES[a.id]; return { ...s, dose: { ...s.dose, [a.id]: a.what === 'sets' ? { ...d, sets: clamp(d.sets + a.by, 1, 5) } : { ...d, n: clamp(d.n + a.by * m.step, m.step, m.unit === 's' ? 60 : 30) } } }; }
    case 'place': return a.id === s.place ? s : step(s, { place: a.id, days: PLACES[a.id].days }, { at: 'place', label: `Moved to ${a.id === 'warmup' ? 'your warm-ups' : a.id === 'rests' ? 'between sets' : 'a snack'}` });
    case 'day': { const days = s.days.includes(a.day) ? s.days.filter((d) => d !== a.day) : [...s.days, a.day].sort((x, y) => x - y); return days.length ? step(s, { days }, { at: 'days', label: `${DAYS[a.day]} ${s.days.includes(a.day) ? 'off' : 'on'}` }) : s; }
    case 'weeks': return a.weeks === s.weeks ? s : step(s, { weeks: a.weeks }, s.added ? { at: 'weeks', label: `Next check ${againOn(s, a.weeks)}` } : undefined);
    case 'commit': return step(s, { added: true, step: 'done' });
    case 'remove': return step(s, { added: false, step: 'place' }, { at: 'added', label: 'Taken out of your plan' });
    // Something hurts: that exercise stops at once. Nothing takes its place unless someone asks for it.
    case 'hurt': return step(s, { hurt: a.id, moves: s.moves.filter((m) => m !== a.id) }, { at: 'hurt', label: `${MOVES[a.id].name} stopped` });
    case 'undo': return s.undo ? { ...s.undo.back, undo: null } : s;
    case 'settle': return s.undo ? { ...s, undo: null } : s;
    case 'fill': return filled(s);
    case 'recheck': return { ...START, round: 2, before: s.counts.stand.L === null ? { stand: COUNTS.stand.sample, heel: COUNTS.heel.sample } : s.counts, moves: s.moves, dose: s.dose, place: s.place, days: s.days, weeks: s.weeks, added: true };
    case 'restart': return START;
  }
}
/** The exercises follow the finding until someone chooses their own. */
function fitted(s: State): readonly MoveId[] {
  const untouched = Object.values(FIRST).some((list) => list.join() === s.moves.join());
  return untouched && !s.added ? FIRST[findingOf(s).key].filter((m) => m !== s.hurt) : s.moves;
}
const SAMPLE: Record<LookId, Answer> = { head: 'forward', shoulders: 'R', hips: 'even', knees: 'R', feet: 'L' };
const LATER: Record<LookId, Answer> = { head: 'even', shoulders: 'R', hips: 'even', knees: 'even', feet: 'even' };
/** Fills in whatever is still open with sample answers. */
export function filled(s: State): State {
  const from = s.round === 1 ? SAMPLE : LATER, set = (id: CountId): Pair => { const c = s.round === 1 ? COUNTS[id].sample : COUNTS[id].later; return { L: s.counts[id].L ?? c.L, R: s.counts[id].R ?? c.R }; };
  return { ...s, looks: Object.fromEntries(LOOKS.map((l) => [l.id, s.looks[l.id] ?? from[l.id]])) as Record<LookId, Answer>, counts: { stand: set('stand'), heel: set('heel') }, undo: null };
}

export const SCENES = ['start', 'count', 'noticed', 'why', 'moves', 'place', 'done', 'again', 'compare'] as const;
export type Scene = (typeof SCENES)[number];
/** Opens part way through, for a link to one screen. */
export function sceneOf(name: string | null): State {
  const full = filled(START), go = (to: Step) => reduce(full, { type: 'step', to });
  switch (name) {
    case 'count': return { ...START, looks: full.looks, step: 'count' };
    case 'noticed': case 'why': case 'moves': case 'place': return go(name);
    case 'done': return reduce(go('place'), { type: 'commit' });
    case 'again': return reduce(reduce(go('place'), { type: 'commit' }), { type: 'recheck' });
    case 'compare': return { ...filled(reduce(reduce(go('place'), { type: 'commit' }), { type: 'recheck' })), step: 'noticed' };
    default: return START;
  }
}
