import type { Movement } from '../athlete/contract';
import type { Aim, Move, Preferences, Routine, Session, Setup } from '../port';
import { civil, monday } from '../dates';
import { guides } from '../catalog';
import { kgFromDisplay } from '../../features/training/model';

export const initialSetup: Setup = {
  aim: 'strength', minutes: 20, gear: 'dumbbells', days: [1, 3, 5], experience: 'returning',
  unit: 'lb', practiceKg: kgFromDisplay(20, 'lb'), practiceReps: 8,
};
export const initialPrefs: Preferences = {
  unit: 'lb', restSeconds: 60, reducedMotion: false, largeText: false, advanced: false, speak: false, rate: 1,
};
export const aims: Record<Aim, string> = {
  strength: 'Get stronger', movement: 'Move more easily', muscle: 'Build muscle', consistency: 'Make time for movement',
};
export const rationale: Record<Aim, string> = {
  strength: 'Repeat the same lifts so you can see changes in weight and reps.',
  movement: 'Practise familiar actions like standing up, reaching and pushing.',
  muscle: 'Keep a record of sets and reps so you can build up your weekly work.',
  consistency: 'Keep a short option ready for busy days. The rest of your week stays in place.',
};
export const weighted = (id: Movement) => ['goblet-squat', 'dumbbell-hinge', 'supported-row', 'floor-press', 'overhead-press', 'bicep-curl'].includes(id);

export function asMove(id: Movement, key: string, setup: Setup, sets: number, restSeconds: number): Move {
  const gear = weighted(id);
  const reps = id === 'goblet-squat' ? setup.practiceReps : setup.experience === 'new' ? 6 : setup.aim === 'muscle' ? 10 : 8;
  return { ...guides[id], key, sets, reps, restSeconds,
    kind: gear ? 'weighted' : 'unloaded', kg: gear ? setup.practiceKg : null };
}

/** Local illustrations of scheduling choices, never submitted as prescriptions. */
export function routineFor(setup: Setup, restSeconds = 60, history: Session[] = [], today = civil()): Routine {
  if (setup.minutes === 5) {
    const regular = routineFor({ ...setup, minutes: 20 }, restSeconds);
    return shorter(regular, history, today);
  }
  const loaded = setup.gear === 'dumbbells';
  const squat = loaded ? 'goblet-squat' : 'bodyweight-squat';
  const press = loaded ? 'floor-press' : 'wall-push-up';
  const sequence: Movement[] = loaded
    ? [squat, 'supported-row', press, 'dumbbell-hinge', 'overhead-press', 'dead-bug']
    : [squat, press, 'glute-bridge', 'dead-bug', 'split-squat', 'calf-raise'];
  if (setup.aim === 'movement') sequence.splice(1, 5, press, 'glute-bridge', 'calf-raise', 'split-squat', 'dead-bug');
  if (setup.aim === 'muscle' && loaded) sequence.splice(4, 2, 'bicep-curl', 'overhead-press');
  const length = setup.minutes === 30 ? 6 : 4;
  const sets = setup.minutes >= 20 ? 2 : 1;
  return {
    id: 'sample-plan', name: 'Full body', minutes: setup.minutes,
    moves: sequence.slice(0, length).map((id, i) => asMove(id, 'm' + i, setup, sets, restSeconds)),
    note: rationale[setup.aim],
  };
}

// Count confirmed work, including partial sessions. A set recorded for a
// different exercise in the same plan slot cannot count for its replacement.
export function shorter(plan: Routine, history: Session[] = [], today = civil()): Routine {
  const start = monday(today);
  const done = new Map<string, number>();
  for (const session of history) {
    if (!session.completedAt) continue;
    const day = civil(session.completedAt);
    if (day < start || day > today) continue;
    for (const move of session.routine.moves) {
      const sets = session.sets.filter(row => row.key === move.key).length;
      if (sets > 0) done.set(move.id, (done.get(move.id) ?? 0) + sets);
    }
  }
  const count = (m: Move) => done.get(m.id) ?? 0;
  const active = plan.moves.some(m => count(m) > 0);
  const pair = [...plan.moves].sort((a, b) => count(a) - count(b)).slice(0, 2);
  return { ...plan, name: 'Quick block', minutes: 5,
    moves: pair.map(move => ({ ...move, sets: 1 })),
    note: active ? 'One set each, with priority for the movements you’ve logged least this week.'
      : 'Start with one set of each movement. The next block will make room for the rest of your plan.' };
}
