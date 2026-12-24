// Today's version of a starter workout, from the check-in answers, by fixed rules.
// General fitness defaults, not individual load assessment or clinical advice. It is not connected to any route:
// the planner in this folder asks for reviewed options, and these are not reviewed.
import { starterWeek, type WeekAnswers } from '../../integration/first-plan/weekly.js';
import type { PlanFields, PlanItem } from '../../schemas.js';
import type { AdaptiveFact, Effort } from './contracts.js';

type Answer<K extends AdaptiveFact['kind']> = Extract<AdaptiveFact, { kind: K }>['value'];
export type StarterPerson = WeekAnswers & Readonly<{ injuryHistory: string; trainingContext?: string }>;
export type TodayAnswers = Readonly<{ symptoms: Answer<'symptoms'>; minutes?: number; equipment?: readonly string[];
  avoidExercises?: readonly string[]; effort?: Effort; lastEffort?: Answer<'lastEffort'> }>;
export type StarterRefusal = 'not_the_starter_workout' | 'needs_review' | 'symptom_answer_needed' | 'unclear_effort' | 'too_short' | 'nothing_left' | 'no_change_needed';
export type StarterChange = Readonly<{
  /** True when the day is meant to be easier: nothing shown with this workout may then suggest more weight, reps or difficulty. */
  easierDay: boolean;
} & ({ option: null; reason: StarterRefusal } | { option: Readonly<{ effort: Effort; plan: PlanFields }>; reason: 'changed' })>;
export type Rules = Readonly<{ lighter: number; tooHard: number; hard: number; sore: number; fill: boolean; order: 'sets' | 'mains'; swaps: boolean; two: boolean; moreReps: boolean }>;
export const startingRules: Rules = { lighter: 2 / 3, tooHard: 1 / 2, hard: 1, sore: 1, fill: true, order: 'sets', swaps: true, two: false, moreReps: false };

type Pattern = 'knee' | 'hinge' | 'push' | 'overhead' | 'pull' | 'trunk' | 'calf' | 'balance' | 'arms';
type Kit = 'machines' | 'dumbbells' | 'bands' | 'barbell' | 'bodyweight';
// Pattern, equipment and whether each side takes its own set, for every movement a starter week can hold.
const moves: Readonly<Record<string, readonly [Pattern, Kit, 'each side'?]>> = {
  'starter-leg-press': ['knee', 'machines'], 'goblet-squat': ['knee', 'dumbbells'], 'starter-band-squat': ['knee', 'bands'], 'starter-squat': ['knee', 'bodyweight'],
  'starter-db-split-squat': ['knee', 'dumbbells', 'each side'], 'starter-leg-extension': ['knee', 'machines'], 'starter-split-squat': ['knee', 'bodyweight', 'each side'],
  'dumbbell-hinge': ['hinge', 'dumbbells'], 'starter-leg-curl': ['hinge', 'machines'], 'starter-barbell-hinge': ['hinge', 'barbell'], 'starter-barbell-deadlift': ['hinge', 'barbell'],
  'starter-band-hinge': ['hinge', 'bands'], 'starter-glute-bridge': ['hinge', 'bodyweight'], 'starter-single-leg-bridge': ['hinge', 'bodyweight', 'each side'],
  'starter-chest-press': ['push', 'machines'], 'floor-press': ['push', 'dumbbells'], 'starter-band-press': ['push', 'bands'], 'starter-push-up': ['push', 'bodyweight'],
  'starter-db-shoulder-press': ['overhead', 'dumbbells'], 'starter-shoulder-press': ['overhead', 'machines'], 'starter-band-overhead': ['overhead', 'bands'], 'starter-pike-push-up': ['overhead', 'bodyweight'],
  'starter-machine-row': ['pull', 'machines'], 'starter-pulldown': ['pull', 'machines'], 'supported-row': ['pull', 'dumbbells', 'each side'], 'starter-db-wide-row': ['pull', 'dumbbells'],
  'starter-barbell-row': ['pull', 'barbell'], 'starter-band-row': ['pull', 'bands'], 'starter-band-pulldown': ['pull', 'bands'], 'starter-prone-pull': ['pull', 'bodyweight'],
  'starter-dead-bug': ['trunk', 'bodyweight', 'each side'], 'starter-bird-dog': ['trunk', 'bodyweight', 'each side'], 'calf-raise': ['calf', 'bodyweight'], 'starter-march': ['balance', 'bodyweight', 'each side'],
  'starter-db-side-raise': ['arms', 'dumbbells'], 'starter-db-triceps': ['arms', 'dumbbells'], 'starter-db-curl': ['arms', 'dumbbells'], 'starter-band-curl': ['arms', 'bands'],
};
// Same pattern only, best stand-in first. A curl never stands in for a triceps or shoulder movement.
const standIns: Readonly<Partial<Record<Pattern, readonly string[]>>> = {
  knee: ['starter-leg-press', 'goblet-squat', 'starter-band-squat', 'starter-squat', 'starter-split-squat'],
  hinge: ['dumbbell-hinge', 'starter-leg-curl', 'starter-band-hinge', 'starter-barbell-hinge', 'starter-glute-bridge'],
  push: ['starter-chest-press', 'floor-press', 'starter-band-press', 'starter-push-up'],
  overhead: ['starter-db-shoulder-press', 'starter-shoulder-press', 'starter-band-overhead', 'starter-push-up'],
  pull: ['starter-machine-row', 'supported-row', 'starter-band-row', 'starter-pulldown', 'starter-db-wide-row', 'starter-barbell-row', 'starter-band-pulldown', 'starter-prone-pull'],
};
const harderFloor: Readonly<Record<string, string>> = { 'starter-squat': 'starter-split-squat', 'starter-split-squat': 'starter-squat', 'starter-glute-bridge': 'starter-single-leg-bridge' };
const pattern = (id: string): Pattern => moves[id]![0];
const small = new Set<Pattern>(['trunk', 'calf', 'balance', 'arms']);
const setsOf = (items: readonly PlanItem[]) => items.reduce((sum, item) => sum + item.setTarget, 0);
const minutesFor = (sets: number) => 5 + 3 * sets;

/** Warm-up, setup, both sides, working time at the top of the range and rest. The planner's own count ignores sides. */
function seconds(items: readonly PlanItem[]): number {
  return items.reduce((sum, { exerciseId, setTarget, repMax }) => {
    const [, kit, sided] = moves[exerciseId]!, rest = kit !== 'bodyweight' && repMax <= 10 ? 150 : 90;
    return sum + 60 + setTarget * (repMax * (sided ? 8 : 4) + rest) - rest;
  }, 180);
}
const fits = (items: readonly PlanItem[], minutes: number) => Math.max(minutesFor(setsOf(items)) * 60, seconds(items)) <= minutes * 60;

/** What the day must still train: legs, push and pull; or push and pull; or both leg patterns on a leg day. */
function essentials(items: readonly PlanItem[]): readonly (readonly Pattern[])[] {
  const has = (...wanted: Pattern[]) => items.some(item => wanted.includes(pattern(item.exerciseId)));
  const push: Pattern[] = ['push', 'overhead'], legs: Pattern[] = ['knee', 'hinge'], balance: Pattern[][] = has('balance') ? [['balance']] : [];
  if (has(...push) || has('pull')) return [...(has(...legs) ? [legs] : []), ...(has(...push) ? [push] : []), ...(has('pull') ? [['pull'] as Pattern[]] : []), ...balance];
  return [...legs.filter(part => has(part)).map(part => [part]), ...balance];
}

/** The workout must be exactly what the app would write for this person today. An edited, older or personal one is left alone. */
function starterPrefix(plan: PlanFields, person: StarterPerson): string | null {
  for (const rotation of [true, false]) {
    const week = starterWeek(rotation ? person : { ...person, days: Math.min(person.days, 3) });
    for (const [place, workout] of (rotation ? week : week.slice(0, 1)).entries()) {
      const prefix = rotation ? `starter-w${place + 1}of${week.length}-` : 'starter-';
      if (plan.minutes === workout.minutes && plan.items.length === workout.items.length && workout.items.every((item, i) => {
        const mine = plan.items[i]!;
        return mine.id === prefix + item.exerciseId && mine.exerciseId === item.exerciseId && mine.setTarget === item.setTarget
          && mine.repMin === item.repMin && mine.repMax === item.repMax && mine.targetKg === 0;
      })) return prefix;
    }
  }
  return null;
}

// Continue with nothing to work around. Skipped, unreadable or filled-in answers all need a person to look.
function nothingToWorkAround({ injuryHistory, trainingContext }: StarterPerson): boolean {
  if (trainingContext) return false;
  try {
    const value = JSON.parse(injuryHistory) as Record<string, unknown>;
    return Object.keys(value).sort().join() === 'areas,format,note,worsening' && value.format === 'form.injury.v1' &&
      Array.isArray(value.areas) && !value.areas.length && value.worsening === null && value.note === '';
  } catch { return false; }
}

export function starterChange(plan: PlanFields, person: StarterPerson, today: TodayAnswers, rules: Rules = startingRules): StarterChange {
  const { symptoms, effort, lastEffort, avoidExercises = [] } = today;
  const sore = symptoms === 'familiar_stable_soreness', hard = lastEffort === 'hard' || lastEffort === 'too_hard';
  const easierDay = effort === 'lighter' || sore || hard;
  const none = (reason: StarterRefusal): StarterChange => ({ option: null, reason, easierDay });
  if (symptoms !== 'none' && !sore) return none('symptom_answer_needed');
  if (!nothingToWorkAround(person) || person.goals.includes('less-pain')) return none('needs_review');
  const prefix = starterPrefix(plan, person);
  if (!prefix) return none('not_the_starter_workout');
  if ((effort === 'progress' && (sore || lastEffort !== 'easy')) || (effort === 'steady' && lastEffort === 'too_hard')) return none('unclear_effort');

  const regular = person.background === 'regular';
  const minutes = Math.min(today.minutes ?? person.minutes, person.minutes);
  const kits = new Set<string>(['bodyweight', ...(today.equipment ?? person.equipment)]);
  const allowed = (id: string) => kits.has(moves[id]![1]) && !avoidExercises.includes(id);
  const must = essentials(plan.items);
  const covers = (items: readonly PlanItem[], part: readonly Pattern[]) => items.some(item => part.includes(pattern(item.exerciseId)));

  // 1. Take out what cannot be used today. Missing equipment gets a stand-in. A movement the person left out gets one only
  //    when its part of the workout would vanish, and never when they are sore: it may be what hurts.
  let items: PlanItem[] = [];
  const stays = plan.items.filter(item => allowed(item.exerciseId));
  for (const item of plan.items) {
    if (allowed(item.exerciseId)) { items.push(item); continue; }
    const left = avoidExercises.includes(item.exerciseId), part = pattern(item.exerciseId);
    const used = new Set([...items, ...stays].map(row => row.exerciseId));
    if (!rules.swaps || (left && (sore || (!rules.fill && covers([...items, ...stays], must.find(group => group.includes(part)) ?? []))))) continue;
    const choices = (standIns[part] ?? []).flatMap(id => regular && harderFloor[id] ? [harderFloor[id]!, id] : part === 'overhead' && regular && id === 'starter-push-up' ? ['starter-pike-push-up', id] : [id]);
    const pulls = [...items, ...stays].some(row => pattern(row.exerciseId) === 'pull');
    const id = part === 'arms' ? (/curl/.test(item.exerciseId) ? ['starter-db-curl', 'starter-band-curl'] : []).find(other => allowed(other) && !used.has(other))
      : choices.find(other => allowed(other) && !used.has(other) && !(other === 'starter-prone-pull' && pulls));
    if (id) items.push({ ...item, id: prefix + id, exerciseId: id });
  }
  const wanted = Math.min(3, plan.items.length);
  // Too little left for a workout: add trunk work in place of what went.
  for (const id of ['starter-dead-bug', 'starter-bird-dog']) {
    if (rules.swaps && items.length && items.length < wanted && allowed(id) && !items.some(item => item.exerciseId === id))
      items.push({ id: prefix + id, exerciseId: id, setTarget: 1, repMin: 8, repMax: 12, targetKg: 0 });
  }

  // 2. Fewer sets for an easier day, then whatever the time allows. Cuts are counted from the full workout and never stack.
  const least = rules.two && minutes < 14 ? 2 : wanted;
  const less = easierDay && effort !== 'steady' && effort !== 'progress';
  const share = !less ? 1 : Math.min(effort === 'lighter' ? rules.lighter : 1, sore ? rules.sore : 1, lastEffort === 'too_hard' ? rules.tooHard : lastEffort === 'hard' ? rules.hard : 1);
  const target = Math.max(least, Math.ceil(share * setsOf(plan.items) - 1e-9));
  const enough = () => setsOf(items) <= target && fits(items, minutes);
  const lastWhere = (test: (item: PlanItem) => boolean) => items.findLastIndex(test);
  const trim = (at: number) => { items = items.map((item, i) => i === at ? { ...item, setTarget: item.setTarget - 1 } : item); };
  const isSmall = (item: PlanItem) => small.has(pattern(item.exerciseId));
  const spare = (item: PlanItem) => { const rest = items.filter(row => row !== item); return must.every(part => !covers(items, part) || covers(rest, part)); };
  const needed = (item: PlanItem) => must.some(part => part.includes(pattern(item.exerciseId)));
  const cuts: (() => boolean)[] = [
    () => { const at = lastWhere(item => item.setTarget >= 3); if (at >= 0) trim(at); return at >= 0; },
    () => { const at = lastWhere(item => item.setTarget === 2 && isSmall(item)); if (at >= 0) trim(at); return at >= 0; },
    () => { const at = lastWhere(item => item.setTarget === 2); if (at >= 0) trim(at); return at >= 0; },
    () => { const at = items.length > least ? lastWhere(item => isSmall(item) && !needed(item)) : -1; items = items.filter((_, i) => i !== at); return at >= 0; },
    () => { const at = items.length > least ? lastWhere(item => spare(item)) : -1; items = items.filter((_, i) => i !== at); return at >= 0; },
  ];
  // The other order keeps the main lifts as they are and drops the small movements first.
  const order = rules.order === 'sets' ? cuts : [cuts[3]!, cuts[0]!, cuts[1]!, cuts[4]!, cuts[2]!];
  while (!enough() && order.some(cut => cut()));
  if (rules.moreReps && effort === 'progress') {
    let raised = 0;
    items = items.map(item => isSmall(item) || raised++ >= 2 ? item : { ...item, repMax: item.repMax + 2 });
  }
  if (!fits(items, minutes)) return none('too_short');
  if (items.length < least || !items.length) return none('nothing_left');
  const same = items.length === plan.items.length && items.every((item, i) => item.id === plan.items[i]!.id && item.setTarget === plan.items[i]!.setTarget && item.repMax === plan.items[i]!.repMax);
  if (same) return none('no_change_needed');
  return { easierDay, reason: 'changed', option: { effort: effort ?? (less ? 'lighter' : 'steady'), plan: { name: plan.name, minutes: minutesFor(setsOf(items)), items } } };
}
