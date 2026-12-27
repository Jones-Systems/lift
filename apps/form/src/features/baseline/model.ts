// What the person did and told us in the starting check. Facts only: no score, no comparison, no diagnosis.
// `null` always means "not answered" and is never turned into "none" or zero.
import type { Profile } from '../../api/domain';
import { isWarning, localStop, type Warning } from '../adaptive/safety';
import { symptoms } from '../adaptive/updates';
import { AREAS, areasPhrase, hasInjuryDetail, type InjuryAnswer, type InjuryArea } from '../onboarding/model';
import { EFFORT_PLACES, STARTING_CHECK, placesFor, type EffortPlace, type Protocol, type Step, type StepId, type Way } from './protocol';

export const SENSATIONS = [
  { key: 'muscles', label: 'Muscles working' }, { key: 'stretch', label: 'A stretch' }, { key: 'shaky', label: 'Shaky' },
  { key: 'stiff', label: 'Stiff' }, { key: 'nothing', label: 'Not much' }, { key: 'unsure', label: 'Not sure' },
] as const;
export const EFFORTS = [
  { key: 'easy', label: 'Easy' }, { key: 'manageable', label: 'Manageable' }, { key: 'hard', label: 'Hard' }, { key: 'too_hard', label: 'Too hard' },
] as const;
export const PAINS = [
  { key: 'none', label: 'No pain' }, { key: 'familiar', label: 'Pain I know' }, { key: 'new', label: 'New or worse pain' }, { key: 'unsure', label: 'Not sure' },
] as const;
export const STOPS = [
  { key: 'limit', label: 'Reached the stopping point' }, { key: 'chose', label: 'Chose to stop' }, { key: 'tired', label: 'Got tired' },
  { key: 'unsteady', label: 'Felt unsteady' }, { key: 'pain', label: 'Pain' }, { key: 'interrupted', label: 'Interrupted' },
] as const;
export type Sensation = (typeof SENSATIONS)[number]['key'];
export type EffortAnswer = (typeof EFFORTS)[number]['key'];
export type PainAnswer = (typeof PAINS)[number]['key'];
export type StopReason = (typeof STOPS)[number]['key'];
/** "Not much" and "Not sure" stand alone, so one answer never contradicts itself. */
const alone = (key: string) => key === 'nothing' || key === 'unsure';
export function pick<T extends string>(list: readonly T[] | null, item: T): T[] | null {
  const next = list?.includes(item) ? list.filter((other) => other !== item) : alone(item) ? [item] : [...(list ?? []).filter((other) => !alone(other)), item];
  return next.length ? next : null;
}
/** The rule the plan service uses: a stated age from 18 to 120. A younger age, or none, is not a yes. */
export const isAdult = (age: number | null | undefined): boolean => typeof age === 'number' && Number.isInteger(age) && age >= 18 && age <= 120;
/** Where a number came from. `camera` is a count the person checked; the app never saves one they have not seen. */
export type AmountSource = 'timer' | 'counted' | 'camera' | 'typed';

export type StepResult = {
  /** A recovered answer can lack a readable variation. It has no measurement. */
  way: Way | null;
  /** Whole seconds held, or squats counted. */
  amount: number | null;
  source: AmountSource | null;
  /** The app left the screen while the timer ran, so the time may be short. */
  interrupted: boolean;
  sensation: Sensation[] | null;
  /** Where they felt the effort. Separate from pain, and never read as which muscles worked. */
  effortAt: EffortPlace[] | null;
  effort: EffortAnswer | null;
  pain: PainAnswer | null;
  painAreas: InjuryArea[];
  stop: StopReason | null;
};
export type Baseline = {
  version: 1;
  protocol: number;
  /** ISO instant of the last change. */
  updatedAt: string;
  steps: Partial<Record<StepId, StepResult | 'skipped'>>;
  /** Warning signs the person reported. They end the check and stay until the whole check is deleted. */
  warnings: Warning[];
  /** The person asked for an easier first plan. `easierFrom` is their training answer before that, so it can be put back. */
  easier: boolean;
  easierFrom: 'regular' | null;
  /** A follow-up answer or explicit skip was saved. The old injuryAsked flag only meant the screen opened. */
  injuryReviewed: boolean;
};

/** "Not sure" counts as pain until the person says otherwise. */
export const isPainful = (step: StepResult): boolean => (step.pain !== null && step.pain !== 'none') || step.stop === 'pain';

export const emptyBaseline = (protocol: Protocol = STARTING_CHECK, now = new Date()): Baseline =>
  ({ version: 1, protocol: protocol.version, updatedAt: now.toISOString(), steps: {}, warnings: [], easier: false, easierFrom: null, injuryReviewed: false });
export const emptyResult = (way: Way): StepResult =>
  ({ way, amount: null, source: null, interrupted: false, sensation: null, effortAt: null, effort: null, pain: null, painAreas: [], stop: null });

const touch = (baseline: Baseline, change: Partial<Baseline>, now: Date): Baseline => ({ ...baseline, ...change, updatedAt: now.toISOString() });
const painKey = (step: StepResult | 'skipped' | undefined) => (step && step !== 'skipped' && isPainful(step) ? `${step.pain}:${step.painAreas.join()}` : '');
export const withStep = (baseline: Baseline, id: StepId, result: StepResult | 'skipped', now = new Date()): Baseline =>
  touch(baseline, { steps: { ...baseline.steps, [id]: result },
    ...(painKey(result) && painKey(result) !== painKey(baseline.steps[id]) ? { injuryReviewed: false } : {}) }, now);
export const withInjuryReviewed = (baseline: Baseline, now = new Date()): Baseline => touch(baseline, { injuryReviewed: true }, now);
export const withEasierStart = (baseline: Baseline, easier: boolean, now = new Date()): Baseline =>
  touch(baseline, { easier, easierFrom: easier ? 'regular' : baseline.easierFrom }, now);
/** Adds a warning sign. There is no way to take one back except deleting the check. */
export const withWarning = (baseline: Baseline, warning: Warning, now = new Date()): Baseline =>
  touch(baseline, { warnings: baseline.warnings.includes(warning) ? baseline.warnings : [...baseline.warnings, warning], injuryReviewed: false }, now);

/** A number the person did, or null. Zero is a try that did not happen, never a measurement. */
export const amountFor = (step: Step, value: number): number | null => Math.min(step.most, Math.max(0, Math.round(value))) || null;

export const resultOf = (baseline: Baseline, id: StepId): StepResult | null => {
  const saved = baseline.steps[id];
  return saved && saved !== 'skipped' ? saved : null;
};
/** The next part of the check itself. Extras are only opened from the notes. */
export const nextStep = (baseline: Baseline, protocol: Protocol): Step | null =>
  protocol.steps.find((step) => !step.extra && !baseline.steps[step.id]) ?? null;
const doneSteps = (baseline: Baseline): StepResult[] => Object.values(baseline.steps).filter((step): step is StepResult => !!step && step !== 'skipped');
/** Pain that is new, worse or unclear, as in the injury question. Pain the person knows does not end the check by itself. */
export const endsCheck = (step: StepResult): boolean => step.pain === 'new' || step.pain === 'unsure' || (step.stop === 'pain' && step.pain !== 'familiar');
/** Such pain and warning signs end the check. An answer can be corrected; a warning sign cannot. */
export const mustStop = (baseline: Baseline): boolean => baseline.warnings.length > 0 || doneSteps(baseline).some(endsCheck);
/** A part that hurt or felt unsteady is not offered again until that answer changes. */
export const mayRepeat = (step: StepResult): boolean => !isPainful(step) && step.stop !== 'unsteady';
/** The person said this standing part was fine: done, no pain, and stopped by choice or at the limit. No answer is not a yes. */
const saidFine = (step: StepResult): boolean => step.way !== null && step.way !== 'seated' && step.amount !== null && step.pain === 'none'
  && (step.stop === 'chose' || step.stop === 'limit') && step.effort !== 'too_hard';
/** The squat views are done standing. They are offered only after the whole check, while every standing part so far was said to be fine. */
export function extrasOffered(baseline: Baseline, protocol: Protocol): boolean {
  const standing = protocol.steps.filter((step) => step.id === 'sit-stand' || step.extra).map((step) => resultOf(baseline, step.id)).filter((step) => step !== null);
  return !mustStop(baseline) && !nextStep(baseline, protocol) && !!resultOf(baseline, 'sit-stand') && standing.every(saidFine) && doneSteps(baseline).every(mayRepeat);
}
export const hasResults = (baseline: Baseline | null): baseline is Baseline =>
  !!baseline && (baseline.warnings.length > 0 || Object.values(baseline.steps).some((step) => step !== 'skipped'));

/* ---------------- warning signs ---------------- */

/** The signs that can come up during a short check. The message for each one is the app's existing one. */
export const WARNING_CHOICES = ([
  'chest_pain_or_pressure', 'severe_breathlessness', 'near_fainting_now', 'sudden_neurological_change', 'new_or_unusual', 'worsening',
] as const satisfies readonly Warning[]).map((key) => ({ key, label: symptoms[key] }));
export const warningMessage = (warnings: readonly Warning[]): string | null => (warnings.length ? localStop(new Set(warnings)).message : null);

/* ---------------- words ---------------- */

export const amountText = (kind: Step['kind'], amount: number): string =>
  `${amount} ${kind === 'hold' ? 'second' : 'time'}${amount === 1 ? '' : 's'}`;
const labelOf = (options: readonly { key: string; label: string }[], key: string) => options.find((option) => option.key === key)?.label ?? key;

export function resultLine(step: Step, saved: StepResult | 'skipped' | undefined): string {
  if (!saved) return 'Not done';
  if (saved === 'skipped') return 'Skipped';
  return saved.amount === null ? 'No number saved' : `${amountText(step.kind, saved.amount)}${saved.interrupted ? ', interrupted' : ''}`;
}
/** Each answer on its own line, under its own name. An unanswered one is left out, never filled in. */
export function answerLine(step: Step, saved: StepResult): string {
  const way = step.ways.find((option) => option.way === saved.way)?.title;
  const pain = saved.pain && (saved.pain === 'none' ? 'none' : `${labelOf(PAINS, saved.pain)}${saved.painAreas.length ? ` (${areasPhrase(saved.painAreas)})` : ''}`);
  return [way, saved.sensation?.length && `Felt: ${saved.sensation.map((key) => labelOf(SENSATIONS, key).toLowerCase()).join(', ')}`,
    saved.effortAt?.length && `Effort felt: ${saved.effortAt.map((key) => labelOf(EFFORT_PLACES, key).toLowerCase()).join(', ')}`,
    saved.effort && `Effort: ${labelOf(EFFORTS, saved.effort).toLowerCase()}`, pain && `Pain: ${pain.toLowerCase()}`,
    saved.stop && `Stopped: ${labelOf(STOPS, saved.stop).toLowerCase()}`].filter(Boolean).join('\n');
}
export const NOTES = [
  'These are notes from one day, not a score.',
  'One hold on each side can’t show that your sides are uneven.',
  'You stopped early on purpose, so don’t compare your times with test results you find elsewhere.',
] as const;

/* ---------------- first plan ---------------- */

export type PlanInput = {
  /** Offered, never applied for the person. */
  easierStart: boolean;
  because: string | null;
  /** Reported pain or a warning sign goes through the existing injury question before a plan is made. */
  askInjury: boolean;
  /** Places the person named here that the injury answer does not have yet. */
  painToAdd: InjuryArea[];
};

/**
 * What the check may change in the first plan. It can only make the start easier, and only from what the person said about
 * effort, stopping and pain. Times, counts, the way they did it, what they felt and where are notes only: nothing reads them to
 * choose a plan, and no amount of exercise is worked out from them.
 */
export function planInput(baseline: Baseline, background: Profile['trainingBackground'] | undefined, injury: InjuryAnswer): PlanInput {
  const results = doneSteps(baseline);
  const hard = results.some((step) => step.effort === 'hard' || step.effort === 'too_hard');
  const stopped = results.some((step) => step.stop === 'tired' || step.stop === 'unsteady');
  const painful = results.filter(isPainful);
  return {
    easierStart: (background === 'regular' && (hard || stopped)) || (background === 'returning' && baseline.easierFrom === 'regular'),
    because: hard ? 'You found part of this hard.' : stopped ? 'You got tired or felt unsteady.' : null,
    askInjury: (painful.length > 0 || baseline.warnings.length > 0) &&
      !(baseline.injuryReviewed && (injury.skipped || (hasInjuryDetail(injury) && injury.worsening !== null))),
    painToAdd: AREAS.map((area) => area.key).filter((key) => !injury.areas.includes(key) && painful.some((step) => step.painAreas.includes(key))),
  };
}

/** The training answer the first plan should use, or null to leave it alone. Turning the easier start off puts the old answer back. */
export function trainingAnswer(baseline: Baseline, background: Profile['trainingBackground'] | undefined, input: PlanInput): 'regular' | 'returning' | null {
  if (baseline.easier) return input.easierStart && background === 'regular' ? 'returning' : null;
  return baseline.easierFrom === 'regular' && background === 'returning' ? 'regular' : null;
}

/** The injury answer with the named places added. The person still checks it, and answers "is it getting worse?" again. */
export function injuryWithPain(injury: InjuryAnswer, input: PlanInput): InjuryAnswer {
  const areas = [...injury.areas, ...input.painToAdd];
  return { ...injury, skipped: false, worsening: null, areas: areas.length ? areas : ['other'] };
}

/* ---------------- reading a saved check ---------------- */

const plain = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const oneOf = <T extends string>(options: readonly { readonly key: T }[], value: unknown): T | null =>
  options.find((option) => option.key === value)?.key ?? null;
const manyOf = <T extends string>(options: readonly { readonly key: T }[], value: unknown): T[] =>
  Array.isArray(value) ? options.filter((option) => value.includes(option.key)).map((option) => option.key) : [];
/** An answer that contradicts itself is not kept, because the app can't tell which half was meant. */
const settled = <T extends string>(keys: T[]): T[] | null => (!keys.length || (keys.length > 1 && keys.some(alone)) ? null : keys);
const SOURCES: readonly AmountSource[] = ['timer', 'counted', 'camera', 'typed'];

function readResult(step: Step, value: unknown): StepResult | 'skipped' | null {
  if (value === 'skipped') return 'skipped';
  if (!plain(value)) return null;
  const way = step.ways.find((option) => option.way === value.way)?.way ?? null;
  const amount = way && Number.isSafeInteger(value.amount) && (value.amount as number) > 0 && (value.amount as number) <= step.most
    ? value.amount as number : null;
  const result: StepResult = {
    way, amount, source: amount === null ? null : SOURCES.find((source) => source === value.source) ?? 'typed', interrupted: value.interrupted === true,
    sensation: settled(manyOf(SENSATIONS, value.sensation)), effortAt: settled(manyOf(placesFor(step), value.effortAt)), effort: oneOf(EFFORTS, value.effort),
    pain: oneOf(PAINS, value.pain), painAreas: manyOf(AREAS, value.painAreas), stop: oneOf(STOPS, value.stop),
  };
  return way || !mayRepeat(result) ? result : null;
}

/** Keep readable stops even if the variation was lost. Unreadable warnings require the store's recovery path. */
export function readBaseline(value: unknown, protocol: Protocol = STARTING_CHECK): Baseline | null {
  if (!plain(value) || value.version !== 1 || typeof value.updatedAt !== 'string' || !Number.isFinite(Date.parse(value.updatedAt))) return null;
  const saved = plain(value.steps) ? value.steps : {};
  const steps: Baseline['steps'] = {};
  for (const step of protocol.steps) {
    const result = readResult(step, saved[step.id]);
    if (result) steps[step.id] = result;
  }
  const reports = !Object.hasOwn(value, 'warnings') ? [] : Array.isArray(value.warnings) ? value.warnings : [value.warnings];
  const warnings = reports.filter((item): item is Warning => typeof item === 'string' && Object.hasOwn(symptoms, item) && isWarning(item as Warning));
  if (reports.length && !warnings.length) return null;
  return { version: 1, protocol: typeof value.protocol === 'number' ? value.protocol : protocol.version, updatedAt: value.updatedAt, steps, warnings,
    easier: value.easier === true && value.easierFrom === 'regular', easierFrom: value.easierFrom === 'regular' ? 'regular' : null, injuryReviewed: value.injuryReviewed === true };
}
