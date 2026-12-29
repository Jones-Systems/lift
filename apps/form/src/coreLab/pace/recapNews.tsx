import { displayLoad } from '../../features/training/model';
import type { Profile } from '../contract';
import { insightFor, liftedKg, weeklyTotal } from '../demoStore';
import { longMinutes, plural, totalWeight, wholeWeight, type PaceSession } from './model';

const times = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];

/** One true, warm thing about this workout, from comparing it with the ones before. */
export function goodNews(record: PaceSession, history: readonly PaceSession[], profile: Profile): string {
  const workouts = history.filter(item => !item.snack);
  const { aim, unit } = profile;
  if (aim && record.savedAt >= aim.from) return insightFor(record, workouts, profile);
  const earlier = workouts.filter(item => item.id !== record.id && item.savedAt < record.savedAt);
  if (!earlier.length) return 'Your first workout is in the book. A good start.';
  // More reps with the same weight than last time, for the exercise that grew the most.
  const grown = record.plan.moves.flatMap(move => {
    const sets = record.entries.filter(entry => entry.moveId === move.id);
    if (!sets.length) return [];
    const same = (item: PaceSession) => item.entries.filter(entry => entry.moveId === move.id && entry.kg === sets[0].kg).map(entry => entry.reps);
    const before = earlier.find(item => same(item).length);
    if (!before) return [];
    const [was, now] = [Math.max(...same(before)), Math.max(...same(record))];
    return now > was ? [{ name: move.name.toLowerCase(), was, now, kg: sets[0].kg }] : [];
  }).sort((a, b) => b.now / b.was - a.now / a.was)[0];
  if (grown) {
    const held = grown.kg ? ` with ${displayLoad(grown.kg, unit)} ${unit}` : '';
    return `Your best ${grown.name} set${held} went from ${grown.was} to ${plural(grown.now, 'rep')}.`;
  }
  const last = earlier.find(item => item.plan.name === record.plan.name);
  const more = last ? liftedKg(record) - liftedKg(last) : 0;
  if (wholeWeight(more, unit) > 0) return `You lifted ${totalWeight(more, unit)} more than last time.`;
  const week = weeklyTotal(workouts.filter(item => item.savedAt <= record.savedAt), record.savedAt);
  if (week > 1) return `That is your ${times[week] ?? `${week}th`} workout of the week.`;
  const minutes = Math.round(workouts.filter(item => item.savedAt <= record.savedAt).reduce((sum, item) => sum + item.seconds, 0) / 60);
  return `That makes ${longMinutes(minutes)} of moving in all.`;
}
