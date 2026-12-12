// Feature requests copy, status pills and client-side field checks that mirror the resource's plain-text rules, so a
// person sees what to fix before anything is sent. Unknown outcomes always promise the same request, never a second one.
import type { FeatureCategory, FeatureStatus, FeatureVisibility } from '../../api/featureBoard';
import { ApiError } from '../../api/transport';
import type { IconName } from '../shared/icons';
import type { PillTone } from '../../community/ui/kit';

export const statusCopy: Readonly<Record<FeatureStatus, { label: string; tone: PillTone; icon: IconName }>> = {
  submitted: { label: 'New', tone: 'neutral', icon: 'circle-dot' },
  under_consideration: { label: 'Considering', tone: 'info', icon: 'eye' },
  planned: { label: 'Planned', tone: 'action', icon: 'calendar-check' },
  in_progress: { label: 'In progress', tone: 'warning', icon: 'zap' },
  released: { label: 'Shipped', tone: 'success', icon: 'circle-check' },
  not_planned: { label: 'Not planned', tone: 'neutral', icon: 'ban' },
};

export const visibilityCopy: Readonly<Record<FeatureVisibility, { label: string; tone: PillTone; icon: IconName }>> = {
  pending: { label: 'Pending review', tone: 'warning', icon: 'clock' },
  published: { label: 'Published', tone: 'success', icon: 'circle-check' },
  hidden: { label: 'Hidden', tone: 'neutral', icon: 'eye-off' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral', icon: 'undo-2' },
};

export const categoryCopy: Readonly<Record<FeatureCategory, string>> = {
  general: 'General', workouts: 'Workouts', plans: 'Plans', coaching: 'Coaching', accessibility: 'Accessibility',
  community: 'Community', settings: 'Settings',
};

export type BoardFilter = 'all' | 'planned' | 'in_progress' | 'released';
export const filterCopy: readonly { value: BoardFilter; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'planned', label: 'Planned' },
  { value: 'in_progress', label: 'In progress' }, { value: 'released', label: 'Shipped' },
];
export type BoardSort = 'most_supported' | 'newest';
export const sortCopy: readonly { value: BoardSort; label: string }[] = [
  { value: 'most_supported', label: 'Most supported' }, { value: 'newest', label: 'Newest' },
];

export const reportReasonCopy = {
  harassment: 'Unkind or targeting someone',
  privacy: 'Shares private information',
  unsafe: 'Unsafe or harmful',
  other: 'Something else',
} as const;

export const FB = {
  title: 'Feature requests',
  subtitle: 'Ideas from Form members. Support the ones you want most.',
  suggest: 'Suggest a feature',
  loading: 'Loading feature requests',
  browseError: 'Couldn’t load feature requests.',
  empty: 'Nothing here yet.',
  emptyAll: 'No requests yet. Suggest the first one.',
  supporters: (count: number) => `${count} ${count === 1 ? 'supporter' : 'supporters'}`,
  support: 'Support',
  supported: 'Supported',
  supportHint: 'Adds or removes your support',
  voteSaving: 'Saving your support',
  voteUnknown: 'We couldn’t confirm your support. Retry sends the same choice, so it isn’t counted twice.',
  voteStale: 'This request changed. We’ve loaded the latest.',
  voteFailed: 'Your support didn’t save. Try again in a moment.',
  combined: 'Combined with a similar request',
  original: 'Your original wording',
  by: 'Form member',
  detailError: 'Couldn’t load this request.',
  report: 'Report this request',
  reportIntro: 'Reports go privately to Form’s team, not to the person who posted.',
  reportSend: 'Send report',
  reportSaved: 'Report received. Thanks for looking out for everyone.',
  reportUnknown: 'We couldn’t confirm your report was received. Retry sends the same report.',
  reportFailed: 'The report didn’t go through. Try again in a moment.',
  formTitle: 'Suggest a feature',
  formIntro: 'Say what you’d like and why it would help. Requests are reviewed before other members see them.',
  fieldTitle: 'Title',
  fieldTitlePlaceholder: 'A short summary',
  fieldDescription: 'Details',
  fieldDescriptionPlaceholder: 'What would it do, and how would it help you?',
  fieldCategory: 'Category',
  voteOnSubmit: 'Add my support when it’s posted',
  consent: 'I understand this request may be shown to Form members, without my name, once it’s reviewed.',
  submit: 'Send request',
  submitting: 'Sending your request',
  submitUnknown: 'We couldn’t confirm your request was received. Retry sends the same request, so it won’t post twice.',
  submitted: 'Request received',
  submittedDetail: 'It’s pending review. Only you can see it until it’s published.',
  done: 'Done',
  yourRequest: 'Your request',
  count: (used: number, max: number) => `${used} / ${max}`,
  titleShort: 'Use at least 5 characters.',
  descriptionShort: 'Add a bit more detail (at least 20 characters).',
  plainOnly: 'Remove links, web addresses and < > characters.',
  sessionEnded: 'This session ended. Open Feature requests again to continue.',
  close: 'Settings',
} as const;

export const TITLE_RANGE = { min: 5, max: 100 } as const;
export const DESCRIPTION_RANGE = { min: 20, max: 2000 } as const;
const unsafe = /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;
const link = /(?:\b[a-z][a-z0-9+.-]*:\/\/|\b(?:https?:|www\.|mailto:|data:)|\b[\p{L}\p{N}-]+\.[\p{L}]{2,63}\b)/iu;

/** Mirrors the resource's plain-text check on the trimmed value the form will send. */
export function fieldProblem(value: string, range: { min: number; max: number }, short: string): string | null {
  const text = value.trim();
  const length = [...text].length;
  if (length < range.min) return short;
  if (length > range.max || unsafe.test(text) || link.test(text)) return FB.plainOnly;
  return null;
}

/** Calm, specific copy for a board failure; the controller already replaces text-rejection detail. */
export function boardErrorCopy(error: ApiError | undefined, fallback: string): string {
  if (!error) return fallback;
  switch (error.code) {
    case 'board_text_rejected': return error.message;
    case 'board_invalid_input': return 'Something in this request isn’t allowed. Check it and try again.';
    case 'board_rate_limited': return 'You’ve done this a lot just now. Try again a little later.';
    case 'stale_revision': return FB.voteStale;
    case 'session_changed': return FB.sessionEnded;
    default: return fallback;
  }
}
