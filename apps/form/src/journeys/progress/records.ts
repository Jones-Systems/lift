import { shownLoad } from '../weight';
import { civil, dayText, elapsed, monday } from '../dates';
import type { Entry, JourneyPort, Move, Session, Unit } from '../port';

export const periods = ['Week', 'Month', 'Year', 'All'] as const;
export type Period = (typeof periods)[number];

export const count = (n: number, singular: string) => `${n} ${singular}${n === 1 ? '' : 's'}`;
export const numberText = (n: number) => n > 0 && n < 0.01 ? '<0.01' :
  n.toLocaleString('en-US', { maximumFractionDigits: 2 });
export const dateText = (day: string) => dayText(day, { month: 'short', day: 'numeric', year: 'numeric' });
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

export function startOf(period: Period, today: string) {
  switch (period) {
    case 'Week': return monday(today);
    case 'Month': return today.slice(0, 7) + '-01';
    case 'Year': return today.slice(0, 4) + '-01-01';
    case 'All': return '';
  }
}

type Metric = { key: string; label: string; unit: Unit | 'reps'; value: number };
type Result = {
  set: Entry; text: string;
  volume?: { basis: string; amount: number };
  metric?: Metric;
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
      unit, value } };
}

export type Workout = {
  session: Session; day: string; seconds: number | null;
  groups: { move?: Move; key: string; results: Result[] }[];
  volumes: Map<string, number>; counted: number;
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
  return { session, day: civil(date, zone), seconds, groups: logged, volumes, counted };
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
  let sets = 0, counted = 0, seconds: number | null = 0;
  for (const row of rows) {
    sets += row.session.sets.length;
    counted += row.counted;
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
      for (const { metric } of results) {
        if (!metric) continue;
        const series = movement.series.get(metric.key) ?? { metric, points: [] as Point[] };
        movement.series.set(metric.key, series);
        const previous = series.points[series.points.length - 1];
        if (previous?.row === row) previous.value = Math.max(previous.value, metric.value);
        else series.points.push({ row, value: metric.value });
      }
    }
  }
  return { volumes, movements, sets, counted, seconds };
}
