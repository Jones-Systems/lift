import { activePath, todayState } from '../training/home.mjs';
import { buildCalendarGrid, civil, dateLabel, historyPath, schedulePath } from '../training/calendar.mjs';
import { displayedLoad } from '../training/charts.mjs';
import { catalog, frozenNames } from '../training/exercises.mjs';
import { totals } from '../training/pieces.mjs';
import { metric, reportPoints, trendsPath } from '../training/reports.mjs';

export const metricNames = {
  workouts_completed: 'Workouts', confirmed_sets: 'Sets', repetitions: 'Reps', volume: 'Total lifted',
  estimated_strength: 'Estimated strength', personal_records: 'Records', movement_balance: 'Balance', streak: 'Streak',
};
const columns = { workouts_completed: 'completedSessions', confirmed_sets: 'confirmedSets', repetitions: 'repetitions', volume: 'volumeKg' };
const lengths = { weekly: 4, monthly: 6, '90d': 13 };

// Progress owns this markup and only assigns it to a node, so a plain object can collect it here.
async function markup(draw) {
  const node = { innerHTML: '', insertAdjacentHTML(_, text) { this.innerHTML += text; } };
  await draw(node);
  return node.innerHTML;
}

export async function loadNumbers(data, preferences = {}) {
  const stats = await data.stats();
  if (!Number.isFinite(stats.completedSessions) || !Number.isFinite(stats.confirmedSets)) throw new Error('Invalid stats');
  if (!stats.completedSessions && !stats.confirmedSets) return null;
  const zone = preferences.zone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const unit = preferences.loadUnit === 'lb' ? 'lb' : 'kg';
  const today = civil(Date.now(), zone);
  const week = buildCalendarGrid(today, 'calendar_week'), month = buildCalendarGrid(today, 'calendar_month');
  const [weekly, monthly, quarter, weeks, history, plans, schedule, active, exercises, checks] = await Promise.all([
    ...['weekly', 'monthly', '90d'].map(range => data.get(trendsPath(zone, range, undefined, true))),
    data.get('/v1/stats/trends?' + new URLSearchParams({ zone, bucket: 'week', count: 104 })),
    data.get(historyPath()), data.get('/v1/plans'),
    data.get(schedulePath([week[0], month[0]].sort()[0], [buildCalendarGrid(today, 'list', 28).at(-1), month.at(-1)].sort()[1], zone)),
    data.get(activePath), catalog(data).catch(() => []),
    data.get('/v1/movement-assessments').then(result => result.items.length, () => null),
  ]);
  const names = new Map(exercises.map(item => [item.id, item.name]));
  const records = new Map();
  const custom = new Set(weekly.records.items.filter(row => row.exerciseId.startsWith('cx_')).map(row => row.sessionId));
  await Promise.all([...custom].map(async id => records.set(id, await frozenNames(data, id))));
  const context = { get: data.get, exercises, unit };
  const [total, movements] = await Promise.all([false, true].map(split => markup(node => totals(node, context, split))));
  const recent = history.items.map(s => [s.planSnapshot.name, dateLabel(civil(s.startedAt, zone), true), s.completedAt ?
    Math.round((Date.parse(s.completedAt) - Date.parse(s.startedAt)) / 60000) + ' min' : 'Not finished'].join(' · '));
  return { stats, recent, unit, weekly, monthly, '90d': quarter, weeks, names, records, totals: total, movements, checks,
    plans: plans.items.filter(plan => !plan.archived), active: active.session, days: schedule.days, date: today,
    today: todayState({ today, zone, session: active.session, plans: plans.items, days: schedule.days, recent: history.items }) };
}

// Same shape as the account's reports, so samples and real numbers are drawn by the same code.
const samples = (() => {
  const day = 86400000, now = Date.parse(buildCalendarGrid(new Date().toISOString().slice(0, 10), 'calendar_week')[0]);
  const date = time => new Date(time).toISOString().slice(0, 10);
  const rows = (count, start, scale) => Array.from({ length: count }, (_, i) => {
    const sessions = [2, 3, 3, 4][i % 4] * scale;
    return { start: start(count - 1 - i), completedSessions: sessions, confirmedSets: sessions * 8,
      repetitions: sessions * 64, volumeKg: sessions * 1280 };
  });
  const weeks = rows(104, n => date(now - n * 7 * day), 1);
  const months = rows(12, n => { const d = new Date(now); return date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)); }, 4);
  const common = {
    exercise: { exerciseId: 'goblet-squat', items: [40, 42, 42, 44, 45, 46, 48].map((e1rmKg, i) =>
      ({ date: date(now - (6 - i) * 7 * day), status: 'completed', e1rm: { e1rmKg } })) },
    exercises: [{ exerciseId: 'goblet-squat' }],
    records: { items: [{ exerciseId: 'goblet-squat', date: date(now - 7 * day), kind: 'weight', weightKg: 24 },
      { exerciseId: 'floor-press', date: date(now - 14 * day), kind: 'weight', weightKg: 16 }] },
    groups: { items: [['Legs', 8], ['Back', 6], ['Chest', 5], ['Shoulders', 3], ['Core', 2]].map(([group, confirmedSets]) => ({ group, confirmedSets })) },
  };
  const trend = items => ({ ...common, series: { items, streak: { weeks: 3 } } });
  return { unit: 'kg', names: new Map([['goblet-squat', 'Goblet squat'], ['floor-press', 'Floor press']]), records: new Map(),
    weekly: trend(weeks.slice(-8)), monthly: trend(months), '90d': trend(weeks.slice(-26)), weeks: trend(weeks) };
})();
const numbersIn = ({ numbers, sample }) => numbers ?? (['typical', 'long_names'].includes(sample) ? samples : null);

/** One report exactly as Progress draws it. The period and movement pickers become plain labels here. */
export function reading(flow, type, { range, viewMode }, width) {
  const numbers = numbersIn(flow);
  if (!numbers) return '';
  const chart = viewMode === 'chart', source = numbers[range];
  const items = chart ? source.series.items : source.series.items.slice(-lengths[range]);
  const worked = list => list.filter(row => row.completedSessions > 0).length;
  const weekly = range !== 'monthly' && type !== 'estimated_strength';
  const finishedWeeks = type === 'estimated_strength' || worked(items) >= 2 ? worked((weekly ? items : numbers.weeks.series.items).slice(0, -1)) : 0;
  const data = { ...source, finishedWeeks, series: { ...source.series, items } };
  return metric(data, type, { range, viewMode }, { unit: numbers.unit, names: numbers.names }, width, numbers.records)
    .replace(/<select[^>]*>[\s\S]*?<option[^>]*selected[^>]*>([^<]*)<\/option>[\s\S]*?<\/select>/g, '<b class="picked">$1</b>')
    .replace(/<\/?label>/g, '');
}

/** A short reading for the piece tray. It covers the same period as the report it adds. */
export function measurement(flow, type, range = 'weekly') {
  const numbers = numbersIn(flow), data = numbers?.[range];
  let points, value, unit = '';
  if (data) {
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
      const rows = data.series.items.slice(-lengths[range]).map(row => row[columns[type]]);
      if (type === 'estimated_strength') value = points.at(-1);
      else if (rows.every(Number.isFinite)) value = rows.reduce((a, b) => a + b, 0);
      if (type === 'volume' && value != null) value = displayedLoad(value, numbers.unit);
      if (['estimated_strength', 'volume'].includes(type)) unit = numbers.unit;
    }
  }
  const display = value == null ? '—' : [value.toLocaleString('en-US', { maximumFractionDigits: 2 }), unit].filter(Boolean).join(' ');
  const series = points ?? (value != null ? [value] : []);
  const peak = Math.max(1, ...series);
  const bars = series.map(n => `<i style="--bar:${Math.round(n * 100 / peak)}%"></i>`).join('');
  return { display, chart: `<span class="bars" aria-hidden="true">${bars}</span>` };
}
