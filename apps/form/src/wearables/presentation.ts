// Presentation model for Connected Health. Pure: permission rationale, data freshness, import summaries and
// action availability derive from the connection state so the screen and its tests share one decision. Copy
// claims only what Form can establish: iOS never tells an app which read types a person allowed.
import type { IconName } from '../features/shared/icons';
import type { HealthConnectionState, HealthTypeResult } from './connection';
import type { HealthType } from './model.js';

export type HealthTone = 'info' | 'busy' | 'success' | 'warning' | 'error';
export type HealthActionView = { visible: boolean; available: boolean; reason: string | null };

export type HealthTypeInfo = { label: string; icon: IconName; detail: string };

/** What Form reads for each type and why. Read-only; Form never writes to Apple Health. */
export const HEALTH_TYPE_INFO: Readonly<Record<HealthType, HealthTypeInfo>> = {
  workouts: { label: 'Workouts', icon: 'dumbbell', detail: 'Sessions you record in other apps, so they count toward your week.' },
  steps: { label: 'Steps', icon: 'footprints', detail: 'Daily totals, to show everyday movement between sessions.' },
  activeEnergy: { label: 'Active energy', icon: 'zap', detail: 'Daily totals, as one view of how demanding a week was.' },
  restingHeartRate: { label: 'Resting heart rate', icon: 'heart', detail: 'A daily value, read as a trend over weeks. Never a diagnosis.' },
  hrvSdnn: { label: 'Heart rate variability', icon: 'activity', detail: 'A daily value, read as a trend alongside your other data.' },
  sleep: { label: 'Sleep', icon: 'sunrise', detail: 'Time asleep each night, because rest changes how training feels.' },
  bodyMass: { label: 'Body weight', icon: 'weight', detail: 'Only if you already log it in Apple Health.' },
};

export const HEALTH_PRIVACY_FACTS: readonly { id: string; icon: IconName; text: string }[] = [
  { id: 'read-only', icon: 'eye', text: 'Form only reads. It never writes to Apple Health.' },
  { id: 'choice', icon: 'list-checks', text: 'You choose each type in Apple’s sheet, and can change it later in Settings › Health.' },
  { id: 'silent', icon: 'info', text: 'iOS doesn’t tell apps which types you allowed, so Form shows only what it could read.' },
];

/** Freshness bands: synced within 6 hours is current; past 36 hours is stale (the server's display-age policy). */
export const FRESHNESS_WINDOW = { freshMs: 6 * 60 * 60 * 1000, staleMs: 36 * 60 * 60 * 1000 } as const;

export type FreshnessLevel = 'never' | 'fresh' | 'aging' | 'stale';
export type FreshnessView = { level: FreshnessLevel; tone: HealthTone; icon: IconName; label: string; detail: string };

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Compact age: "just now", "5 min ago", "3 h ago", "2 days ago". A future timestamp reads as just now. */
export function relativeAge(ms: number): string {
  if (!Number.isFinite(ms) || ms < MINUTE) return 'just now';
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min ago`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)} h ago`;
  const days = Math.floor(ms / DAY);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

export function freshnessView(lastSyncedAt: number | null, now: number): FreshnessView {
  if (lastSyncedAt === null || !Number.isFinite(lastSyncedAt)) {
    return { level: 'never', tone: 'info', icon: 'circle-dashed', label: 'Not synced yet', detail: 'No Apple Health data has been imported on this iPhone.' };
  }
  const age = Math.max(0, now - lastSyncedAt);
  const when = relativeAge(age);
  if (age <= FRESHNESS_WINDOW.freshMs) {
    return { level: 'fresh', tone: 'success', icon: 'circle-check', label: 'Up to date', detail: `Last synced ${when}.` };
  }
  if (age <= FRESHNESS_WINDOW.staleMs) {
    return { level: 'aging', tone: 'info', icon: 'clock', label: 'Synced earlier', detail: `Last synced ${when}. Sync again for the latest.` };
  }
  return { level: 'stale', tone: 'warning', icon: 'triangle-alert', label: 'Data may be out of date',
    detail: `Last synced ${when}. Anything newer isn’t in Form yet.` };
}

const RESULT_COPY: Readonly<Record<HealthTypeResult['status'], { text: string; tone: HealthTone; icon: IconName }>> = {
  complete: { text: 'Imported', tone: 'success', icon: 'circle-check' },
  unknown_no_accessible_data: { text: 'Nothing readable', tone: 'info', icon: 'circle-dashed' },
  unavailable: { text: 'Not available', tone: 'info', icon: 'circle-minus' },
  cancelled: { text: 'Stopped', tone: 'warning', icon: 'circle-stop' },
  unknown: { text: 'Not confirmed', tone: 'warning', icon: 'triangle-alert' },
};

export type ImportRowView = { type: HealthType; label: string; icon: IconName; status: string; tone: HealthTone; statusIcon: IconName; pages: number };
export type ImportSummaryView = { title: string; detail: string; rows: ImportRowView[]; pages: number };

export function importSummaryView(summary: HealthConnectionState['summary'], now: number): ImportSummaryView | null {
  if (!summary || !summary.results.length) return null;
  const rows = summary.results.map(result => {
    const info = HEALTH_TYPE_INFO[result.type];
    const copy = RESULT_COPY[result.status];
    return { type: result.type, label: info.label, icon: info.icon, status: copy.text, tone: copy.tone, statusIcon: copy.icon, pages: result.pages };
  });
  const imported = summary.results.filter(result => result.status === 'complete').length;
  const pages = summary.results.reduce((total, result) => total + result.pages, 0);
  const none = summary.results.every(result => result.status === 'unknown_no_accessible_data');
  return {
    title: none ? 'No readable data found' : `${imported} of ${summary.results.length} types imported`,
    detail: none
      ? 'Apple Health returned nothing Form could read. If you expected data, check Settings › Health › Data Access & Devices.'
      : `Synced ${relativeAge(Math.max(0, now - summary.at))}. Already imported records are recognised, not duplicated.`,
    rows, pages,
  };
}

const REASONS: Readonly<Record<string, string>> = {
  health_import_unknown: 'We couldn’t confirm the last upload. Check again re-sends that same page; Form recognises it, so nothing is duplicated.',
  health_import_reconciliation_required: 'An earlier upload still needs checking. Check again finishes it before any new sync.',
  health_journal_conflict: 'This iPhone’s import record changed elsewhere. Imports stay paused for safety.',
  health_journal_unknown: 'We couldn’t confirm the import record on this iPhone. Check again before syncing more.',
  health_import_binding_changed: 'The connection changed during the sync. Imports stay paused for safety.',
  health_import_checkpoint_unknown: 'Form saved the data but couldn’t confirm where to continue. Check again resumes from the saved point.',
  health_import_ack_unknown: 'We couldn’t confirm the last upload. Check again re-sends that same page.',
  health_native_contract: 'Apple Health returned data Form couldn’t read safely, so nothing from that batch was kept.',
  health_native_cursor_cycle: 'Apple Health’s sync position didn’t advance. Try again later.',
  health_native_page_budget: 'There’s more data than one sync can take. Sync again to continue.',
  health_backgrounded: 'Open Form to finish connecting. Apple Health asks only while the app is in front.',
  health_busy: 'Another Apple Health request is already open.',
  health_cancel_pending: 'Form is still stopping the last Apple Health request. Try again in a moment.',
  health_native_unavailable: 'Apple Health isn’t available on this device.',
  health_journal_scrub_unknown: 'Imports are stopped on this iPhone, but Form couldn’t confirm that pending upload data was cleared. Check again to retry.',
  health_import_cancelled: 'The account session changed, so the request stopped.',
  health_disconnect_unavailable: 'Disconnecting isn’t available in this build.',
  health_sync_failed: 'The sync didn’t finish. Nothing partial was kept as confirmed.',
  health_disconnect_failed: 'We couldn’t confirm the disconnect. Imports are already stopped on this iPhone. Check again finishes the same request.',
  native_probe_failed: 'Form couldn’t check Apple Health on this device.',
};

export function healthReasonText(code: string | null, fallback = 'Something didn’t finish. Try again.'): string {
  return (code && REASONS[code]) || fallback;
}

const AVAILABILITY: Readonly<Record<HealthConnectionState['availability'], string | null>> = {
  available: null,
  unavailable_device: 'Apple Health isn’t available on this device.',
  restricted: 'Apple Health is restricted on this device, for example by Screen Time or a device profile.',
  unknown: 'Form couldn’t check Apple Health on this device.',
  checking: 'Checking Apple Health on this device.',
};

export type HealthStatusView = { tone: HealthTone; title: string; detail: string; reference: string | null; recovery: boolean };

export function healthStatusView(state: HealthConnectionState): HealthStatusView | null {
  switch (state.phase) {
    case 'checking': return { tone: 'busy', title: 'Checking Apple Health', detail: 'Looking for Apple Health on this device.', reference: null, recovery: false };
    case 'unavailable': return { tone: 'info', title: 'Apple Health unavailable',
      detail: AVAILABILITY[state.availability] ?? 'Form couldn’t check Apple Health on this device.', reference: null, recovery: false };
    case 'requesting': return { tone: 'busy', title: 'Waiting for Apple Health', detail: 'Choose what to share in Apple’s sheet.', reference: null, recovery: false };
    case 'syncing': return null;
    case 'unknown': return { tone: 'warning', title: 'Upload not confirmed', detail: healthReasonText(state.reason), reference: state.reason, recovery: true };
    case 'failed': {
      const recovery = state.reason === 'health_import_reconciliation_required' || state.reason === 'health_journal_unknown'
        || state.reason === 'health_import_checkpoint_unknown' || state.reason === 'health_import_ack_unknown';
      return { tone: recovery ? 'warning' : 'error', title: recovery ? 'Needs a check' : 'Sync didn’t finish', detail: healthReasonText(state.reason),
        reference: state.reason, recovery };
    }
    case 'disconnecting': return { tone: 'busy', title: 'Disconnecting', detail: 'Stopping imports on this iPhone first, then telling Form.', reference: null, recovery: false };
    case 'disconnect_unknown': return { tone: 'warning', title: 'Disconnect not confirmed', detail: healthReasonText(state.reason, REASONS.health_disconnect_failed),
      reference: state.reason, recovery: true };
    case 'stale_session': return { tone: 'info', title: 'Connected Health closed', detail: 'Your account changed. Go back and open Connected Health again.', reference: null, recovery: false };
    case 'ready':
    case 'disconnected':
      return null;
  }
}

const hidden: HealthActionView = { visible: false, available: false, reason: null };
const action = (available: boolean, reason: string | null): HealthActionView => ({ visible: true, available, reason: available ? null : reason });

export type HealthActions = { requestAccess: HealthActionView; sync: HealthActionView; checkAgain: HealthActionView; disconnect: HealthActionView };

export function healthActions(state: HealthConnectionState): HealthActions {
  const busy = state.phase === 'checking' || state.phase === 'requesting' || state.phase === 'syncing' || state.phase === 'disconnecting';
  const unresolved = state.phase === 'unknown' || (state.phase === 'failed' && healthStatusView(state)?.recovery === true)
    || state.phase === 'disconnect_unknown';
  const closed = state.phase === 'stale_session';
  const blocked = closed ? 'Open Connected Health again.'
    : busy ? (state.phase === 'syncing' ? 'A sync is already running.' : state.phase === 'disconnecting' ? 'Disconnecting. Wait for it to finish.' : 'Wait for the current step to finish.')
      : unresolved ? 'Check the last step first.' : null;
  const device = AVAILABILITY[state.availability];

  // Asking again is harmless: iOS only shows its sheet for types not yet decided.
  const requestAccess = state.phase === 'disconnected' ? hidden : action(!blocked && !device, blocked ?? device);
  const sync = state.phase === 'disconnected' ? hidden : action(
    !blocked && !device && state.connected && state.importReady,
    blocked ?? device ?? (!state.connected ? 'Form hasn’t set up an Apple Health connection for this account yet.'
      : 'Syncing isn’t available in this build yet.'),
  );
  const checkAgain = unresolved ? action(!busy, 'Wait for the current step to finish.') : hidden;
  const disconnect = state.connected && state.phase !== 'disconnect_unknown'
    ? action(!busy && !closed && state.disconnectReady, (closed || busy ? blocked : null) ?? 'Disconnecting isn’t available in this build.')
    : hidden;
  return { requestAccess, sync, checkAgain, disconnect };
}

export type DisconnectReceiptView = { title: string; detail: string; at: string };

/** Claims a purge only when the server's receipt says so; otherwise states just what the app did. */
export function disconnectReceiptView(receipt: HealthConnectionState['receipt'], formatTime: (ms: number) => string): DisconnectReceiptView | null {
  if (!receipt) return null;
  return {
    title: 'Apple Health disconnected',
    detail: receipt.purged
      ? 'Imports stopped on this iPhone, and Form removed the Apple Health data imported through this connection.'
      : 'Imports stopped on this iPhone and Form closed the connection.',
    at: `Confirmed ${formatTime(receipt.at)}`,
  };
}
