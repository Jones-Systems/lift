// One made-up person, plan and history, shared by every screen. Nothing here is real and nothing is sent or kept.
import { addDays, monday, TODAY } from './dates';
import { learnSample } from '../areas/learn/sample';
import type { Facts, PlannedMove, Session, SetGoal, Workout } from './types';

const reps = (n: number, count: number, load: number | null = null): SetGoal[] => Array.from({ length: n }, () => ({ reps: count, load }));
const secs = (n: number, time: number): SetGoal[] => Array.from({ length: n }, () => ({ secs: time, load: null }));
const moves = (prefix: string, list: [id: string, sets: SetGoal[]][]): PlannedMove[] => list.map(([id, sets]) => ({ key: `${prefix}-${id}`, id, sets }));

const fullBody = (p: string) => moves(p, [
  ['goblet-squat', [{ reps: 10, load: 25 }, { reps: 8, load: 30 }, { reps: 8, load: 30 }]],
  ['supported-row', reps(3, 10, 25)],
  ['incline-push-up', reps(3, 8)],
  ['dumbbell-hinge', reps(2, 10, 30)],
  ['dead-bug', reps(2, 6)],
]);
const legs = (p: string) => moves(p, [
  ['split-squat', reps(3, 8)],
  ['floor-press', [{ reps: 10, load: 20 }, { reps: 10, load: 20 }, { reps: 8, load: 25 }]],
  ['glute-bridge', reps(3, 12)],
  ['calf-raise', reps(2, 15)],
  ['forearm-plank', secs(2, 30)],
]);
const hips = (p: string) => moves(p, [
  ['dumbbell-hinge', reps(3, 10, 30)],
  ['overhead-press', reps(3, 8, 15)],
  ['bent-over-row', reps(3, 10, 20)],
  ['step-up', reps(2, 8)],
  ['bird-dog', reps(2, 6)],
]);

const start = monday(TODAY);
const planned: Workout[] = [
  { id: 'w1-legs', name: 'Legs and press', date: start, minutes: 32, moves: legs('a'), done: 's-0-0' },
  { id: 'w1-full', name: 'Full body', date: addDays(start, 2), minutes: 35, moves: fullBody('b'), time: '7:30 AM' },
  { id: 'w1-hips', name: 'Hips and back', date: addDays(start, 4), minutes: 34, moves: hips('c') },
  { id: 'w2-legs', name: 'Legs and press', date: addDays(start, 7), minutes: 32, moves: legs('d') },
  { id: 'w2-full', name: 'Full body', date: addDays(start, 9), minutes: 35, moves: fullBody('e') },
  { id: 'w2-hips', name: 'Hips and back', date: addDays(start, 11), minutes: 34, moves: hips('f') },
];

/** Eleven weeks back to where the weights began, a little lighter each week further back, with two missed days and a few short sessions. */
function history(): Session[] {
  const out: Session[] = [], lighter = (sets: SetGoal[], weeks: number) => sets.map((s) => ({ ...s, load: s.load === null ? null : Math.max(5, s.load - Math.floor((weeks + 1) / 3) * 5) }));
  const kinds = [['Legs and press', legs, 31], ['Full body', fullBody, 34], ['Hips and back', hips, 33]] as const;
  for (let w = 0; w <= 11; w += 1) kinds.forEach(([name, make, minutes], i) => {
    const date = addDays(start, i * 2 - w * 7);
    if (date >= TODAY || (w === 3 && i === 2) || (w === 7 && i === 1)) return;
    out.push({ id: `s-${w}-${i}`, date, name, minutes: minutes + ((w * 7 + i * 3) % 6) - 2, moves: make('h').map((m, n) => ({ id: m.id, sets: lighter(m.sets, w).map((s, x, all) => (x === all.length - 1 && (w + n) % 4 === 1 && s.reps ? { ...s, reps: s.reps - 1 } : s)) })) });
    if (w % 3 === 1 && i === 1) out.push({ id: `s-${w}-short`, date: addDays(date, 1), name: 'Five minutes for hips', minutes: 5, snack: true, moves: [{ id: 'glute-bridge', sets: reps(2, 10) }, { id: 'hip-hinge', sets: reps(1, 10) }] });
  });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export const sample = (): Facts => ({
  profile: { name: 'Alex', units: 'lb', limits: [], onHold: false },
  prefs: { palette: 'day', text: 'standard', calm: false, rest: 75, spoken: false, hide: [] },
  workouts: planned.map((w) => ({ ...w })), sessions: history(), live: null, favorites: ['goblet-squat', 'supported-row'], cues: {}, areas: { learn: learnSample },
});
