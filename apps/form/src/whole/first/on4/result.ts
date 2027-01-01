// What first launch hands to the app: the same plan the last screens showed, in the app's own words.
import { addDays, dayIds, TODAY, weekday } from '../../core/dates';
import { spotAt, type Place as Spot } from '../../core/care';
import type { DayId, FirstResult, PlannedMove } from '../../core/types';
import { clock, isHeld, type Answers, type Area, type Effort, type Level } from './model';
import { limitsOf, sessionFor, weekFor, type PlanMove } from './plan';
import { remindDays, remindTime } from './times';

/** One planned movement as the app keeps it. Weights stay open until the first workout. */
export const planned = (m: PlanMove): PlannedMove => ({ key: m.id, id: m.id, find: m.loaded || undefined, sets: Array.from({ length: m.sets }, () => (m.unit === 'seconds' ? { secs: m.amount, load: null } : { reps: m.amount, load: null })) });
export const insteadWords = (m: PlanMove): string => (m.instead ? (m.instead.id === m.id ? `Done this way because ${m.instead.because}.` : `Instead of a ${m.instead.name.toLowerCase()}: ${m.instead.because}.`) : '');
/** The next date that falls on one of these days, from today on. */
export const nextDate = (days: readonly DayId[]): string | null => Array.from({ length: 7 }, (_, i) => addDays(TODAY, i)).find((d) => days.includes(dayIds[weekday(d)])) ?? null;
/** The app's names for the places it can leave alone. */
const SORE: Record<Area, Spot> = { knees: 'knee', hips: 'hip', back: 'lower-back', shoulders: 'shoulders', elbows: 'elbow', wrists: 'wrist', neck: 'neck', ankles: 'ankle' };
/** Places to be careful with. Anything new, worse, unchecked, or that a doctor named waits. */
const spots = (a: Answers) => [...new Set([...a.care, ...a.doctorAreas])].map((x) => spotAt(SORE[x], isHeld(a) && a.care.includes(x) || a.doctorAreas.includes(x) ? 'wait' : 'careful'));

export function resultFor(a: Answers): FirstResult {
  const place = a.places[0] ?? 'home';
  const moves = (effort: Effort): FirstResult['moves'] => sessionFor(a, effort, place).moves.map((m) => ({ id: m.id, sets: m.sets, amount: m.amount, unit: m.unit, why: [m.how ? `${m.how}.` : '', m.why, insteadWords(m), m.or ? `Or use ${m.or}.` : ''].filter(Boolean).join(' ') }));
  const week = weekFor(a), full = moves('harder'), said = Object.entries(limitsOf(a)), at = (level: Level) => said.filter(([, x]) => x === level).map(([id]) => id);
  return {
    name: a.name.trim(), planName: 'Full body', minutes: a.minutes, days: week.map((d) => d.day), units: a.unit, moves: full,
    week: Object.fromEntries(week.map((d) => [d.day, { name: d.effort === 'harder' ? 'Full body' : 'Lighter full body', minutes: d.minutes, time: clock(d.time), moves: d.effort === 'harder' ? full : moves('lighter') }])),
    // With everything left out until it has been checked, there is nothing to start yet.
    onHold: !full.length, limits: at('cant'), helped: at('help'), rather: at('rather'),
    areas: {
      body: { sore: spots(a), other: false, avoid: a.doctor === 'yes' ? a.doctorNote.trim() : '' },
      snacks: a.remind === 'on' ? { workout: true, workoutAt: remindTime(a), most: Math.max(1, remindDays(a).length), quiet: week.map((d) => d.day).filter((d) => !remindDays(a).includes(d)) } : { workout: false, blocked: a.remind === 'refused' },
      first: { goals: a.goals, goalNote: a.goalNote, start: a.start, age: a.age, heightIn: a.heightIn, weightLb: a.weightLb, places: a.places, kit: a.kit, kitNote: a.kitNote, care: a.care, doctorNote: a.doctorNote, remindDays: a.remind === 'on' ? remindDays(a) : [] },
    },
  };
}
