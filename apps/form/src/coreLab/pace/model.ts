import { displayLoad, KG_PER_LB, kgFromDisplay, loadLabel } from '../../features/training/model';
import type { Entry, Move, Plan, Profile, Session } from '../contract';
import { liftedKg, makePlan, sampleHistory } from '../demoStore';

/** What one set asks for. Sets of the same exercise can differ. */
export type Target = { reps: number; kg: number };
export type PaceMove = Move & { targets: Target[]; area: Area; /** Its colour, kept through every edit. */ tone: number };
export type PacePlan = Omit<Plan, 'moves'> & { moves: PaceMove[]; /** Minutes for each second of `workSeconds`, set by the length the person asked for. */ rate?: number };
/** A saved workout, or a short exercise snack taken on its own. */
export type PaceSession = Session & { savedAt: number; snack?: boolean };
export type Area = 'legs' | 'push' | 'pull' | 'middle';
type Unit = Profile['unit'];

type Drill = { name: string; movement: Move['movement']; area: Area; cues: readonly string[]; lb?: number; kg?: number };

/** Sample exercises for the walkthrough. The signed-in app uses its own catalog. */
export const library: Record<string, Drill> = {
  squat: { name: 'Squat', movement: 'squat', area: 'legs', cues: ['Let your hips move back as you bend.', 'Keep your whole foot on the floor.', 'Stand tall and breathe out at the top.'] },
  goblet: { name: 'Goblet squat', movement: 'squat', area: 'legs', lb: 15, kg: 7, cues: ['Keep the weight close to your chest.', 'Let your elbows travel inside your knees.', 'Keep your chest tall as you lower.'] },
  calf: { name: 'Calf raise', movement: 'calf', area: 'legs', cues: ['Hold a steady support as your heels rise.', 'Rise for two counts, lower for three.', 'Keep your ankles in line with your toes.'] },
  split: { name: 'Split squat', movement: 'split', area: 'legs', cues: ['Lower straight down between your feet.', 'Keep a hand near a wall if you like.', 'Press through your front heel.'] },
  push: { name: 'Wall push-up', movement: 'wallpush', area: 'push', cues: ['Let your elbows soften as you approach the wall.', 'Keep your body in one long line.', 'Press the wall away to finish.'] },
  press: { name: 'Floor press', movement: 'press', area: 'push', lb: 10, kg: 5, cues: ['Pause as the backs of your arms touch down.', 'Keep your wrists stacked over your elbows.', 'Breathe out as you press up.'] },
  floor: { name: 'Push-up', movement: 'push', area: 'push', cues: ['Move your shoulders and hips together.', 'Keep your elbows close to your ribs.', 'Press the floor away to finish.'] },
  overhead: { name: 'Overhead press', movement: 'overhead', area: 'push', lb: 10, kg: 5, cues: ['Press up beside your ears, not in front.', 'Keep your ribs down as you reach.', 'Lower slowly to your shoulders.'] },
  row: { name: 'Supported row', movement: 'row', area: 'pull', lb: 15, kg: 7, cues: ['Draw your elbow toward your hip.', 'Keep your shoulders level.', 'Lower the weight slower than you lift it.'] },
  curl: { name: 'Dumbbell curl', movement: 'curl', area: 'pull', lb: 10, kg: 5, cues: ['Keep your elbows by your sides.', 'Lower the weights slower than you lift them.', 'Keep your wrists straight.'] },
  hinge: { name: 'Dumbbell hinge', movement: 'hinge', area: 'pull', lb: 15, kg: 7, cues: ['Let the weights follow your legs.', 'Keep a soft bend in your knees.', 'Send your hips back before you bend.'] },
  bridge: { name: 'Glute bridge', movement: 'bridge', area: 'middle', cues: ['Lift your hips and lower slowly.', 'Press through your heels.', 'Keep your ribs down as your hips rise.'] },
  core: { name: 'Dead bug', movement: 'deadbug', area: 'middle', cues: ['Move your opposite arm and leg slowly.', 'Keep your lower back heavy on the floor.', 'Breathe out as you reach.'] },
  plank: { name: 'Forearm plank', movement: 'plank', area: 'middle', cues: ['Make one long line from head to heels.', 'Keep breathing, slow and easy.', 'Lower your knees whenever you like.'] },
};
export const areaNames: Record<Area, string> = { legs: 'Legs', push: 'Arms', pull: 'Back', middle: 'Core' };
/** Each exercise has one colour on every screen. */
const tones: Readonly<Record<string, number>> = { squat: 0, goblet: 0, calf: 3, split: 4, push: 3, press: 4, floor: 3, overhead: 4, row: 1, curl: 1, hinge: 2, bridge: 2, core: 4, plank: 3 };
export const toneOf = (move: { id: string; tone?: number }) => move.tone ?? tones[move.id] ?? 0;

/* ---------- words ---------- */

export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** "15 lb", or "bodyweight" when nothing is added. */
export const weightWord = (kg: number, unit: Unit) => kg > 0 ? loadLabel(kg, unit) : 'bodyweight';
export const setWords = (set: Target, unit: Unit) => `${plural(set.reps, 'rep')}, ${weightWord(set.kg, unit)}`;
/** "3 sets · 8 to 10 reps · 15 lb" for a whole exercise. */
export function moveWords(move: PaceMove, unit: Unit) {
  const range = (values: number[], word: (n: number) => string) => {
    const low = Math.min(...values); const high = Math.max(...values);
    return low === high ? word(low) : `${word(low).replace(/ .*/, '')} to ${word(high)}`;
  };
  const reps = range(move.targets.map(t => t.reps), n => plural(n, 'rep'));
  const loads = move.targets.map(t => t.kg);
  const weight = Math.max(...loads) > 0 ? range(loads.map(kg => displayLoad(kg, unit)), n => `${n} ${unit}`) : 'bodyweight';
  return `${plural(move.sets, 'set')} · ${reps} · ${weight}`;
}
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const wholeWeight = (kg: number, unit: Unit) => Math.round(unit === 'kg' ? kg : kg / KG_PER_LB);
/** "1,640 lb": whole units read better than decimals for a sum. */
export const totalWeight = (kg: number, unit: Unit) => `${wholeWeight(kg, unit).toLocaleString('en-US')} ${unit}`;
export const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds / 60));
export function longMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`;
}

/* ---------- plans ---------- */

/** Work and rest time, so the minutes on Today follow every edit. */
const workSeconds = (moves: readonly PaceMove[]) => moves.reduce((sum, move) => sum + move.targets.reduce((t, set) => t + set.reps * 4.5 + 100, 30), 0);
export const minutesFor = (moves: readonly PaceMove[], rate = 1 / 60) => Math.max(3, Math.round(workSeconds(moves) * rate));

/** Keeps every exercise's colour. A new one takes its own, or a free one when its own is already in this workout. */
function toned(moves: readonly PaceMove[]) {
  const used = new Set<number>();
  return moves.map(move => {
    const tone = !used.has(move.tone) ? move.tone : [0, 1, 2, 3, 4].find(one => !used.has(one) && !moves.some(other => other.tone === one)) ?? move.tone;
    used.add(tone);
    return tone === move.tone ? move : { ...move, tone };
  });
}

function finish(plan: PacePlan, moves: PaceMove[]): PacePlan {
  const next = toned(moves).map(move => ({ ...move, sets: move.targets.length, reps: move.targets[0]?.reps ?? move.reps, kg: move.targets[0]?.kg ?? 0 }));
  return { ...plan, moves: next, total: next.reduce((n, move) => n + move.sets, 0), minutes: next.length ? minutesFor(next, plan.rate) : 0 };
}

export function buildMove(id: string, sets: number, reps: number, unit: Unit): PaceMove {
  const drill = library[id];
  const load = drill[unit];
  const kg = load ? kgFromDisplay(load, unit) : 0;
  const up = load ? kgFromDisplay(load + (unit === 'lb' ? 5 : 2), unit) : 0;
  // Sets build a little: the last one asks for more weight or two more reps.
  const targets = Array.from({ length: sets }, (_, i) => {
    const last = i === sets - 1 && sets > 1;
    return { reps: load ? reps - (last ? 2 : 0) : reps + (last ? 2 : 0), kg: last ? up : kg };
  });
  return { id, name: drill.name, movement: drill.movement, area: drill.area, tone: tones[id] ?? 0, cue: drill.cues[0], cues: drill.cues, weighted: !!load, sets, reps, kg, targets };
}

export function planFor(profile: Profile): PacePlan {
  const base = makePlan(profile);
  const moves = base.moves.map(move => buildMove(library[move.id] ? move.id : 'squat', move.sets, move.reps, profile.unit));
  // The length the person asked for sets the pace, and every edit is timed the same way.
  return easyOn(finish({ ...base, moves, rate: moves.length ? base.minutes / workSeconds(moves) : undefined }, moves), profile);
}

/** An area someone can ask to go easy on. */
export type Sore = Exclude<Profile['avoid'], 'none' | 'pause'>;
/** The exercises that load each area. Plans, upcoming workouts, swaps and the coach all go by this one list. */
const loads: Record<Sore, readonly string[]> = {
  knees: ['squat', 'goblet', 'split'],
  back: ['hinge', 'goblet', 'row', 'floor', 'bridge'],
  shoulders: ['press', 'row', 'floor', 'push', 'core', 'curl', 'overhead', 'plank'],
};
/** What comes closest when nothing else is left for the same part of the body. */
const closest: Record<Area, readonly string[]> = {
  legs: ['hinge', 'bridge', 'core'], push: ['curl', 'plank', 'core'], pull: ['bridge', 'core', 'push'], middle: ['calf', 'hinge', 'squat'],
};

/** Whether an exercise leaves alone everything the person works around, and anything they said is sore. */
export const suits = (id: string, { avoid }: Pick<Profile, 'avoid'>, sore: readonly Sore[] = []) =>
  [avoid, ...sore].every(area => area === 'none' || area === 'pause' || !loads[area].includes(id));

/** Other exercises for the same part of the body, then the closest ones, then anything else that is not already in the plan. */
export function swapsFor(plan: PacePlan, id: string, profile: Profile, sore: readonly Sore[] = []): (Drill & { id: string })[] {
  const area = plan.moves.find(move => move.id === id)?.area;
  const used = new Set(plan.moves.map(move => move.id));
  const rank = (key: string) => {
    if (!area || library[key].area === area) return 0;
    const near = closest[area].indexOf(key);
    return near < 0 ? closest[area].length + 1 : near + 1;
  };
  return Object.entries(library)
    .filter(([key, drill]) => !used.has(key) && suits(key, profile, sore) && !(drill.lb && profile.equipment === 'bodyweight'))
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([key, drill]) => ({ ...drill, id: key }));
}

/** The same workout with every exercise that loads a tender area traded for the nearest one that does not. One with nothing to take its place is left out. `taken` lists exercises that already have sets logged. */
export function easyOn(plan: PacePlan, profile: Profile, sore: readonly Sore[] = [], taken: readonly string[] = []): PacePlan {
  return plan.moves.reduce((next, { id }) => {
    if (suits(id, profile, sore)) return next;
    const other = swapsFor(next, id, profile, sore).find(drill => !taken.includes(drill.id));
    if (other) return edit.swap(next, id, other.id, profile.unit);
    // A workout keeps at least one exercise, unless there are logged sets to end on.
    return taken.length ? finish(next, next.moves.filter(move => move.id !== id)) : edit.remove(next, id);
  }, plan);
}

export const edit = {
  swap: (plan: PacePlan, id: string, next: string, unit: Unit) =>
    finish(plan, plan.moves.map(move => move.id === id ? buildMove(next, move.sets, move.reps, unit) : move)),
  /** Change one set. Weight is ignored for a bodyweight exercise. */
  set: (plan: PacePlan, id: string, index: number, change: Partial<Target>) =>
    finish(plan, plan.moves.map(move => move.id !== id ? move : {
      ...move, targets: move.targets.map((target, i) => i === index ? {
        reps: Math.max(1, Math.min(50, change.reps ?? target.reps)),
        kg: move.weighted ? Math.max(0, Math.min(500, change.kg ?? target.kg)) : 0,
      } : target),
    })),
  addSet: (plan: PacePlan, id: string) => finish(plan, plan.moves.map(move => move.id !== id || move.targets.length >= 6 ? move
    : { ...move, targets: [...move.targets, { ...move.targets[move.targets.length - 1] }] })),
  removeSet: (plan: PacePlan, id: string) => finish(plan, plan.moves.map(move => move.id !== id || move.targets.length <= 1 ? move
    : { ...move, targets: move.targets.slice(0, -1) })),
  remove: (plan: PacePlan, id: string) => plan.moves.length <= 1 ? plan : finish(plan, plan.moves.filter(move => move.id !== id)),
  add: (plan: PacePlan, id: string, unit: Unit) => plan.moves.some(move => move.id === id) || plan.moves.length >= 6 ? plan
    : finish(plan, [...plan.moves, buildMove(id, 2, 8, unit)]),
  move: (plan: PacePlan, id: string, by: -1 | 1) => {
    const from = plan.moves.findIndex(move => move.id === id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= plan.moves.length) return plan;
    const moves = [...plan.moves];
    [moves[from], moves[to]] = [moves[to], moves[from]];
    return finish(plan, moves);
  },
};

/** Trade an exercise in an open workout. Its logged sets stay, and the rest of its sets go to the new one. */
export function swapDuring(session: Session, id: string, next: string, unit: Unit): Session {
  const plan = session.plan as PacePlan;
  const moves = plan.moves.flatMap(move => {
    if (move.id !== id) return [move];
    const done = session.entries.filter(entry => entry.moveId === id).length;
    const left = move.targets.length - done;
    if (left <= 0) return [move];
    const kept = done ? [{ ...move, targets: move.targets.slice(0, done) }] : [];
    return [...kept, buildMove(next, left, move.reps, unit)];
  });
  const { pending: _pending, ...record } = session;
  return { ...record, plan: { ...finish(plan, moves), minutes: plan.minutes } };
}

/* ---------- the calendar ---------- */

export const DAY = 86400000;
export function dayStart(at: number, add = 0) {
  const date = new Date(at);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + add);
  return date.getTime();
}
export const weekStart = (at: number) => dayStart(at, -((new Date(at).getDay() + 6) % 7));
export const dayName = (at: number, form: 'narrow' | 'short' | 'long' = 'short') => new Date(at).toLocaleDateString('en-US', { weekday: form });
export const shortDate = (at: number) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
/** "Today", "Tomorrow", then the weekday. */
export function whenWord(at: number, now: number) {
  const days = Math.round((dayStart(at) - dayStart(now)) / DAY);
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday' : dayName(at, 'long');
}

export type Upcoming = { at: number; plan: PacePlan };
const others: [string, [string, number][]][] = [
  ['Legs and balance', [['calf', 3], ['split', 2], ['bridge', 2]]],
  ['Push and pull', [['push', 3], ['curl', 2], ['core', 2]]],
  ['Easy full body', [['bridge', 2], ['push', 2], ['calf', 2]]],
];
/** The next planned workouts after today, on the person's own days. */
export function upcoming(profile: Profile, now: number, count = 4): Upcoming[] {
  if (profile.avoid === 'pause' || !profile.days.length) return [];
  const base = planFor(profile);
  // A focus is left out when most of it loads an area the person works around.
  const focus = others.filter(([, moves]) => moves.filter(([id]) => suits(id, profile)).length * 2 > moves.length);
  const found: Upcoming[] = [];
  for (let ahead = 1; found.length < count && ahead < 40; ahead++) {
    const at = dayStart(now, ahead);
    if (!profile.days.includes((new Date(at).getDay() + 6) % 7)) continue;
    const pick = focus[found.length % (focus.length + 1)];
    if (!pick) { found.push({ at, plan: base }); continue; }
    const moves = pick[1].filter(([id]) => !(library[id].lb && profile.equipment === 'bodyweight'))
      .map(([id, sets]) => buildMove(id, sets, 8, profile.unit));
    found.push({ at, plan: easyOn(finish({ ...base, name: pick[0], reason: 'A change of focus between full-body days.' }, moves), profile) });
  }
  return found;
}

/* ---------- saved work ---------- */

const snackIdeas = [['Kitchen counter push-ups', 'push', 4], ['Stair calf raises', 'calf', 3], ['Sit-to-stands', 'squat', 5], ['Bridges by the sofa', 'bridge', 4]] as const;

/** Sample history for the returning-person tour: about seven months of workouts and short snacks. */
export function paceHistory(now: number): PaceSession[] {
  const recent = sampleHistory(now) as PaceSession[];
  const at = (daysAgo: number, hour: number, minute = 0) => { const d = new Date(dayStart(now, -daysAgo)); d.setHours(hour, minute); return d.getTime(); };
  const older = Array.from({ length: 38 }, (_, i) => {
    const model = recent[(i * 5) % recent.length];
    const savedAt = at(61 + i * 4 + (i % 3), 9, 20);
    const ease = 0.82 - i * 0.011;
    return { ...model, id: `earlier-${i}`, savedAt, startedAt: savedAt - model.seconds * 1000,
      entries: model.entries.map(entry => ({ ...entry, reps: Math.max(3, Math.round(entry.reps * ease)) })) };
  });
  const snacks = Array.from({ length: 34 }, (_, i): PaceSession => {
    const [name, id, minutes] = snackIdeas[i % snackIdeas.length];
    const savedAt = at(1 + i * 3 + (i % 2) + (i > 14 ? i * 2 : 0), i % 3 ? 15 : 12, 10 + (i % 4) * 9);
    const move = { ...buildMove(id, 1, 10, 'lb'), name };
    return { id: `snack-${i}`, snack: true, savedAt, startedAt: savedAt - minutes * 60000, seconds: minutes * 60,
      plan: { name, reason: 'An exercise snack.', minutes, moves: [move], total: 1 }, entries: [{ moveId: id, reps: 10, kg: 0 }] };
  });
  return [...recent, ...older, ...snacks].sort((a, b) => b.savedAt - a.savedAt);
}

export type Span = 'week' | 'month' | 'lifetime';
export type Bar = {
  /** Printed under the bar. */ label: string;
  /** Read aloud and shown when the bar is chosen. */ name: string;
  from: number; to: number; kg: number; minutes: number; snackMinutes: number; workouts: number; snacks: number; current: boolean;
};

/** Bars for the charts: seven days, the last five weeks, or every month since the first record. `move` limits the weight to one exercise. */
export function bars(history: readonly PaceSession[], span: Span, now: number, move?: string): Bar[] {
  const edges: { from: number; to: number; label: string; name: string }[] = [];
  if (span === 'week') {
    const monday = weekStart(now);
    for (let i = 0; i < 7; i++) edges.push({ from: dayStart(monday, i), to: dayStart(monday, i + 1), label: dayName(dayStart(monday, i)), name: dayName(dayStart(monday, i), 'long') });
  } else if (span === 'month') {
    for (let i = 4; i >= 0; i--) {
      const from = dayStart(weekStart(now), -7 * i);
      edges.push({ from, to: dayStart(from, 7), label: i ? shortDate(from) : 'This wk', name: i ? `Week of ${shortDate(from)}` : 'This week' });
    }
  } else {
    const first = new Date(Math.min(now, ...history.map(item => item.savedAt)));
    const today = new Date(now);
    for (let d = new Date(first.getFullYear(), first.getMonth(), 1); d <= today; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      edges.push({ from: d.getTime(), to: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(),
        label: d.toLocaleDateString('en-US', { month: 'short' }), name: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) });
    }
  }
  return edges.map(edge => {
    const inside = history.filter(item => item.savedAt >= edge.from && item.savedAt < edge.to);
    const kept = move ? inside.filter(item => item.entries.some(entry => entry.moveId === move)) : inside;
    const time = (list: readonly PaceSession[]) => Math.round(list.reduce((sum, item) => sum + item.seconds, 0) / 60);
    return {
      ...edge, current: now >= edge.from && now < edge.to,
      kg: kept.reduce((sum, item) => sum + liftedKg({ entries: move ? item.entries.filter(entry => entry.moveId === move) : item.entries }), 0),
      minutes: time(kept.filter(item => !item.snack)), snackMinutes: time(kept.filter(item => item.snack)),
      workouts: kept.filter(item => !item.snack).length, snacks: kept.filter(item => item.snack).length,
    };
  });
}

/** What the next set starts from: the plan for that set. The open workout carries a changed weight forward itself. */
export function draftFor(move: PaceMove, done: readonly Entry[]): Entry {
  const target = move.targets[Math.min(done.length, move.targets.length - 1)];
  return { moveId: move.id, reps: target.reps, kg: move.weighted ? target.kg : 0 };
}

export const bodyParts = (plan: PacePlan) => [...new Set(plan.moves.map(move => areaNames[move.area]))];
