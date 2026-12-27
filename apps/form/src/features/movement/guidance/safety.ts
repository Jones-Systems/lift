import type { AdaptiveFact, AdaptiveHold, Symptom } from '../../../../../../services/api/src/planning/adaptive/contracts';
import { efforts, lastEfforts, symptoms, validId } from '../../adaptive/updates';
import { STARTING_CHECK } from '../../baseline/protocol';
import { isWarning, safeCheckIn, stopGuidance, type Warning } from '../../adaptive/safety';
import { emptyBaseline, endsCheck, mayRepeat, readBaseline, type Baseline, type StepResult } from '../../baseline/model';
import { dense, plain } from './input';
import { resolvedCheckIn } from './resolution';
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
function priority(stop: unknown): number {
  if (stop === 'get_help_now') return 6;
  if (typeof stop === 'string') return ['stopped', 'interrupted', 'unwell', 'skipped'].includes(stop) ? 2 : 0;
  if (!stop || typeof stop !== 'object') return 0;
  if ('route' in stop) {
    switch (stop.route) {
      case 'emergency': return 7;
      case 'urgent': return 5;
      case 'same_day': return 4;
      case 'clinical_review': return 3;
      default: return 0;
    }
  }
  return 'status' in stop && (stop.status === 'clarify' || stop.status === 'infeasible' || stop.status === 'unavailable') ? 1 : 0;
}

function intact(stop: unknown): boolean {
  return typeof stop === 'string' || (!!stop && typeof stop === 'object' && 'message' in stop &&
    typeof stop.message === 'string' && !!stop.message.trim());
}

// A damaged wrapper cannot erase a readable decision. Only inspect explicit stop
// fields, never infer symptoms from unrelated strings. Preserve one message verbatim.
export function strongestStop(...inputs: readonly unknown[]): GuidanceWithheld | undefined {
  let best: unknown;
  let found = false;
  function offer(child: unknown) {
    found = true;
    const rank = priority(child);
    if (rank > priority(best) || (rank === priority(best) && rank > 0 && intact(child) && !intact(best))) best = child;
  }
  const seen = new Set<object>();
  for (const input of inputs) {
    const reports = new Set<Warning>();
    const decisions: unknown[] = [];
    const pending = [input];
    while (pending.length) {
      const value = pending.pop();
      if (!value || typeof value !== 'object' || seen.has(value)) continue;
      seen.add(value);
      // A route remains readable even if the enclosing key or status was lost.
      if (Object.hasOwn(value, 'route')) decisions.push(value);
      if ('reason' in value && value.reason === 'safety_hold') found = true;
      if ('attempt' in value && priority(value.attempt) === 2) decisions.push(value.attempt);
      if ('kind' in value && value.kind === 'symptoms' && 'value' in value && knownWarning(value.value)) {
        reports.add(value.value);
      }
      if ('warnings' in value) {
        const warnings = value.warnings;
        for (const warning of Array.isArray(warnings) ? warnings : [warnings]) {
          if (knownWarning(warning)) reports.add(warning);
        }
      }
      if ('help' in value && value.help === 'get_help_now') decisions.push(value.help);
      if ('hold' in value && value.hold != null) decisions.push(value.hold);
      // The baseline model distinguishes a step reason from a whole-check stop.
      if ('stop' in value && !('pain' in value && (value.stop === null || typeof value.stop === 'string'))) {
        decisions.push(value.stop);
      }
      for (const key of Reflect.ownKeys(value).reverse()) {
        const child = Reflect.get(value, key);
        if (child && typeof child === 'object') pending.push(child);
      }
    }
    // As in stopGuidance, a local warning wins a tie with an interrupt in this check.
    if (reports.size) offer(stopGuidance(reports, null));
    for (const decision of decisions) offer(decision);
  }
  return found ? withStop(best as Stop | undefined) : undefined;
}

const knownWarning = (value: unknown): value is Warning =>
  typeof value === 'string' && Object.hasOwn(symptoms, value) && isWarning(value as Symptom);

function validFact(fact: AdaptiveFact): boolean {
  if (!plain(fact) || !validId(fact?.id) || (fact.corrects !== undefined && !validId(fact.corrects)) ||
      Object.keys(fact).some(key => !['kind', 'id', 'corrects', 'value'].includes(key))) return false;
  switch (fact.kind) {
    case 'symptoms': return typeof fact.value === 'string' && Object.hasOwn(symptoms, fact.value);
    case 'goal': return validId(fact.value);
    case 'minutes': return Number.isInteger(fact.value) && fact.value >= 0 && fact.value <= 180;
    case 'equipment': case 'avoidExercises':
      return dense(fact.value) && fact.value.length <= 30 && new Set(fact.value).size === fact.value.length &&
        Array.from(fact.value).every(validId);
    case 'effort': return typeof fact.value === 'string' && Object.hasOwn(efforts, fact.value);
    case 'lastEffort': return typeof fact.value === 'string' && Object.hasOwn(lastEfforts, fact.value);
    default: return false;
  }
}

function validTime(at: string): boolean {
  if (typeof at !== 'string' || at.length > 32 || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/.test(at)) return false;
  const time = Date.parse(at);
  // Date.parse silently normalizes impossible dates and 24:00.
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 16) === at.slice(0, 16);
}

function validAnswers(checkIn: GuidanceSafetyInput['checkIn']): boolean {
  return !!checkIn && plain(checkIn) && Object.keys(checkIn).length === 3 && validId(checkIn.planId) &&
    Number.isSafeInteger(checkIn.expectedRevision) && checkIn.expectedRevision > 0 &&
    dense(checkIn.turns) && checkIn.turns.length <= 32 && checkIn.turns.every(turn =>
      plain(turn) && Object.keys(turn).length === 4 && validId(turn.id) && validTime(turn.at) &&
      (turn.source === 'user' || turn.source === 'suggestion') &&
      dense(turn.facts) && turn.facts.length > 0 && turn.facts.length <= 12 && turn.facts.every(validFact));
}

// Compare with the existing reader without letting it silently repair missing fields.
// The baseline's selection arrays are sets. Their display order is not significant.
function unchanged(raw: unknown, read: unknown): boolean {
  if (raw === read) return true;
  if (!raw || !read || typeof raw !== 'object' || typeof read !== 'object') return false;
  if (Array.isArray(read)) {
    return dense(raw) && raw.length === read.length && read.every(value => raw.includes(value));
  }
  if (!plain(raw) || Object.keys(raw).length !== Object.keys(read).length) return false;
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
  const { baseline, checkIn, attempt, baselineStep: step } = input;
  const direct = strongestStop(input);
  if (direct?.stop && priority(direct.stop) >= 3) return direct;
  if (attempt === 'stopped' || attempt === 'unwell' || attempt === 'interrupted' || attempt === 'skipped') return withStop(attempt);

  // Read explicit stops even when another field (including warnings or attempt) was lost.
  if (baseline?.steps && Object.values(baseline.steps).some(saved =>
    saved && saved !== 'skipped' && endsCheck(saved))) return withStop('stopped');
  if (step && (endsCheck(step) || step.stop === 'unsteady' || step.pain === 'familiar')) return withStop('stopped');
  if (step?.interrupted === true || step?.stop === 'interrupted') return withStop('interrupted');
  if (direct) return direct;

  if (!validAnswers(checkIn) || (baseline !== undefined && !completeBaseline(baseline)) ||
      (step !== undefined && (!step || !completeStep(step) || !mayRepeat(step) || step.pain !== 'none'))) return withStop();
  // The review clock is monotonic, not wall time. Check the episode as of its
  // final turn. A fresh server decision remains separately required at use.
  const last = checkIn?.turns.at(-1);
  return safety === 'eligible_for_review' && attempt === 'complete' && input.help === 'clear' &&
    checkIn && last && safeCheckIn(checkIn) && resolvedCheckIn(checkIn, Date.parse(last.at)) ? null : withStop();
}
