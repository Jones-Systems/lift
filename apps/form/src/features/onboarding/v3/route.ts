// Routing for v3 onboarding (pure): which screen comes first, which comes next, how Back is rebuilt and which
// questions are answered. Ids, order, chapters and Skip come from `flow.ts`; nothing here touches storage.
import type { Account } from '../../../api/domain';
import { hasInjuryDetail, TEXT_LIMITS } from '../model';
import { ONBOARDING_SCREENS, screenIndex, type OnboardingScreenV2 } from '../flow';
import type { DraftNotes, OnboardingDraft } from '../draft';

export type EntryMode = 'fresh' | 'signed-in-resume' | 'resume-handoff' | 'first-plan-recovery';
export type RouteState = { draft: OnboardingDraft; notes: DraftNotes };
export type RouteContext = { mode: EntryMode; signedIn: boolean };

/** A draft with nothing in it, at Welcome. */
export function blankDraft(now: Date = new Date()): OnboardingDraft {
  return { version: 1, updatedAt: now.toISOString(), screen: 'welcome', answers: {}, preferences: {} };
}

/** The questions a person must answer, in order. Body and work-around are optional. */
const REQUIRED: readonly OnboardingScreenV2[] = ['name', 'goals', 'experience', 'equipment', 'days', 'length'];

export function isQuestionComplete(screen: OnboardingScreenV2, state: RouteState): boolean {
  const { answers, preferences } = state.draft;
  switch (screen) {
    case 'name': { const name = answers.name?.trim() ?? ''; return name.length >= 1 && name.length <= TEXT_LIMITS.name; }
    case 'goals': return (answers.goals?.length ?? 0) >= 1 && (answers.goals?.length ?? 0) <= 3;
    case 'experience': return answers.trainingBackground === 'new' || answers.trainingBackground === 'returning' || answers.trainingBackground === 'regular';
    case 'equipment': return (preferences.equipment?.length ?? 0) >= 1;
    case 'days': return preferences.trainingDaysPerWeek !== undefined;
    case 'length': return preferences.sessionMinutes !== undefined;
    case 'work-around-check': return answers.injury?.worsening === 'no' || answers.injury?.worsening === 'yes' || answers.injury?.worsening === 'unsure';
    case 'week': return preferences.trainingDaysPerWeek !== undefined && state.draft.weekdays?.length === preferences.trainingDaysPerWeek;
    default: return true;
  }
}

/** What is still missing on a screen whose Continue is unavailable; a key of `COPY.blocked`. */
export type BlockedReason = 'name' | 'goals' | 'experience' | 'equipment' | 'days' | 'length' | 'check' | 'week';

/**
 * Why Continue is unavailable on `screen`, or null when it can continue (or the screen has no such rule). The
 * footer says it next to the dimmed pill, so a disabled Continue is never silent.
 */
export function blockedReason(screen: OnboardingScreenV2, state: RouteState): BlockedReason | null {
  if (isQuestionComplete(screen, state)) return null;
  switch (screen) {
    case 'name': case 'goals': case 'experience': case 'equipment': case 'days': case 'length': case 'week': return screen;
    case 'work-around-check': return 'check';
    default: return null;
  }
}

/** The earliest required question that is not answered, or null. */
export function firstIncompleteQuestion(state: RouteState): OnboardingScreenV2 | null {
  return REQUIRED.find(screen => !isQuestionComplete(screen, state)) ?? null;
}

/** True when the work-around answer has an area or a note (so the check follows). A skipped answer has neither. */
export function hasWorkAroundDetail(state: RouteState): boolean {
  const injury = state.draft.answers.injury;
  return hasInjuryDetail({
    areas: injury?.areas ?? [], worsening: injury?.worsening ?? null, note: injury?.skipped ? '' : state.notes.injury ?? '', skipped: !!injury?.skipped,
  });
}

/** The screen after `screen`, or 'exit'. It never routes to the retired `reminders` step. */
export function nextScreen(screen: OnboardingScreenV2, state: RouteState, ctx: RouteContext): OnboardingScreenV2 | 'exit' {
  switch (screen) {
    case 'welcome': return 'try';
    case 'try': return 'name';
    case 'name': return 'goals';
    case 'goals': return 'experience';
    case 'experience': return 'equipment';
    case 'equipment': return 'days';
    case 'days': return 'length';
    case 'length': return 'body';
    case 'body': return 'work-around';
    case 'work-around': return hasWorkAroundDetail(state) ? 'work-around-check' : 'week';
    case 'work-around-check': {
      const worsening = state.draft.answers.injury?.worsening;
      return worsening === 'yes' || worsening === 'unsure' ? 'work-around-pause' : 'week';
    }
    case 'work-around-pause': return 'week';
    case 'week': return 'commit';
    case 'commit': return ctx.signedIn ? 'building' : 'save';
    case 'save': return 'building';
    case 'building': return 'ready';
    case 'ready': return 'exit';
    case 'reminders': return 'exit';
  }
}

/** The first screen of a mode: Welcome for a guest, the first question for a signed-in account. */
function modeStart(ctx: RouteContext): OnboardingScreenV2 {
  return ctx.mode === 'fresh' ? 'welcome' : 'name';
}

/**
 * Where the flow opens.
 * - `fresh`: the device draft's screen, with Building or later mapped to Save. With no draft it is Welcome.
 * - `signed-in-resume`: Building when the device draft is at Save or Building (the person just signed in from Save);
 *   otherwise the earlier of the resume point and the first unanswered required question.
 * - `resume-handoff` and `first-plan-recovery`: Building.
 * A saved screen that its own answers cannot support (a check with nothing to check) is pulled back to its question.
 */
export function firstScreen(state: RouteState, ctx: RouteContext, _account?: Account): OnboardingScreenV2 {
  if (ctx.mode === 'resume-handoff' || ctx.mode === 'first-plan-recovery') return 'building';
  let target = state.draft.screen;
  if (ctx.mode === 'fresh') {
    if (screenIndex(target) >= screenIndex('building')) target = 'save';
  } else {
    if (target === 'save' || target === 'building') return 'building';
    // Welcome and the practice set are for people without an account; a finished screen has nothing left to show.
    if (target === 'welcome' || target === 'try') target = 'name';
    if (screenIndex(target) >= screenIndex('ready')) target = 'week';
  }
  const injury = state.draft.answers.injury;
  if ((target === 'work-around-check' || target === 'work-around-pause') && !hasWorkAroundDetail(state)) target = 'work-around';
  if (target === 'work-around-pause' && injury?.worsening !== 'yes' && injury?.worsening !== 'unsure') target = 'work-around-check';
  if (target === 'welcome' || target === 'try') return target;
  const incomplete = firstIncompleteQuestion(state);
  return incomplete && screenIndex(incomplete) < screenIndex(target) ? incomplete : target;
}

/**
 * The screens a person would have come from, in order, so Back always returns where they were: it walks
 * `nextScreen` from the mode's first screen to `target`, branches included. An unreachable target gives [].
 */
export function rebuildHistory(target: OnboardingScreenV2, state: RouteState, ctx: RouteContext): OnboardingScreenV2[] {
  const history: OnboardingScreenV2[] = [];
  let screen: OnboardingScreenV2 | 'exit' = modeStart(ctx);
  for (let steps = 0; steps <= ONBOARDING_SCREENS.length && screen !== 'exit'; steps++) {
    if (screen === target) return history;
    history.push(screen);
    screen = nextScreen(screen, state, ctx);
  }
  return [];
}

/** Back is never offered on Welcome, while Building or on Ready, or with nothing behind the current screen. */
export function canGoBack(history: readonly OnboardingScreenV2[], screen: OnboardingScreenV2): boolean {
  return history.length > 0 && screen !== 'welcome' && screen !== 'building' && screen !== 'ready';
}

/**
 * The draft for a signed-in, unfinished account: its own saved answers (`draftFromAccount`) under whatever this
 * iPhone's device draft holds. A defined device field wins, because it is newer and was entered here; `null`
 * counts as defined (Skip on Body). The device draft decides the screen only at Save or Building, where the
 * person has just signed in; otherwise the account's resume point stays.
 */
export function mergeResumeDraft(accountDraft: OnboardingDraft, deviceDraft: OnboardingDraft | null): OnboardingDraft {
  if (!deviceDraft) return accountDraft;
  const answers = { ...accountDraft.answers };
  for (const [key, value] of Object.entries(deviceDraft.answers)) if (value !== undefined) (answers as Record<string, unknown>)[key] = value;
  const preferences = { ...accountDraft.preferences };
  for (const [key, value] of Object.entries(deviceDraft.preferences)) if (value !== undefined) (preferences as Record<string, unknown>)[key] = value;
  const atSave = deviceDraft.screen === 'save' || deviceDraft.screen === 'building';
  const merged: OnboardingDraft = {
    version: 1, updatedAt: accountDraft.updatedAt, screen: atSave ? deviceDraft.screen : accountDraft.screen, answers, preferences,
  };
  const weekdays = deviceDraft.weekdays ?? accountDraft.weekdays;
  if (weekdays) merged.weekdays = [...weekdays];
  const metrics = deviceDraft.metrics ?? accountDraft.metrics;
  if (metrics) merged.metrics = metrics;
  return merged;
}
