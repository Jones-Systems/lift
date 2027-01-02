// What it is all for: the real-life reasons picked at the start, in the order they were picked. The first one leads the plan, the
// membership page and the words on this person's own page. They live in `areas.first.reasons`.
import { buildPlan, goalOf, resultOf, restOf, SAMPLE, START, type Answers, type GoalId, type Plan } from '../../whole/first/why/model';
import { TODAY } from '../../whole/core/dates';
import type { Facts, FirstResult } from '../../whole/core/types';
import { REASONS, reasonOf, type ReasonId } from '../../whole/paywall/reasons';

/** Each reason with the movement that shows it, and the part of the planner that serves it. */
export const serves: Record<ReasonId, { move: string; goal: GoalId; /** Why that movement, in this life. */ does: string }> = {
  travel: { move: 'step-up', goal: 'stairs', does: 'Step-ups are old city stairs, practiced slowly.' },
  grandkids: { move: 'dumbbell-hinge', goal: 'family', does: 'This is how you pick a child up off the floor.' },
  everyday: { move: 'sit-to-stand', goal: 'independent', does: 'This is getting up from a low chair, with your legs alone.' },
  sport: { move: 'split-squat', goal: 'sport', does: 'One leg at a time, the way you hike, swing and turn.' },
  stronger: { move: 'goblet-squat', goal: 'stronger', does: 'Your legs and hips hold your biggest muscles.' },
  unsure: { move: 'bodyweight-squat', goal: 'stronger', does: 'A bit of everything, so you find what you like.' },
};
/** Picking keeps the order. "Not sure yet" stands alone. */
export const pickReason = (list: readonly ReasonId[], id: ReasonId): ReasonId[] => (list.includes(id) ? list.filter((x) => x !== id) : id === 'unsure' ? ['unsure'] : [...list.filter((x) => x !== 'unsure'), id]);

/** The sample person's own. Someone who just started has what they picked. */
const SAMPLES: readonly ReasonId[] = ['travel', 'grandkids'];
export const reasonsIn = (f: Pick<Facts, 'areas'>): readonly ReasonId[] => (f.areas.first as { reasons?: ReasonId[] } | undefined)?.reasons ?? SAMPLES;
export const withReasons = (f: Facts, reasons: readonly ReasonId[]): Facts => ({ ...f, areas: { ...f.areas, first: { ...f.areas.first, reasons: [...reasons] } } });
/** "long days out and keeping up with the kids" */
export const sayReasons = (list: readonly ReasonId[], most = 2) => { const words = list.slice(0, most).map((id) => reasonOf(id).echo); return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? ''; };
/** What someone said, as reasons. */
export const hearReasons = (text: string): ReasonId[] => { const t = text.toLowerCase(), tests: [ReasonId, RegExp][] = [['travel', /travel|trip|walk all day|days? out|vacation|italy|city|cities/], ['grandkids', /kid|child|grand|toddler|baby|family/], ['everyday', /stair|bag|chair|grocer|every ?day|easier|house/], ['sport', /sport|golf|tennis|hik|garden|danc|ski|run|swim|cycl|pickle|hobby/], ['stronger', /strong|muscle|strength/]], hit = tests.filter(([, x]) => x.test(t)).sort((a, b) => t.search(a[1]) - t.search(b[1])).map(([id]) => id); return hit.length ? hit : /not sure|don.t know|no idea/.test(t) ? ['unsure'] : []; };

/* ---------------- the first answers ---------------- */

export type Told = Answers & { reasons: readonly ReasonId[]; /** Reminders on workout days start on, and are easy to turn off. */ remindOn: boolean; /** Minutes after midnight. */ remindAt: number };
export const nothing: Told = { ...START, reasons: [], remindOn: true, remindAt: 450 };
export const sampleTold: Told = { ...SAMPLE, name: 'Alex', reasons: SAMPLES, goals: ['stairs', 'family'], areas: ['shoulder'], gear: { home: ['dumbbells', 'bench', 'chair', 'step'], gym: [], outdoors: ['stairs'] }, remindOn: true, remindAt: 450 };
export const goalsFor = (reasons: readonly ReasonId[]): GoalId[] => [...new Set(reasons.map((id) => serves[id].goal))];
/** The planner speaks of its own goals. Here it speaks of what this person picked. */
const inTheirWords = (words: string, reasons: readonly ReasonId[]) => { for (const id of reasons) words = words.replace(`You chose ${goalOf(serves[id].goal).echo}. `, id === 'unsure' ? '' : `For ${reasonOf(id).echo}. `); return words; };
export function planFor(a: Told): Plan { const plan = buildPlan(a); return { ...plan, name: 'Full body', moves: plan.moves.map((m) => ({ ...m, why: inTheirWords(m.why, a.reasons) })) }; }
export function resultFor(a: Told): FirstResult {
  const r = resultOf(a), pounds = typeof a.pounds === 'number' ? a.pounds : null;
  return { ...r, planName: 'Full body', rest: restOf(a), moves: r.moves.map((m) => ({ ...m, why: inTheirWords(m.why ?? '', a.reasons) })), ...(a.remindOn ? { remind: a.remindAt } : null), areas: { first: { reasons: [...a.reasons] }, snacks: { workout: a.remindOn, workoutAt: a.remindAt }, ...(pounds ? { body: { weights: [{ date: TODAY, lb: Math.round(pounds) }] } } : null) } };
}
export { REASONS, reasonOf, type ReasonId };
