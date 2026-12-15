// What the account data screen says about a lifecycle state: the status tone, the four standing facts (access,
// erasure, backups, billing), the deletion step and the receipt rows. Pure and presentation-only: nothing here
// decides whether an action may run; the controller alone does.
import type { LifecycleState } from './controller';
import type { DeletionReceipt } from './contracts';

export type LifecycleTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';
export type LifecycleGlyph =
  | 'ban' | 'circle-check' | 'circle-dashed' | 'clock' | 'hourglass' | 'lock-keyhole' | 'shield-check' | 'trash-2' | 'user-round' | 'circle-alert';

export type LifecycleFact = { key: 'access' | 'erasure' | 'backups' | 'billing'; label: string; value: string; tone: LifecycleTone; glyph: LifecycleGlyph };

/** The tone of the one status message at the top of the screen. */
export function lifecycleStatusTone(state: LifecycleState | undefined): 'success' | 'warning' | 'error' | 'info' {
  if (!state) return 'info';
  switch (state.phase) {
    case 'error': return 'error';
    case 'unknown':
    case 'unavailable':
    case 'disabled': return 'warning';
    case 'ready': return state.exportStatus === 'delivered' ? 'success' : 'info';
    default: return 'info';
  }
}

/**
 * The four facts that stay true whatever the person does here, each with its own tone. Billing is never cancelled and
 * backup expiry is never known on this screen, so those two never read as done.
 */
export function lifecycleFacts(state: LifecycleState | undefined): LifecycleFact[] {
  const receipt = state?.receipt ?? null;
  const unresolved = !receipt && !!state?.canCheckStatus;
  const access: LifecycleFact = receipt?.disabled
    ? { key: 'access', label: 'Account access', value: 'Disabled', tone: 'warning', glyph: 'ban' }
    : unresolved
      ? { key: 'access', label: 'Account access', value: 'Unconfirmed. Check the request status.', tone: 'warning', glyph: 'circle-dashed' }
      : receipt
        ? { key: 'access', label: 'Account access', value: 'Active until you confirm with your password', tone: 'info', glyph: 'lock-keyhole' }
        : { key: 'access', label: 'Account access', value: 'Active', tone: 'neutral', glyph: 'user-round' };
  const erasure: LifecycleFact = receipt
    ? { key: 'erasure', label: 'Erasure', value: receipt.localPurged ? 'Local cleanup reported. Erasure is not confirmed.' : 'Requested. Erasure is not complete.', tone: 'warning', glyph: 'trash-2' }
    : unresolved
      ? { key: 'erasure', label: 'Erasure', value: 'A retained request needs a status check.', tone: 'warning', glyph: 'circle-dashed' }
      : { key: 'erasure', label: 'Erasure', value: 'Not requested', tone: 'neutral', glyph: 'shield-check' };
  return [
    access,
    erasure,
    { key: 'backups', label: 'Backups', value: 'Expiry unknown. Copies may remain after erasure.', tone: 'neutral', glyph: 'hourglass' },
    { key: 'billing', label: 'Billing', value: 'Not cancelled. Deleting your account does not cancel subscriptions.', tone: 'warning', glyph: 'circle-alert' },
  ];
}

/** Which deletion step the danger zone shows. */
export type DeletionStep = 'review' | 'confirm' | 'status';

/**
 * Confirmation appears only when the controller allows it; the review step only while a new request may start
 * (no retained request and not a recovery-only view). Otherwise the danger zone offers the status check alone.
 */
export function deletionStep(state: LifecycleState | undefined, canStartRequest: boolean): DeletionStep {
  if (state?.canConfirmDeletion) return 'confirm';
  return canStartRequest ? 'review' : 'status';
}

const PHASE: Record<DeletionReceipt['phase'], string> = {
  awaiting_reauthentication: 'Waiting for verification',
  disabled_pending_reconciliation: 'Access disabled. The service is reconciling the request.',
  disabled_pending_purge: 'Access disabled. Server cleanup is pending.',
  purging: 'Access disabled. Server cleanup is in progress.',
  pending_external: 'Access disabled. External cleanup is still pending.',
};

export function receiptPhaseLabel(phase: DeletionReceipt['phase']): string {
  return PHASE[phase];
}

/** What the service says about its own cleanup. Full erasure is never claimed. */
export function receiptLocalCleanup(receipt: DeletionReceipt): string {
  return receipt.localPurged
    ? 'The service reports its local cleanup is complete. Full erasure is still unconfirmed.'
    : 'The service has not confirmed local cleanup. Full erasure is incomplete.';
}

const CATEGORY: Record<string, string> = {
  form_training_history: 'Training history',
  phone_challenges: 'Phone verification records',
  purchase_proofs: 'Purchase records',
  auth_identity: 'Sign-in identity',
  backups: 'Backups',
  providers: 'Linked providers',
  activity: 'Activity',
  community: 'Community',
  body: 'Body measurements',
  bugIntake: 'Issue reports',
  progressComparison: 'Progress comparisons',
  trainingFeedback: 'Training feedback',
  usage_limits: 'Usage records',
};

/** A receipt category in words; an unlisted one is shown as sent, with its underscores as spaces. */
export function receiptCategoryLabel(category: string): string {
  if (Object.hasOwn(CATEGORY, category)) return CATEGORY[category];
  const spaced = category.replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** `status` is the spoken form; `line` is the one visible line, `Category · status`, with a retention day when there is one. */
export type ReceiptStepView = { category: string; label: string; status: string; line: string; tone: LifecycleTone; glyph: LifecycleGlyph };

const STEP: Record<string, { status: string; tone: LifecycleTone; glyph: LifecycleGlyph }> = {
  complete: { status: 'Complete', tone: 'success', glyph: 'circle-check' },
  pending: { status: 'Pending', tone: 'neutral', glyph: 'clock' },
  retained: { status: 'Retained', tone: 'warning', glyph: 'lock-keyhole' },
  unavailable: { status: 'Unavailable', tone: 'neutral', glyph: 'ban' },
  unknown: { status: 'Unknown', tone: 'warning', glyph: 'circle-dashed' },
};

export function receiptSteps(receipt: DeletionReceipt, formatDate: (ms: number) => string): ReceiptStepView[] {
  return receipt.steps.map(step => {
    const spec = STEP[step.status] ?? STEP.unknown;
    const until = step.status === 'retained' && step.retain_until_ms !== null ? ` until ${formatDate(step.retain_until_ms)}` : '';
    const label = receiptCategoryLabel(step.category);
    return { category: step.category, label, status: `${spec.status}${until}`, line: `${label} · ${step.status}${until}`, tone: spec.tone, glyph: spec.glyph };
  });
}
