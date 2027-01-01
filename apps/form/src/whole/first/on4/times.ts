// When reminders come. Plain sums, shared by the reminder screen and what the app is given.
import type { Answers, DayKey } from './model';
import { weekFor } from './plan';

/** Half an hour before the usual start, until another time is chosen. */
export const remindTime = (a: Answers, day?: DayKey): number => (day !== undefined ? a.remindEach[day] : undefined) ?? a.remindAt ?? ((day !== undefined ? a.tweaks[day]?.time ?? a.time : a.time) - 30 + 1440) % 1440;
/** Days whose reminder would come after the workout was due to start. */
export const lateDays = (a: Answers): DayKey[] => weekFor(a).filter((x) => remindDays(a).includes(x.day) && remindTime(a, x.day) > x.time).map((x) => x.day);
export const remindDays = (a: Answers): readonly DayKey[] => a.remindDays ?? a.days;
