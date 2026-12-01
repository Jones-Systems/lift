// Account-last onboarding: screen order, chapters, skippable steps and draft seeding (iface.onboarding-draft.001).
// Pure data and functions only. No screen imports this yet; the current OnboardingFlow stays mounted.
import type { Account, Onboarding } from '../../api/domain';
import { AREAS, DAYS, EQUIPMENT, EXPERIENCE, GOALS, MAX_GOALS, MINUTES, TEXT_LIMITS, parseInjury, type InjuryArea } from './model';
import type { DraftNotes, OnboardingDraft } from './draft';

export const ONBOARDING_SCREENS = [
  'welcome', 'try', 'name', 'goals', 'experience', 'equipment', 'days', 'length',
  'body', 'work-around', 'work-around-check', 'work-around-pause',
  'week', 'commit', 'save', 'building', 'ready', 'reminders',
] as const;
export type OnboardingScreenV2 = (typeof ONBOARDING_SCREENS)[number];

export function isOnboardingScreen(value: unknown): value is OnboardingScreenV2 {
  return typeof value === 'string' && (ONBOARDING_SCREENS as readonly string[]).includes(value);
}

/** Position in the full order; used for "furthest step reached". */
export function screenIndex(screen: OnboardingScreenV2): number {
  return ONBOARDING_SCREENS.indexOf(screen);
}

/** Three chapters over the eight questions. Steps outside them (welcome, try, week onward) show no counter. */
export const CHAPTERS = [
  { id: 'you', title: 'You', screens: ['name', 'goals', 'experience'] },
  { id: 'week', title: 'Your week', screens: ['equipment', 'days', 'length'] },
  { id: 'body', title: 'Your body', screens: ['body', 'work-around', 'work-around-check', 'work-around-pause'] },
] as const satisfies readonly { id: string; title: string; screens: readonly OnboardingScreenV2[] }[];

/** The eight counted questions. The check and pause belong to question 8 and do not add to the count. */
export const QUESTION_SCREENS = ['name', 'goals', 'experience', 'equipment', 'days', 'length', 'body', 'work-around'] as const;
const QUESTION_OF: Partial<Record<OnboardingScreenV2, number>> = {
  ...Object.fromEntries(QUESTION_SCREENS.map((screen, i) => [screen, i + 1])),
  'work-around-check': 8, 'work-around-pause': 8,
};

export type StepPosition = { chapter: string; question: number; total: number; label: string };

/** "Your week · 5 of 8" for a counted step; null where the flow shows no counter. */
export function stepPosition(screen: OnboardingScreenV2): StepPosition | null {
  const question = QUESTION_OF[screen];
  const chapter = CHAPTERS.find(c => (c.screens as readonly OnboardingScreenV2[]).includes(screen));
  if (!question || !chapter) return null;
  const total = QUESTION_SCREENS.length;
  return { chapter: chapter.title, question, total, label: `${chapter.title} · ${question} of ${total}` };
}

/** Steps that offer Skip (dec.onboarding.001). */
export const SKIPPABLE: ReadonlySet<OnboardingScreenV2> = new Set<OnboardingScreenV2>(['try', 'body', 'work-around', 'commit']);
export function isSkippable(screen: OnboardingScreenV2): boolean { return SKIPPABLE.has(screen); }

export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type TrainingDays = (typeof DAYS)[number];
export type SessionMinutes = (typeof MINUTES)[number];

/** Monday is 1, Sunday is 7, from the device's local calendar. */
export function weekdayOf(date: Date): Weekday {
  return (((date.getDay() + 6) % 7) + 1) as Weekday;
}

/**
 * Training days starting on `today`, a rest day between them whenever the week allows it, and the widest
 * step for two days. Days fill every second day from today while the remaining ones still fit in seven
 * days; any days left over sit back to back at the end of the week. Returned Monday first.
 *   2 → today, +3   3 → today, +2, +4   4 → today, +2, +4, +6   5 → today, +2, +4, +5, +6
 */
export function spreadWeekdays(count: TrainingDays, today: number): Weekday[] {
  if (!(DAYS as readonly number[]).includes(count)) throw new RangeError('spreadWeekdays count must be 2 to 5');
  if (!Number.isInteger(today) || today < 1 || today > 7) throw new RangeError('spreadWeekdays today must be 1 to 7');
  const step = Math.max(2, Math.floor(7 / count));
  const offsets = Array.from({ length: count }, (_, i) => Math.min(i * step, 7 - count + i));
  return offsets.map(offset => (((today - 1 + offset) % 7) + 1) as Weekday).sort((a, b) => a - b);
}

/** Where a signed-in, unfinished account resumes. Welcome and the practice set are for people without an account. */
const RESUME: Record<Onboarding['step'], OnboardingScreenV2> = {
  welcome: 'name', name: 'name', goals: 'goals', background: 'experience', measurements: 'body',
  injuries: 'work-around', preferences: 'equipment', review: 'week',
};

const GOAL_KEYS = new Set<string>(GOALS.map(g => g.key));
const EQUIPMENT_KEYS = new Set<string>(EQUIPMENT.map(e => e.key));
const AREA_KEYS = new Set<string>(AREAS.map(a => a.key));
const EXPERIENCE_VALUES = new Set<string>(EXPERIENCE.map(e => e.value));

/**
 * The draft for a signed-in account whose onboarding is not finished: its saved onboarding answers over its
 * profile, and the asked preferences over the account's. Only values the new flow can show are carried; coach
 * style and reminders are not asked and stay with the server. Free-text notes go to `notesFromAccount`.
 */
export function draftFromAccount(account: Account, now: Date = new Date()): OnboardingDraft {
  const answers = { ...withoutRevision(account.profile), ...account.onboarding.answers };
  const prefs = { ...withoutRevision(account.preferences), ...account.onboarding.preferences };
  const draft: OnboardingDraft = {
    version: 1, updatedAt: now.toISOString(), screen: RESUME[account.onboarding.step] ?? 'name', answers: {}, preferences: {},
  };
  const name = typeof answers.name === 'string' ? answers.name.trim() : '';
  if (name && name.length <= TEXT_LIMITS.name) draft.answers.name = name;
  const goals = Array.isArray(answers.goals) ? answers.goals.filter(g => GOAL_KEYS.has(g)).slice(0, MAX_GOALS) : [];
  if (goals.length) draft.answers.goals = [...new Set(goals)];
  if (answers.trainingBackground === null || EXPERIENCE_VALUES.has(answers.trainingBackground as string)) {
    draft.answers.trainingBackground = answers.trainingBackground ?? null;
  }
  for (const key of ['age', 'heightCm', 'weightKg'] as const) {
    const value = answers[key];
    if (value === null || (typeof value === 'number' && Number.isFinite(value))) draft.answers[key] = value;
  }
  if (typeof answers.injuryHistory === 'string' && answers.injuryHistory !== '') {
    const injury = parseInjury(answers.injuryHistory);
    draft.answers.injury = { areas: injury.areas.filter((a): a is InjuryArea => AREA_KEYS.has(a)), worsening: injury.worsening, skipped: false };
  }
  const equipment = Array.isArray(prefs.equipment) ? [...new Set(prefs.equipment.filter(e => EQUIPMENT_KEYS.has(e)))] : [];
  if (equipment.length) draft.preferences.equipment = equipment;
  if ((DAYS as readonly number[]).includes(prefs.trainingDaysPerWeek as number)) draft.preferences.trainingDaysPerWeek = prefs.trainingDaysPerWeek as TrainingDays;
  if ((MINUTES as readonly number[]).includes(prefs.sessionMinutes as number)) draft.preferences.sessionMinutes = prefs.sessionMinutes as SessionMinutes;
  if (prefs.heightUnit === 'cm' || prefs.heightUnit === 'ft-in') draft.preferences.heightUnit = prefs.heightUnit;
  if (prefs.loadUnit === 'kg' || prefs.loadUnit === 'lb') draft.preferences.loadUnit = prefs.loadUnit;
  return draft;
}

/** The account's saved free-text notes, for memory only. They are never written to the device draft. */
export function notesFromAccount(account: Account): DraftNotes {
  const answers = { ...withoutRevision(account.profile), ...account.onboarding.answers };
  const notes: DraftNotes = {};
  if (typeof answers.trainingContext === 'string' && answers.trainingContext.trim()) notes.trainingContext = answers.trainingContext;
  if (typeof answers.injuryHistory === 'string' && answers.injuryHistory !== '') {
    const note = parseInjury(answers.injuryHistory).note;
    if (note.trim()) notes.injury = note;
  }
  return notes;
}

function withoutRevision<T extends { revision: number }>(value: T): Omit<T, 'revision'> {
  const { revision: _revision, ...rest } = value;
  return rest;
}
