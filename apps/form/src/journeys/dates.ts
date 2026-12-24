import type { ScheduleTime } from '../api/domain';
import type { JourneyPort, Session } from './port';
import type { Week } from './model';

export function civil(value: Date | number | string = Date.now(), zone?: string): string {
  const date = new Date(value);
  if (zone) {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const at = (name: string) => parts.find(item => item.type === name)!.value;
    return at('year') + '-' + at('month') + '-' + at('day');
  }
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

/** Treat ISO civil dates as calendar positions even across clock changes. */
export function shift(iso: string, days: number): string {
  const date = new Date(iso + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export const weekday = (iso: string) => new Date(iso + 'T12:00:00Z').getUTCDay() || 7;
export const monday = (iso: string) => shift(iso, 1 - weekday(iso));
export const dayText = (iso: string, format: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { ...format, timeZone: 'UTC' });
export const elapsed = (run: Session) => Math.max(0, Math.round(((run.completedAt ? Date.parse(run.completedAt) : Date.now()) - Date.parse(run.startedAt)) / 1000));
export const clockText = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
export const minutes = (run: Session) => Math.round(elapsed(run) / 60);
/** Schedule times are wall-clock `HH:MM` strings, shown on a 12-hour clock. */
export const minuteOf = (at: string) => Number(at.slice(0, 2)) * 60 + Number(at.slice(3, 5));
export const atOf = (minute: number) => String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
export function timeText(time: ScheduleTime) {
  if (time.kind !== 'exact') return time.kind === 'any' ? 'Any time' : time.kind[0].toUpperCase() + time.kind.slice(1);
  const hour = Math.floor(minuteOf(time.at) / 60);
  return (hour % 12 || 12) + ':' + time.at.slice(3, 5) + (hour < 12 ? ' AM' : ' PM');
}

export function makeWeek(data: JourneyPort, day?: string): Week {
  const schedule = data.schedule?.value;
  const today = schedule?.today ?? civil();
  const start = monday(day ?? today);
  const end = shift(start, 6);
  const done = data.history.slice();
  if (data.receipt && !done.some(s => s.id === data.receipt?.id)) done.unshift(data.receipt);
  const dated = done.flatMap(session => session.completedAt && session.sets.length
    ? [{ date: civil(session.completedAt, schedule?.zone), session }] : []);
  const days = Array.from({ length: 7 }, (_, index) => {
    const iso = shift(start, index);
    const plan = schedule?.days.find(d => d.date === iso);
    const sessions = dated.filter(d => d.date === iso).map(d => d.session);
    return {
      iso, name: dayText(iso, { weekday: 'short' }), day: Number(iso.slice(-2)), today: today === iso,
      planned: plan?.status === 'planned', done: sessions.length > 0 || plan?.status === 'done',
      skipped: plan?.status === 'skipped', sessions, planName: plan?.planName,
    };
  });
  const target = schedule?.template.length ?? data.sample?.setup.days.length ?? 0;
  const label = dayText(start, { month: 'short', day: 'numeric' }) + '–' +
    (start.slice(0, 7) === end.slice(0, 7) ? Number(end.slice(-2)) : dayText(end, { month: 'short', day: 'numeric' }));
  return { days, target, label, completed: days.filter(d => d.done).length,
    minutes: Math.round(days.flatMap(d => d.sessions).reduce((t, s) => t + elapsed(s), 0) / 60) };
}
