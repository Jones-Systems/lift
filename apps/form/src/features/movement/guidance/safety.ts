import type { AdaptiveFact, AdaptiveHold, Symptom } from '../../../../../../services/api/src/planning/adaptive/contracts';
import { efforts, lastEfforts, symptoms, validId } from '../../adaptive/updates';
import { STARTING_CHECK } from '../../baseline/protocol';
import { isInterruptRoute, isWarning, safeCheckIn, stopGuidance, type Warning } from '../../adaptive/safety';
import { emptyBaseline, endsCheck, mayRepeat, readBaseline, type Baseline, type StepResult } from '../../baseline/model';
import type { GuidanceContext, Withheld } from '../../../pose/movementAssessment';

type AttemptState = 'complete' | 'stopped' | 'unwell' | 'interrupted' | 'skipped' | 'unknown';
type HelpState = 'clear' | 'get_help_now' | 'unknown';
type Stop = AdaptiveHold | NonNullable<ReturnType<typeof stopGuidance>>
  | Exclude<AttemptState, 'complete' | 'unknown'> | 'get_help_now';
export type GuidanceWithheld = Withheld & { readonly stop?: Stop };

export type GuidanceSafetyInput = Readonly<{
  // The start of the current answers, on the same clock as the finding.
  changedAtMs: number;
  attempt: AttemptState;
  help: HelpState;
  checkIn: Parameters<typeof safeCheckIn>[0] | null;
  hold: AdaptiveHold | null;
  baseline?: Baseline;
  baselineStep?: StepResult;
}>;

const withStop = (stop?: Stop): GuidanceWithheld => ({
  status: 'withheld', confidence: 'low', reason: 'safety_hold', ...(stop === undefined ? {} : { stop }),
});

// The current check already resolves combinations of symptoms through stopGuidance.
// Compare its decision with prior decisions without synthesizing a new message.
function priority(stop: Stop): number {
  if (stop === 'get_help_now') return 6;
  if (typeof stop === 'string') return ['stopped', 'interrupted', 'unwell', 'skipped'].includes(stop) ? 2 : 0;
  if (stop.status === 'interrupt' || stop.status === 'local') {
    switch (stop.route) {
      case 'emergency': return 7;
      case 'urgent': return 5;
      case 'same_day': return 4;
      case 'clinical_review': return 3;
      default: return 0;
    }
  }
  return stop.status === 'clarify' || stop.status === 'infeasible' || stop.status === 'unavailable' ? 1 : 0;
}

// Equal priority preserves the first decision, as in mergeHolds.
export function strongestStop(...inputs: readonly unknown[]): GuidanceWithheld | undefined {
  let best: Stop | undefined;
  for (const input of inputs) {
    if (!input || typeof input !== 'object' || !('status' in input) || input.status !== 'withheld') continue;
    const { reason, stop } = input as GuidanceWithheld;
    if (reason === 'safety_hold' && stop && priority(stop) > (best ? priority(best) : 0)) best = stop;
  }
  return best && withStop(best);
}

const knownWarning = (value: Symptom): value is Warning =>
  typeof value === 'string' && Object.hasOwn(symptoms, value) && isWarning(value);

function validFact(fact: AdaptiveFact): boolean {
  if (!validId(fact?.id) || (fact.corrects !== undefined && !validId(fact.corrects)) ||
      Object.keys(fact).some(key => !['kind', 'id', 'corrects', 'value'].includes(key))) return false;
  switch (fact.kind) {
    case 'symptoms': return typeof fact.value === 'string' && Object.hasOwn(symptoms, fact.value);
    case 'goal': return validId(fact.value);
    case 'minutes': return Number.isInteger(fact.value) && fact.value >= 0 && fact.value <= 180;
    case 'equipment': case 'avoidExercises':
      return Array.isArray(fact.value) && fact.value.length <= 30 && new Set(fact.value).size === fact.value.length &&
        Array.from(fact.value).every(validId);
    case 'effort': return typeof fact.value === 'string' && Object.hasOwn(efforts, fact.value);
    case 'lastEffort': return typeof fact.value === 'string' && Object.hasOwn(lastEfforts, fact.value);
    default: return false;
  }
}

// A malformed turn cannot clear a check-in, but other turns may still contain warnings.
function scanAnswers(checkIn: GuidanceSafetyInput['checkIn'], reports: Set<Warning>): boolean {
  if (!checkIn || !Array.isArray(checkIn.turns)) return false;
  let valid = validId(checkIn.planId) && Number.isSafeInteger(checkIn.expectedRevision) && checkIn.expectedRevision > 0 &&
    checkIn.turns.length <= 32 && Object.keys(checkIn).length === 3;
  for (const turn of checkIn.turns) {
    if (!Array.isArray(turn?.facts)) {
      valid = false;
      continue;
    }
    if (!validId(turn.id) || (turn.source !== 'user' && turn.source !== 'suggestion') || Object.keys(turn).length !== 4 ||
        typeof turn.at !== 'string' || turn.at.length > 32 || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/.test(turn.at) ||
        !Number.isFinite(Date.parse(turn.at)) || !turn.facts.length || turn.facts.length > 12) valid = false;
    for (const fact of turn.facts) {
      if (fact?.kind === 'symptoms' && knownWarning(fact.value)) reports.add(fact.value);
      if (!validFact(fact)) valid = false;
    }
  }
  return valid;
}

// Compare with the existing reader without letting it silently repair missing fields.
// The baseline's selection arrays are sets. Their display order is not significant.
function unchanged(raw: unknown, read: unknown): boolean {
  if (raw === read) return true;
  if (!raw || !read || typeof raw !== 'object' || typeof read !== 'object') return false;
  if (Array.isArray(read)) {
    return Array.isArray(raw) && raw.length === read.length && read.every(value => raw.includes(value));
  }
  if (Array.isArray(raw) || Object.keys(raw).length !== Object.keys(read).length) return false;
  return Object.entries(read).every(([key, value]) => Object.hasOwn(raw, key) && unchanged(Reflect.get(raw, key), value));
}

function completeBaseline(baseline: Baseline): boolean {
  const parsed = readBaseline(baseline);
  return !!parsed && parsed.protocol === STARTING_CHECK.version && unchanged(baseline, parsed) &&
    Object.values(parsed.steps).every(saved => saved === 'skipped' || (saved && saved.pain !== null && saved.stop !== null));
}

function completeStep(step: StepResult): boolean {
  const baseline = emptyBaseline(STARTING_CHECK, new Date(0));
  return STARTING_CHECK.steps.some(({ id }) => completeBaseline({ ...baseline, steps: { [id]: step } }));
}

export function guidanceStop(
  safety: GuidanceContext['safety'], input?: GuidanceSafetyInput,
): GuidanceWithheld | null {
  if (!input) return withStop();
  const { baseline, checkIn, attempt, baselineStep: step, hold } = input;
  const reports = new Set<Warning>();
  if (Array.isArray(baseline?.warnings)) {
    for (const warning of baseline.warnings) if (knownWarning(warning)) reports.add(warning);
  }
  const complete = scanAnswers(checkIn, reports);
  const routed = stopGuidance(reports, hold?.status === 'interrupt' && isInterruptRoute(hold.route) ? hold : null);
  if (routed?.status !== 'clarify' && routed?.route === 'emergency') return withStop(routed);
  if (input.help === 'get_help_now') return withStop(input.help);
  if (routed) return withStop(routed);
  if (attempt === 'stopped' || attempt === 'unwell' || attempt === 'interrupted' || attempt === 'skipped') return withStop(attempt);

  // Read explicit stops even when another field (including warnings or attempt) was lost.
  if (baseline?.steps && Object.values(baseline.steps).some(saved =>
    saved && saved !== 'skipped' && endsCheck(saved))) return withStop('stopped');
  if (step && (endsCheck(step) || step.stop === 'unsteady' || step.pain === 'familiar')) return withStop('stopped');
  if (step?.interrupted === true || step?.stop === 'interrupted') return withStop('interrupted');
  if (hold) return withStop(hold);

  if (!complete || (baseline !== undefined && !completeBaseline(baseline)) ||
      (step !== undefined && (!step || !completeStep(step) || !mayRepeat(step) || step.pain !== 'none'))) return withStop();
  return safety === 'eligible_for_review' && attempt === 'complete' && input.help === 'clear' &&
    checkIn && safeCheckIn(checkIn) ? null : withStop();
}
