import { displayLoad, kgFromDisplay, loadLabel } from '../../../features/training/model';
import type { FigureMovement } from '../../../features/shared/illustration';
import type { Entry, Move, Plan, Profile, Session } from '../../contract';
import { library, makePlan, more, sameDay, skip, type Choice, type Drill } from '../../demoStore';

export type Target = { reps: number; kg: number };
/** The three workouts a week rotates through. */
type Kind = 'a' | 'b' | 'c';
/** One workout on one day. Today's is `a`, and a coming one is known by its date, so editing it changes that day only. */
export type Slot = string;
export type Ahead = { key: string; date: Date; slot: Slot; plan: Plan; /** Today's workout, moved to this day. */ moved?: boolean; /** How much of that day’s fullest workout was done, 0 to 1. */ share?: number };
/** A short burst of movement outside a workout. It counts toward minutes, never toward weight. */
type SnackMovement = FigureMovement | 'chair';
export type Snack = { id: string; at: number; seconds: number; name: string; movement: SnackMovement };
export type SnackIdea = { id: string; name: string; movement: SnackMovement; seconds: number; cue: string; /** What to do, in order, for as long as it lasts. */ steps: readonly string[]; rounds: string };

const extra = {
  split: ['split', 'Split squat', 'Lower your back knee straight down.'],
  overhead: ['overhead', 'Overhead press', 'Press up without arching your back.', { kg: 2.5, lb: 10 }],
} satisfies Record<string, Drill>;
const catalog = { ...library, ...extra };
export type MoveId = keyof typeof catalog;
const extraCues: Record<keyof typeof extra, readonly string[]> = {
  split: ['Keep your front foot flat.', 'Hold a chair or wall if you like.'],
  overhead: ['Squeeze your seat for a steady base.', 'Bring the weights down to your shoulders.'],
};
const areas: Record<MoveId, string> = {
  squat: 'Legs', goblet: 'Legs', split: 'Legs', bridge: 'Hips', hinge: 'Hips', calf: 'Calves',
  push: 'Chest and arms', press: 'Chest and arms', floor: 'Chest and arms', overhead: 'Shoulders',
  row: 'Back', curl: 'Arms', core: 'Core',
};
const alike: Record<MoveId, readonly MoveId[]> = {
  squat: ['goblet', 'split', 'bridge'], goblet: ['squat', 'split', 'bridge', 'hinge'], split: ['squat', 'goblet', 'bridge'],
  bridge: ['hinge', 'squat', 'core'], hinge: ['bridge', 'squat', 'split'], calf: ['squat', 'split'],
  push: ['press', 'floor', 'overhead'], press: ['push', 'floor', 'overhead'], floor: ['push', 'press', 'overhead'],
  overhead: ['press', 'push', 'curl'], row: ['curl', 'hinge'], curl: ['row', 'overhead', 'press'],
  core: ['bridge', 'hinge'],
};
const isMove = (id: string): id is MoveId => id in catalog;
export const areaOf = (move: Pick<Move, 'id'>) => isMove(move.id) ? areas[move.id] : 'Whole body';

function allowed(id: MoveId, profile: Profile) {
  if (profile.avoid === 'pause' || (catalog[id] as Drill)[3] && (profile.equipment === 'bodyweight' || profile.experience === 'new')) return false;
  const away: readonly string[] = profile.avoid === 'none' ? [] : [...skip[profile.avoid], ...(profile.avoid === 'knees' ? ['split'] : profile.avoid === 'shoulders' ? ['overhead'] : [])];
  return !away.includes(id);
}

/** One movement at this person's starting numbers. */
export function moveFor(id: MoveId, profile: Profile, sets = 2): Move {
  const [movement, name, cue, dumbbell]: Drill = catalog[id];
  const kg = dumbbell ? kgFromDisplay(dumbbell[profile.unit], profile.unit) : 0;
  const cues = [cue, ...(id in library ? more[id as Choice] : extraCues[id as keyof typeof extra])];
  return { id, name, movement, cue, cues, sets, kg, weighted: kg > 0, reps: profile.experience === 'new' ? 6 : profile.experience === 'returning' ? 8 : 10 };
}

/** Movements that could take this one's place, closest first, leaving out anything already in the plan. */
export function swapsFor(move: Move, plan: Plan, profile: Profile): Move[] {
  const near = isMove(move.id) ? alike[move.id] : [];
  const rest = (Object.keys(catalog) as MoveId[]).filter(id => !near.includes(id));
  return [...near, ...rest].filter(id => id !== move.id && allowed(id, profile) && !plan.moves.some(item => item.id === id))
    .map(id => moveFor(id, profile, move.sets));
}
/** Only the exercises that do nearly the same job, for a choice in the middle of a workout. */
export function closeSwaps(move: Move, plan: Plan, profile: Profile) {
  const near: readonly string[] = isMove(move.id) ? alike[move.id] : [];
  const all = swapsFor(move, plan, profile);
  const close = all.filter(option => near.includes(option.id));
  return close.length ? close : all.slice(0, 2);
}

export const targetsOf = (move: Move): Target[] =>
  Array.from({ length: move.sets }, (_, i) => move.targets?.[i] ?? { reps: move.reps, kg: move.weighted ? move.kg : 0 });

/** The dumbbells people own step by 5 lb or 2.5 kg, so planned weights do too. */
export const dumbbellStep = (unit: Profile['unit']) => unit === 'lb' ? 5 : 2.5;

/** The next dumbbell up (1) or down (-1) from a load, whatever the load was. */
export function nextLoad(load: number, unit: Profile['unit'], by: 1 | -1) {
  const step = dumbbellStep(unit);
  const at = load / step;
  return Math.max(0, (by > 0 ? Math.floor(at + 1e-6) + 1 : Math.ceil(at - 1e-6) - 1) * step);
}

/** Writes a movement's sets. The headline numbers follow the first set. */
export function withTargets(move: Move, targets: readonly Target[]): Move {
  return { ...move, targets, sets: targets.length, reps: targets[0].reps, kg: targets[0].kg };
}

export function withMoves(plan: Plan, moves: Move[]): Plan {
  const total = moves.reduce((sum, move) => sum + move.sets, 0);
  // About two and three quarter minutes a set, rest included, which matches the starting plans.
  const minutes = total === plan.total ? plan.minutes : Math.max(4, Math.round(total * 2.8));
  return { ...plan, moves, total, minutes };
}

const themed: Record<Exclude<Kind, 'a'>, { name: string; reason: string; ids: readonly MoveId[] }> = {
  b: { name: 'Legs and balance', reason: 'Steady legs, easy hips.', ids: ['split', 'hinge', 'calf', 'bridge', 'squat', 'core'] },
  c: { name: 'Back, arms and core', reason: 'A tall back and a strong core.', ids: ['row', 'press', 'core', 'curl', 'push', 'bridge'] },
};

export function planFor(slot: Kind, profile: Profile): Plan {
  if (slot === 'a' || profile.avoid === 'pause') return makePlan(profile);
  const sets = profile.minutes === 10 ? [2, 1] : profile.minutes === 20 ? [3, 2, 2] : [3, 3, 2, 2, 2];
  const { name, reason, ids } = themed[slot];
  const moves = ids.filter(id => allowed(id, profile)).slice(0, sets.length).map((id, i) => moveFor(id, profile, sets[i]));
  return { name, reason, minutes: profile.minutes, moves, total: moves.reduce((sum, move) => sum + move.sets, 0) };
}

export const weekday = (date: Date) => (date.getDay() + 6) % 7;
export function dayFrom(now: number, days: number) {
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}

/** The coming workouts, day by day. A workout moved from today takes its place among them. */
export function ahead(profile: Profile, edits: Readonly<Record<Slot, Plan>>, now: number, count = 4, moved = 0): Ahead[] {
  if (profile.avoid === 'pause') return [];
  const order: Kind[] = ['b', 'c', 'a'];
  const found: Ahead[] = [];
  for (let day = 1; profile.days.length && found.length < count && day < 60; day++) {
    const date = dayFrom(now, day);
    if (!profile.days.includes(weekday(date))) continue;
    const key = date.toDateString();
    found.push({ key, date, slot: key, plan: edits[key] ?? planFor(order[found.length % order.length], profile) });
  }
  if (!moved) return found;
  const date = dayFrom(now, moved);
  return [...found, { key: 'moved', date, slot: 'a', plan: edits.a ?? planFor('a', profile), moved: true }]
    .sort((a, b) => a.date.getTime() - b.date.getTime() || Number(!!b.moved) - Number(!!a.moved));
}

export type DayMark = { date: Date; today: boolean; done: boolean; planned: boolean; snack: boolean; /** Today’s workout has been moved to this day. */ moved?: boolean; /** How much of that day’s fullest workout was done, 0 to 1. */ share?: number };
/** This calendar week, Monday first. */
export function weekMarks(profile: Profile, history: readonly Session[], snacks: readonly Snack[], now: number, moved = 0): DayMark[] {
  const today = new Date(now);
  return Array.from({ length: 7 }, (_, i) => {
    const date = dayFrom(now, i - weekday(today));
    const at = date.getTime();
    const isToday = sameDay(at, now);
    const movedHere = !!moved && sameDay(at, dayFrom(now, moved).getTime());
    return {
      date, today: isToday, moved: movedHere,
      done: history.some(item => item.savedAt && sameDay(item.savedAt, at)),
      share: Math.max(0, ...history.filter(item => item.savedAt && sameDay(item.savedAt, at)).map(item => item.entries.length / Math.max(1, item.plan.total))),
      snack: snacks.some(item => sameDay(item.at, at)),
      planned: profile.avoid !== 'pause' && (isToday ? !moved : at > now && (profile.days.includes(i) || movedHere)),
    };
  });
}

/** `8 reps · 15 lb` or `8 reps · bodyweight`. */
export function setLabel({ reps, kg }: Pick<Entry, 'reps' | 'kg'>, unit: Profile['unit']) {
  return `${reps} ${reps === 1 ? 'rep' : 'reps'} · ${loadText(kg, unit)}`;
}
export const loadText = (kg: number, unit: Profile['unit']) => kg ? loadLabel(kg, unit) : 'bodyweight';

/** One line for a movement: `3 sets · 8 reps · bodyweight`, or the span when sets differ. */
export function moveLabel(move: Move, unit: Profile['unit']) {
  const sets = targetsOf(move);
  const span = (values: number[]) => { const low = Math.min(...values), high = Math.max(...values); return low === high ? `${low}` : `${low} to ${high}`; };
  const heaviest = Math.max(...sets.map(set => set.kg));
  const lightest = Math.min(...sets.map(set => set.kg));
  const load = !heaviest ? 'bodyweight' : lightest ? `${span(sets.map(set => displayLoad(set.kg, unit)))} ${unit}` : `bodyweight to ${loadLabel(heaviest, unit)}`;
  return `${countOf(move.sets, 'set')} · ${span(sets.map(set => set.reps))} reps · ${load}`;
}
export const countOf = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** The set waiting now: which movement, its number, and how many sets are in. */
export function standing(session: Session) {
  const index = session.plan.moves.findIndex(move => session.entries.filter(entry => entry.moveId === move.id).length < move.sets);
  const move = session.plan.moves[index];
  return {
    index, move, number: move ? session.entries.filter(entry => entry.moveId === move.id).length + 1 : 0,
    done: session.entries.length, total: session.plan.total,
  };
}

export const snackIdeas: readonly SnackIdea[] = [
  { id: 'rise', name: 'Calf raise', movement: 'calf', seconds: 60, cue: 'Lift your heels, pause, and lower slowly.', rounds: 'One easy minute',
    steps: ['Hold a counter or the back of a chair.', 'Lift your heels, pause, and lower slowly.'] },
  { id: 'wall', name: 'Wall push-up', movement: 'wallpush', seconds: 60, cue: 'Lean in slowly, then press away.', rounds: 'One easy minute',
    steps: ['Stand an arm’s length from the wall.', 'Lean in slowly, then press away.'] },
  { id: 'sit', name: 'Sit to stand', movement: 'chair', seconds: 120, cue: 'Sit down slowly, then stand tall.', rounds: 'Two gentle minutes',
    steps: ['Use a steady chair, with its back against a wall.', 'Sit down slowly, then stand tall.', 'Rest whenever you like.'] },
  { id: 'hips', name: 'Glute bridge', movement: 'bridge', seconds: 120, cue: 'Lift your hips, breathe out, and lower slowly.', rounds: 'Two gentle minutes',
    steps: ['Lie on your back with your knees bent.', 'Lift your hips, breathe out, and lower slowly.', 'Rest whenever you like.'] },
];

/** Snacks that respect what this person goes easy on. */
export function snacksFor({ avoid }: Pick<Profile, 'avoid'>) {
  const away: Partial<Record<Profile['avoid'], readonly string[]>> = { knees: ['sit'], shoulders: ['wall'], back: ['hips'] };
  return snackIdeas.filter(idea => !away[avoid]?.includes(idea.id));
}

/** Sample snacks for the returning-person tour. A first run has none. */
export function sampleSnacks(now: number): Snack[] {
  return [1, 1, 3, 4, 6, 8, 10, 12, 15, 17, 18, 22, 24, 29, 33, 38, 44, 51].map((days, i) => {
    const idea = snackIdeas[i % snackIdeas.length];
    const date = dayFrom(now, -days);
    date.setHours(i % 2 ? 15 : 11, 10 + i, 0, 0);
    return { id: `snack-${i}`, at: date.getTime(), seconds: idea.seconds, name: idea.name, movement: idea.movement };
  });
}

/** What the sample person managed in each set of an exercise lately. Anything else is close to the plan. */
const sampleReps: Partial<Record<string, readonly number[]>> = {
  squat: [7, 7, 6], row: [7, 6], bridge: [8, 8], split: [6, 6, 5], hinge: [8, 7], calf: [8, 8], press: [7, 6], curl: [8, 6], core: [6, 6],
};
/** Training days the sample person missed, counted back from the latest. */
const missed = [4, 9, 10, 14, 17, 18, 21];

/** Eight weeks of sample workouts on the days this person trains, in the order the plan gives them. A first run has none. */
export function sampleWorkouts(now: number, profile: Profile): Session[] {
  // Today's workout is `a`, so the latest one before it was `c`.
  const order: Kind[] = ['c', 'b', 'a'];
  const found: Session[] = [];
  let slot = 0;
  for (let day = 1; day <= 56; day++) {
    const date = dayFrom(now, -day);
    if (!profile.days.includes(weekday(date))) continue;
    const turn = slot++;
    if (missed.includes(turn)) continue;
    const i = found.length;
    const plan = planFor(order[i % order.length], { ...profile, minutes: i % 4 === 1 ? 35 : 20 });
    date.setHours(9, 15, 0, 0);
    const partial = i === 5;
    // Earlier weeks had fewer reps, and before that one dumbbell size less.
    const eased = Math.floor(i / 5);
    const entries = plan.moves.flatMap(move => Array.from({ length: move.sets }, (_, set) => {
      const reps = sampleReps[move.id];
      const step = dumbbellStep(profile.unit);
      return {
        moveId: move.id, reps: Math.max(3, (reps ? reps[Math.min(set, reps.length - 1)] : move.reps - 1) - eased),
        kg: move.kg && i >= 8 ? kgFromDisplay(displayLoad(move.kg, profile.unit) - step, profile.unit) : move.kg,
      };
    }));
    const seconds = partial ? 248 : plan.minutes * 60 - 26 - (i * 37) % 190;
    found.push({
      id: `sample-${i}`, plan, startedAt: date.getTime() - seconds * 1000, savedAt: date.getTime(), seconds,
      entries: partial ? entries.slice(0, 2) : entries,
    });
  }
  return found;
}
