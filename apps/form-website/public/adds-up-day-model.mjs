/**
 * The day, its moments and the sums for several moments together. Every total is
 * built from the shared model, one moment at a time, so the parts and the whole agree.
 * The page builder and the browser both use this file.
 */
import {WEEKS, total, hoursText, weeksText, count} from './adds-up-model.mjs';

/** A waking day from 6:30 in the morning to 10:30 at night. `at` is hours after getting up. */
export const DAY_HOURS = 16;
export const MOMENTS = [
  {id: 'coffee', at: 0.5, clock: '7:00', time: '7:00 AM', name: 'While the coffee brews', short: 'As coffee brews', brief: 'Coffee', suits: 5},
  {id: 'breakfast', at: 2, clock: '8:30', time: '8:30 AM', name: 'After breakfast', short: 'After breakfast', brief: 'Breakfast', suits: 10},
  {id: 'out', at: 4, clock: '10:30', time: '10:30 AM', name: 'Before going out', short: 'Before going out', brief: 'Going out', suits: 10},
  {id: 'lunch', at: 6.5, clock: '1:00', time: '1:00 PM', name: 'After lunch', short: 'After lunch', brief: 'Lunch', suits: 10},
  {id: 'laundry', at: 8.5, clock: '3:00', time: '3:00 PM', name: 'While the laundry runs', short: 'As laundry runs', brief: 'Laundry', suits: 20},
  {id: 'dinner', at: 10.5, clock: '5:00', time: '5:00 PM', name: 'While dinner is in the oven', short: 'As dinner cooks', brief: 'Dinner', suits: 15},
  {id: 'news', at: 12, clock: '6:30', time: '6:30 PM', name: 'Before the news', short: 'Before the news', brief: 'News', suits: 10},
  {id: 'bed', at: 15, clock: '9:30', time: '9:30 PM', name: 'Before bed', short: 'Before bed', brief: 'Bedtime', suits: 5},
];
export const momentOf = id => MOMENTS.find(moment => moment.id === id);
export const SIZES = [5, 10, 15, 20, 25, 30];
export const DAYS = [1, 2, 3, 4, 5, 6, 7];
export const USUAL_DAYS = 5;
export const MISSED = Array.from({length: 13}, (_, weeks) => weeks);
export const EXAMPLE = {placed: {breakfast: {minutes: 10, days: 5}, news: {minutes: 10, days: 5}}, missed: 3};

export const daysText = days => days === 7 ? 'every day' : days === 1 ? '1 day a week' : `${days} days a week`;
export const minutesText = minutes => `${minutes} minutes`;

/** Which weeks are missed. Each extra week is added to the ones before it, spread through the year. */
const MISSED_ORDER = [11, 29, 44, 20, 37, 6, 49, 25, 15, 41, 33, 8];
export const missedWeeks = missed => MISSED_ORDER.slice(0, missed).sort((a, b) => a - b);
/** Weeks kept by the end of each week: 0 to 52. A missed week leaves the count where it was. */
export function keptByWeek(missed) {
  const off = new Set(missedWeeks(missed));
  let kept = 0;
  return Array.from({length: WEEKS + 1}, (_, week) => week === 0 ? 0 : off.has(week) ? kept : ++kept);
}

export const placedList = plan => MOMENTS.filter(moment => plan.placed[moment.id]).map(moment => ({...moment, ...plan.placed[moment.id]}));
export const momentWeek = one => total({often: one.days, minutes: one.minutes, weeks: 1}).minutes;
export const momentYear = (one, missed) => total({often: one.days, minutes: one.minutes, missed}).minutes;
const sum = values => values.reduce((all, value) => all + value, 0);
export const weekMinutes = plan => sum(placedList(plan).map(momentWeek));
export const yearMinutes = plan => sum(placedList(plan).map(one => momentYear(one, plan.missed)));
/** Minutes by the end of a given week, missed weeks left out. */
export const minutesBy = (plan, week) => weekMinutes(plan) * keptByWeek(plan.missed)[week];
export const dayMinutes = plan => sum(placedList(plan).map(one => one.minutes));

export const momentSum = (one, missed) => `${one.minutes} minutes × ${one.days} ${one.days === 1 ? 'day' : 'days'} × ${WEEKS - missed} weeks = ${hoursText(momentYear(one, missed))}`;
export const weekText = plan => `${count(weekMinutes(plan))} minutes a week`;
export const keptText = plan => `×\u00a0${WEEKS - plan.missed}\u00a0weeks`;
/** Says why the year has fewer than 52 weeks. Nothing when none is missed. */
export const awayText = plan => plan.missed ? `(${plan.missed}\u00a0missed)` : '';
export const yearSum = plan => [weekText(plan), keptText(plan), awayText(plan)].filter(Boolean).join(' ');
export const missedText = missed => missed === 0 ? 'none' : weeksText(missed);
/** What the missed weeks come to altogether, not only the last step. */
export function missedGap(plan) {
  const full = yearMinutes({...plan, missed: 0});
  if (!full) return plan.missed ? `${weeksText(plan.missed)} missed. Nothing is placed in the day yet.` : 'No weeks missed.';
  return plan.missed ? `${hoursText(full - yearMinutes(plan))} less than a full year.` : 'A full year again.';
}
export const missedNote = missed => missed ? 'Missed weeks are normal. Each leaves a gap, and the year carries on.' : 'Missed weeks are normal. Add a few and the year still climbs.';

/** "20 minutes is about 2 percent of a 16-hour waking day." */
export function shareText(plan) {
  const minutes = dayMinutes(plan), share = minutes / (DAY_HOURS * 60) * 100;
  if (!minutes) return `A waking day here is ${DAY_HOURS} hours long.`;
  return `${hoursText(minutes)} is ${share < 0.95 ? 'less than 1' : `about ${Math.round(share)}`} percent of a ${DAY_HOURS}-hour waking day.`;
}
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** The same amount of time in another everyday measure. Time only, nothing about results. */
export function compareText(minutes) {
  const hours = minutes / 60, near = Math.round(hours / 40), close = Math.abs(hours - near * 40) <= Math.max(4, hours * .04), weeks = close ? near : Math.floor(hours / 40);
  if (hours < 1.5) return '';
  if (hours < 76) return `about the same time as ${Math.round(hours)} one-hour appointments`;
  return `${close ? 'about as long as' : 'longer than'} ${WORDS[weeks] ?? count(weeks)} 40-hour workweeks`;
}
/** Says how the hours were reached, and only calls it a few minutes when that is so. */
export function endTitle(plan) {
  const list = placedList(plan), sizes = list.map(one => one.minutes), year = hoursText(yearMinutes(plan));
  if (!list.length) return 'The day is still open';
  if (Math.max(...sizes) <= 10) return `${year}, a\u00a0few minutes at a\u00a0time`;
  if (new Set(sizes).size === 1) return `${year}, ${minutesText(sizes[0])} at a time`;
  return `${year}, from ${WORDS[list.length]} moments in the day`;
}
export function endText(plan) {
  const year = yearMinutes(plan), compared = compareText(year);
  if (!year) return 'Nothing is placed yet. Add one short session to the day and what it comes to in a year shows here.';
  return `${yearSum(plan)} = ${hoursText(year)}.${compared ? ` That is ${compared}.` : ''}`;
}

/** The height of the year picture in hours. It stays the same until the plan no longer fits. */
export const SCALES = [125, 200, 300, 450, 650, 1000, 1700];
export const scaleFor = minutes => SCALES.find(hours => minutes / 60 <= hours) ?? SCALES.at(-1);
export const weeklyOf = plan => Object.fromEntries(MOMENTS.map(({id}) => [id, plan.placed[id] ? momentWeek(plan.placed[id]) : 0]));

/**
 * Where each moment's band sits in the last bar, from the top, as a share of the picture's height.
 * Moments are stacked in the order of the day, morning at the top, so the bars read like the day beside them.
 */
export function bandsAtEnd(plan, scale) {
  let below = 0;
  return [...MOMENTS].reverse().map(({id}) => {
    const own = plan.placed[id] ? momentYear(plan.placed[id], plan.missed) : 0, middle = 1 - (below + own / 2) / 60 / scale;
    below += own;
    return {id, on: own > 0, middle};
  }).reverse();
}

/** One or two round numbers of hours and the week each is reached: the only scale the picture needs. */
const ROUND = [1, 2, 3, 4, 5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 250, 300, 400, 500, 600, 700];
export function hourMarks(plan, scale) {
  const year = yearMinutes(plan) / 60, kept = keptByWeek(plan.missed), weekly = weekMinutes(plan) / 60;
  if (!year) return [];
  const half = ROUND.filter(hours => hours <= year * .55).at(-1);
  return [half, half * 2].filter(hours => hours && hours <= year && hours / scale > .07 && hours / scale < .9).map(hours => ({hours, share: hours / scale, week: kept.findIndex(weeks => weeks * weekly >= hours - 1e-9)}));
}
export const markText = hours => `${count(hours)} ${hours === 1 ? 'hour' : 'hours'}`;

/** Keeps labels in order and apart. `middles` are 0 to 1 from the top; so is `gap`. */
export function spread(middles, gap) {
  const at = [...middles], half = gap / 2, last = at.length - 1;
  for (let i = 0; i <= last; i++) at[i] = Math.max(at[i], i ? at[i - 1] + gap : half);
  if (last >= 0) at[last] = Math.min(at[last], 1 - half);
  for (let i = last - 1; i >= 0; i--) at[i] = Math.min(at[i], at[i + 1] - gap);
  return at;
}

/** The app page: a Thursday in week 30, with up to three sessions of each moment already done this week. */
export const APP_WEEK = 30;
export const weekSoFar = (one, ticked) => Math.min(one.days - 1, 3) * one.minutes + (ticked.has(one.id) ? one.minutes : 0);
export function appSums(plan, ticked) {
  const week = sum(placedList(plan).map(one => weekSoFar(one, ticked)));
  return {week, plannedWeek: weekMinutes(plan), year: weekMinutes(plan) * keptByWeek(plan.missed)[APP_WEEK - 1] + week};
}

/** The light of the day down the page, as color stops. The builder draws it and the browser reads it. */
export const LIGHT = [[0, 219, 233, 238], [.16, 233, 241, 238], [.38, 251, 250, 244], [.56, 253, 246, 227], [.74, 254, 234, 196], [.88, 251, 223, 176], [1, 243, 211, 164]];
export const lightCss = `linear-gradient(${LIGHT.map(([at, ...rgb]) => `rgb(${rgb.join(' ')}) ${at * 100}%`).join(',')})`;
export function lightAt(share) {
  const at = Math.max(0, Math.min(1, share)), next = Math.max(1, LIGHT.findIndex(stop => stop[0] >= at)), [a, ...from] = LIGHT[next - 1], [b, ...to] = LIGHT[next], part = (at - a) / (b - a);
  return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * part)).join(' ')})`;
}
