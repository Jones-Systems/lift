import type { AdaptiveHold } from '../../../../../../services/api/src/planning/adaptive/contracts';
import { isWarning, safeCheckIn, stopGuidance, type Warning } from '../../adaptive/safety';
import { endsCheck, mayRepeat, mustStop, type Baseline, type StepResult } from '../../baseline/model';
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

export function guidanceStop(
  safety: GuidanceContext['safety'], input?: GuidanceSafetyInput,
): GuidanceWithheld | null {
  if (!input) return withStop();
  const reports = new Set<Warning>(input.baseline?.warnings);
  for (const turn of input.checkIn?.turns ?? []) {
    for (const fact of turn.facts) {
      if (fact.kind === 'symptoms' && isWarning(fact.value)) reports.add(fact.value);
    }
  }
  const routed = stopGuidance(reports, input.hold?.status === 'interrupt' ? input.hold : null);
  if (routed?.status !== 'clarify' && routed?.route === 'emergency') return withStop(routed);
  if (input.help === 'get_help_now') return withStop(input.help);
  if (routed) return withStop(routed);
  if (input.attempt !== 'complete' && input.attempt !== 'unknown') return withStop(input.attempt);
  if (input.baseline && mustStop(input.baseline)) return withStop('stopped');
  const step = input.baselineStep;
  if (step && (endsCheck(step) || !mayRepeat(step))) return withStop('stopped');
  if (step?.interrupted === true || step?.stop === 'interrupted') return withStop('interrupted');
  if (input.hold) return withStop(input.hold);

  const finished = input.attempt === 'complete' && input.help === 'clear' && (!step || step.pain === 'none');
  return safety === 'eligible_for_review' && finished && input.checkIn && safeCheckIn(input.checkIn) ? null : withStop();
}
