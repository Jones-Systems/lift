// Plain-text summaries the Coach hub shows beside its rows. Framework free; the same wording Settings uses.
import type { Preferences, Schedule } from '../../api/domain';
import type { Remote } from './model';
import { EQUIPMENT, coachStyleOf } from '../onboarding/model';
import { weekdaySummary } from '../schedule/today';

export type CoachSummaries = { weekSummary: string; equipmentSummary: string; coachStyle: string };

export function coachSummaries(
  preferences: Pick<Preferences, 'equipment' | 'coachVoice' | 'communication' | 'trainingDaysPerWeek'>,
  schedule: Remote<Schedule>,
): CoachSummaries {
  const labels = preferences.equipment.map(key => EQUIPMENT.find(item => item.key === key)?.label ?? key);
  return {
    weekSummary: schedule.status === 'ready' ? weekdaySummary(schedule.value.template) : `${preferences.trainingDaysPerWeek} days`,
    equipmentSummary: labels.length > 0 ? labels.join(', ') : 'Not set',
    coachStyle: coachStyleOf(preferences)?.title ?? 'Not set',
  };
}
