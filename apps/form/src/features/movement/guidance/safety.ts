import type { AdaptiveFact, AdaptiveHold, Symptom } from '../../../../../../services/api/src/planning/adaptive/contracts';
import { efforts, lastEfforts, symptoms, validId } from '../../adaptive/updates';
import { STARTING_CHECK } from '../../baseline/protocol';
import { isInterruptRoute, isWarning, safeCheckIn, stopGuidance, type Warning } from '../../adaptive/safety';
import { emptyBaseline, endsCheck, mayRepeat, readBaseline, type Baseline, type StepResult } from '../../baseline/model';
import { dense, plain } from './input';
import { snapshot } from './snapshot';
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
    }
  }
  // A padded or unknown route cannot erase an independent hold status.
  return 'status' in stop && (stop.status === 'clarify' || stop.status === 'infeasible' || stop.status === 'unavailable') ? 1 : 0;
}

function intact(stop: unknown): boolean {
  return typeof stop === 'string' || (!!stop && typeof stop === 'object' && 'message' in stop &&
    typeof stop.message === 'string' && !!stop.message.trim());
}

// A damaged wrapper cannot erase a readable decision. Only inspect explicit stop
// fields, never infer symptoms from unrelated strings. Preserve one message verbatim.
export function strongestStop(...inputs: readonly unknown[]): GuidanceWithheld | undefined {
  const { data, valid } = snapshot(inputs);
  return collect(...data) ?? (valid ? undefined : withStop());
}

// Copies can add array layers or turn an array into a numeric-keyed object.
// Only an explicit warnings field gives every descendant warning semantics.
// Other coded fields accept indexed wrappers, never text in unrelated fields.
function* codes(input: unknown, warningContainers?: Set<object>): Generator<unknown> {
  if (!input || typeof input !== 'object') { yield input; return; }
  const seen = warningContainers ?? new Set<object>();
  const pending: unknown[] = [input];
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== 'object') { yield value; continue; }
    if (seen.has(value)) continue;
    seen.add(value);
    for (const key of Reflect.ownKeys(value).reverse()) {
      if (warningContainers || (typeof key === 'string' && /^\d+$/.test(key))) pending.push(Reflect.get(value, key));
    }
  }
}

function collect(...inputs: readonly unknown[]): GuidanceWithheld | undefined {
  let best: unknown;
  let found = false;
  function offer(child: unknown) {
    found = true;
    const rank = priority(child);
    if (rank > priority(best) || (rank === priority(best) && rank > 0 && intact(child) && !intact(best))) best = child;
  }
  // A step can be supplied both in saved history and as the current answer.
  // Keep those roles separate even when they share the same object.
  const seen = { current: new Set<object>(), steps: new Set<object>(), saved: new Set<object>() };
  type Entry = { value: unknown; role: keyof typeof seen };
  for (const input of inputs) {
    const reports = new Set<Warning>();
    const warningContainers = new Set<object>();
    const decisions: unknown[] = [];
    const pending: Entry[] = [{ value: input, role: 'current' }];
    while (pending.length) {
      const { value, role } = pending.pop()!;
      if (!value || typeof value !== 'object' || seen[role].has(value)) continue;
      seen[role].add(value);
      // A route remains readable even if the enclosing key or status was lost.
      if (Object.hasOwn(value, 'route') || (priority(value) === 1 && intact(value))) decisions.push(value);
      if ('reason' in value && value.reason === 'safety_hold') found = true;
      if ('route' in value && typeof value.route === 'object') {
        for (const route of codes(value.route)) if (isInterruptRoute(route)) decisions.push({ ...value, route });
      }
      if ('attempt' in value) {
        for (const code of codes(value.attempt)) if (priority(code) === 2) decisions.push(code);
      }
      if ('kind' in value && value.kind === 'symptoms' && 'value' in value) {
        for (const code of codes(value.value)) if (knownWarning(code)) reports.add(code);
      }
      if ('warnings' in value) {
        for (const code of codes(value.warnings, warningContainers)) if (knownWarning(code)) reports.add(code);
      }
      if ('help' in value) {
        for (const code of codes(value.help)) if (code === 'get_help_now') decisions.push(code);
      }
      if ('hold' in value && value.hold != null) decisions.push(value.hold);
      // Only whole-check stops apply to saved history. An explicit step
      // outside that history remains readable even under a damaged key.
      if ('stop' in value && (!('pain' in value) || (value.stop && typeof value.stop === 'object') ||
          (priority(value.stop) && value.stop !== 'interrupted'))) decisions.push(value.stop);
      if ('pain' in value || 'stop' in value || 'interrupted' in value) {
        const step = value as StepResult;
        const pain = new Set(codes(step.pain));
        const stops = new Set(codes(step.stop));
        if (endsCheck(step) || pain.has('new') || pain.has('unsure') || (stops.has('pain') && !pain.has('familiar')) ||
            (role !== 'saved' && (stops.has('unsteady') || pain.has('familiar')))) {
          decisions.push('stopped');
        } else if (role !== 'saved' && (stops.has('interrupted') || Array.from(codes(step.interrupted)).includes(true))) {
          decisions.push('interrupted');
        }
        for (const code of stops) {
          if (priority(code) && !(role === 'saved' && code === 'interrupted')) decisions.push(code);
        }
      }
      for (const key of Reflect.ownKeys(value).reverse()) {
        const child = Reflect.get(value, key);
        if (child && typeof child === 'object') {
          pending.push({ value: child, role: key === 'steps' ? 'steps' : role === 'steps' ? 'saved' : 'current' });
        }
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
  const { data, valid } = snapshot(input);
  return collect(data) ?? (valid ? clearance(safety, data) : withStop());
}

// The two decision paths share one snapshot across safety, evidence and matching.
export function readReview<C extends { safety: GuidanceContext['safety']; safetyInput?: GuidanceSafetyInput }, E>(
  current: C, evidence: E,
) {
  const { data, valid } = snapshot({ current, evidence });
  const stop = collect(data.current, data.evidence) ??
    (valid ? clearance(data.current?.safety, data.current?.safetyInput) : withStop());
  return { ...data, stop };
}

function clearance(safety: GuidanceContext['safety'], input?: GuidanceSafetyInput): GuidanceWithheld | null {
  if (!input) return withStop();
  const { baseline, checkIn, attempt, baselineStep: step } = input;
  if (!validAnswers(checkIn) || (baseline !== undefined && !completeBaseline(baseline)) ||
      (step !== undefined && (!step || !completeStep(step) || !mayRepeat(step) || step.pain !== 'none'))) return withStop();
  // The review clock is monotonic, not wall time. Check the episode as of its
  // final turn. A fresh server decision remains separately required at use.
  const last = checkIn?.turns.at(-1);
  return safety === 'eligible_for_review' && attempt === 'complete' && input.help === 'clear' &&
    checkIn && last && safeCheckIn(checkIn) && resolvedCheckIn(checkIn, Date.parse(last.at)) ? null : withStop();
}
