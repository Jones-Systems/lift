// What first launch hands to the app: the same plan the last screens showed, in the app's own words.
import { addDays, dayIds, TODAY, weekday } from '../../core/dates';
import type { DayId, FirstResult, PlannedMove } from '../../core/types';
import { clock, PLACES, type Answers, type Effort } from './model';
import { asked, restFor, sessionFor, spotsOf, weekFor, type PlanMove } from './plan';
import { remindDays, remindTime } from './times';

/** One planned movement as the app keeps it. Weights stay open until the first workout. */
export const planned = (m: PlanMove): PlannedMove => ({ key: m.id, id: m.id, find: m.loaded || undefined, sets: Array.from({ length: m.sets }, () => (m.unit === 'seconds' ? { secs: m.amount, load: null } : { reps: m.amount, load: null })) });
export const insteadWords = (m: PlanMove): string => (m.instead ? (m.instead.id === m.id ? `Done this way because ${m.instead.because}.` : `Instead of a ${m.instead.name.toLowerCase()}: ${m.instead.because}.`) : '');
/** The next date that falls on one of these days, from today on. */
export const nextDate = (days: readonly DayId[]): string | null => Array.from({ length: 7 }, (_, i) => addDays(TODAY, i)).find((d) => days.includes(dayIds[weekday(d)])) ?? null;
const ahead = (day: DayId) => (dayIds.indexOf(day) - weekday(TODAY) + 7) % 7;

export function resultFor(a: Answers): FirstResult {
  const place = a.places[0] ?? 'home';
  const moves = (effort: Effort, at = place): FirstResult['moves'] => sessionFor(a, effort, at).moves.map((m) => ({ id: m.id, sets: m.sets, amount: m.amount, unit: m.unit, why: [m.how ? `${m.how}.` : '', m.why, insteadWords(m), m.or ? `Or use ${m.or}.` : ''].filter(Boolean).join(' ') }));
  const elsewhere = (effort: Effort): FirstResult['places'] => a.places.filter((x) => x !== place).map((x) => ({ name: PLACES.find((y) => y.id === x)!.title, moves: moves(effort, x) }));
  const week = weekFor(a), full = moves('harder');
  return {
    name: a.name.trim(), planName: 'Full body', minutes: a.minutes, days: week.map((d) => d.day), units: a.unit, moves: full,
    // One for each day, from the next one on, so a day keeps its own effort, length and time, wherever it is done.
    turns: [...week].sort((x, y) => ahead(x.day) - ahead(y.day)).map((d) => ({ planName: d.effort === 'harder' ? 'Full body' : 'Lighter full body', minutes: d.minutes, time: clock(d.time), moves: d.effort === 'harder' ? full : moves('lighter'), places: elsewhere(d.effort) })),
    place: PLACES.find((y) => y.id === place)!.title, places: elsewhere('harder'), rest: restFor(a),
    // With everything left out until it has been checked, there is nothing to start yet.
    onHold: !full.length, ...asked(a),
    areas: {
      // Elbows and wrists are told apart here, and a place a doctor named waits even when the others don’t.
      body: { sore: spotsOf(a), other: false, avoid: a.doctor === 'yes' ? a.doctorNote.trim() : '' },
      snacks: a.remind === 'on' ? { workout: true, workoutAt: remindTime(a), most: Math.max(1, remindDays(a).length), quiet: week.map((d) => d.day).filter((d) => !remindDays(a).includes(d)) } : { workout: false, blocked: a.remind === 'refused' },
      setup: { goals: a.goals, goalNote: a.goalNote, start: a.start, age: a.age, heightIn: a.heightIn, weightLb: a.weightLb, places: a.places, kit: a.kit, kitNote: a.kitNote, care: a.care, doctorNote: a.doctorNote, remindDays: a.remind === 'on' ? remindDays(a) : [] },
    },
  };
}
