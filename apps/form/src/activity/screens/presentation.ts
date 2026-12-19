// Activity screens: view models for the calendar day strip, the selected day, entry review and the draft banner.
// Pure (no React, network or storage). Everything is derived from authoritative values only: Adherence days, saved
// entries and DraftController state. Nothing here computes streaks, adherence, calendars or parser results, and a
// value the server did not report stays absent rather than being guessed. Copy beyond ./model's ACTIVITY_COPY lives
// in ACTIVITY_UI_COPY so a READY design package can replace it in one place.
import type { ActivityEntry, Adherence, AdherenceDay, DayExpectation } from '../contracts';
import type { DraftState } from '../drafts/controller';
import { addCivilDays, parseCivilDate } from '../drafts/dates';
import type { DraftItem, DraftResult } from '../drafts/model';
import { draftValidationProblems } from '../drafts/validation';
import {
  ACTIVITY_COPY, dayAccessibilityLabel, dayStatus, distanceText, durationText, errorNotice, formatCivilDate, loadQuestion,
  loadText, paceText, relativeDayLabel, saveOutcomeNotice, type DayStatusPresentation, type OutcomeNotice,
} from './model';

export const ACTIVITY_UI_COPY = {
  stripLabel: 'Plan days',
  statusNotLoaded: 'Status not loaded',
  statusNotLoadedA11y: ', status not loaded',
  today: 'Today',
  nothingLogged: 'Nothing logged for this day.',
  removedEntry: 'Removed',
  workout: 'Workout',
  exerciseSnack: 'Exercise snack',
  byVoice: 'Logged by voice',
  byHand: 'Logged by hand',
  unassessedTag: 'Your exercise',
  listening: 'Listening',
  listeningText: ACTIVITY_COPY.voiceNothingSaved,
  transcriptTitle: 'Check what we heard',
  unsavedTitle: 'Unsaved activity',
  savingTitle: 'Saving activity',
  savedTitle: 'Saved',
  unknownTitle: 'Not confirmed yet',
  staleTitle: 'Changed on another device',
  rejectedTitle: 'Not saved',
  sessionTitle: 'Account changed',
  sessionClosed: 'Your account session changed, so this draft was closed.',
  sessionUnknown: 'Your account session changed before this save was confirmed. Check your activity after you sign in again.',
  retry: 'Try again',
  review: 'Review',
  discard: 'Discard',
  reload: 'Load latest',
  editPlan: 'Pick another day',
  stopListening: 'Done',
  save: 'Save activity',
  saveRetryNote: 'Trying again uses the same request, so it won’t be saved twice.',
  saveNeedsConfirm: 'Confirm the day and that you did this activity first.',
  saveNeedsExercise: 'Pick an exercise for each item first.',
  saveNeedsRun: 'Add how long the run took first.',
  saveNeedsIssues: 'Resolve the highlighted details first.',
  saveNeedsCheck: 'Check the highlighted details first.',
  pickExercise: 'Pick an exercise',
  confirmPerformed: 'I did this activity on this day',
  viewClosed: 'Your account session changed, so this view closed.',
  setUpCalendar: 'Set up your calendar',
  actionFailed: 'That didn’t go through. Check the details and try again.',
} as const;

/* ---------------- civil date parts (display only) ---------------- */

/** "Thu" for a civil date (formatted in UTC so the date itself never shifts). Raw value when invalid. */
export function weekdayShort(date: string): string {
  const civil = parseCivilDate(date);
  if (!civil) return date;
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(civil.year, civil.month - 1, civil.day)));
}

/** "8" for 2026-10-08; empty for an invalid date. */
export function dayOfMonth(date: string): string {
  const civil = parseCivilDate(date);
  return civil ? String(civil.day) : '';
}

/** +1 when `next` is after `previous`, −1 before, 0 for the same day or the first selection. */
export function selectionDirection(previous: string | null, next: string): -1 | 0 | 1 {
  if (!previous || previous === next) return 0;
  return next > previous ? 1 : -1;
}

/* ---------------- day strip ---------------- */

export type StripDay = {
  date: string;
  weekday: string;
  dayNumber: string;
  isToday: boolean;
  isFuture: boolean;
  selected: boolean;
  /** Null when Adherence did not report this day (never guessed). */
  status: DayStatusPresentation | null;
  expectation: DayExpectation | null;
  accessibilityLabel: string;
};

function adherenceDayFor(adherence: Adherence | null, date: string): AdherenceDay | undefined {
  return adherence?.days.find(day => day.localDate === date);
}

/** Presentation for one civil day, using only what Adherence reported for it. */
export function stripDay(date: string, input: { adherence: Adherence | null; today: string; zone: string; selected: string | null }): StripDay {
  const reported = adherenceDayFor(input.adherence, date);
  const expectation = reported?.planDay?.expectation ?? null;
  const status = reported ? dayStatus(reported, {
    today: input.today, zone: input.zone, ...(expectation ? { expectation } : {}),
    // A protected miss is kept by the allowance of its own calendar month.
    ...(reported.state === 'protectedMiss' ? { allowanceMonth: date.slice(0, 7) } : {}),
  }) : null;
  const isToday = date === input.today;
  const base = status ? dayAccessibilityLabel(date, status) : formatCivilDate(date, { long: true }) + ACTIVITY_UI_COPY.statusNotLoadedA11y;
  return {
    date, weekday: weekdayShort(date), dayNumber: dayOfMonth(date), isToday, isFuture: date > input.today,
    selected: date === input.selected, status, expectation,
    accessibilityLabel: isToday ? `${ACTIVITY_UI_COPY.today}, ${base}` : base,
  };
}

/** `span` consecutive civil days ending on `endDate` (inclusive), oldest first. */
export function stripDays(input: {
  endDate: string; span?: number; adherence: Adherence | null; today: string; zone: string; selected: string | null;
}): StripDay[] {
  const span = Math.max(1, Math.min(14, Math.floor(input.span ?? 7)));
  if (!parseCivilDate(input.endDate)) return [];
  return Array.from({ length: span }, (_, index) => stripDay(addCivilDays(input.endDate, index - (span - 1)), input));
}

/* ---------------- entries as entered ---------------- */

export type EntryItemSummary = { id: string; name: string; details: string[]; unassessed: boolean };
export type EntrySummary = {
  id: string; date: string; kindWord: string; sourceWord: string; voided: boolean;
  items: EntryItemSummary[]; accessibilityLabel: string;
};

type ItemMetrics = Pick<DraftItem, 'durationSeconds' | 'distance' | 'pace' | 'reportedSetCount'> & {
  load: Parameters<typeof loadText>[0];
  sets?: { repetitions?: number; durationSeconds?: number }[];
};

/** Item values in reading order, each exactly as entered; absent values are skipped, never shown as zero. */
export function itemDetails(item: ItemMetrics): string[] {
  const details: string[] = [];
  const sets = item.sets ?? [];
  if (sets.length) {
    const reps = sets.map(set => set.repetitions).filter((value): value is number => value !== undefined);
    const count = `${sets.length} ${sets.length === 1 ? 'set' : 'sets'}`;
    details.push(reps.length ? `${count}: ${reps.join(', ')} ${reps.length === 1 && reps[0] === 1 ? 'rep' : 'reps'}` : count);
  } else if (item.reportedSetCount !== undefined) {
    details.push(`${item.reportedSetCount} ${item.reportedSetCount === 1 ? 'set' : 'sets'}`);
  }
  const load = loadText(item.load);
  if (load) details.push(load);
  const duration = durationText(item.durationSeconds);
  if (duration) details.push(duration);
  if (item.distance) details.push(distanceText(item.distance));
  if (item.pace) details.push(paceText(item.pace));
  return details;
}

const kindWord = (kind: ActivityEntry['kind']) => (kind === 'workout' ? ACTIVITY_UI_COPY.workout : ACTIVITY_UI_COPY.exerciseSnack);

export function entrySummary(entry: ActivityEntry): EntrySummary {
  const items = entry.items.map(item => ({
    id: item.id, name: item.snapshot.name, details: itemDetails(item), unassessed: item.snapshot.guidance === 'userDefinedUnassessed',
  }));
  const voided = entry.status === 'voided';
  const sourceWord = entry.source === 'nativeSpeech' ? ACTIVITY_UI_COPY.byVoice : ACTIVITY_UI_COPY.byHand;
  const names = items.map(item => item.name).join(', ');
  return {
    id: entry.id, date: entry.date.localDate, kindWord: kindWord(entry.kind), sourceWord, voided, items,
    accessibilityLabel: [voided ? ACTIVITY_UI_COPY.removedEntry : null, kindWord(entry.kind), names, sourceWord].filter(Boolean).join(', '),
  };
}

/** Entries saved for `date`, recorded first, in the order the server returned them. */
export function entriesForDay(entries: readonly ActivityEntry[], date: string): EntrySummary[] {
  const day = entries.filter(entry => entry.date.localDate === date).map(entrySummary);
  return [...day.filter(entry => !entry.voided), ...day.filter(entry => entry.voided)];
}

/* ---------------- selected day ---------------- */

export type DayDetailPresentation = {
  date: string; title: string; isFuture: boolean; status: DayStatusPresentation | null; statusWords: string;
  /** Extra explanation from copy.md for the day's state; null when the status words already say it. */
  note: string | null;
  entries: EntrySummary[];
  emptyText: string | null;
};

export function dayDetail(input: {
  date: string; today: string; zone: string; adherence: Adherence | null; entries: readonly ActivityEntry[] | null;
}): DayDetailPresentation {
  const day = stripDay(input.date, { ...input, selected: input.date });
  const entries = input.entries ? entriesForDay(input.entries, input.date) : [];
  const state = adherenceDayFor(input.adherence, input.date)?.state;
  let note: string | null = null;
  if (day.isFuture) note = ACTIVITY_COPY.dayFuture;
  else if (state === 'plannedRest' || (state === 'pending' && day.expectation === 'rest')) note = ACTIVITY_COPY.dayRestExtra;
  else if (state === 'missed') note = ACTIVITY_COPY.dayMissed;
  else if (state === 'unknownPlan') note = ACTIVITY_COPY.dayUnknown;
  return {
    date: input.date, title: relativeDayLabel(input.date, input.today), isFuture: day.isFuture, status: day.status,
    statusWords: day.status?.words ?? ACTIVITY_UI_COPY.statusNotLoaded, note, entries,
    // Entries that never loaded are not "nothing logged"; the screen shows the load state instead.
    emptyText: input.entries && !entries.length && !day.isFuture && state !== 'missed' ? ACTIVITY_UI_COPY.nothingLogged : null,
  };
}

/* ---------------- structured review before saving ---------------- */

export type SaveGate = { enabled: true; reason: null } | { enabled: false; reason: string };

/** Save is available exactly when the draft passes the same rules `save()` enforces; otherwise one stated reason. */
export function saveGate(result: DraftResult): SaveGate {
  let problems: { code: string }[];
  try {
    problems = draftValidationProblems(result);
  } catch {
    return { enabled: false, reason: ACTIVITY_UI_COPY.saveNeedsCheck };
  }
  if (!problems.length) return { enabled: true, reason: null };
  const codes = new Set(problems.map(problem => problem.code));
  const issueCodes = new Set<string>(result.issues.filter(issue => issue.blocking && !issue.resolution).map(issue => issue.code));
  if ([...codes].some(code => issueCodes.has(code))) return { enabled: false, reason: ACTIVITY_UI_COPY.saveNeedsIssues };
  if (codes.has('exercise_review_required')) return { enabled: false, reason: ACTIVITY_UI_COPY.saveNeedsExercise };
  if (codes.has('run_duration_or_load_required')) return { enabled: false, reason: ACTIVITY_UI_COPY.saveNeedsRun };
  if (codes.has('structured_review_required')) return { enabled: false, reason: ACTIVITY_UI_COPY.saveNeedsConfirm };
  return { enabled: false, reason: ACTIVITY_UI_COPY.saveNeedsCheck };
}

export type DraftItemReview = {
  id: string; name: string | null; prompt: string | null; details: string[]; loadQuestion: string | null; unassessed: boolean;
};
export type DraftReviewPresentation = {
  dateLabel: string | null; dateConfirmed: boolean; performedConfirmed: boolean; kindWord: string; sourceWord: string;
  items: DraftItemReview[]; issues: { id: string; message: string }[]; gate: SaveGate;
};

export function draftReview(result: DraftResult, today: string): DraftReviewPresentation {
  const candidate = result.candidate;
  const items = candidate.items.map((item): DraftItemReview => {
    const exercise = item.exercise;
    const name = exercise.state === 'selected' ? exercise.snapshot.name : null;
    const prompt = exercise.state === 'selected' ? null : exercise.mention ? `“${exercise.mention}”` : ACTIVITY_UI_COPY.pickExercise;
    return {
      id: item.id, name, prompt, details: itemDetails(item),
      loadQuestion: item.load.state === 'missing' && name ? loadQuestion(name) : null,
      unassessed: exercise.state === 'selected' && exercise.snapshot.guidance === 'userDefinedUnassessed',
    };
  });
  return {
    dateLabel: candidate.date ? relativeDayLabel(candidate.date.localDate, today) : null,
    dateConfirmed: !!candidate.date?.confirmed, performedConfirmed: candidate.performedConfirmed,
    kindWord: kindWord(candidate.kind), sourceWord: candidate.source === 'nativeSpeech' ? ACTIVITY_UI_COPY.byVoice : ACTIVITY_UI_COPY.byHand,
    items, issues: result.issues.filter(issue => issue.blocking && !issue.resolution).map(issue => ({ id: issue.id, message: issue.message })),
    gate: saveGate(result),
  };
}

/* ---------------- draft banner (restore, confirm, save outcome) ---------------- */

export type DraftBannerAction = 'retry' | 'review' | 'discard' | 'reload' | 'editPlan' | 'stopListening';
export type DraftBannerTone = 'info' | 'busy' | 'success' | 'warning' | 'error';
export type DraftBannerPresentation = {
  phase: DraftState['phase'];
  tone: DraftBannerTone;
  title: string;
  text: string;
  /** Extra line under the text, such as the idempotent retry promise. */
  detail: string | null;
  actions: DraftBannerAction[];
  /** Errors and unconfirmed saves are announced assertively; progress politely. */
  urgent: boolean;
};

const ACTION_LABEL: Record<DraftBannerAction, string> = {
  retry: ACTIVITY_UI_COPY.retry, review: ACTIVITY_UI_COPY.review, discard: ACTIVITY_UI_COPY.discard,
  reload: ACTIVITY_UI_COPY.reload, editPlan: ACTIVITY_UI_COPY.editPlan, stopListening: ACTIVITY_UI_COPY.stopListening,
};
export const draftActionLabel = (action: DraftBannerAction) => ACTION_LABEL[action];

function noticeTone(notice: OutcomeNotice): DraftBannerTone {
  return notice.kind === 'success' ? 'success' : notice.kind === 'warning' ? 'warning' : notice.kind === 'error' ? 'error' : 'info';
}

/**
 * What the banner says for the root-owned draft. Idle and cancelled drafts show nothing. An unconfirmed save
 * offers only Try again: the controller replays the same frozen command and key, so it cannot save twice, and
 * discarding it would hide an effect that may already have happened.
 */
export function draftBanner(draft: DraftState, today: string): DraftBannerPresentation | null {
  const date = draft.result?.candidate.date?.localDate ?? draft.pending?.payload.date.localDate ?? null;
  const on = date ? relativeDayLabel(date, today) : null;
  const base = { phase: draft.phase, detail: null, urgent: false };
  switch (draft.phase) {
    case 'idle':
    case 'cancelled':
      return null;
    case 'capture':
      return { ...base, tone: 'busy', title: ACTIVITY_UI_COPY.listening, text: ACTIVITY_UI_COPY.listeningText, actions: ['stopListening', 'discard'] };
    case 'transcriptReview':
      return { ...base, tone: 'info', title: ACTIVITY_UI_COPY.transcriptTitle, text: ACTIVITY_COPY.voiceTranscriptLocal, actions: ['review', 'discard'] };
    case 'structuredReview':
      return { ...base, tone: 'info', title: ACTIVITY_UI_COPY.unsavedTitle, text: ACTIVITY_COPY.voiceNothingSaved, detail: on, actions: ['review', 'discard'] };
    case 'saving':
      return { ...base, tone: 'busy', title: ACTIVITY_UI_COPY.savingTitle, text: on ?? '', actions: [] };
    case 'saved': {
      const notice = saveOutcomeNotice('saved', null, draft.saved?.date.localDate);
      return { ...base, tone: 'success', title: ACTIVITY_UI_COPY.savedTitle, text: notice?.text ?? ACTIVITY_COPY.savedEdit, actions: [] };
    }
    case 'unknown':
      return { ...base, tone: 'warning', title: ACTIVITY_UI_COPY.unknownTitle, text: ACTIVITY_COPY.unknownSave,
        detail: draft.pending ? ACTIVITY_UI_COPY.saveRetryNote : null, actions: draft.pending ? ['retry'] : [], urgent: true };
    case 'stale':
    case 'rejected': {
      if (draft.error && (draft.error.status === 401 || draft.error.code === 'session_changed')) {
        return { ...base, tone: 'error', title: ACTIVITY_UI_COPY.sessionTitle,
          text: draft.error.originalEffectUnknown ? ACTIVITY_UI_COPY.sessionUnknown : ACTIVITY_UI_COPY.sessionClosed, actions: [], urgent: true };
      }
      const notice = errorNotice(draft.error);
      const actions: DraftBannerAction[] = notice.action === 'reload' ? ['reload'] : notice.action === 'editPlan' ? ['editPlan'] : [];
      if (draft.result) actions.push('review', 'discard');
      return { ...base, tone: noticeTone(notice), title: draft.phase === 'stale' ? ACTIVITY_UI_COPY.staleTitle : ACTIVITY_UI_COPY.rejectedTitle,
        text: notice.text, actions, urgent: notice.kind === 'error' };
    }
  }
}
