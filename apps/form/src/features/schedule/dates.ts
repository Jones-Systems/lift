// Civil-date arithmetic and formatting for the weekly schedule. No React and no time-zone drift: a civil date
// ('YYYY-MM-DD') is a calendar day in the schedule zone, so it is always handled as UTC midnight here and formatted
// with timeZone 'UTC'. The day-number and weekday formulas mirror services/api/src/schedule/resolve.ts exactly.
import type { ScheduleTime, ScheduleWeekday } from '../../api/domain';

export type CivilDate = string;

const MS_PER_DAY = 86_400_000;
const CIVIL = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Days since 1970-01-01 for a civil date; throws RangeError for a malformed or impossible date. */
export function dayNumber(date: CivilDate): number {
  const match = CIVIL.exec(date);
  if (!match) throw new RangeError(`Not a civil date: ${date}`);
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new RangeError(`Not a civil date: ${date}`);
  }
  return ms / MS_PER_DAY;
}

export function civilFromDay(day: number): CivilDate {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(date: CivilDate, days: number): CivilDate {
  return civilFromDay(dayNumber(date) + days);
}

/** ISO weekday, Monday 1 to Sunday 7; day 0 (1970-01-01) was a Thursday. Same formula as the server. */
export function isoWeekday(date: CivilDate): ScheduleWeekday {
  return ((((dayNumber(date) % 7) + 7 + 3) % 7) + 1) as ScheduleWeekday;
}

export function mondayOf(date: CivilDate): CivilDate {
  return addDays(date, 1 - isoWeekday(date));
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: CivilDate, to: CivilDate): number {
  return dayNumber(to) - dayNumber(from);
}

const two = (n: number) => String(n).padStart(2, '0');

/** The calendar day on the device's own clock, as a civil date. */
export function deviceCivilToday(now: Date = new Date()): CivilDate {
  return `${String(now.getFullYear()).padStart(4, '0')}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export function deviceZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof zone === 'string' && zone.length > 0 ? zone : 'UTC';
  } catch { return 'UTC'; }
}

export type DayStyle = 'short' | 'weekday' | 'weekdayLong' | 'narrow' | 'monthDay' | 'long';
const DAY_OPTIONS: Record<DayStyle, Intl.DateTimeFormatOptions> = {
  short: { weekday: 'short', month: 'short', day: 'numeric' },
  weekday: { weekday: 'short' },
  weekdayLong: { weekday: 'long' },
  narrow: { weekday: 'narrow' },
  monthDay: { month: 'short', day: 'numeric' },
  long: { weekday: 'long', month: 'long', day: 'numeric' },
};

/**
 * Formats with timeZone 'UTC' on Date.UTC(y, m-1, d), so a civil date never shifts a day whatever the device zone is.
 * en-US like the existing copy: short 'Wed, Dec 9', weekday 'Wed', weekdayLong 'Wednesday', narrow 'W',
 * monthDay 'Dec 9', long 'Wednesday, December 9'.
 */
export function formatDay(date: CivilDate, style: DayStyle): string {
  return new Date(dayNumber(date) * MS_PER_DAY).toLocaleDateString('en-US', { ...DAY_OPTIONS[style], timeZone: 'UTC' });
}

/** 'Dec 7–13' within a month, 'Dec 28–Jan 3' across months. */
export function formatRange(from: CivilDate, to: CivilDate): string {
  const start = formatDay(from, 'monthDay'), end = formatDay(to, 'monthDay');
  const sameMonth = start.split(' ')[0] === end.split(' ')[0];
  return `${start}–${sameMonth ? end.split(' ')[1] : end}`;
}

/** Splits an exact time 'HH:MM' into a 12-hour clock face. */
export function splitExact(at: string): { hour: number; minute: number; pm: boolean } {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(at);
  const hour24 = match ? Number(match[1]) : 18, minute = match ? Number(match[2]) : 0;
  return { hour: hour24 % 12 === 0 ? 12 : hour24 % 12, minute, pm: hour24 >= 12 };
}

/** Joins a 12-hour clock face back into the stored 24-hour 'HH:MM'. */
export function joinExact(face: { hour: number; minute: number; pm: boolean }): string {
  const hour = ((face.hour % 12) + 12) % 12 + (face.pm ? 12 : 0);
  return `${two(hour)}:${two(face.minute)}`;
}

/** No label for 'any time'; a part of the day by name; an exact time as '6:30 PM'. */
export function formatTime(time: ScheduleTime | undefined): string | null {
  if (!time || time.kind === 'any') return null;
  if (time.kind !== 'exact') return time.kind === 'morning' ? 'Morning' : time.kind === 'afternoon' ? 'Afternoon' : 'Evening';
  const { hour, minute, pm } = splitExact(time.at);
  return `${hour}:${two(minute)} ${pm ? 'PM' : 'AM'}`;
}

export const sameTime = (a: ScheduleTime | undefined, b: ScheduleTime | undefined): boolean => {
  const left = a ?? { kind: 'any' as const }, right = b ?? { kind: 'any' as const };
  return left.kind === right.kind && (left.kind !== 'exact' || (right.kind === 'exact' && left.at === right.at));
};
