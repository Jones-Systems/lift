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
    ? { key: 'erasure', label: 'Erasure', value: receipt.localPurged ? 'Local data purged. Full erasure is incomplete.' : 'Requested. Full erasure is incomplete.', tone: 'warning', glyph: 'trash-2' }
    : unresolved
      ? { key: 'erasure', label: 'Erasure', value: 'A retained request needs a status check.', tone: 'warning', glyph: 'circle-dashed' }
      : { key: 'erasure', label: 'Erasure', value: 'Not requested', tone: 'neutral', glyph: 'shield-check' };
  return [
    access,
    erasure,
    { key: 'backups', label: 'Backups', value: 'Expiry unknown. Copies may remain after erasure.', tone: 'neutral', glyph: 'hourglass' },
    { key: 'billing', label: 'Billing', value: 'Not cancelled by this screen. Manage subscriptions separately.', tone: 'warning', glyph: 'circle-alert' },
  ];
}

/** Which deletion step the danger zone shows. */
export type DeletionStep = 'review' | 'confirm' | 'status';

export function deletionStep(state: LifecycleState | undefined): DeletionStep {
  if (state?.receipt?.phase === 'awaiting_reauthentication') return 'confirm';
  return state?.canCheckStatus ? 'status' : 'review';
}

const PHASE: Record<DeletionReceipt['phase'], string> = {
  awaiting_reauthentication: 'Waiting for your password',
  disabled_pending_purge: 'Access disabled, purge pending',
  disabled_pending_reconciliation: 'Access disabled, reconciling',
  purging: 'Access disabled, purging',
  pending_external: 'Access disabled, waiting on external services',
};

export function receiptPhaseLabel(phase: DeletionReceipt['phase']): string {
  return PHASE[phase];
}

const CATEGORY: Record<string, string> = {
  form_training_history: 'Training history',
  phone_challenges: 'Phone verification codes',
  purchase_proofs: 'Purchase records',
  auth_identity: 'Sign-in identity',
  backups: 'Backups',
  providers: 'Connected providers',
  activity: 'Activity',
  community: 'Community',
};

/** A receipt category in words; an unlisted one is shown as sent, with its underscores as spaces. */
export function receiptCategoryLabel(category: string): string {
  if (Object.hasOwn(CATEGORY, category)) return CATEGORY[category];
  const spaced = category.replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export type ReceiptStepView = { category: string; label: string; status: string; tone: LifecycleTone; glyph: LifecycleGlyph };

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
    const until = step.retain_until_ms !== null ? ` until ${formatDate(step.retain_until_ms)}` : '';
    return { category: step.category, label: receiptCategoryLabel(step.category), status: `${spec.status}${until}`, tone: spec.tone, glyph: spec.glyph };
  });
}
