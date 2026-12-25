import { ApiError } from './transport';
import type { StoredPlan } from './domain';
import { readPlan } from './trainingCodec';

export type FirstPlanConfirmation = Readonly<{ profileRevision: number; preferencesRevision: number }>;
export type FirstPlanProvenance = {
  schema: 'form.first-plan-provenance/v1'; contextKey: string; selectedCandidateId: string;
  profileRevision: number; preferencesRevision: number;
  sources: { id: string; revision: string }[];
  candidates: { id: string; status: 'eligible' | 'excluded' | 'unknown'; gapCodes: string[] }[];
};
export type FirstPlanReceipt = { plan: StoredPlan; provenance: FirstPlanProvenance };
const invalid = (): never => { throw Error('invalid_first_plan_value'); };
/** Callers read only the named fields, so one that a newer server adds is left out. */
function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || keys.some(key => !Object.hasOwn(value, key))) return invalid();
  return value as Record<string, unknown>;
}
const revision = (value: unknown): number => Number.isSafeInteger(value) && (value as number) >= 0 ? value as number : invalid();
function identifier(value: unknown, provenance = false): string {
  if (typeof value !== 'string' || !value.length || value.length > (provenance ? 128 : 80) ||
    !(provenance ? /^[A-Za-z0-9_.:-]+$/ : /^[A-Za-z0-9_-]+$/).test(value)) return invalid();
  return value;
}
function array<T>(value: unknown, min: number, max: number, parse: (item: unknown) => T): T[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) return invalid();
  return Array.from(value, parse);
}
function confirmation(value: unknown): FirstPlanConfirmation {
  const row = object(value, ['profileRevision', 'preferencesRevision']);
  // This is sent to the server, so it holds nothing else.
  if (Reflect.ownKeys(value as object).length !== 2) return invalid();
  return Object.freeze({ profileRevision: revision(row.profileRevision), preferencesRevision: revision(row.preferencesRevision) });
}
export function captureFirstPlanConfirmation(value: unknown): FirstPlanConfirmation {
  try { return confirmation(value); }
  catch { throw new ApiError(422, 'invalid_request', 'Confirm the current profile and preferences before creating a plan.'); }
}
function provenance(value: unknown): FirstPlanProvenance {
  const row = object(value, ['schema', 'contextKey', 'selectedCandidateId', 'profileRevision', 'preferencesRevision', 'sources', 'candidates']);
  if (row.schema !== 'form.first-plan-provenance/v1') return invalid();
  const result: FirstPlanProvenance = { schema: row.schema, contextKey: identifier(row.contextKey, true), selectedCandidateId: identifier(row.selectedCandidateId),
    profileRevision: revision(row.profileRevision), preferencesRevision: revision(row.preferencesRevision),
    sources: array(row.sources, 0, 256, value => { const source = object(value, ['id', 'revision']);
      return { id: identifier(source.id, true), revision: identifier(source.revision, true) }; }),
    candidates: array(row.candidates, 0, 64, value => { const candidate = object(value, ['id', 'status', 'gapCodes']);
      if (candidate.status !== 'eligible' && candidate.status !== 'excluded' && candidate.status !== 'unknown') return invalid();
      return { id: identifier(candidate.id), status: candidate.status,
        gapCodes: array(candidate.gapCodes, 0, 64, value => identifier(value, true)) }; }),
  };
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > 64 * 1024) return invalid();
  return result;
}
export function decodeFirstPlanReceipt(value: unknown, expected: FirstPlanConfirmation): FirstPlanReceipt {
  try {
    const captured = confirmation(expected), row = object(value, ['plan', 'provenance']);
    const result = { plan: readPlan(row.plan), provenance: provenance(row.provenance) };
    if (result.provenance.profileRevision !== captured.profileRevision || result.provenance.preferencesRevision !== captured.preferencesRevision) return invalid();
    return result;
  } catch {
    throw new ApiError(0, 'first_plan_response_invalid', 'The saved plan response could not be verified. Keep the original request before retrying.', true);
  }
}
