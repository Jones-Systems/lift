import type { PlannedMove, PlannedSet, PlannedWorkout, Prefs } from '../contract';
import { inUnit, weigh } from './weight';
import { movementById } from './movements';

/** What a host app would supply. Made up, and kept on this device. */
const sets = (count: number, reps: number | null, load: number | null, seconds: number | null = null): PlannedSet[] =>
  Array.from({ length: count }, () => ({ reps, seconds, load }));
const move = (key: string, id: string, list: PlannedSet[]): PlannedMove => ({ key, id, sets: list });

const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function dayName(offset: number, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : names[date.getDay()];
  return { label, iso: [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-') };
}
export function sampleWorkouts(): PlannedWorkout[] {
  const [today, next, later] = [dayName(0), dayName(2), dayName(4)];
  return [
    { id: 'w1', name: 'Full body', day: today.label, date: today.iso, minutes: 20, moves: [
      move('a', 'goblet-squat', [{ reps: 10, seconds: null, load: 15 }, { reps: 8, seconds: null, load: 20 }, { reps: 8, seconds: null, load: 20 }]),
      move('b', 'supported-row', sets(3, 8, 20)), move('c', 'wall-push-up', sets(2, 10, null)), move('d', 'dead-bug', sets(2, 6, null))] },
    { id: 'w2', name: 'Legs and balance', day: next.label, date: next.iso, minutes: 15, moves: [
      move('a', 'bodyweight-squat', sets(2, 10, null)), move('b', 'glute-bridge', sets(2, 10, null)), move('c', 'calf-raise', sets(2, 12, null))] },
    { id: 'w3', name: 'Arms and core', day: later.label, date: later.iso, minutes: 15, moves: [
      move('a', 'overhead-press', sets(2, 8, 10)), move('b', 'bicep-curl', sets(2, 10, 10)), move('c', 'forearm-plank', sets(2, null, null, 20))] },
  ];
}
export const samplePrefs: Prefs = { textSize: 0, calm: false, unit: 'lb', rest: 60, spoken: false, notes: true, view: 'pictures', sort: 'area', limits: false };
export const sampleFavourites = ['goblet-squat', 'glute-bridge', 'supported-row'];

/** "10 lb each" when there is one in each hand. */
export const held = (id: string, load: number | null, unit: Prefs['unit']) =>
  load === null ? 'bodyweight' : weigh(load, unit) + (movementById[id]?.loadLabel.startsWith('Each') ? '\u00a0each' : '');
/** "3 sets · 8 to 10 reps · 15 to 20 lb", always saying bodyweight when there is no weight. */
export function setsLine(planned: PlannedMove, unit: Prefs['unit'] = 'lb') {
  const span = (values: number[]) => {
    const low = Math.min(...values), high = Math.max(...values);
    return low === high ? String(low) : `${low} to ${high}`;
  };
  const count = planned.sets.length;
  const reps = planned.sets.flatMap(s => s.reps ?? []), seconds = planned.sets.flatMap(s => s.seconds ?? []), loads = planned.sets.flatMap(s => s.load ?? []);
  const side = movementById[planned.id]?.perSide ? ' each\u00a0side' : '';
  return [`${count} ${count === 1 ? 'set' : 'sets'}`, seconds.length ? span(seconds) + ' seconds' + side : span(reps) + ' reps' + side,
    loads.length ? [...new Set([Math.min(...loads), Math.max(...loads)])].map((load, i, all) => i < all.length - 1 ? String(inUnit(load, unit)) : held(planned.id, load, unit)).join(' to ') : 'bodyweight'].join(' · ');
}
