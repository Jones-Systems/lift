// What a workout is for, in someone's own life. The reasons come from the start, in the order they were picked
// (`areas.first.reasons`), and the everyday goals from their own list. Nothing here promises a result: it names the same everyday
// thing the movement looks like.
import { keptOf, thingOf } from '../../../whole/areas/learn/data';
import type { Facts } from '../../../whole/core/types';
import { reasonOf, type ReasonId } from '../../../whole/paywall/reasons';

/** The sample person's own. Someone who just started has what they picked. */
const SAMPLES: readonly ReasonId[] = ['travel', 'grandkids'];
export const reasonsIn = (f: Pick<Facts, 'areas'>): readonly ReasonId[] => (f.areas.first as { reasons?: ReasonId[] } | undefined)?.reasons ?? SAMPLES;
export const withReasons = (f: Facts, reasons: readonly ReasonId[]): Facts => ({ ...f, areas: { ...f.areas, first: { ...f.areas.first, reasons: [...reasons] } } });

/** What each movement is like in an ordinary week. Starts with a capital; stands alone. */
const everyday: Record<string, string> = {
  'sit-to-stand': 'Getting up from a chair', 'bodyweight-squat': 'Sitting down and standing up', 'goblet-squat': 'Stairs and low chairs', 'wall-sit': 'Legs that hold you up', 'step-up': 'Climbing stairs', 'split-squat': 'Getting up off the floor', 'reverse-lunge': 'Kneeling down and back up', 'calf-raise': 'Reaching a high shelf', 'single-leg-calf-raise': 'Walking uphill', 'single-leg-sit': 'Getting out of a low car', 'single-leg-squat': 'Strong, steady legs',
  'hip-hinge': 'Picking things up', 'dumbbell-hinge': 'Lifting bags off the floor', 'single-leg-deadlift': 'Reaching down, steady', 'glute-bridge': 'Stairs and hills', 'single-leg-bridge': 'Hills, one leg at a time', 'side-leg-lift': 'Stepping sideways, steady', 'bridge-march': 'Long walks',
  'wall-push-up': 'Pushing a heavy door', 'incline-push-up': 'Pushing yourself up', 'knee-push-up': 'Pushing up off the floor', 'push-up': 'Pushing up off the floor', 'floor-press': 'Pushing heavy things away', 'one-arm-push-up': 'A strong push',
  'supported-row': 'Pulling a full bin', 'bent-over-row': 'Lifting bags from the trunk', 'back-lift': 'Standing tall', 'reverse-fly': 'Standing tall', 'long-arm-back-lift': 'Reaching far forward',
  'overhead-press': 'Putting things up high', 'side-raise': 'Reaching out to the side', 'hammer-curl': 'Lifting a full jug', 'bicep-curl': 'Groceries onto the counter', 'triceps-kickback': 'Pushing up from an armchair', 'overhead-triceps': 'Taking things down from a shelf',
  'standing-march': 'Stepping over things', 'suitcase-carry': 'One heavy bag', 'toe-taps': 'A steady back', 'dead-bug': 'A steady back', 'bird-dog': 'Staying balanced', 'knee-plank': 'A steady middle', 'forearm-plank': 'A steady middle', 'plank-leg-lift': 'A steady middle',
};
/** The same movements, in the life someone said this is for. */
const theirs: Partial<Record<ReasonId, Record<string, string>>> = {
  travel: { 'goblet-squat': 'Stairs all day long', 'step-up': 'Old city stairs', 'bodyweight-squat': 'Up from every café chair', 'sit-to-stand': 'Up from every café chair', 'calf-raise': 'Walking all day', 'single-leg-calf-raise': 'Steep streets', 'glute-bridge': 'Walking all day', 'bridge-march': 'Walking all day', 'split-squat': 'Steep streets', 'reverse-lunge': 'Steep streets', 'overhead-press': 'Your bag into the overhead bin', 'overhead-triceps': 'Your bag down from the bin', 'dumbbell-hinge': 'Lifting your suitcase', 'hip-hinge': 'Lifting your suitcase', 'suitcase-carry': 'Carrying your suitcase', 'supported-row': 'Pulling your suitcase', 'bent-over-row': 'Bags out of the trunk', 'hammer-curl': 'Carrying your bags', 'bicep-curl': 'Carrying your bags', 'standing-march': 'Steps onto the train', 'dead-bug': 'A steady back in a long seat' },
  grandkids: { 'goblet-squat': 'Down to their height and up again', 'bodyweight-squat': 'Down to their height and up again', 'split-squat': 'Up from the floor after playing', 'reverse-lunge': 'Kneeling down to play', 'dumbbell-hinge': 'Picking them up', 'hip-hinge': 'Picking them up', 'supported-row': 'Holding them close', 'bent-over-row': 'Lifting them out of the crib', 'bicep-curl': 'Carrying them', 'hammer-curl': 'Carrying them', 'overhead-press': 'Lifting them up high', 'incline-push-up': 'Up from the floor after playing', 'knee-push-up': 'Up from the floor after playing', 'push-up': 'Up from the floor after playing', 'wall-push-up': 'Pushing the swing', 'floor-press': 'Pushing the swing', 'suitcase-carry': 'A child on one hip', 'step-up': 'Running up after them', 'calf-raise': 'Running after them', 'standing-march': 'Stepping over the toys', 'glute-bridge': 'Running after them' },
  everyday: { 'goblet-squat': 'Stairs and low chairs', 'dumbbell-hinge': 'Heavy bags off the floor', 'supported-row': 'Pulling the bin to the curb', 'overhead-press': 'The top shelf' },
  sport: { 'split-squat': 'A strong stride', 'reverse-lunge': 'A strong stride', 'goblet-squat': 'Power from your legs', 'bodyweight-squat': 'Power from your legs', 'step-up': 'Hills and trails', 'calf-raise': 'Quick feet', 'single-leg-calf-raise': 'Quick feet', 'side-leg-lift': 'Quick steps sideways', 'single-leg-deadlift': 'Balance on one leg', 'dumbbell-hinge': 'Power from your hips', 'hip-hinge': 'Power from your hips', 'glute-bridge': 'Power from your hips', 'supported-row': 'A strong pull', 'bent-over-row': 'A strong pull', 'reverse-fly': 'A strong swing', 'dead-bug': 'A steady middle as you turn', 'bird-dog': 'Balance as you move', 'forearm-plank': 'A steady middle as you turn', 'knee-plank': 'A steady middle as you turn', 'suitcase-carry': 'Carrying your gear' },
};
/** "For long days out": a reason as a title. */
const title: Record<ReasonId, string> = { travel: 'For long days out', grandkids: 'For the kids', everyday: 'For everyday things', sport: 'For your sport', stronger: 'For getting stronger', unsure: 'For everyday life' };
export const reasonTitle = (id: ReasonId) => title[id];

export type Life = { words: string; /** Whose it is: a reason they picked, a goal of their own, or an ordinary week. */ from: 'reason' | 'goal' | 'week'; reason?: ReasonId; goal?: string };
/** What one movement helps with: in the life they picked, then a goal of their own, then an ordinary week. */
export function lifeFor(f: Pick<Facts, 'areas'>, id: string, first?: ReasonId): Life {
  for (const reason of first ? [first, ...reasonsIn(f)] : reasonsIn(f)) { const words = theirs[reason]?.[id]; if (words) return { words, from: 'reason', reason }; }
  const kept = keptOf(f), goal = kept.goals.find((x) => { const t = thingOf(kept, x); return t && (t.move === id || t.helps.includes(id)); });
  return goal ? { words: thingOf(kept, goal)!.name, from: 'goal', goal } : { words: everyday[id] ?? 'A strong, steady body', from: 'week' };
}
export type Lives = { reason: ReasonId; /** "For long days out" */ title: string; /** One for each movement that serves it, without repeats. */ words: string[]; /** Those movements. */ moves: string[] };
/** The reasons a workout serves, the strongest first. Two that serve it equally keep the order they were picked in. */
export function livesOf(f: Pick<Facts, 'areas'>, moves: readonly { id: string }[]): Lives[] {
  const ids = [...new Set(moves.map((m) => m.id))], picked = reasonsIn(f);
  const list = picked.map((reason) => { const own = theirs[reason], on = own ? ids.filter((id) => own[id]) : ids, words = on.map((id) => own?.[id] ?? everyday[id]).filter(Boolean); return { reason, title: title[reason], words: [...new Set(words)], moves: on }; }).filter((x) => x.moves.length);
  return list.sort((a, b) => b.moves.length - a.moves.length);
}
/** The one a workout is mostly for. Workouts in a week take turns, so each reason leads one where it can. */
export function lifeOf(f: Pick<Facts, 'areas' | 'workouts'>, w: { id?: string; date?: string; moves: readonly { id: string }[] }): Lives | undefined {
  const list = livesOf(f, w.moves); if (list.length < 2 || !w.date) return list[0];
  const day = w.date, from = f.workouts.filter((x) => Math.abs(Date.parse(x.date) - Date.parse(day)) < 7 * 864e5 && x.date < day).length, close = list.filter((x) => x.moves.length * 2 >= list[0].moves.length);
  return reasonsInOrder(f, close)[from % close.length];
}
const reasonsInOrder = (f: Pick<Facts, 'areas'>, list: readonly Lives[]) => { const order = reasonsIn(f); return [...list].sort((a, b) => order.indexOf(a.reason) - order.indexOf(b.reason)); };
/** "Stairs all day long, your suitcase and walking all day" */
export const sayLives = (x: Lives, most = 2) => { const words = x.words.slice(0, most).map((w, i) => (i ? w[0].toLowerCase() + w.slice(1) : w)); return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0]; };
export { reasonOf, type ReasonId };
