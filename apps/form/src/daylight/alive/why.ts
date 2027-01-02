// What someone answers the first time, and the plan it makes. The reasons come first, and everything is said in their words.
import { buildPlan, goalOf, restOf, resultOf, SAMPLE, START, type Answers, type GoalId, type Plan } from '../../whole/first/why/model';
import { TODAY } from '../../whole/core/dates';
import type { FirstResult } from '../../whole/core/types';
import { reasonOf, type ReasonId } from '../../whole/paywall/reasons';

/** Each reason: one huge word for it, the movement that shows it, and the part of the planner that serves it. */
export const SHOWN: Record<ReasonId, { word: string; move: string; goal: GoalId }> = {
  travel: { word: 'Travel', move: 'step-up', goal: 'stairs' }, grandkids: { word: 'Lift them', move: 'dumbbell-hinge', goal: 'family' }, everyday: { word: 'Stand up', move: 'sit-to-stand', goal: 'independent' }, sport: { word: 'Play', move: 'split-squat', goal: 'sport' }, stronger: { word: 'Strong', move: 'goblet-squat', goal: 'stronger' }, unsure: { word: 'Start', move: 'bodyweight-squat', goal: 'stronger' },
};
export type Told = Answers & { reasons: readonly ReasonId[]; remindOn: boolean; /** Minutes after midnight. */ remindAt: number };
export const nothing: Told = { ...START, reasons: [], remindOn: true, remindAt: 450 };
export const sampleTold: Told = { ...SAMPLE, name: 'Alex', reasons: ['travel', 'grandkids'], goals: ['stairs', 'family'], areas: ['shoulder'], gear: { home: ['dumbbells', 'bench', 'chair', 'step'], gym: [], outdoors: ['stairs'] }, remindOn: true, remindAt: 450 };
export const goalsFor = (list: readonly ReasonId[]): GoalId[] => [...new Set(list.map((id) => SHOWN[id].goal))];
const HEARD: readonly [ReasonId, RegExp][] = [['travel', /travel|trip|walk|days? out|vacation|cit(y|ies)/], ['grandkids', /kid|child|grand|toddler|baby|family/], ['everyday', /stair|bag|chair|grocer|every ?day|easier|house/], ['sport', /sport|golf|tennis|hik|garden|danc|ski|run|swim|cycl|pickle|hobby/], ['stronger', /strong|muscle|strength/]];
export function hearReasons(text: string): ReasonId[] { const t = text.toLowerCase(), hit = HEARD.filter(([, x]) => x.test(t)).sort((a, b) => t.search(a[1]) - t.search(b[1])).map(([id]) => id); return hit.length ? hit : /not sure|don.t know|no idea/.test(t) ? ['unsure'] : []; }
/** The planner speaks of its own goals. Here it speaks of what this person picked. */
const theirs = (words: string, list: readonly ReasonId[]) => list.reduce((w, id) => w.replace(`You chose ${goalOf(SHOWN[id].goal).echo}. `, id === 'unsure' ? '' : `For ${reasonOf(id).echo}. `), words);
export function planFor(a: Told): Plan { const plan = buildPlan(a); return { ...plan, name: 'Full body', moves: plan.moves.map((m) => ({ ...m, why: theirs(m.why, a.reasons) })) }; }
export function resultFor(a: Told): FirstResult {
  const r = resultOf(a), lb = typeof a.pounds === 'number' ? Math.round(a.pounds) : null;
  return { ...r, planName: 'Full body', rest: restOf(a), moves: r.moves.map((m) => ({ ...m, why: theirs(m.why ?? '', a.reasons) })), ...(a.remindOn ? { remind: a.remindAt } : null), areas: { first: { reasons: [...a.reasons] }, snacks: { workout: a.remindOn, workoutAt: a.remindAt }, ...(lb ? { body: { weights: [{ date: TODAY, lb }] } } : null) } };
}
