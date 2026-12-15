import { decodeScheduleChange, decodeScheduleTime } from '../../api/schedule';
import type { ScheduleChange, ScheduleTime } from '../../api/domain';
import type { Movement } from '../athlete/contract';
import { guides } from '../catalog';
import { civil, monday, shift } from '../dates';
import type { Direction, Draft, Entry, Preferences, Routine, Session, Setup, Weighing } from '../port';
import { asMove, initialPrefs, initialSetup, routineFor, weighted } from './routine';

export type Scenario = 'fresh' | 'week';
export type Journal = {
  firstVisit: boolean; setup: Setup; prefs: Preferences; pins: Record<string, string>;
  changes: ScheduleChange[]; history: Session[]; open: Session | null;
  adjusted: { date: string; plan: Routine } | null;
  /** Body-weight check-ins, oldest first. Journals saved before this field read as none. */
  weights?: Weighing[];
  /** Times of day for moved workouts, by move id. Journals saved before this field read as none. */
  times?: Record<string, ScheduleTime>;
};
export const journalKey = (variant: Direction, scenario: Scenario) => 'form.journeys.1.' + variant + '.' + scenario;

function examples(now: Date): Session[] {
  const base = monday(civil(now));
  const result: Session[] = [];
  for (let week = -9; week <= 0; week++) {
    const offsets = week === 0 ? [0] : week === -4 ? [2] : week % 3 ? [0, 2, 4] : [0, 4];
    for (const day of offsets) {
      const iso = shift(base, week * 7 + day);
      if (iso >= civil(now)) continue;
      const start = new Date(iso + 'T09:00:00').valueOf();
      const minutes = 15 + ((week + 9 + day) % 4) * 2;
      const plan = routineFor(initialSetup);
      const kg = Math.round((week < -6 ? 12 : week < -3 ? 15 : week < -1 ? 17 : 20) * 453.59237) / 1000;
      const sets = plan.moves.flatMap((move, i) => Array.from({ length: move.sets }, (_, k) => ({
        id: iso + '-' + i + '-' + k, key: move.key, number: k + 1,
        reps: 7 + ((i + k + day) % 3), kg,
      })));
      result.unshift({ id: iso, startedAt: new Date(start).toISOString(),
        completedAt: new Date(start + minutes * 60000).toISOString(), routine: plan, sets });
    }
  }
  return result;
}
/** A gentle, realistic drift for the sample week: one Monday check-in per week before today. */
function weighIns(now: Date): Weighing[] {
  const base = monday(civil(now));
  const kg = [84.8, 84.6, 84.7, 84.3, 84.1, 84.2, 83.9, 83.7, 83.8, 83.5];
  return kg.map((value, i) => ({ date: shift(base, (i - 9) * 7), kg: value })).filter(row => row.date < civil(now));
}
export function createJournal(scenario: Scenario, now = new Date()): Journal {
  return { firstVisit: scenario === 'fresh', setup: initialSetup, prefs: initialPrefs, pins: {},
    changes: [], history: scenario === 'week' ? examples(now) : [], open: null, adjusted: null,
    weights: scenario === 'week' ? weighIns(now) : [], times: {} };
}
/** Plausible adult body weights only; anything else is a damaged journal. */
export const weightRange = { min: 20, max: 400 };

/** Rehydrate instructions from the bundled catalog, without storing text for every occurrence. */
function packPlan(plan: Routine) {
  return { minutes: plan.minutes, moves: plan.moves.map(({ id, key, reps, kg, sets, restSeconds }) =>
    ({ id, key, reps, kg, sets, restSeconds })) };
}
const packSession = (session: Session) => ({ ...session, routine: packPlan(session.routine) });
function pack(data: Journal, scope: string) {
  return { ...data, version: 1, scope,
    open: data.open && packSession(data.open), history: data.history.map(packSession),
    adjusted: data.adjusted && { date: data.adjusted.date, plan: packPlan(data.adjusted.plan) } };
}
export function encode(data: Journal, scope: string) {
  return JSON.stringify(pack(data, scope));
}
function expectValue(ok: unknown): asserts ok {
  if (!ok) throw new Error('Cannot read this practice profile.');
}
const integer = (value: number, max: number) => Number.isSafeInteger(value) && value >= 1 && value <= max;
const kgValue = (kg: unknown) => typeof kg === 'number' && Number.isFinite(kg) && kg >= 0 && kg <= 500;
const isDate = (v: string) => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const validId = (v: string) => typeof v === 'string' && /^[0-9a-z-]{1,75}$/i.test(v);

function readPlan(plan: ReturnType<typeof packPlan>, setup: Setup): Routine {
  expectValue([5, 10, 20, 30].includes(plan.minutes) && Array.isArray(plan.moves) && integer(plan.moves.length, 14));
  const keys = new Set<string>();
  const moves = plan.moves.map(m => {
    expectValue(validId(m.key) && !keys.has(m.key) && Object.hasOwn(guides, m.id));
    keys.add(m.key);
    const id = m.id as Movement;
    expectValue(integer(m.sets, 10) && integer(m.reps ?? 0, 100) && integer(m.restSeconds, 600));
    expectValue(weighted(id) ? kgValue(m.kg) : m.kg === null);
    return { ...asMove(id, m.key, setup, m.sets, m.restSeconds), reps: m.reps, kg: m.kg };
  });
  return { id: 'sample-plan', name: plan.minutes === 5 ? 'Quick block' : 'Full body', minutes: plan.minutes, moves };
}

export function validEntry(plan: Routine, value: Draft) {
  const move = plan.moves.find(item => item.key === value.key);
  return !!move && integer(value.number, move.sets) && integer(value.reps ?? 0, 100)
    && (move.kind === 'weighted' ? kgValue(value.kg) : value.kg === null || value.kg === 0);
}

function readSession(s: ReturnType<typeof packSession>, setup: Setup, complete: boolean): Session {
  const routine = readPlan(s.routine, setup);
  expectValue(validId(s.id) && isDate(s.startedAt) && (complete ? !!s.completedAt && isDate(s.completedAt) : s.completedAt === null));
  expectValue(Array.isArray(s.sets) && (!complete || s.sets.length > 0));
  const ids = new Set<string>();
  const slots = new Set<string>();
  const sets = s.sets.map((row): Entry => {
    const slot = row.key + '/' + row.number;
    expectValue(validId(row.id) && !ids.has(row.id) && validEntry(routine, row) && !slots.has(slot));
    ids.add(row.id); slots.add(slot);
    return { id: row.id, key: row.key, number: row.number, reps: row.reps, kg: row.kg };
  });
  return { id: s.id, routine, startedAt: s.startedAt, completedAt: s.completedAt, sets };
}

/** Invalid or mismatched storage must never silently replace an earlier session. */
export function decode(raw: string, scope: string): Journal {
  const source: ReturnType<typeof pack> = JSON.parse(raw);
  const { setup, prefs, pins, changes, firstVisit } = source;
  expectValue(source.version === 1 && source.scope === scope && typeof firstVisit === 'boolean');
  expectValue(Array.isArray(setup.days) && integer(setup.days.length, 7) && setup.days.every(n => integer(n, 7))
    && new Set(setup.days).size === setup.days.length);
  expectValue(['strength', 'movement', 'muscle', 'consistency'].includes(setup.aim)
    && ['new', 'returning', 'regular', 'unsure'].includes(setup.experience) && ['dumbbells', 'bodyweight'].includes(setup.gear)
    && [5, 10, 20, 30].includes(setup.minutes) && integer(setup.practiceReps, 100) && kgValue(setup.practiceKg));
  expectValue(['lb', 'kg'].includes(setup.unit) && setup.unit === prefs.unit && integer(prefs.restSeconds, 600)
    && [prefs.advanced, prefs.speak, prefs.largeText, prefs.reducedMotion].every(x => typeof x === 'boolean')
    && typeof prefs.rate === 'number' && prefs.rate >= 0.4 && prefs.rate <= 2);
  expectValue(Object.entries(pins).every(([id, cue]) => Object.hasOwn(guides, id) && guides[id as Movement].cues.includes(cue)));
  expectValue(Array.isArray(changes) && Array.isArray(source.history));
  const history = source.history.map(s => readSession(s, setup, true));
  const open = source.open && readSession(source.open, setup, false);
  const ids = new Set(history.map(row => row.id));
  expectValue(ids.size === history.length && !(open && ids.has(open.id)));
  const adjusted = source.adjusted && { date: source.adjusted.date, plan: readPlan(source.adjusted.plan, setup) };
  if (adjusted) expectValue(isDate(adjusted.date));
  const weights: Weighing[] = source.weights ?? [];
  expectValue(Array.isArray(weights) && weights.every((row, i) => /^\d{4}-\d{2}-\d{2}$/.test(row.date) && isDate(row.date)
    && typeof row.kg === 'number' && row.kg >= weightRange.min && row.kg <= weightRange.max && (!i || weights[i - 1].date < row.date)));
  const moves = changes.map(decodeScheduleChange);
  // A stored time belongs to exactly one move; anything else is a damaged journal.
  const times: Record<string, unknown> = source.times ?? {};
  expectValue(!!times && typeof times === 'object' && !Array.isArray(times)
    && Object.keys(times).every(id => moves.some(change => change.id === id && change.kind === 'move')));
  return { setup, prefs, pins, adjusted, history, open, changes: moves, firstVisit,
    weights: weights.map(({ date, kg }) => ({ date, kg })),
    times: Object.fromEntries(Object.entries(times).map(([id, time]) => [id, decodeScheduleTime(time)])) };
}
