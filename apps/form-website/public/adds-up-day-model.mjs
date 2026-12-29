/**
 * The day, its moments and the sums for several moments together. Every total is
 * built from the shared model, one moment at a time, so the parts and the whole agree.
 * The page builder and the browser both use this file.
 */
import {WEEKS, total, hoursText, weeksText, count} from './adds-up-model.mjs';

/** A waking day from 6:30 in the morning to 10:30 at night. `at` is hours after getting up. */
export const DAY_HOURS = 16;
export const MOMENTS = [
  {id: 'kettle', at: 0.5, clock: '7:00', time: '7:00 AM', name: 'While the kettle boils', brief: 'Kettle', suits: 5},
  {id: 'breakfast', at: 2, clock: '8:30', time: '8:30 AM', name: 'After breakfast', brief: 'Breakfast', suits: 10},
  {id: 'out', at: 4, clock: '10:30', time: '10:30 AM', name: 'Before going out', brief: 'Going out', suits: 10},
  {id: 'lunch', at: 6.5, clock: '1:00', time: '1:00 PM', name: 'After lunch', brief: 'Lunch', suits: 10},
  {id: 'laundry', at: 8.5, clock: '3:00', time: '3:00 PM', name: 'While the laundry runs', brief: 'Laundry', suits: 20},
  {id: 'dinner', at: 10.5, clock: '5:00', time: '5:00 PM', name: 'While dinner is in the oven', brief: 'Dinner', suits: 15},
  {id: 'news', at: 12, clock: '6:30', time: '6:30 PM', name: 'Before the news', brief: 'News', suits: 10},
  {id: 'bed', at: 15, clock: '9:30', time: '9:30 PM', name: 'Before bed', brief: 'Bed', suits: 5},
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
/** Hours by the end of a given week, missed weeks left out. */
export const minutesBy = (plan, week) => weekMinutes(plan) * keptByWeek(plan.missed)[week];
export const dayMinutes = plan => sum(placedList(plan).map(one => one.minutes));

export const momentSum = (one, missed) => `${one.minutes} minutes × ${one.days} ${one.days === 1 ? 'day' : 'days'} × ${WEEKS - missed} weeks = ${hoursText(momentYear(one, missed))}`;
export const yearSum = plan => `${count(weekMinutes(plan))} minutes a week × ${WEEKS - plan.missed} weeks`;
export const missedText = missed => missed === 0 ? 'none' : weeksText(missed);

/** "20 minutes is about 2 percent of a 16-hour waking day." */
export function shareText(plan) {
  const minutes = dayMinutes(plan), share = minutes / (DAY_HOURS * 60) * 100;
  if (!minutes) return `A waking day of ${DAY_HOURS} hours, with nothing added yet.`;
  return `${hoursText(minutes)} is ${share < 0.95 ? 'less than 1' : `about ${Math.round(share)}`} percent of a ${DAY_HOURS}-hour waking day.`;
}
const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** The same amount of time in another everyday measure. Time only, nothing about results. */
export function compareText(minutes) {
  const hours = minutes / 60, halves = Math.round(hours / 20) / 2, whole = Math.floor(halves);
  if (hours < 1.5) return '';
  if (hours < 38) return `about the same time as ${Math.round(hours)} one-hour appointments`;
  const number = whole > 10 ? count(Math.round(hours / 40)) : `${WORDS[whole]}${halves > whole ? ' and a half' : ''}`;
  return `about as long as ${number} 40-hour working ${halves === 1 ? 'week' : 'weeks'}`;
}

/** The height of the year picture in hours. It stays the same until the plan no longer fits. */
export const SCALES = [160, 320, 640, 1200, 1600];
export const scaleFor = minutes => SCALES.find(hours => minutes / 60 <= hours) ?? SCALES.at(-1);

const VIEW = {week: 20, high: 1000};
export const VIEW_BOX = `0 0 ${WEEKS * VIEW.week} ${VIEW.high}`;
const place = value => Math.round(value * 10) / 10;
/**
 * The rising shape. `weekly` holds each moment's minutes a week, `kept` the weeks kept so far.
 * Moments are stacked in the order of the day, morning at the top, so the picture reads like the day beside it.
 */
export function shape(weekly, kept, scale) {
  const y = minutes => VIEW.high - minutes / 60 / scale * VIEW.high;
  let below = 0;
  const layers = [...MOMENTS].reverse().map(({id}) => {
    const low = below, high = below += weekly[id] ?? 0;
    const top = kept.map((weeks, week) => `${week * VIEW.week} ${place(y(high * weeks))}`);
    const base = kept.map((weeks, week) => `${week * VIEW.week} ${place(y(low * weeks))}`).reverse();
    const last = kept.at(-1);
    return {id, on: high > low, area: high > low ? `M${top.join('L')}L${base.join('L')}Z` : '', edge: high > low ? `M${top.join('L')}` : '',
      middle: y((low + high) / 2 * last) / VIEW.high, top: y(high * last) / VIEW.high};
  }).reverse();
  return {layers, outline: `M${kept.map((weeks, week) => `${week * VIEW.week} ${place(y(below * weeks))}`).join('L')}`};
}
export const weeklyOf = plan => Object.fromEntries(MOMENTS.map(({id}) => [id, plan.placed[id] ? momentWeek(plan.placed[id]) : 0]));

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
export const doneEarlier = one => Math.min(one.days - 1, 3) * one.minutes;
export const weekSoFar = (one, ticked) => doneEarlier(one) + (ticked.has(one.id) ? one.minutes : 0);
export function appSums(plan, ticked) {
  const list = placedList(plan), before = keptByWeek(plan.missed)[APP_WEEK - 1];
  const week = sum(list.map(one => weekSoFar(one, ticked)));
  return {week, plannedWeek: weekMinutes(plan), before: weekMinutes(plan) * before, year: weekMinutes(plan) * before + week};
}
/** The app's year so far: the finished weeks, then this week's sessions on top. */
export function appShape(weekly, kept, scale, today) {
  const far = shape(weekly, kept.slice(0, APP_WEEK), scale).layers, tip = shape(today, [0, 1], scale).layers, end = APP_WEEK * VIEW.week;
  return far.map((layer, index) => {
    if (!layer.on) return {id: layer.id, area: '', edge: ''};
    const edge = `${layer.edge}L${end} ${place((layer.top + tip[index].top - 1) * VIEW.high)}`;
    return {id: layer.id, edge, area: `${edge}L${end} ${VIEW.high}L0 ${VIEW.high}Z`};
  });
}
export const todayOf = (plan, ticked) => Object.fromEntries(MOMENTS.map(({id}) => [id, plan.placed[id] ? weekSoFar({id, ...plan.placed[id]}, ticked) : 0]));
