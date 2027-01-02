import { historyPath, civil } from '../training/calendar.mjs';
import { reportPoints } from '../training/reports.mjs';

export const metricNames = {
  workouts_completed: 'Workouts', confirmed_sets: 'Sets', repetitions: 'Reps', volume: 'Total lifted',
  estimated_strength: 'Estimated strength', personal_records: 'Records', movement_balance: 'Balance', streak: 'Streak',
};

export async function loadNumbers(data, preferences = {}) {
  const stats = await data.stats();
  if (!Number.isFinite(stats.completedSessions) || !Number.isFinite(stats.confirmedSets)) throw new Error('Invalid stats');
  if (!stats.completedSessions && !stats.confirmedSets) return null;
  const [weekly, monthly, history] = await Promise.all([data.trends('weekly'), data.trends('monthly'), data.get(historyPath())]);
  const unit = preferences.loadUnit === 'lb' ? 'lb' : 'kg';
  const recent = history.items.map(s => s.planSnapshot.name + ' · ' + civil(s.startedAt, weekly.zone));
  return { stats, recent, unit, weekly, monthly, '90d': weekly };
}

export function measurement(flow, type, range = 'weekly') {
  const { numbers, sample } = flow;
  let points, value, unit = '';
  if (numbers) {
    const data = numbers[range];
    if (type === 'streak') {
      value = data.series.streak.weeks;
      unit = value === 1 ? 'week' : 'weeks';
    } else if (type === 'personal_records') {
      value = data.records.items.length;
      unit = 'recent';
    } else if (type === 'movement_balance') {
      points = data.groups.items.map(item => item.confirmedSets);
      value = points.filter(n => n > 0).length;
      unit = 'groups';
    } else {
      points = reportPoints(data, type, range, numbers.unit).map(p => p.value);
      value = points.at(-1);
      if (['estimated_strength', 'volume'].includes(type)) unit = numbers.unit;
    }
  } else if (sample === 'typical' || sample === 'long_names') {
    const values = { workouts_completed: 3, confirmed_sets: 24, repetitions: 192, volume: 3840,
      estimated_strength: 48, personal_records: 2, movement_balance: 5, streak: 3 };
    const factor = ['movement_balance', 'estimated_strength', 'streak'].includes(type) ? 1 :
      { weekly: 1, monthly: 4, '90d': 13 }[range];
    value = values[type] * factor;
    unit = { estimated_strength: 'kg', volume: 'kg', streak: 'weeks', movement_balance: 'groups' }[type] ?? '';
    points = [0.35, 0.6, 0.4, 0.8, 0.55, 0.9, 1].map(p => Math.round(value * p));
  }
  const display = value == null ? '—' : [value.toLocaleString('en-US'), unit].filter(Boolean).join(' ');
  const series = points ?? (value != null ? [value] : []);
  const peak = Math.max(1, ...series);
  const bars = series.map(n => `<i style="--bar:${Math.round(n * 100 / peak)}%"></i>`).join('');
  return { display, chart: `<span class="bars" aria-hidden="true">${bars}</span>` };
}
