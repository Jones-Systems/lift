/**
 * One connection reads Apple Health through a chain of short windows that run end to end. The phone reader holds
 * only the two newest windows of each type, so what it keeps stays bounded however long the connection lasts.
 */
export type HealthWindow = { from: string; to: string };
export const DAYS_BACK = 14;
export const WINDOW_DAYS = 14;

let calendar: { zone: string; format: Intl.DateTimeFormat } | null = null;
export function localDay(at: number, zone: string): string {
  if (calendar?.zone !== zone) calendar = { zone, format: new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }) };
  const fields = calendar.format.formatToParts(new Date(at));
  const get = (type: string) => fields.find(field => field.type === type)!.value;
  return [get('year'), get('month'), get('day')].join('-');
}
export const addDays = (day: string, days: number) => new Date(Date.parse(day + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);

/** The first instant of a local day. Where the clocks change at midnight, that is not 00:00. */
export function dayStart(day: string, zone: string): string {
  const minute = 60000, utc = Date.parse(day + 'T00:00:00Z') / minute;
  let before = utc - 26 * 60, start = utc + 26 * 60;
  while (start - before > 1) {
    const middle = Math.floor((before + start) / 2);
    if (localDay(middle * minute, zone) >= day) start = middle; else before = middle;
  }
  return new Date(start * minute).toISOString();
}

export function firstWindow(now: Date, zone: string): HealthWindow {
  const today = localDay(now.getTime(), zone);
  return { from: dayStart(addDays(today, -DAYS_BACK), zone), to: dayStart(addDays(today, 1), zone) };
}

/** Starts exactly where the last window ended, so no day is missed or read under two windows. */
export function nextWindow(last: HealthWindow, zone: string): HealthWindow {
  return { from: last.to, to: dayStart(addDays(localDay(Date.parse(last.to), zone), WINDOW_DAYS), zone) };
}
