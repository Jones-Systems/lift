import { spreadWeekdays, weekdayOf } from '../../features/onboarding/flow';
import { WEEKDAY_SHORT, weekDates } from '../../features/onboarding/v3/weekPlacement';
import type { IconName } from '../../features/shared/icons';
import type { Plan, Profile } from '../contract';
import { goals as goalLabels } from '../demoStore';

const questions = ['goal', 'experience', 'equipment', 'days', 'minutes', 'avoid'] as const;

export type Question = typeof questions[number];
export type Step = Question | 'practice' | 'sample' | 'profile' | 'name' | 'check' | 'pause' | 'week'
  | 'review' | 'ready';

export function afterQuestion(step: Question, avoid: Profile['avoid']): Step {
  if (step === 'avoid') return avoid === 'none' ? 'week' : avoid === 'pause' ? 'pause' : 'check';
  return questions[questions.indexOf(step) + 1];
}

export function isQuestion(step: Step): step is Question {
  return questions.some(question => question === step);
}

export function setupProgress(path: Step[], avoid: Profile['avoid']) {
  const step = path[path.length - 1];
  const shortcut = (step === 'review' || step === 'ready') && !path.includes('week');
  const steps: Step[] = shortcut ? path.filter(isQuestion) : [...questions];
  if (!shortcut) {
    const branch = afterQuestion('avoid', avoid);
    if (branch !== 'week') steps.push(branch);
    steps.push('week');
  }
  steps.push('review', 'ready');
  const index = steps.indexOf(step);
  return index < 0 ? null : {
    number: index + 1, total: steps.length, label: avoid === 'pause' ? 'Your plan' : 'First workout',
  };
}

export type Option<T extends string | number> = {
  value: T;
  title: string;
  icon?: IconName;
  detail?: string;
};

export const goals: Option<Profile['goal']>[] = [
  { value: 'everyday', title: goalLabels.everyday, icon: 'footprints' },
  { value: 'strength', title: goalLabels.strength, icon: 'dumbbell' },
  { value: 'consistency', title: goalLabels.consistency, icon: 'repeat' },
  { value: 'balance', title: goalLabels.balance, icon: 'person-standing' },
];

export const experience: Option<Profile['experience']>[] = [
  { value: 'new', title: 'Just starting', detail: 'I’m learning the movements.' },
  { value: 'returning', title: 'Getting back to it', detail: 'I’ve taken some time away.' },
  { value: 'regular', title: 'Training regularly', detail: 'I already have a routine.' },
];

export const equipment: Option<Profile['equipment']>[] = [
  { value: 'bodyweight', title: 'Body weight only', icon: 'person-standing' },
  { value: 'dumbbells', title: 'Dumbbells', icon: 'dumbbell' },
  { value: 'gym', title: 'Full gym', icon: 'weight' },
];

export const units: Option<Profile['unit']>[] = [
  { value: 'lb', title: 'Pounds', detail: 'lb' },
  { value: 'kg', title: 'Kilograms', detail: 'kg' },
];

export const areas: Option<Profile['avoid']>[] = [
  { value: 'none', title: 'No preference' },
  { value: 'knees', title: 'Knees' },
  { value: 'back', title: 'Back' },
  { value: 'shoulders', title: 'Shoulders' },
  { value: 'pause', title: 'Pause training for now', icon: 'circle-pause' },
];

export function optionTitle<T extends string | number>(options: Option<T>[], value: T) {
  return options.find(item => item.value === value)?.title ?? '';
}

export function countLabel(n: number, singular: string) {
  return `${n} ${singular}${n === 1 ? '' : 's'}`;
}

export function workoutSize(plan: Plan) {
  return `${countLabel(plan.moves.length, 'movement')} and ${countLabel(plan.total, 'set')}`;
}

export function dayNames(days: number[], today?: Date) {
  const order = today ? comingWeek(today).map(({ day }) => day) : WEEKDAY_SHORT.map((_, day) => day);
  return order.filter(day => days.includes(day)).map(day => WEEKDAY_SHORT[day]).join(', ');
}

// V3 uses 1 for Monday. Keep the lab's 0-based convention at both edges.
export function suggestDays(count: 2 | 3 | 4 | 5, today: Date) {
  return spreadWeekdays(count, weekdayOf(today)).map(day => day - 1);
}

export function comingWeek(today: Date) {
  return weekDates(today)
    .map((date, day) => ({ date, day }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}
