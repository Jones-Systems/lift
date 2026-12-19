// The Week screen's move model and calendar helpers (pure). Weekdays are 1 (Monday) to 7 (Sunday), as in `flow.ts`.
import { weekdayOf, type Weekday } from '../flow';

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];
export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const WEEKDAY_LETTER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

export type WeekMove = {
  weekdays: Weekday[];
  picked: Weekday | null;
  /** A tap on a rest day with no workout picked up. Nothing changes. */
  refused: boolean;
  /** The pick or the placement actually changed (a selection haptic fires only then). */
  changed: boolean;
};

const sorted = (days: readonly Weekday[]): Weekday[] => [...days].sort((a, b) => a - b);

/**
 * Tap a workout day to pick it up, a rest day to place it there, or the picked day again to put it down.
 * Tapping another workout day moves the pick to it. The number of workout days never changes.
 */
export function moveWorkoutDay(weekdays: readonly Weekday[], picked: Weekday | null, tapped: Weekday): WeekMove {
  const days = sorted(weekdays);
  const isWorkout = days.includes(tapped);
  if (picked === null) {
    if (isWorkout) return { weekdays: days, picked: tapped, refused: false, changed: true };
    return { weekdays: days, picked: null, refused: true, changed: false };
  }
  if (tapped === picked) return { weekdays: days, picked: null, refused: false, changed: true };
  if (isWorkout) return { weekdays: days, picked: tapped, refused: false, changed: true };
  return { weekdays: sorted(days.map(day => (day === picked ? tapped : day))), picked: null, refused: false, changed: true };
}

/** Seven equal columns across `contentWidth`: the centre x of Monday to Sunday. The ribbon and the Week card share it. */
export function weekGrid(contentWidth: number): readonly number[] {
  const width = Number.isFinite(contentWidth) && contentWidth > 0 ? contentWidth : 0;
  const column = width / 7;
  return WEEKDAYS.map((_, index) => column * (index + 0.5));
}

/** "Wed · Fri · Sun" */
export function weekLabel(weekdays: readonly Weekday[]): string {
  return sorted(weekdays).map(day => WEEKDAY_SHORT[day - 1]).join(' · ');
}

/** "Wednesday, Friday, Sunday" (for VoiceOver). */
export function weekLongLabel(weekdays: readonly Weekday[]): string {
  return sorted(weekdays).map(day => WEEKDAY_LONG[day - 1]).join(', ');
}

/**
 * The next date on or after `today` that falls on each weekday (index 0 is Monday), at local noon so daylight
 * saving never moves the calendar day. A workout day therefore shows the date it will really first happen.
 */
export function weekDates(today: Date): Date[] {
  const start = weekdayOf(today);
  return WEEKDAYS.map(day => {
    const ahead = (day - start + 7) % 7;
    return new Date(today.getFullYear(), today.getMonth(), today.getDate() + ahead, 12);
  });
}

/** "Wednesday, December 2" */
export function longDate(date: Date): string {
  return `${WEEKDAY_LONG[weekdayOf(date) - 1]}, ${MONTH_LONG[date.getMonth()]} ${date.getDate()}`;
}

/** "Wed, Dec 2" from a Date or a civil YYYY-MM-DD. */
export function shortDay(date: Date | string): string {
  const day = typeof date === 'string' ? parseCivil(date) : date;
  return `${WEEKDAY_SHORT[weekdayOf(day) - 1]}, ${MONTH_SHORT[day.getMonth()]} ${day.getDate()}`;
}

/** A civil YYYY-MM-DD as a local-noon Date. */
export function parseCivil(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/** The last day of the four-week commitment: the start date plus 27 days. */
export function commitmentEnd(startedOn: string, weeks = 4): Date {
  const start = parseCivil(startedOn);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + weeks * 7 - 1, 12);
}
