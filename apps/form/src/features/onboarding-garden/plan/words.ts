// Plain words for sets, days and people's own answers, worked out from the plan.
import { buildWeek, dayCount, DAY_NAMES, planReason, type Answers, type Move, type Workout } from '../model';
import type { FlowerKind } from '../tokens';
import { GOALS } from '../model';

const range = (values: readonly string[]): string => {
  const first = values[0] ?? '';
  if (values.every((value) => value === first)) return first;
  const parts = values.map((value) => /^(\d+)\s*(.*)$/.exec(value));
  if (parts.some((part) => !part)) return first;
  const numbers = parts.map((part) => Number(part?.[1]));
  return `${Math.min(...numbers)} to ${Math.max(...numbers)} ${parts[0]?.[2] ?? ''}`.trim();
};

/** "3 sets · 8 to 10 reps · Bodyweight" */
export function setsLine(move: Move): string {
  const count = move.sets.length;
  return `${count} ${count === 1 ? 'set' : 'sets'} · ${range(move.sets.map((set) => set.reps))} · ${range(move.sets.map((set) => set.load))}`;
}

export const isLoaded = (move: Move): boolean => move.sets.some((set) => set.load !== 'Bodyweight' && set.load !== 'Light band');

/** The first two sentences: what the plan is made of, and how it begins. */
export function shortReason(answers: Answers): string {
  return (planReason(answers).match(/[^.]+\./g) ?? []).slice(0, 2).join('').trim();
}

export function movements(count: number): string {
  return `${count} ${count === 1 ? 'movement' : 'movements'}`;
}

/** The flower standing in each workout's spot: plants take turns through the person's goals. */
export function flowerOf(answers: Answers, turn: number): FlowerKind {
  const goals = answers.goals;
  const goal = goals.length ? goals[turn % goals.length] : 'everyday';
  return GOALS.find((option) => option.id === goal)?.flower ?? 'sunflower';
}

export type FirstOne = Readonly<{ workout: Workout; index: number }>;
/** The first workout that has something in it. */
export function firstWithMoves(answers: Answers): FirstOne | null {
  const week = buildWeek(answers);
  const index = week.findIndex((workout) => workout.moves.length > 0);
  return index === -1 ? null : { workout: week[index], index };
}

/** What the look-ahead says at each stop. Only counts workouts; it never promises how a body will change. */
export function aheadWords(answers: Answers, week: number): string {
  const done = dayCount(answers) * week;
  const count = `${done} ${done === 1 ? 'workout' : 'workouts'}`;
  if (week === 0) return 'Today, every bud is waiting. Roll the sun along to look ahead.';
  if (week === 1) return `After week 1, if you do your ${count}: the first flowers open.`;
  if (week === 2) return `After week 2, with ${count} done: wider flowers, and buds beside them.`;
  if (week === 3) return `After week 3, with ${count} done: the ground starts to fill in.`;
  return `After week 4, with ${count} done: a full bed. Miss one, and nothing wilts.`;
}

export const dayOf = (workout: Workout): string => DAY_NAMES[workout.day];

export type EasySet = Readonly<{ total: number; act: string; unit: string; lead: string }>;
/** The guided first set: one easy set of the first movement, never more than eight taps. */
export function easySet(move: Move): EasySet {
  const reps = move.sets[0]?.reps ?? '8 reps';
  const number = Number(/\d+/.exec(reps)?.[0] ?? 8);
  if (reps.includes('step')) return { total: 6, act: '5 more steps', unit: 'lots of 5 steps', lead: 'Tap after every five steps.' };
  if (reps.includes('side')) return { total: Math.min(8, number), act: 'Both sides done', unit: 'on each side', lead: 'Tap once you’ve done both sides.' };
  return { total: Math.min(8, number), act: 'I did one', unit: 'reps', lead: 'Tap after each one.' };
}
