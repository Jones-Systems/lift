import {MONTHS, MONTH_WEEKS, PERIODS, hoursText, hoursShort, sessionsText, planText, total, count, weeksText} from './adds-up-model.mjs';

export const MISSED = Array.from({length: 17}, (_, i) => i);
export const POUNDS = [2, 5, 8, 10, 12, 15, 20, 25, 30, 40, 50];
export const LIFTS_IN_A_SET = 10;
export const EXAMPLE = {often: 2, minutes: 30, missed: 0, pounds: 10, period: 'year'};
const NAMES = {1: ['Jan to Dec'], 2: ['Jan to Jun', 'Jul to Dec'], 4: ['Jan to Mar', 'Apr to Jun', 'Jul to Sep', 'Oct to Dec'], 12: MONTHS};
export const stackNames = state => NAMES[stacksFor(state)];

/** A small year stands as one or two piles, so it stays easy to see; a bigger one as four, a very big one by month. */
export function stacksFor({often, minutes}) {
  const hours = often * minutes * 52 / 60;
  return hours <= 14 ? 1 : hours <= 28 ? 2 : hours <= 250 ? 4 : 12;
}
/** Which pile a week belongs to. By month, the piles hold four, four and five weeks. */
const pileOf = (week, piles) => {
  if (piles < 12) return Math.floor(week * piles / 52);
  let month = 0; for (let left = week; left >= MONTH_WEEKS[month]; month++) left -= MONTH_WEEKS[month];
  return month;
};
/** Missed weeks fall evenly through the year, after the first month. */
export const missedWeeks = missed => Array.from({length: missed}, (_, i) => 4 + Math.floor((i + .5) * 48 / missed));

/** How many slabs stand in each stack for a period. */
export function slabs(state, period) {
  const piles = stacksFor(state), counts = Array(Math.max(4, piles)).fill(0);
  if (period === 'one') { counts[0] = 1; return counts; }
  const weeks = PERIODS[period].weeks, away = new Set(missedWeeks(state.missed));
  for (let week = 0; week < weeks; week++) if (!away.has(week)) counts[pileOf(week, piles)] += state.often;
  return counts;
}
/** Totals for the same slabs, so the picture and the words are one sum. */
export function stackTotal(state, period) {
  const sessions = slabs(state, period).reduce((sum, value) => sum + value, 0);
  return {sessions, minutes: sessions * state.minutes};
}
/** An openly stated assumption: one set every three minutes, rests included. */
export const setsIn = minutes => Math.max(1, Math.round(minutes / 3));
export function lifted(state) {
  const {sessions} = total({often: state.often, minutes: state.minutes, missed: state.missed}), sets = sessions * setsIn(state.minutes);
  return {sessions, each: setsIn(state.minutes), sets, lifts: sets * LIFTS_IN_A_SET, pounds: sets * LIFTS_IN_A_SET * state.pounds};
}

const hash = value => { const x = Math.sin(value * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const TONES = ['#23594d', '#2f6a5b', '#1c4b41', '#4a7c6c', '#386f61', '#19433a'];
/** The same stacks as a still drawing: used without scripts and wherever WebGL is missing. */
export function stackSvg(state, period, {first = '#d6943a'} = {}) {
  const amounts = slabs(state, period), piles = stacksFor(state), shown = period === 'year' ? piles : period === 'half' ? Math.max(1, piles / 2) : 1;
  const wide = 100, gap = 34, thick = state.minutes * .27, tallest = Math.max(210, ...amounts.map(n => n * thick));
  const width = shown * wide + (shown - 1) * gap, bars = [];
  for (let q = 0; q < shown; q++) for (let i = 0; i < amounts[q]; i++) {
    const seed = q * 197 + i, x = q * (wide + gap) + (hash(seed) - .5) * 5, y = tallest - (i + 1) * thick, h = Math.max(thick - Math.min(1, thick * .2), .4);
    bars.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${wide}" height="${h.toFixed(2)}" rx="${Math.min(3, h / 2).toFixed(2)}" fill="${q + i === 0 ? first : TONES[Math.floor(hash(seed + 7) * TONES.length)]}"/>`);
  }
  return `<svg viewBox="-6 -6 ${width + 12} ${(tallest + 12).toFixed(0)}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">${bars.join('')}</svg>`;
}

/** Short enough for a tab or a label; the pairs never break apart. */
export const tight = minutes => minutes % 60 && minutes > 60 ? hoursShort(minutes).replace(' h ', '\u00a0h ').replace(' min', '\u00a0min') : hoursText(minutes);

/** Every sentence on the page that depends on a choice. The builder and the browser both use it. */
export function words(state) {
  const year = stackTotal(state, 'year'), lift = lifted(state), full = total({often: state.often, minutes: state.minutes});
  const tab = id => tight(stackTotal(state, id).minutes), whole = Math.floor(year.minutes / 60);
  return {
    week: tab('week'), month: tab('month'), half: tab('half'), year: tab('year'),
    result: `${hoursText(year.minutes).replaceAll(' ', '\u00a0')} in a year`,
    sum: `${state.often} × ${weeksText(52 - state.missed)} = ${sessionsText(year.sessions)}. ${count(year.sessions)} × ${state.minutes} minutes = ${hoursText(year.minutes)}.`,
    piece: `Your first session, ${state.minutes} minutes`,
    missed: state.missed
      ? `With ${weeksText(state.missed)} missed, ${hoursText(year.minutes)} are still in the stack. Without a gap it would be ${hoursText(full.minutes)}.`
      : `Nothing taken out yet: all 52 weeks, ${hoursText(full.minutes)}.`,
    sets: `${count(lift.sessions)} sessions × ${lift.each} ${lift.each === 1 ? 'set' : 'sets'} = ${count(lift.sets)} sets`,
    lifts: `${count(lift.sets)} sets × ${LIFTS_IN_A_SET} lifts × ${state.pounds} pounds = ${count(lift.pounds)} pounds`,
    lifted: `${count(lift.pounds)} pounds`,
    compare: whole >= 1 ? `About the same time as ${count(whole)} one-hour ${whole === 1 ? 'appointment' : 'appointments'}.` : '',
    plan: `${planText(state)}${state.missed ? `, with ${weeksText(state.missed)} missed,` : ''} ${state.often === 1 || state.often === 7 ? 'comes' : 'come'} to ${hoursText(year.minutes)} in a year.`,
    sessions: sessionsText(year.sessions),
  };
}
/** Page words are built from numbers and fixed text; this keeps “one-hour” on one line. */
export const keep = text => text.replace('one-hour', '<span class="st-keep">one-hour</span>');
