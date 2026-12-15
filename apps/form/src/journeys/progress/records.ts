import { shownLoad } from '../weight';
import { civil, dayText, elapsed, shift } from '../dates';
import type { Entry, JourneyPort, Move, Session, Unit } from '../port';

export const periods = ['4 weeks', '12 weeks', 'All time'] as const;
export type Period = (typeof periods)[number];

export const count = (n: number, singular: string) => `${n} ${singular}${n === 1 ? '' : 's'}`;
export const numberText = (n: number) => n > 0 && n < 0.01 ? '<0.01' :
  n.toLocaleString('en-US', { maximumFractionDigits: 2 });
export const dateText = (day: string) => dayText(day, { month: 'short', day: 'numeric', year: 'numeric' });
/** Totals of a hundred or more read as whole units; smaller amounts keep their precision. */
export const weightText = (n: number) => n >= 100 ? Math.round(n).toLocaleString('en-US') : numberText(n);
export function sessionDate(row: Workout, zone?: string) {
  const stamp = row.session.completedAt ?? row.session.startedAt;
  const time = new Date(stamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone });
  return `${dateText(row.day)} · ${time}`;
}

export function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor(seconds / 60) % 60;
  return [hours && `${hours} hr`, mins && `${mins} min`, seconds % 60 && `${seconds % 60} sec`]
    .filter(Boolean).join(' ') || '0 sec';
}

/** Rolling ranges end today: four weeks is today and the 27 days before it. */
export function startOf(period: Period, today: string) {
  switch (period) {
    case '4 weeks': return shift(today, -27);
    case '12 weeks': return shift(today, -83);
    case 'All time': return '';
  }
}

type Metric = { key: string; label: string; unit: Unit | 'reps'; value: number };
type Result = {
  set: Entry; text: string;
  volume?: { basis: string; amount: number };
  metric?: Metric;
  /** The load alone, at any rep count, for a heaviest-set trend on the same basis. */
  heaviest?: Metric;
};
const basisLabel = { total: 'total', perImplement: 'per implement', perSide: 'per side', assistance: 'assistance' };
const unweighted = { bodyweight: 'Bodyweight', unloaded: 'Unloaded', timedActivity: 'Timed activity' };

function result(set: Entry, move: Move | undefined, unit: Unit): Result {
  const { reps, reported, kg } = set;
  const repetitions = reps !== null && reps > 0 ? count(reps, 'rep') : null;
  const performance = repetitions ?? (move?.kind === 'source-practice' ? 'Practice' : 'Reps unavailable');
  const repsOnly = (basis: string): Result => ({
    set, text: `${performance} · ${basis}`,
    metric: repetitions && reps !== null && move ? {
      key: JSON.stringify([move.kind, basis]), label: `Most reps in a set · ${basis}`, value: reps, unit: 'reps',
    } : undefined,
  });

  // Source loads keep their reported basis and unit. They never fill a missing volume.
  if (reported?.state === 'knownValue') {
    const basis = basisLabel[reported.basis];
    return { set, text: `${performance} · ${reported.value} ${reported.unit} ${basis}`,
      metric: move && repetitions && reported.basis !== 'assistance' ? {
        key: JSON.stringify([move.kind, reported.basis, reported.unit, reps]),
        label: `Heaviest load for ${repetitions} · ${basis} (${reported.unit})`, value: reported.value, unit: reported.unit,
      } : undefined };
  }
  if (reported?.state === 'notApplicable') {
    return reported.reason === 'timedActivity' ? { set, text: `${performance} · Timed activity` }
      : repsOnly(unweighted[reported.reason]);
  }
  if (reported || move?.kind === 'source-reps' || move?.kind === 'source-practice') {
    return { set, text: `${performance} · Load unknown` };
  }
  if (move?.kind === 'unloaded' && (kg === null || kg === 0)) return repsOnly(move.loadLabel || 'Unloaded');
  if (kg === null || !Number.isFinite(kg) || kg < 0) return { set, text: `${performance} · Load unknown` };

  const value = shownLoad(kg, unit);
  const basis = move?.loadLabel.trim();
  const text = `${performance} · ${numberText(value)} ${unit}${basis ? ' · ' + basis : ''}`;
  if (move?.kind !== 'weighted' || !basis || /^(load|weight)$|unspecified|assistan/i.test(basis) ||
    kg === 0 || !repetitions || reps === null) return { set, text };

  return { set, text, volume: { basis, amount: value * reps },
    metric: { key: JSON.stringify([move.kind, basis, reps]), label: `Heaviest load for ${repetitions} · ${basis}`,
      unit, value },
    heaviest: { key: JSON.stringify([move.kind, basis, 'heaviest']), label: `Heaviest set · ${basis}`, unit, value } };
}

export type Workout = {
  session: Session; day: string; seconds: number | null;
  groups: { move?: Move; key: string; results: Result[] }[];
  volumes: Map<string, number>; counted: number;
  /** Total lifted: recorded load × reps across every load basis, each recorded load counted once. */
  lifted: number;
};

export function workout(session: Session, unit: Unit, zone?: string): Workout {
  const groups = new Map<string, Workout['groups'][number]>();
  for (const move of session.routine.moves) groups.set(move.key, { move, key: move.key, results: [] });
  const volumes = new Map<string, number>();
  let counted = 0;
  for (const set of session.sets) {
    const group: Workout['groups'][number] = groups.get(set.key) ?? { key: set.key, results: [] };
    const record = result(set, group.move, unit);
    group.results.push(record);
    groups.set(set.key, group);
    if (record.volume) {
      const { basis, amount } = record.volume;
      volumes.set(basis, (volumes.get(basis) ?? 0) + amount);
      counted++;
    }
  }
  const logged = [...groups.values()].filter(group => group.results.length);
  for (const group of logged) group.results.sort((a, b) => a.set.number - b.set.number);
  const date = session.completedAt ?? session.startedAt;
  const seconds = session.completedAt && Date.parse(date) >= Date.parse(session.startedAt) ? elapsed(session) : null;
  const lifted = [...volumes.values()].reduce((sum, amount) => sum + amount, 0);
  return { session, day: civil(date, zone), seconds, groups: logged, volumes, counted, lifted };
}

export function completed(data: Pick<JourneyPort, 'history' | 'receipt'>, unit: Unit, zone?: string) {
  const sessions = new Map<string, Session>();
  for (const session of [...data.history, data.receipt]) {
    if (session?.completedAt && session.sets.length && Number.isFinite(Date.parse(session.completedAt)) &&
      !sessions.has(session.id)) sessions.set(session.id, session);
  }
  return Array.from(sessions.values(), session => workout(session, unit, zone))
    .sort((a, b) => Date.parse(a.session.completedAt!) - Date.parse(b.session.completedAt!));
}

export type Point = { row: Workout; value: number };
export type MovementHistory = {
  move: Move; history: { row: Workout; sets: Result[] }[];
  series: Map<string, { metric: Metric; points: Point[] }>;
};
export function summarize(rows: Workout[]) {
  const volumes = new Map<string, { total: number; points: Point[] }>();
  const movements = new Map<string, MovementHistory>();
  const liftedPoints: Point[] = [];
  let sets = 0, counted = 0, lifted = 0, seconds: number | null = 0;
  for (const row of rows) {
    sets += row.session.sets.length;
    counted += row.counted;
    if (row.lifted > 0) { lifted += row.lifted; liftedPoints.push({ row, value: row.lifted }); }
    seconds = row.seconds === null || seconds === null ? null : seconds + row.seconds;
    for (const [basis, value] of row.volumes) {
      const group = volumes.get(basis) ?? { total: 0, points: [] as Point[] };
      group.total += value;
      group.points.push({ row, value });
      volumes.set(basis, group);
    }
    for (const { move, results } of row.groups) {
      if (!move) continue;
      const movement: MovementHistory = movements.get(move.id) ?? { move, history: [], series: new Map() };
      movements.set(move.id, movement);
      const latest = movement.history[movement.history.length - 1];
      if (latest?.row === row) latest.sets.push(...results);
      else movement.history.push({ row, sets: [...results] });
      for (const result of results) for (const metric of [result.heaviest, result.metric]) {
        if (!metric) continue;
        const series = movement.series.get(metric.key) ?? { metric, points: [] as Point[] };
        movement.series.set(metric.key, series);
        const previous = series.points[series.points.length - 1];
        if (previous?.row === row) previous.value = Math.max(previous.value, metric.value);
        else series.points.push({ row, value: metric.value });
      }
    }
  }
  return { volumes, movements, sets, counted, seconds, lifted, liftedPoints };
}

/** Total lifted this calendar month, this calendar year and across every loaded workout. */
export function ledger(rows: Workout[], today: string) {
  const month = today.slice(0, 7), year = today.slice(0, 4);
  const sum = (keep: (row: Workout) => boolean) => rows.reduce((total, row) => total + (keep(row) ? row.lifted : 0), 0);
  return { month: sum(row => row.day.slice(0, 7) === month), year: sum(row => row.day.slice(0, 4) === year), all: sum(() => true) };
}

/** What a finished workout earned, from saved sets only: total lifted, best sets, pace and the week. */
export function recap(data: Pick<JourneyPort, 'history' | 'receipt' | 'prefs' | 'schedule'>, session: Session) {
  const { unit } = data.prefs;
  const zone = data.schedule?.value?.zone;
  const rows = completed(data, unit, zone);
  const row = workout(session, unit, zone);
  const marks = highlights(session, rows, unit, zone);
  const earlier = rows.filter(item => item.session.id !== session.id &&
    Date.parse(item.session.completedAt!) < Date.parse(session.completedAt ?? session.startedAt));
  const pace = (item: Workout) => item.seconds !== null && item.session.sets.length ? item.seconds / item.session.sets.length : null;
  const last = earlier.filter(item => item.session.routine.name === session.routine.name).pop();
  return {
    row, unit, marks, first: !earlier.length,
    records: marks.filter(mark => mark.best === 'record'),
    top: [...marks].sort((a, b) => b.value - a.value)[0] as Highlight | undefined,
    pace: pace(row), lastPace: last ? pace(last) : null,
  };
}
/** One set, kept on one line: "50 lb × 8" never breaks between its numbers and units. */
export const setText = (mark: Highlight) => `${weightText(mark.value)}\u00a0${mark.unit}\u00a0×\u00a0${mark.reps}`;

export type Highlight = { name: string; basis: string; value: number; reps: number; unit: Unit; best: 'record' | 'first' | 'steady' };
/**
 * The heaviest set for each loaded movement in one finished workout, compared with every
 * earlier loaded workout on the same basis. Only saved sets count; nothing is projected.
 */
export function highlights(session: Session, rows: Workout[], unit: Unit, zone?: string): Highlight[] {
  const current = workout(session, unit, zone);
  const earlier = rows.filter(row => row.session.id !== session.id &&
    Date.parse(row.session.completedAt ?? row.session.startedAt) < Date.parse(session.completedAt ?? session.startedAt));
  const top = (groups: Workout['groups'], id: string, basis: string) => groups
    .filter(group => group.move?.id === id).flatMap(group => group.results)
    .filter(result => result.volume?.basis === basis && result.heaviest)
    .reduce<Result | undefined>((best, result) => !best || result.heaviest!.value > best.heaviest!.value ? result : best, undefined);
  const found: Highlight[] = [];
  for (const group of current.groups) {
    const move = group.move;
    const basis = group.results.find(result => result.volume)?.volume?.basis;
    if (!move || !basis || found.some(item => item.name === move.name && item.basis === basis)) continue;
    const mine = top(current.groups, move.id, basis);
    if (!mine) continue;
    const before = earlier.map(row => top(row.groups, move.id, basis)?.heaviest?.value).filter((v): v is number => v !== undefined);
    const value = mine.heaviest!.value;
    found.push({ name: move.name, basis, value, reps: mine.set.reps ?? 0, unit,
      best: !before.length ? 'first' : value > Math.max(...before) ? 'record' : 'steady' });
  }
  return found;
}
