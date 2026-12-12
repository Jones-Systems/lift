import type { AdaptiveFact, AdaptiveRequest, Effort, Symptom } from '../../../../../services/api/src/planning/adaptive/contracts';
import { EQUIPMENT, GOALS } from '../onboarding/model';
import { safeAnswer } from './safety';

export const symptoms: Record<Symptom, string> = {
  none: 'No symptoms',
  familiar_stable_soreness: 'Familiar soreness that hasn’t changed',
  uncertain: 'I’m not sure',
  chest_pain_or_pressure: 'Chest pain or pressure',
  severe_breathlessness: 'Severe breathlessness',
  fainted_during_exercise: 'Fainted during exercise',
  near_fainting_now: 'Feeling faint now',
  near_fainting_recurrent_or_persistent: 'Feeling faint repeatedly or continuously',
  sudden_neurological_change: 'Sudden neurological change',
  back_pain_with_new_saddle_or_bladder_bowel_changes: 'Back pain with new groin numbness or bladder or bowel changes',
  head_injury_on_anticoagulant: 'Head injury while taking an anticoagulant (blood thinner)',
  painful_one_sided_leg_swelling: 'Painful swelling in one leg',
  dark_urine_with_severe_weakness: 'Dark urine with severe weakness',
  dark_urine_after_exertion: 'Dark urine after exertion',
  unexpectedly_severe_muscle_pain: 'Unexpectedly severe muscle pain',
  weakness_preventing_usual_tasks: 'Weakness that prevents my usual tasks',
  hot_swollen_joint: 'A hot, swollen joint',
  traumatic_loss_of_arm_lift: 'Can’t lift my arm after an injury',
  new_leg_radiation: 'New pain traveling down my leg',
  fall_with_unsteadiness: 'A fall with unsteadiness',
  new_or_unusual: 'Something new or unusual',
  worsening: 'Symptoms are getting worse',
  loss_of_function: 'Loss of function',
};
export const efforts: Record<Effort, string> = { lighter: 'Lighter', steady: 'Steady', progress: 'Progress' };
type Answers = { [K in AdaptiveFact['kind']]?: Extract<AdaptiveFact, { kind: K }>['value'] };
export const lastEfforts: Record<NonNullable<Answers['lastEffort']>, string> = {
  easy: 'Easy', manageable: 'Manageable', hard: 'Hard', too_hard: 'Too hard',
};
export type Draft = Omit<Answers, 'minutes'> & { minutes: string };
export const validId = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
export const goalLabel = (id: string) => GOALS.find(goal => goal.key === id)?.title ?? id;
export const equipmentLabel = (id: string) => EQUIPMENT.find(item => item.key === id)?.label ?? id;

export function latestFacts(request: AdaptiveRequest) {
  return new Map(request.turns.flatMap(turn => turn.facts.map(fact => [fact.kind, fact] as const)));
}

export function answers(request: AdaptiveRequest): Draft {
  const draft: Draft = { minutes: '' };
  for (const fact of latestFacts(request).values()) {
    if (fact.kind === 'minutes') draft.minutes = String(fact.value);
    else Object.assign(draft, { [fact.kind]: fact.value });
  }
  return draft;
}

export function issue(draft: Draft, previous: Draft): string | null {
  if (!draft.symptoms) return 'Choose a symptom answer before reviewing.';
  if (!safeAnswer(draft.symptoms)) return 'Review needs a clear symptom answer.';
  if ((draft.minutes || previous.minutes) && (!/^\d{1,3}$/.test(draft.minutes) || Number(draft.minutes) > 180))
    return 'Enter a whole number of minutes from 0 to 180.';
  if (draft.equipment && (draft.equipment.length > 30 || !draft.equipment.every(validId)))
    return 'Form can’t use the full saved equipment list here. Choose your equipment for today.';
  if ((draft.avoidExercises?.length ?? 0) > 30) return 'Choose up to 30 movements to leave out.';
  return null;
}

export function confirm(request: AdaptiveRequest, draft: Draft): AdaptiveRequest {
  const previous = answers(request);
  if (!draft.symptoms || issue(draft, previous) || request.turns.length >= 32) throw new Error('Invalid update');
  const id = `turn-${request.turns.length + 1}`;
  const latest = latestFacts(request);
  function identity(kind: AdaptiveFact['kind']) {
    const prior = latest.get(kind);
    return { id: `${id}-${kind}`, ...(prior ? { corrects: prior.id } : {}) };
  }
  const facts: AdaptiveFact[] = [{ ...identity('symptoms'), kind: 'symptoms', value: draft.symptoms }];
  if (draft.minutes) facts.push({ ...identity('minutes'), kind: 'minutes', value: Number(draft.minutes) });
  if (draft.effort) facts.push({ ...identity('effort'), kind: 'effort', value: draft.effort });
  if (draft.lastEffort) facts.push({ ...identity('lastEffort'), kind: 'lastEffort', value: draft.lastEffort });
  if (draft.goal) facts.push({ ...identity('goal'), kind: 'goal', value: draft.goal });
  if (draft.equipment) facts.push({ ...identity('equipment'), kind: 'equipment', value: draft.equipment });
  if (draft.avoidExercises) facts.push({ ...identity('avoidExercises'), kind: 'avoidExercises', value: draft.avoidExercises });
  // Preserve observation times when correcting a different field. An unchanged review explicitly reconfirms all answers.
  const changed = facts.filter(fact => JSON.stringify(fact.value) !== JSON.stringify(latest.get(fact.kind)?.value));
  return { ...request, turns: [...request.turns, {
    id, at: new Date().toISOString(), source: 'user', facts: changed.length ? changed : facts,
  }] };
}
