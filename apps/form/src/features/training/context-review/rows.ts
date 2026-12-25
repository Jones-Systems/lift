// The answers the server builds a plan from, in the words the person chose them in.
import type { ContextReview } from '../../../integration/contextConfirmation';
import { AREAS, EQUIPMENT, EXPERIENCE, GOALS, areasList, parseInjury } from '../../onboarding/model';

export type ContextRow = Readonly<{ id: string; label: string; text: string }>;

const NOT_SET = 'Not set';
const labels = (values: readonly string[], known: readonly { key: string; label: string }[]) =>
  values.map(value => known.find(item => item.key === value)?.label ?? value).join(', ') || NOT_SET;

function workAround(history: string): string {
  const { areas, note, worsening } = parseInjury(history);
  const parts = [areasList(AREAS.filter(area => areas.includes(area.key)).map(area => area.key)), note.trim(),
    worsening === 'yes' ? 'New, severe or getting worse' : worsening === 'unsure' ? 'Not sure if it’s getting worse' : ''];
  return parts.filter(Boolean).join('. ') || 'Nothing noted';
}

export function contextReviewRows({ profile, preferences }: Pick<ContextReview, 'profile' | 'preferences'>): readonly ContextRow[] {
  const days = preferences.trainingDaysPerWeek;
  return [
    { id: 'goals', label: 'Goals', text: labels(profile.goals, GOALS.map(goal => ({ key: goal.key, label: goal.title }))) },
    { id: 'experience', label: 'Experience', text: EXPERIENCE.find(item => item.value === profile.trainingBackground)?.title ?? NOT_SET },
    { id: 'work-around', label: 'Work around', text: workAround(profile.injuryHistory) },
    ...(profile.trainingContext?.trim() ? [{ id: 'notes', label: 'Your notes', text: profile.trainingContext.trim() }] : []),
    { id: 'schedule', label: 'How often and how long', text: `${days} ${days === 1 ? 'day' : 'days'} a week, ${preferences.sessionMinutes} minutes` },
    { id: 'equipment', label: 'Equipment', text: labels(preferences.equipment, EQUIPMENT) },
  ];
}
