// Plain words for sets, days and people's own answers, worked out from the plan.
import { buildWeek, DAY_NAMES, GOALS, planReason, trialMove, type Answers, type Move, type Workout } from '../model';
import type { FlowerKind } from '../tokens';

const range = (values: readonly string[]): string => {
  const first = values[0] ?? '';
  if (values.every((value) => value === first)) return first;
  const parts = values.map((value) => /^(\d+)\s*(.*)$/.exec(value));
  if (parts.some((part) => !part)) return first;
  const numbers = parts.map((part) => Number(part?.[1]));
  return `${Math.min(...numbers)} to ${Math.max(...numbers)} ${parts[0]?.[2] ?? ''}`.trim();
};

/** Keeps "push-up" whole when a line is too narrow for the full name. */
export const whole = (name: string): string => name.replace(/-/g, '\u2060-\u2060');

/** Keeps a number and its unit on one line. */
const together = (words: string): string => words.replace(/ /g, '\u00A0');

/** "3 sets · 8 to 10 reps · Bodyweight" */
export function setsLine(move: Move): string {
  const count = move.sets.length;
  return [`${count} ${count === 1 ? 'set' : 'sets'}`, range(move.sets.map((set) => set.reps)), range(move.sets.map((set) => set.load))].map(together).join(' · ');
}

/** "3 sets of 8 to 10 reps", for places where the load has its own line. */
export const setsOf = (move: Move): string => `${move.sets.length} ${move.sets.length === 1 ? 'set' : 'sets'} of ${together(range(move.sets.map((set) => set.reps)))}`;
export const loadOf = (move: Move): string => range(move.sets.map((set) => set.load));

export const isLoaded = (move: Move): boolean => move.sets.some((set) => set.load !== 'Bodyweight' && set.load !== 'Light band');

/** The first sentences of the reason: what the plan is made of, then how it begins. */
export function shortReason(answers: Answers, sentences: number): string {
  return (planReason(answers).match(/[^.]+\./g) ?? []).slice(0, sentences).join('').trim();
}

export function movements(count: number): string {
  return `${count}\u00A0${count === 1 ? 'movement' : 'movements'}`;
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
  const done = buildWeek(answers).filter((workout) => workout.moves.length > 0).length * week;
  return week === 0 ? 'See the next four weeks' : `After ${done} ${done === 1 ? 'workout' : 'workouts'}`;
}

export const dayOf = (workout: Workout): string => DAY_NAMES[workout.day];

/** "4 movements", or "4 to 5 movements" when the workouts differ. Always counted from what was built. */
export function builtMoves(week: readonly Workout[]): string {
  const counts = week.map((workout) => workout.moves.length).filter((count) => count > 0);
  if (!counts.length) return 'No movements yet';
  const low = Math.min(...counts);
  const high = Math.max(...counts);
  return low === high ? movements(low) : `${low} to ${movements(high)}`;
}

/** The practice set: the first movement in its bodyweight form, because nobody has warmed up yet. */
export function trialFor(answers: Answers): (FirstOne & Readonly<{ move: Move }>) | null {
  const first = firstWithMoves(answers);
  return first ? { ...first, move: trialMove(first.workout.moves[0].id, answers) } : null;
}

/** The plan in one line: how often and how long. */
export function planLine(answers: Answers): string {
  const week = buildWeek(answers).filter((workout) => workout.moves.length > 0);
  if (!week.length) return 'There is nothing to start until this has been checked.';
  return week.length === 1 ? `One workout a week, about ${week[0].minutes} minutes.` : `${week.length} workouts a week, about ${week[0].minutes} minutes each.`;
}

/** What was done in the practice set, as a plain fact: "8 reps of sit to stand, bodyweight only." */
export function doneLine(move: Move): string {
  return `${together(move.sets[0]?.reps ?? '')} of ${move.name.toLowerCase()}, bodyweight only.`;
}

export type EasySet = Readonly<{ total: number; act: string; unit: string; lead: string }>;
/** The guided first set: one easy set of the first movement, never more than eight taps. */
export function easySet(move: Move): EasySet {
  const reps = move.sets[0]?.reps ?? '8 reps';
  const number = Number(/\d+/.exec(reps)?.[0] ?? 8);
  if (reps.includes('step')) return { total: 6, act: '5 steps done', unit: 'lots of 5 steps', lead: 'Tap after every five steps.' };
  if (reps.includes('side')) return { total: Math.min(8, number), act: 'Both sides done', unit: 'on each side', lead: 'Tap once you’ve done both sides.' };
  return { total: Math.min(8, number), act: 'Rep done', unit: 'reps', lead: 'Tap after each one.' };
}
