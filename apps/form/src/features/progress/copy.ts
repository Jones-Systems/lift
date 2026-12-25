// Trends screen strings. Statements of what was logged only: never a cause, a promise or a target.
import type { MovementGroup } from '../../api/domain';
import type { ServerError } from '../training/model';
import { TC, trainingErrorCopy } from '../training/copy';

export const PC = {
  title: 'Trends',
  entry: 'Trends and records',
  entryDetail: 'Totals over time, your streak and your best sets',
  empty: 'Finish a workout and your totals, streak and records start here.',
  zoneUnavailable: 'Form couldn’t read this phone’s time zone, so it can’t sort workouts into weeks. Check Date & Time in your phone’s settings, then try again.',
  otherPeriod: 'This phone’s date doesn’t match Form’s, so this week’s numbers aren’t shown. Form checks again every minute. If this stays, look at Date & Time in your phone’s settings.',
  unsupported: 'Trends isn’t available from Form’s server yet. Your workouts and totals are still under Progress.',
  streakNone: 'Finish a workout this week to start a streak.',
  streakOpen: 'Finish a workout this week to add to it.',
  streakActive: 'You’ve finished a workout this week.',
  notLoaded: 'This part didn’t load.',
  recordsEmpty: 'Your best sets appear here once you log a set with weight.',
  recordsShown: (n: number) => `Showing ${n} ${n === 1 ? 'record' : 'records'}`,
  liftShown: (name: string) => `Showing ${name}`,
  recordsLimit: (n: number) => `Showing your ${n} most recent records.`,
  recordsUnknown: 'Sets without a recorded weight aren’t compared.',
  first: 'First logged',
  estimated: (maxReps: number) => `Estimated one-rep max is worked out from sets of 1 to ${maxReps} reps. It’s an estimate, not a tested lift.`,
  liftEmpty: 'No confirmed sets for this movement yet.',
  groupsEmpty: 'No sets logged this week yet.',
  groupsBasis: (min: number, max: number) => `The shaded band is a typical range of ${min}–${max} sets a week. It’s general guidance, not a plan for you. One set can count for more than one group.`,
  partial: 'Some sets have no recorded reps or weight, so those totals aren’t shown.',
} as const;

export const GROUP_NAMES: Record<MovementGroup, string> = {
  quads: 'Quads', glutes: 'Glutes', hamstrings: 'Hamstrings', chest: 'Chest', shoulders: 'Shoulders', triceps: 'Triceps',
  back: 'Back', biceps: 'Biceps', calves: 'Calves',
};

export function trendsErrorCopy(error: ServerError): string {
  if (error.status === 404) return PC.unsupported;
  return error.code === 'invalid_zone' ? PC.zoneUnavailable : error.code === 'other_period' ? PC.otherPeriod : trainingErrorCopy(error, false);
}

