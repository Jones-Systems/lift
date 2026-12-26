import { displayLoad, kgFromDisplay, loadLabel } from '../../../features/training/model';
import type { FigureMovement } from '../../../features/shared/illustration';
import type { Entry, Move, Plan, Profile, Session } from '../../contract';
import { library, makePlan, more, sameDay, skip, type Choice, type Drill } from '../../demoStore';

export type Target = { reps: number; kg: number };
/** The three workouts a week rotates through. */
type Kind = 'a' | 'b' | 'c';
/** One workout on one day. Today's is `a`, and a coming one is known by its date, so editing it changes that day only. */
export type Slot = string;
export type Ahead = { key: string; date: Date; slot: Slot; plan: Plan; /** Today's workout, moved to this day. */ moved?: boolean };
/** A short burst of movement outside a workout. It counts toward minutes, never toward weight. */
export type Snack = { id: string; at: number; seconds: number; name: string; movement: FigureMovement };
export type SnackIdea = { id: string; name: string; movement: FigureMovement; seconds: number; cue: string; rounds: string };

const extra = {
  split: ['split', 'Split squat', 'Lower your back knee straight down.'],
  overhead: ['overhead', 'Overhead press', 'Press up without arching your back.', { kg: 2.5, lb: 10 }],
  plank: ['plank', 'Plank', 'Press the floor away and keep breathing.'],
} satisfies Record<string, Drill>;
const catalog = { ...library, ...extra };
export type MoveId = keyof typeof catalog;
const extraCues: Record<keyof typeof extra, readonly string[]> = {
  split: ['Keep your front foot flat.', 'Hold a chair or wall if you like.'],
  overhead: ['Squeeze your seat for a steady base.', 'Bring the weights down to your shoulders.'],
  plank: ['Make one long line from head to heels.', 'Drop to your knees whenever you like.'],
};
const areas: Record<MoveId, string> = {
  squat: 'Legs', goblet: 'Legs', split: 'Legs', bridge: 'Hips', hinge: 'Hips', calf: 'Calves',
  push: 'Chest and arms', press: 'Chest and arms', floor: 'Chest and arms', overhead: 'Shoulders',
  row: 'Back', curl: 'Arms', core: 'Middle', plank: 'Middle',
};
const alike: Record<MoveId, readonly MoveId[]> = {
  squat: ['goblet', 'split', 'bridge', 'calf'], goblet: ['squat', 'split', 'bridge', 'hinge'], split: ['squat', 'bridge', 'goblet', 'calf'],
  bridge: ['hinge', 'squat', 'core', 'split'], hinge: ['bridge', 'squat', 'row', 'split'], calf: ['squat', 'split', 'bridge'],
  push: ['press', 'floor', 'overhead', 'curl'], press: ['push', 'floor', 'overhead', 'curl'], floor: ['push', 'press', 'plank', 'overhead'],
  overhead: ['press', 'push', 'curl', 'row'], row: ['curl', 'push', 'hinge', 'press'], curl: ['row', 'press', 'overhead', 'push'],
  core: ['plank', 'bridge', 'calf'], plank: ['core', 'bridge', 'push'],
};
const isMove = (id: string): id is MoveId => id in catalog;
export const areaOf = (move: Pick<Move, 'id'>) => isMove(move.id) ? areas[move.id] : 'Whole body';

function allowed(id: MoveId, profile: Profile) {
  if (profile.avoid === 'pause' || (catalog[id] as Drill)[3] && (profile.equipment === 'bodyweight' || profile.experience === 'new')) return false;
  const away: readonly string[] = profile.avoid === 'none' ? [] : [...skip[profile.avoid], ...(profile.avoid === 'knees' ? ['split'] : profile.avoid === 'shoulders' ? ['overhead', 'plank'] : [])];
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

export const targetsOf = (move: Move): Target[] =>
  Array.from({ length: move.sets }, (_, i) => move.targets?.[i] ?? { reps: move.reps, kg: move.weighted ? move.kg : 0 });

/** The dumbbells people own step by 5 lb or 2.5 kg, so planned weights do too. */
export const dumbbellStep = (unit: Profile['unit']) => unit === 'lb' ? 5 : 2.5;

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
  c: { name: 'Back, arms and middle', reason: 'A tall back and a strong middle.', ids: ['row', 'press', 'plank', 'curl', 'push', 'core', 'bridge'] },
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

export type DayMark = { date: Date; today: boolean; done: boolean; planned: boolean; snack: boolean };
/** This calendar week, Monday first. */
export function weekMarks(profile: Profile, history: readonly Session[], snacks: readonly Snack[], now: number, moved = 0): DayMark[] {
  const today = new Date(now);
  return Array.from({ length: 7 }, (_, i) => {
    const date = dayFrom(now, i - weekday(today));
    const at = date.getTime();
    const isToday = sameDay(at, now);
    return {
      date, today: isToday,
      done: history.some(item => item.savedAt && sameDay(item.savedAt, at)),
      snack: snacks.some(item => sameDay(item.at, at)),
      planned: profile.avoid !== 'pause' && (isToday ? !moved : at > now && (profile.days.includes(i) || (!!moved && sameDay(at, dayFrom(now, moved).getTime())))),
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
  { id: 'rise', name: 'Heel raises', movement: 'calf', seconds: 60, cue: 'Rise slowly while the kettle boils.', rounds: 'One easy minute' },
  { id: 'wall', name: 'Wall push-ups', movement: 'wallpush', seconds: 60, cue: 'Lean in, then press the wall away.', rounds: 'One easy minute' },
  { id: 'sit', name: 'Sit to stand', movement: 'squat', seconds: 120, cue: 'Use a chair. Stand tall each time.', rounds: 'Two gentle minutes' },
  { id: 'hips', name: 'Hip lifts', movement: 'bridge', seconds: 120, cue: 'Lift, breathe out, lower slowly.', rounds: 'Two gentle minutes' },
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
    return { id: `snack-${i}`, at: date.getTime(), seconds: idea.seconds * (1 + i % 3), name: idea.name, movement: idea.movement };
  });
}
