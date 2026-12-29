import {PERIODS, hoursText, hoursShort, sessionsText, total, count, weeksText} from './adds-up-model.mjs';

export const QUARTERS = 4, QUARTER_WEEKS = 13;
export const QUARTER_NAMES = ['Jan to Mar', 'Apr to Jun', 'Jul to Sep', 'Oct to Dec'];
export const MISSED = Array.from({length: 17}, (_, i) => i);
export const POUNDS = [2, 5, 8, 10, 12, 15, 20, 25, 30, 40, 50];
export const LIFTS_IN_A_SET = 10;
export const EXAMPLE = {often: 2, minutes: 30, missed: 0, pounds: 10, period: 'year'};

/** Missed weeks are spread over the year, so no season carries them all. */
export const missedByQuarter = missed => [0, 1, 2, 3].map(q => Math.floor((missed + 3 - q) / 4));

/** How many slabs stand in each of the four stacks for a period. */
export function slabs({often, missed}, period) {
  if (period === 'one') return [1, 0, 0, 0];
  const weeks = PERIODS[period].weeks, away = missedByQuarter(missed);
  return [0, 1, 2, 3].map(q => {
    const planned = Math.max(0, Math.min(QUARTER_WEEKS, weeks - q * QUARTER_WEEKS));
    return (planned === QUARTER_WEEKS ? planned - away[q] : planned) * often;
  });
}
/** Totals for the same slabs, so the picture and the words are one sum. */
export function stackTotal(state, period) {
  const sessions = slabs(state, period).reduce((sum, value) => sum + value, 0);
  return {sessions, minutes: sessions * state.minutes, weeks: sessions / (period === 'one' ? 1 : state.often)};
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
  const amounts = slabs(state, period), shown = period === 'year' ? 4 : period === 'half' ? 2 : 1;
  const wide = 100, gap = 34, thick = state.minutes * .27, tallest = Math.max(210, ...amounts.map(n => n * thick));
  const width = shown * wide + (shown - 1) * gap, bars = [];
  for (let q = 0; q < shown; q++) for (let i = 0; i < amounts[q]; i++) {
    const seed = q * 197 + i, x = q * (wide + gap) + (hash(seed) - .5) * 5, y = tallest - (i + 1) * thick, h = Math.max(thick - Math.min(1, thick * .2), .4);
    bars.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${wide}" height="${h.toFixed(2)}" rx="${Math.min(3, h / 2).toFixed(2)}" fill="${q + i === 0 ? first : TONES[Math.floor(hash(seed + 7) * TONES.length)]}"/>`);
  }
  return `<svg viewBox="-6 -6 ${width + 12} ${(tallest + 12).toFixed(0)}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">${bars.join('')}</svg>`;
}

/** Every sentence on the page that depends on a choice. The builder and the browser both use it. */
export function words(state) {
  const year = stackTotal(state, 'year'), lift = lifted(state), full = total({often: state.often, minutes: state.minutes});
  const tab = id => { const {minutes} = stackTotal(state, id); return minutes % 60 ? hoursShort(minutes) : hoursText(minutes); };
  const whole = Math.floor(year.minutes / 60), workWeeks = Math.floor(year.minutes / 2400);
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
    compare: whole >= 1 ? `About the same time as ${count(whole)} one-hour ${whole === 1 ? 'appointment' : 'appointments'}${workWeeks >= 1 ? `, or ${workWeeks === 1 ? 'a full 40-hour working week' : `${workWeeks} full 40-hour working weeks`}` : ''}.` : '',
    sessions: sessionsText(year.sessions),
  };
}
