// Onboarding view model: screen order, server step mapping and field encodings (design contracts.md).
import type { Onboarding, Preferences, Profile } from '../../api/domain';

export type OnboardingScreen =
  | 'name' | 'age' | 'body' | 'outcome-pain' | 'goals' | 'outcome-plans'
  | 'experience' | 'injury' | 'injury-check' | 'injury-pause' | 'coach' | 'baseline' | 'plan' | 'ready';

export const SCREEN_STEP: Record<OnboardingScreen, Onboarding['step']> = {
  name: 'name', age: 'measurements', body: 'measurements', 'outcome-pain': 'measurements',
  goals: 'goals', 'outcome-plans': 'goals', experience: 'background', injury: 'injuries',
  'injury-check': 'injuries', 'injury-pause': 'injuries', coach: 'preferences', baseline: 'preferences', plan: 'preferences', ready: 'review',
};

export const QUESTION_NUMBER: Partial<Record<OnboardingScreen, number>> = {
  name: 1, age: 2, body: 3, goals: 4, experience: 5, injury: 6, 'injury-check': 6, 'injury-pause': 6, coach: 7, plan: 8,
};

type Draft = Pick<Onboarding, 'step' | 'answers' | 'preferences'>;

/** The first question a saved draft has not answered. The server stores the step that was last saved, not the one on screen. */
function resumeScreen({ step, answers, preferences }: Draft): OnboardingScreen {
  switch (step) {
    case 'measurements': return preferences.heightUnit ? 'goals' : answers.age === undefined ? 'age' : 'body';
    case 'goals': return answers.goals?.length ? 'experience' : 'goals';
    case 'background': return answers.trainingBackground ? 'injury' : 'experience';
    case 'injuries': return answers.injuryHistory === undefined ? 'injury' : afterInjury(parseInjury(answers.injuryHistory));
    // 'review' means the plan answers were saved but completion was not confirmed.
    case 'preferences': case 'review': return 'plan';
    default: return answers.name?.trim() ? 'age' : 'name';
  }
}

/** A pause is shown again until the answer changes. */
function afterInjury(injury: InjuryAnswer): OnboardingScreen {
  if (!hasInjuryDetail(injury) || injury.worsening === 'no') return 'coach';
  return injury.worsening === null ? 'injury-check' : 'injury-pause';
}

/** The screens up to where a saved draft resumes, so Back still reaches every earlier answer. */
export function resumeStack(draft: Draft): OnboardingScreen[] {
  const injury = parseInjury(draft.answers.injuryHistory);
  const path: OnboardingScreen[] = ['name', 'age', 'body', 'outcome-pain', 'goals', 'outcome-plans', 'experience', 'injury',
    ...(hasInjuryDetail(injury) ? ['injury-check' as const, ...(needsPause(injury) ? ['injury-pause' as const] : [])] : []), 'coach',
    ...(needsPause(injury) ? [] : ['baseline' as const]), 'plan'];
  return path.slice(0, path.indexOf(resumeScreen(draft)) + 1);
}

export const GOALS = [
  { key: 'less-pain', title: 'Move with less pain getting in the way', detail: 'Build strength around sore spots', echo: 'move with less pain getting in the way' },
  { key: 'stronger', title: 'Get stronger', detail: 'Lift more, feel sturdier', echo: 'get stronger' },
  { key: 'keep-up-family', title: 'Keep up with family', detail: 'Carry, lift, get down on the floor and back up', echo: 'keep up with family' },
  { key: 'independent', title: 'Stay independent as I age', detail: 'Balance, stairs, getting up easily', echo: 'stay independent as you age' },
  { key: 'build-muscle', title: 'Build muscle', detail: 'Look and feel more solid', echo: 'build muscle' },
] as const;
export const MAX_GOALS = 3;
export const TEXT_LIMITS = { name: 100, trainingContext: 4000, injuryNote: 3000, injuryHistory: 4000 } as const;

export const EXPERIENCE = [
  { value: 'new', title: 'New to it', detail: 'We’ll start with the basics' },
  { value: 'returning', title: 'Some, on and off', detail: 'Comfortable with a few movements' },
  { value: 'regular', title: 'Regular, most weeks', detail: 'Ready for more volume' },
] as const satisfies readonly { value: NonNullable<Profile['trainingBackground']>; title: string; detail: string }[];

export const COACH_STYLES = [
  { id: 'direct', title: 'Short and direct', detail: 'Just the next step', prefs: { coachVoice: 'direct', communication: 'concise' } },
  { id: 'warm', title: 'Warm and encouraging', detail: 'A little more cheering on', prefs: { coachVoice: 'encouraging', communication: 'concise' } },
  { id: 'why', title: 'Explain the why', detail: 'A reason with each change', prefs: { coachVoice: 'calm', communication: 'detailed' } },
] as const satisfies readonly { id: string; title: string; detail: string; prefs: Pick<Preferences, 'coachVoice' | 'communication'> }[];

export function coachStyleOf(prefs: Partial<Pick<Preferences, 'coachVoice' | 'communication'>>) {
  return COACH_STYLES.find((s) => s.prefs.coachVoice === prefs.coachVoice && s.prefs.communication === prefs.communication) ?? null;
}

export const DAYS = [2, 3, 4, 5] as const;
export const MINUTES = [20, 35, 45, 60] as const;
export const EQUIPMENT = [
  { key: 'dumbbells', label: 'Dumbbells' },
  { key: 'barbell', label: 'Barbell' },
  { key: 'machines', label: 'Machines' },
  { key: 'bands', label: 'Bands' },
  { key: 'bodyweight', label: 'Body weight only' },
] as const;

/* ---------------- injury (design GAP 1: serialized into Profile.injuryHistory) ---------------- */

export const AREAS = [
  { key: 'neck', label: 'Neck', noun: 'neck' },
  { key: 'shoulder', label: 'Shoulder', noun: 'shoulder' },
  { key: 'upper-back', label: 'Upper back', noun: 'upper back' },
  { key: 'lower-back', label: 'Lower back', noun: 'lower back' },
  { key: 'elbow-wrist', label: 'Elbow or wrist', noun: 'elbow or wrist' },
  { key: 'hip', label: 'Hip', noun: 'hip' },
  { key: 'knee', label: 'Knee', noun: 'knee' },
  { key: 'ankle-foot', label: 'Ankle or foot', noun: 'ankle or foot' },
  { key: 'other', label: 'Something else', noun: 'other area' },
] as const;
export type InjuryArea = (typeof AREAS)[number]['key'];

export type InjuryAnswer = {
  areas: InjuryArea[];
  /** null = unanswered. Never collapsed into 'no'. */
  worsening: 'no' | 'yes' | 'unsure' | null;
  note: string;
  skipped: boolean;
};

export const EMPTY_INJURY: InjuryAnswer = { areas: [], worsening: null, note: '', skipped: false };

export function serializeInjury(answer: InjuryAnswer): string {
  if (answer.skipped) return '';
  const worsening = answer.worsening === 'no' && !hasInjuryDetail(answer) ? null : answer.worsening;
  return JSON.stringify({ format: 'form.injury.v1', areas: answer.areas, worsening, note: answer.note.trim() });
}

/** Reads the serialized answer; legacy free text is kept as the note, never interpreted. */
export function parseInjury(history: string | undefined): InjuryAnswer {
  if (!history) return EMPTY_INJURY;
  try {
    const value = JSON.parse(history) as { format?: unknown; areas?: unknown; worsening?: unknown; note?: unknown };
    if (value.format === 'form.injury.v1') {
      const keys = new Set<string>(AREAS.map((a) => a.key));
      const areas = Array.isArray(value.areas) ? value.areas.filter((a): a is InjuryArea => typeof a === 'string' && keys.has(a)) : [];
      const worsening = value.worsening === 'no' || value.worsening === 'yes' || value.worsening === 'unsure' ? value.worsening : null;
      return { areas, worsening, note: typeof value.note === 'string' ? value.note : '', skipped: false };
    }
  } catch { /* free text */ }
  return { ...EMPTY_INJURY, note: history };
}

export function hasInjuryDetail(answer: InjuryAnswer): boolean {
  return answer.areas.length > 0 || answer.note.trim() !== '';
}

/** New, severe or worsening, or not sure: get it checked before training it. */
export const needsPause = (answer: InjuryAnswer): boolean => answer.worsening === 'yes' || answer.worsening === 'unsure';
export const pauseText = (areas: readonly InjuryArea[]): string =>
  `New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${areasPhrase(areas) || 'sore area'}.`;

/** "your knee and lower back" style phrase for areas, in chip order. */
export function areasPhrase(areas: readonly InjuryArea[]): string {
  const nouns = AREAS.filter((a) => areas.includes(a.key)).map((a) => a.noun);
  if (nouns.length <= 1) return nouns.join('');
  return `${nouns.slice(0, -1).join(', ')} and ${nouns[nouns.length - 1]}`;
}

/** Comma list used by Account → Work around. */
export function areasList(areas: readonly InjuryArea[]): string {
  const labels = AREAS.filter((a) => areas.includes(a.key)).map((a) => a.label);
  return labels.map((l, i) => (i === 0 ? l : l.toLowerCase())).join(', ');
}

/* ---------------- units ---------------- */

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;

export function heightLabel(cm: number, unit: 'cm' | 'ft-in'): string {
  if (unit === 'cm') return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / CM_PER_IN);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
}

export function weightLabel(kg: number, unit: 'kg' | 'lb'): string {
  return unit === 'kg' ? `${Math.round(kg * 2) / 2} kg` : `${Math.round(kg / KG_PER_LB)} lb`;
}
