// Member-facing copy for the bug report flow. The model's bugIntakeCopy and reportStatusCopy stay the source for the
// privacy, diagnostics, unconfirmed-send and receipt-status wording; this file only adds what the screens need around them.
import type { BugDiagnostics } from '../../api/bugIntake';
import type { BugIntakeReason } from './model';
import type { BugReporterOutcome, BugReporterOutcomeStatus } from './outcome';

export const BR = Object.freeze({
  close: 'Settings',
  captureTitle: 'Report a bug',
  captureIntro: 'Tell us what went wrong. You’ll see exactly what will be sent before anything leaves your phone.',
  titleLabel: 'What went wrong?',
  titlePlaceholder: 'Short summary, like “Timer stopped after a set”',
  descriptionLabel: 'What happened',
  descriptionPlaceholder: 'What you were doing, what you expected, and what happened instead.',
  titleMissing: 'Add a short summary.',
  descriptionMissing: 'Describe what happened.',
  diagnosticsLabel: 'Include technical details',
  diagnosticsDetail: 'Helps Form’s team reproduce the problem. Off unless you turn it on.',
  diagnosticsUnavailable: 'Technical details aren’t available on this build, so none can be included.',
  diagnosticsPreview: 'Exactly these details would be added',
  reviewAction: 'Review report',
  reviewTitle: 'Check what you’ll send',
  reviewIntro: 'This is the complete report. Nothing else is attached.',
  reviewScope: 'It is tied to your account so it shows in your reports. No workouts, health data or other app content are added.',
  sentFields: 'Report',
  title: 'Summary',
  description: 'Details',
  technical: 'Technical details',
  notIncluded: 'Not included',
  edit: 'Edit report',
  send: 'Send report',
  sending: 'Sending your report…',
  receiptTitle: 'Report sent',
  receiptHeading: 'Thanks for telling us',
  reference: 'Reference',
  sent: 'Sent',
  status: 'Status',
  another: 'Report another bug',
  done: 'Done',
  checkReports: 'Check my reports',
  yourReports: 'Your reports',
  yourReportsDetail: 'Reports you’ve sent from this account.',
  showReports: 'Show my reports',
  noReports: 'You haven’t sent any reports yet.',
  readUnavailable: 'Your reports couldn’t load.',
  loadingReports: 'Loading your reports',
  outcomeLoading: 'Checking for updates',
  outcomeNone: 'Updates on this report will show here when there are any.',
  endedTitle: 'Report a bug',
  loading: 'Opening the bug report',
  tooLarge: 'This report is too long to send. Shorten the details, then review again.',
  invalid: 'Check the summary and details, then review again.',
});

const reasons: Readonly<Partial<Record<BugIntakeReason, string>>> = Object.freeze({
  invalid_input: BR.invalid,
  submission_rejected: 'This report wasn’t accepted. Check it, then try again.',
  report_limit: 'You’ve sent several reports recently. Try again a little later.',
  idempotency_conflict: 'We couldn’t confirm this report, and it can’t be resent safely. Check your reports before sending it again.',
  session_changed: 'This account session ended. Check reports in the original account before sending again.',
  disposed: 'This report closed. Open it again to continue.',
  authentication_required: 'Sign in again to send reports.',
  account_disabled: 'This account can’t send reports.',
});
export const bugReasonCopy = (reason: BugIntakeReason | null): string | null => (reason ? reasons[reason] ?? null : null);

export const platformCopy: Readonly<Record<BugDiagnostics['platform'], string>> = Object.freeze({ ios: 'iOS', android: 'Android', web: 'Web' });
export const screenCopy: Readonly<Record<NonNullable<BugDiagnostics['screen']>, string>> = Object.freeze({
  home: 'Home', workout: 'Workout', progress: 'Progress', settings: 'Settings', other: 'Other',
});

/** Every disclosed technical field as label and exact value, in the order the payload carries them. */
export function diagnosticRows(details: BugDiagnostics): readonly { key: keyof BugDiagnostics; label: string; value: string }[] {
  return [
    { key: 'platform' as const, label: 'Platform', value: platformCopy[details.platform] },
    { key: 'appVersion' as const, label: 'App version', value: details.appVersion },
    ...(details.buildNumber === undefined ? [] : [{ key: 'buildNumber' as const, label: 'Build', value: details.buildNumber }]),
    ...(details.screen === undefined ? [] : [{ key: 'screen' as const, label: 'Screen', value: screenCopy[details.screen] }]),
  ];
}

const outcomes: Readonly<Record<Exclude<BugReporterOutcomeStatus, 'unavailable' | 'fix_unverified' | 'fix_verified'>, string>> = Object.freeze({
  investigation_pending: 'Form’s team is looking into this.',
  owner_decision_pending: 'Waiting on a decision from Form’s team.',
  expected_behavior: 'Form’s team found the app is working as designed here.',
  decision_recorded: 'Form’s team recorded a decision on this report.',
});
/** Reporter-safe outcome line. A verified fix only claims the checks cited for it, never more. */
export function outcomeCopy(outcome: BugReporterOutcome): string | null {
  switch (outcome.status) {
    case 'unavailable': return null;
    case 'fix_unverified': return `A fix is in progress. ${outcome.passedChecks} of ${outcome.requiredChecks} cited checks pass so far.`;
    case 'fix_verified': return `A fix passed all ${outcome.requiredChecks} checks cited for it.`;
    default: return outcomes[outcome.status];
  }
}

/** Short, readable reference for a report id. */
export const shortReference = (id: string) => id.slice(0, 8).toUpperCase();
