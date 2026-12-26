// Opening one screen directly: `state=goal`, `state=care-check`, `state=plan-swap` and so on, with sensible answers for
// every question that comes before it. Only the gallery uses this.
import { INITIAL_ANSWERS, STEP_IDS, type Answers, type CareStage, type StepId } from './model';
import type { ExplainId } from './explain';

export type SheetId = { kind: 'explain'; id: ExplainId } | { kind: 'howto' } | { kind: 'swap' } | { kind: 'reasons' } | { kind: 'urgent' } | { kind: 'confirm' } | { kind: 'account' };
export type TryStage = 'before' | 'going' | 'done';
/** After the plan: the first workout opens, or it waits for its day. */
export type Ending = 'started' | 'later';
export type Opening = { step: StepId; answers: Answers; care: CareStage; sheet: SheetId | null; trying: TryStage; end: Ending | null };

const TOLD: readonly [StepId, Partial<Answers>][] = [
  ['goal', { goal: 'everyday' }], ['experience', { experience: 'returning' }],
  ['kit', { place: 'home', kit: ['chair', 'dumbbells'] }], ['care', { care: { areas: ['knee'], none: false, skipped: false, worsening: 'no' } }],
  ['about', { ageBand: '50s', dumbbellKg: 4 }], ['ready', { start: { when: 'today', remind: 'morning' } }],
];
export function openAt(state?: string): Opening {
  const [name, more, detail] = (state ?? '').split('-'), step = STEP_IDS.find((id) => id === name) ?? 'welcome', at = STEP_IDS.indexOf(step);
  // The step itself opens with its answer given too, so the host has something to show.
  let answers = TOLD.reduce<Answers>((a, [id, told]) => (STEP_IDS.indexOf(id) <= at ? { ...a, ...told } : a), INITIAL_ANSWERS);
  if (more === 'empty') answers = TOLD.reduce<Answers>((a, [id, told]) => (STEP_IDS.indexOf(id) < at ? { ...a, ...told } : a), INITIAL_ANSWERS);
  if (more === 'easy') answers = { ...answers, look: 'easy' };
  if (more === 'later') answers = { ...answers, start: { when: 'next', remind: 'morning' } };
  const care: CareStage = more === 'check' || more === 'pause' ? more : 'ask';
  if (step === 'care' && more === 'pause') answers = { ...answers, care: { ...answers.care, worsening: 'unsure' } };
  const sheet: SheetId | null = more === 'why' ? { kind: 'explain', id: (detail ?? 'movement') as ExplainId } : more === 'howto' || more === 'swap' || more === 'reasons' || more === 'urgent' || more === 'confirm' || more === 'account' ? { kind: more } : null;
  return { step, answers, care, sheet, trying: more === 'going' || more === 'done' ? more : 'before', end: more === 'started' || more === 'later' ? more : null };
}
