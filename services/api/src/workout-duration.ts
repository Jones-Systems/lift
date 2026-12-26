import { z } from 'zod';

export const workoutDurationPrefix = 'workout-duration:';
export const workoutDurationRecord = z.object({ sessionRevision: z.number().int().min(1), durationMinutes: z.number().int().min(2).nullable() }).strict();

export function activeWorkoutMinutes(startedAt: string, confirmedTimes: readonly string[]): number | null {
  const start = Date.parse(startedAt);
  if (!Number.isFinite(start)) return null;
  const times = confirmedTimes.map(time => Date.parse(time)).filter(time => time >= start).sort((a, b) => a - b);
  if (!times.length) return null;
  let previous = start, active = 2 * 60_000;
  for (const time of times) {
    const gap = time - previous;
    if (gap <= 60 * 60_000) active += gap;
    previous = time;
  }
  return Math.round(active / 60_000);
}
