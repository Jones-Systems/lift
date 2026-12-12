// Community copy: calm, specific, and honest about who sees what. Unknown outcomes always say that Retry sends the same
// change, because the controllers retain the original key and payload.
import type { CommunityPreferences, CommunityShareFlags, CommunityViewError } from '../../api/community';
import { COMMUNITY_POST_TEXT_REJECTED_MESSAGE } from '../../api/community';
import { ApiError } from '../../api/transport';

type ShareField = keyof CommunityShareFlags;

export const shareFieldCopy: Readonly<Record<ShareField, { label: string; detail: string; requires?: ShareField }>> = {
  participation: { label: 'Showing up', detail: 'Whether you trained or checked in that day.' },
  workout: { label: 'Workouts', detail: 'That you finished a workout.' },
  exerciseSnack: { label: 'Exercise snacks', detail: 'Short movement breaks you log.' },
  planAdherence: { label: 'Plan progress', detail: 'Whether you’re on track with your plan.' },
  workoutMinutes: { label: 'Workout minutes', detail: 'How long you trained.', requires: 'workout' },
  exerciseCount: { label: 'Exercise count', detail: 'How many exercises you did.', requires: 'workout' },
  streakDays: { label: 'Streak', detail: 'Days in a row on plan.', requires: 'planAdherence' },
};

export const roleCopy = { owner: 'Owner', admin: 'Admin', member: 'Member' } as const;

export const intentCopy: Readonly<Record<CommunityPreferences['intent'], { label: string; detail: string }>> = {
  accountability: { label: 'Accountability', detail: 'Check in and keep each other on track.' },
  supportive_community: { label: 'Encouragement', detail: 'Cheer each other on, at your own pace.' },
};

export const goalCopy: Readonly<Record<CommunityPreferences['goals'][number], string>> = {
  strength: 'Strength', mobility: 'Mobility', consistency: 'Consistency',
};

export const languageCopy: Readonly<Record<CommunityPreferences['language'], string>> = { en: 'English', es: 'Español', fr: 'Français' };

export const regionCopy: Readonly<Record<NonNullable<CommunityPreferences['region']>, string>> = {
  'US-NE': 'US Northeast', 'US-SE': 'US Southeast', 'US-MW': 'US Midwest', 'US-SW': 'US Southwest', 'US-W': 'US West',
  CA: 'Canada', EU: 'Europe', OTHER: 'Somewhere else',
};

export const locationCopy: Readonly<Record<CommunityPreferences['location'], string>> = {
  local_preferred: 'Near me', nonlocal_preferred: 'Not near me', anywhere: 'Anywhere', diverse_preferred: 'A mix',
};

export const checkInCopy = {
  checking_in: { label: 'Checking in', detail: 'Let your group know you’re here.' },
  at_my_pace: { label: 'Going at my pace', detail: 'Show up without the pressure.' },
} as const;

export const reportCategoryCopy = {
  harassment: { label: 'Unkind or targeting someone', detail: 'Bullying, insults or pressure.' },
  privacy: { label: 'Private information', detail: 'Something personal about someone that shouldn’t be here.' },
  danger: { label: 'Someone could get hurt', detail: 'Unsafe advice or a risk to someone’s wellbeing.' },
  other: { label: 'Something else', detail: 'Anything that doesn’t feel right.' },
} as const;

export const CC = {
  title: 'Community',
  subtitle: 'Small groups that keep each other going. You choose what each group sees.',
  privateByDefault: 'You choose what each group sees, one item at a time. You can turn anything off whenever you like.',
  privateByDefaultTitle: 'Your choice, group by group',
  groupsTitle: 'Your groups',
  groupsEmpty: 'You’re not in a group yet. Find one below.',
  groupsError: 'Couldn’t load your groups.',
  groupHint: 'Opens the group',
  memberCount: (count: number) => `${count} ${count === 1 ? 'member' : 'members'}`,
  youAppearAs: (alias: string) => `You appear as ${alias}`,
  matchTitle: 'Find a group',
  matchDetail: 'We’ll match you with a few people who want the same kind of support.',
  matchUses: 'Matching uses only your alias, goals, language, region and how you want to be matched.',
  matchLoading: 'Checking your matching status',
  matchError: 'Couldn’t load matching.',
  matchQueued: 'Looking for your group',
  matchQueuedSince: (date: string) => `Looking since ${date}.`,
  matchWidened: 'We’ve widened your search to find people sooner.',
  matchAssigned: 'You’ve been matched',
  matchAssignedDetail: 'Your new group is ready when you are.',
  matchIdle: 'Not looking right now',
  matchCooldown: (date: string) => `You can look again after ${date}.`,
  matchStart: 'Find a group',
  matchRestart: 'Look again',
  matchEdit: 'Edit preferences',
  matchStop: 'Stop looking',
  matchOpenGroup: 'Open your group',
  matchSaving: 'Saving your matching change',
  matchSaved: 'Saved.',
  prefsTitle: 'How should we match you?',
  prefsAlias: 'Alias',
  prefsAliasHint: 'The name your group sees. It doesn’t need to be your real name.',
  prefsIntent: 'What kind of group',
  prefsGoals: 'Goals',
  prefsLanguage: 'Language',
  prefsRegion: 'Region',
  prefsRegionNone: 'Prefer not to say',
  prefsLocation: 'Where your group is',
  prefsWiden: 'If it takes a while, widen my region and goals',
  prefsExisting: 'Happy to join a group that’s already going',
  prefsDisclosure: 'I understand my alias and membership are visible to the group I join.',
  prefsSubmit: 'Save and find a group',
  prefsUpdate: 'Save preferences',
  prefsAliasRequired: 'Choose an alias your group will see.',
  prefsAliasInvalid: 'Use plain words: no links or < > characters.',
  sharingTitle: 'What this group sees',
  sharingDetail: 'Each item stays private until you turn it on.',
  sharingNone: 'Your group sees nothing yet. Everything here is private to you.',
  sharingAudience: (group: string, items: string) => `Everyone in ${group} sees: ${items}.`,
  sharingRequires: (parent: string) => `Turn on ${parent} first.`,
  sharingSave: 'Save what this group sees',
  sharingSaved: 'Saved. Your group sees exactly what’s listed.',
  sharingError: 'Couldn’t load what this group sees.',
  checkInsTitle: 'Check-ins',
  checkInsDetail: 'Quick notes for your group. They show with your alias.',
  checkInShare: 'Share check-in',
  checkInAudience: (group: string) => `Everyone in ${group}`,
  checkInAs: (alias: string) => `Shown as ${alias}`,
  checkInShared: 'Shared with your group.',
  checkInPending: 'Shared. It appears once it’s approved.',
  checkInsEmpty: 'No check-ins yet. Be the first to say hi.',
  checkInsError: 'Couldn’t load check-ins.',
  postPending: 'Waiting for approval',
  postHidden: 'Hidden',
  postRejected: 'Not shared',
  you: 'You',
  report: 'Report',
  reportTitle: 'Report a check-in',
  reportIntro: 'Thanks for looking out for the group. Tell us what’s wrong and we’ll take it from here.',
  reportWhere: 'Your report goes to Form’s safety team. It isn’t posted in the group.',
  reportNote: 'What happened?',
  reportNotePlaceholder: 'A sentence or two is enough.',
  reportNoteRequired: 'Add a short note so the team knows what to look at.',
  reportSend: 'Send report',
  reportSent: 'Report received',
  reportSentDetail: 'Form’s safety team has it. You don’t need to do anything else.',
  reportDone: 'Done',
  unknownChange: 'We couldn’t confirm that change. Retry sends the same change, so nothing happens twice.',
  unknownPost: 'We couldn’t confirm your check-in was shared. Retry sends the same one, so it won’t post twice.',
  unknownReport: 'We couldn’t confirm your report was received. Retry sends the same report.',
  sessionEnded: 'This Community session ended. Open Community again to continue.',
  back: 'Community',
} as const;

/** Specific, calm copy for a Community failure. Unknown effects are handled by the caller (retry copy). */
export function communityErrorCopy(error: CommunityViewError | null | undefined): string {
  switch (error?.code) {
    case 'community_text_rejected': return COMMUNITY_POST_TEXT_REJECTED_MESSAGE;
    case 'stale_revision': return 'This changed somewhere else. We’ve loaded the latest, so check it and try again.';
    case 'community_post_quota':
    case 'community_report_quota':
    case 'community_rate_limited': return 'You’ve done this a lot just now. Try again a little later.';
    case 'community_adult_eligibility_unavailable': return 'Community isn’t available for this account.';
    case 'community_posting_unavailable':
    case 'community_text_moderation_unavailable': return 'Sharing is paused for a moment. Try again soon.';
    case 'community_invalid_input': return 'Something in this change isn’t allowed. Check it and try again.';
    case 'session_changed': return CC.sessionEnded;
    default: return 'That didn’t go through. Try again in a moment.';
  }
}

/** The view shape of a thrown failure (a synchronous refusal from a controller), or null for anything else. */
export function viewOf(error: unknown): CommunityViewError | null {
  if (!(error instanceof ApiError)) return null;
  return { status: error.status, code: error.code, effectUnknown: error.effectUnknown, originalEffectUnknown: error.originalEffectUnknown };
}

export function isUncertain(error: CommunityViewError | null | undefined): boolean {
  return !!error && (error.effectUnknown || error.originalEffectUnknown);
}

/** "9 Dec" style civil date for timestamps; locale-stable for tests. */
export function shortDate(instant: string): string {
  const date = new Date(instant);
  if (!Number.isFinite(date.getTime())) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]}`;
}
