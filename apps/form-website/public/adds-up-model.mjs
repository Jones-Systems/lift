/**
 * The sums behind "how small sessions add up". Everything is worked out from the
 * visitor's own choices. The page builder and the browser both use this file, so
 * the words in the page and the words after a change can never disagree.
 */
export const WEEKS = 52;
export const OFTEN = [1, 2, 3, 4, 5, 6, 7, 14];
export const MINUTES = [5, 10, 15, 20, 30, 45, 60];

/** Four- and five-week months. Together they are exactly 52 weeks. */
export const MONTH_WEEKS = [4, 4, 5, 4, 4, 5, 4, 4, 5, 4, 4, 5];
export const PERIODS = {
  week: {id: 'week', label: 'A week', weeks: 1},
  month: {id: 'month', label: 'A month', weeks: 4},
  half: {id: 'half', label: 'Six months', weeks: 26},
  year: {id: 'year', label: 'A year', weeks: 52},
};

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Which days of a week the sessions land on. The example year starts on a Monday. */
export const PATTERNS = {1: [2], 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6], 14: [0, 1, 2, 3, 4, 5, 6]};

const nearest = (list, value, fallback) => {
  const number = Number(value);
  if (value === null || value === '' || !Number.isFinite(number)) return fallback;
  return list.reduce((best, item) => Math.abs(item - number) < Math.abs(best - number) ? item : best, list[0]);
};
export const clampOften = value => nearest(OFTEN, value, 2);
export const clampMinutes = value => nearest(MINUTES, value, 30);
/** Move one place along a list of choices; stays put at either end. */
export const step = (list, value, by) => list[Math.max(0, Math.min(list.length - 1, list.indexOf(value) + by))];

/** Total for some number of weeks, less any weeks missed. */
export function total({often, minutes, weeks = WEEKS, missed = 0}) {
  const kept = Math.max(0, weeks - missed);
  const sessions = often * kept;
  return {weeks, missed: weeks - kept, kept, sessions, minutes: sessions * minutes};
}

const plural = (count, one, many = `${one}s`) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`;
export const count = value => value.toLocaleString('en-US');
export const sessionsText = value => plural(value, 'session');
export const weeksText = value => plural(value, 'week');
/** "52 hours", "43 hours 20 minutes", "40 minutes" */
export function hoursText(minutes) {
  const hours = Math.floor(minutes / 60), rest = Math.round(minutes % 60);
  if (!hours) return plural(rest, 'minute');
  return rest ? `${plural(hours, 'hour')} ${plural(rest, 'minute')}` : plural(hours, 'hour');
}
/** "52 h", "43 h 20" for tight places; pair it with hoursText for screen readers. */
export function hoursShort(minutes) {
  const hours = Math.floor(minutes / 60), rest = Math.round(minutes % 60);
  if (!hours) return `${rest} min`;
  return rest ? `${count(hours)} h ${rest} min` : `${count(hours)} h`;
}
export const oftenText = often => ({1: 'once a week', 2: 'twice a week', 7: 'every day', 14: 'twice a day'}[often] ?? `${often} times a week`);
const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
/** "Two 30-minute sessions a week" */
export function planText({often, minutes}) {
  if (often === 7) return `One ${minutes}-minute session a day`;
  if (often === 14) return `Two ${minutes}-minute sessions a day`;
  const word = words[often];
  return `${word[0].toUpperCase()}${word.slice(1)} ${minutes}-minute ${often === 1 ? 'session' : 'sessions'} a week`;
}
/** The simple sum, in the order a person would do it by hand. */
export function sums({often, minutes, missed = 0}) {
  const week = total({often, minutes, weeks: 1}), year = total({often, minutes, missed});
  return {
    week: `${often} × ${minutes} minutes = ${hoursText(week.minutes)} a week`,
    sessions: `${often} × ${year.kept} weeks = ${sessionsText(year.sessions)}`,
    year: `${count(year.sessions)} × ${minutes} minutes = ${hoursText(year.minutes)}`,
  };
}

/** Day of an ordinary 365-day year (0 to 364) as a month and a date. */
export function dateOf(day) {
  let month = 0, rest = day;
  while (rest >= MONTH_DAYS[month]) rest -= MONTH_DAYS[month++];
  return {month, date: rest + 1, weekday: day % 7, week: Math.floor(day / 7), text: `${MONTHS[month]} ${rest + 1}`};
}
export const firstDayOf = month => MONTH_DAYS.slice(0, month).reduce((sum, days) => sum + days, 0);

/**
 * A whole year, day by day. `away` lists missed weeks (0 to 51). The 365th day falls
 * outside the 52 weeks and never carries a session.
 */
export function yearDays({often, minutes, away = []}) {
  const missed = new Set(away), days = PATTERNS[often], each = often === 14 ? 2 : 1;
  let running = 0, sessions = 0;
  return Array.from({length: 365}, (_, day) => {
    const at = dateOf(day), planned = day < WEEKS * 7 && days.includes(at.weekday), off = missed.has(at.week);
    const done = planned && !off ? each : 0;
    sessions += done; running += done * minutes;
    return {...at, day, planned, away: planned && off, done, sessions, running};
  });
}

/** What one change did, in a few plain words. */
export function difference(before, after) {
  const gap = after - before;
  if (!gap) return 'The year’s total stays the same.';
  return `${hoursText(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} in the year.`;
}

/** Holds the visitor's choices in page memory only, with one step back per change. */
export function createStore(initial) {
  let state = structuredClone(initial), past = [];
  const listeners = new Set();
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const tell = change => { for (const listener of listeners) listener(state, change); };
  return {
    get state() { return state; },
    get canUndo() { return past.length > 0; },
    /** The choices that the next Undo would put back. */
    get undoFields() { const last = past.at(-1)?.state; return last ? Object.keys(state).filter(key => !same(last[key], state[key])) : []; },
    set(patch, note = '') {
      const next = {...state, ...structuredClone(patch)};
      if (same(next, state)) return false;
      const before = state;
      past.push({state, note});
      state = next;
      tell({kind: 'set', before, note});
      return true;
    },
    undo() {
      const last = past.pop();
      if (!last) return false;
      const before = state;
      state = last.state;
      tell({kind: 'undo', before, note: last.note});
      return true;
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}
