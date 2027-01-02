import type { AdaptiveHold, AdaptiveRequest, Symptom } from '../../../../../services/api/src/planning/adaptive/contracts';
import { careFor, routes, stopMessage, type Sign } from './advice';

type SafeAnswer = 'none' | 'familiar_stable_soreness';
export type Warning = Sign;
export const safeAnswer = (value: Symptom): value is SafeAnswer =>
  value === 'none' || value === 'familiar_stable_soreness';
export const isWarning = (value: Symptom): value is Warning => !safeAnswer(value) && value !== 'uncertain';

// A correction can replace an answer for planning, but cannot retract a warning.
export function safeCheckIn(request: AdaptiveRequest): boolean {
  let confirmed = false;
  for (const turn of request.turns) {
    for (const fact of turn.facts) {
      if (fact.kind !== 'symptoms') continue;
      if (isWarning(fact.value)) return false;
      confirmed = turn.source === 'user' && safeAnswer(fact.value);
    }
  }
  return confirmed;
}

type Interrupt = Extract<AdaptiveHold, { status: 'interrupt' }>;
export type SafetyHold = Interrupt | (Extract<AdaptiveHold, { status: 'clarify' }> & { readonly field: 'symptoms' });
type Route = Interrupt['route'];
const priority: Record<Route, number> = { emergency: 4, urgent: 3, same_day: 2, clinical_review: 1 };
export const isInterruptRoute = (value: unknown): value is Route => typeof value === 'string' && Object.hasOwn(priority, value);

// Keep the evidence, but never append a lesser instruction or question to the winning message.
export function mergeHolds(previous: SafetyHold | null, next: SafetyHold): SafetyHold {
  if (!previous) return next;
  const evidenceIds = [...new Set([...previous.evidenceIds, ...next.evidenceIds])];
  if (next.status === 'clarify') return { ...previous, evidenceIds };
  if (previous.status === 'clarify') return { ...next, evidenceIds };
  const strongest = priority[next.route] > priority[previous.route] ? next : previous;
  return { ...strongest, evidenceIds, references: [...new Set([...previous.references, ...next.references])] };
}

export function stopGuidance(reports: ReadonlySet<Warning>, hold: SafetyHold | null) {
  if (!reports.size) return hold;
  const local = localStop(reports);
  if (hold?.status === 'interrupt' && priority[hold.route] > priority[local.route]) return hold;
  return { status: 'local' as const, ...local };
}

export function localStop(reports: ReadonlySet<Warning>): { route: Route; message: string } {
  const care = careFor(reports) ?? 'soon';
  return { route: routes[care], message: stopMessage(reports, care) };
}
