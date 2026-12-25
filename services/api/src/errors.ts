export class DomainError extends Error {
  /** `final`: this request saved nothing under its key and never will, so an app may stop waiting for a lost reply. */
  constructor(public readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 429 | 501 | 503,
    public readonly code: string, message = code, public readonly details?: unknown, public readonly final = false) {
    super(message);
  }
}
/** Only for refusals that no later attempt with the same key can escape. */
export function asFinal(error: DomainError): DomainError {
  return new DomainError(error.status, error.code, error.message, error.details, true);
}

export function notFound(): never { throw new DomainError(404, 'not_found'); }
export function revision(actual: number, expected: number): void {
  if (actual !== expected) throw new DomainError(409, 'stale_revision', 'Refresh the resource before editing.', { revision: actual });
}
