// The equipment a person has, and training while away: one set of sample data and one set of rules for all ten versions.
// Everything here is invented for the preview. No React in this file, so the rules can be tested alone.

/* ---------------- things ---------------- */

export type Thing = 'dumbbells' | 'bench' | 'barbell' | 'cable' | 'band' | 'chair';
export const THINGS: Record<Thing, { name: string; ask: string; hint: string }> = {
  dumbbells: { name: 'Dumbbells', ask: 'dumbbells', hint: 'Any pair counts' },
  bench: { name: 'A bench', ask: 'a bench', hint: 'Flat is enough' },
  barbell: { name: 'A barbell and rack', ask: 'a barbell and rack', hint: 'With plates' },
  cable: { name: 'A cable machine', ask: 'a cable machine', hint: 'One with a row handle' },
  band: { name: 'A long band', ask: 'a long band', hint: 'Folds flat' },
  chair: { name: 'A steady chair', ask: 'a steady chair', hint: 'One that doesn’t roll or slide' },
};
export const THING_IDS = Object.keys(THINGS) as Thing[];

/** What is known about a place. A thing that is not listed is unknown, and unknown is never counted on. */
export type Kit = { has: Partial<Record<Thing, boolean>>; /** Weight of one dumbbell in each pair, lightest first. */ pairs: readonly number[] };
export type Place = { id: string; name: string; at: string; kit: Kit; note: string };

const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
export const RACK = range(5, 50, 5);
export const HOME: Place = { id: 'home', name: 'Home', at: 'at home', note: 'Two pairs of dumbbells', kit: { has: { dumbbells: true, chair: true, bench: false, barbell: false, cable: false, band: false }, pairs: [15, 25] } };
export const GYM: Place = { id: 'gym', name: 'Gym', at: 'at the gym', note: 'Everything, on Tuesdays', kit: { has: { dumbbells: true, chair: true, bench: true, barbell: true, cable: true, band: true }, pairs: RACK } };
/** Nothing is known about a room until the person says so. A floor and a wall are all it counts on. */
export const ROOM: Place = { id: 'room', name: 'Hotel room', at: 'in a hotel room', note: 'A floor and a wall', kit: { has: {}, pairs: [] } };
/** A place the person has filled in on an earlier trip. */
export const HOTEL_GYM: Place = { id: 'hotel-gym', name: 'Hotel gym', at: 'in a hotel gym', note: 'Dumbbells to 20, a bench', kit: { has: { dumbbells: true, chair: true, bench: true, barbell: false, cable: false }, pairs: [5, 10, 15, 20] } };
export const EMPTY_KIT: Kit = { has: {}, pairs: [] };

/* ---------------- movements ---------------- */

export type Job = 'squat' | 'hinge' | 'push' | 'row' | 'press' | 'calf' | 'hip' | 'trunk' | 'carry';
export const JOBS: Record<Job, string> = {
  squat: 'Legs', hinge: 'Hips and backs of legs', push: 'Chest and arms', row: 'Upper back', press: 'Shoulders', calf: 'Calves', hip: 'Side of the hip', trunk: 'Trunk', carry: 'Grip and posture',
};
export type MoveId =
  | 'back-squat' | 'goblet' | 'split-squat' | 'rdl' | 'bridge' | 'bench-press' | 'floor-press' | 'push-up' | 'cable-row' | 'row' | 'band-row' | 'arm-raise'
  | 'press' | 'band-press' | 'wall-slide' | 'calf' | 'calf-one' | 'side-leg' | 'dead-bug' | 'side-plank' | 'carry';
export type Move = {
  id: MoveId; name: string; job: Job; needs: readonly Thing[];
  /** How the weight is held. No load means body weight, or a band. */
  load?: 'pair' | 'one' | 'bar' | 'stack';
  /** How heavy the work is at best: 3 a barbell, 2 dumbbells or a band, 1 body weight, 0 far lighter than what it stands in for. */
  heft: 0 | 1 | 2 | 3;
  /** The weight the person last used, in pounds. */
  usual?: number; reps: number; unit?: 'reps' | 'seconds' | 'steps' | 'each side';
  /** Said when this movement stands in for another. */
  standIn: string;
  cues: readonly [string, string];
};
const m = (move: Move) => move;
export const MOVES: Record<MoveId, Move> = {
  'back-squat': m({ id: 'back-squat', name: 'Barbell squat', job: 'squat', needs: ['barbell'], load: 'bar', heft: 3, usual: 95, reps: 6, standIn: 'The heaviest way to do this.', cues: ['Whole foot on the floor', 'Knees follow the toes'] }),
  goblet: m({ id: 'goblet', name: 'Goblet squat', job: 'squat', needs: ['dumbbells'], load: 'one', heft: 2, usual: 25, reps: 10, standIn: 'Same bend at hips and knees, with one dumbbell held at the chest.', cues: ['Hold it close to your chest', 'Sit down between your heels'] }),
  'split-squat': m({ id: 'split-squat', name: 'Split squat', job: 'squat', needs: [], heft: 1, reps: 10, unit: 'each side', standIn: 'One leg does most of the work, so body weight goes further. A hand on the wall keeps you steady.', cues: ['Straight down, not forward', 'Front heel stays heavy'] }),
  rdl: m({ id: 'rdl', name: 'Dumbbell deadlift', job: 'hinge', needs: ['dumbbells'], load: 'pair', heft: 2, usual: 40, reps: 8, standIn: 'Hips go back, back stays long.', cues: ['Push your hips back', 'Weights close to your legs'] }),
  bridge: m({ id: 'bridge', name: 'One-leg hip lift', job: 'hinge', needs: [], heft: 1, reps: 12, unit: 'each side', standIn: 'Works the back of the hip from the floor. It doesn’t replace a heavy lift.', cues: ['Press through the heel', 'Stop when your hips are level'] }),
  'bench-press': m({ id: 'bench-press', name: 'Dumbbell bench press', job: 'push', needs: ['dumbbells', 'bench'], load: 'pair', heft: 2, usual: 30, reps: 8, standIn: 'Same push, with a longer reach at the bottom.', cues: ['Shoulder blades back and down', 'Wrists over elbows'] }),
  'floor-press': m({ id: 'floor-press', name: 'Floor press', job: 'push', needs: ['dumbbells'], load: 'pair', heft: 2, usual: 25, reps: 10, standIn: 'Same push, lying on the floor. The reach is a little shorter.', cues: ['Elbows touch down softly', 'Wrists over elbows'] }),
  'push-up': m({ id: 'push-up', name: 'Push-up', job: 'push', needs: [], heft: 1, reps: 8, standIn: 'Same push with your own weight. Hands on a wall or a step makes it easier.', cues: ['One straight line, head to heel', 'Elbows a little in'] }),
  'cable-row': m({ id: 'cable-row', name: 'Cable row', job: 'row', needs: ['cable'], load: 'stack', heft: 2, usual: 70, reps: 10, standIn: 'A steady pull all the way.', cues: ['Chest tall', 'Pull to the bottom ribs'] }),
  row: m({ id: 'row', name: 'One-arm row', job: 'row', needs: ['dumbbells'], load: 'one', heft: 2, usual: 25, reps: 12, unit: 'each side', standIn: 'Same pull, one side at a time.', cues: ['Elbow brushes your side', 'Keep your chest still'] }),
  'band-row': m({ id: 'band-row', name: 'Band row', job: 'row', needs: ['band'], heft: 2, reps: 15, standIn: 'Same pull, sitting with the band around your feet. It gets harder as it stretches.', cues: ['Sit tall', 'Slow on the way back'] }),
  'arm-raise': m({ id: 'arm-raise', name: 'Face-down arm raise', job: 'row', needs: [], heft: 0, reps: 12, standIn: 'Far lighter. It works the small muscles behind your shoulders, not the big pull. That needs something to pull on.', cues: ['Forehead rests on a towel', 'Thumbs up, lift slowly'] }),
  press: m({ id: 'press', name: 'Shoulder press', job: 'press', needs: ['dumbbells'], load: 'pair', heft: 2, usual: 15, reps: 8, standIn: 'Up and overhead, one weight in each hand.', cues: ['Ribs stay down', 'Finish with arms by your ears'] }),
  'band-press': m({ id: 'band-press', name: 'Band shoulder press', job: 'press', needs: ['band'], heft: 2, reps: 12, standIn: 'Same press, standing on the band.', cues: ['Ribs stay down', 'Slow on the way back'] }),
  'wall-slide': m({ id: 'wall-slide', name: 'Wall slide', job: 'press', needs: [], heft: 0, reps: 12, standIn: 'Much lighter. It keeps your arms going overhead, without the load.', cues: ['Back of the hands on the wall', 'Slide only as high as feels easy'] }),
  calf: m({ id: 'calf', name: 'Calf raise with weights', job: 'calf', needs: ['dumbbells'], load: 'pair', heft: 2, usual: 25, reps: 12, standIn: 'Up on the balls of both feet, a weight in each hand.', cues: ['Pause at the top', 'Slow on the way down'] }),
  'calf-one': m({ id: 'calf-one', name: 'One-leg calf raise', job: 'calf', needs: [], heft: 1, reps: 12, unit: 'each side', standIn: 'One leg at a time makes up for the missing weights.', cues: ['Fingertips on the wall', 'Slow on the way down'] }),
  'side-leg': m({ id: 'side-leg', name: 'Side-lying leg raise', job: 'hip', needs: [], heft: 1, reps: 12, unit: 'each side', standIn: 'Needs only a floor.', cues: ['Toes point forward', 'Heel leads the way'] }),
  'dead-bug': m({ id: 'dead-bug', name: 'Dead bug', job: 'trunk', needs: [], heft: 1, reps: 8, unit: 'each side', standIn: 'Needs only a floor.', cues: ['Low back stays down', 'Reach long, not fast'] }),
  'side-plank': m({ id: 'side-plank', name: 'Side plank', job: 'trunk', needs: [], heft: 1, reps: 30, unit: 'seconds', standIn: 'Needs only a floor.', cues: ['Elbow under the shoulder', 'Hips stacked'] }),
  carry: m({ id: 'carry', name: 'Farmer carry', job: 'carry', needs: ['dumbbells'], load: 'pair', heft: 2, usual: 25, reps: 40, unit: 'steps', standIn: 'Walk tall with a weight in each hand.', cues: ['Walk tall', 'Quiet, even steps'] }),
};
/** What can do each job, the closest match first. A job with nothing left waits. */
export const LADDER: Record<Job, readonly MoveId[]> = {
  squat: ['back-squat', 'goblet', 'split-squat'], hinge: ['rdl', 'bridge'], push: ['bench-press', 'floor-press', 'push-up'], row: ['cable-row', 'row', 'band-row', 'arm-raise'],
  press: ['press', 'band-press', 'wall-slide'], calf: ['calf', 'calf-one'], hip: ['side-leg'], trunk: ['dead-bug', 'side-plank'], carry: ['carry'],
};

/* ---------------- the week as planned ---------------- */

export type Slot = { id: string; move: MoveId; sets: number; reps: number; lb?: number };
export type Workout = { id: string; name: string; minutes: number; place: string; slots: readonly Slot[] };
export const LEGS: Workout = { id: 'legs', name: 'Legs and back', minutes: 45, place: 'gym', slots: [
  { id: 'l1', move: 'back-squat', sets: 3, reps: 6, lb: 95 }, { id: 'l2', move: 'cable-row', sets: 3, reps: 10, lb: 70 }, { id: 'l3', move: 'rdl', sets: 3, reps: 8, lb: 40 },
  { id: 'l4', move: 'calf', sets: 3, reps: 12, lb: 25 }, { id: 'l5', move: 'dead-bug', sets: 2, reps: 8 },
] };
export const PRESS: Workout = { id: 'press', name: 'Press and small muscles', minutes: 35, place: 'home', slots: [
  { id: 'p1', move: 'floor-press', sets: 3, reps: 10, lb: 25 }, { id: 'p2', move: 'row', sets: 3, reps: 12, lb: 25 }, { id: 'p3', move: 'press', sets: 3, reps: 8, lb: 15 },
  { id: 'p4', move: 'side-leg', sets: 2, reps: 12 }, { id: 'p5', move: 'side-plank', sets: 2, reps: 30 },
] };
export const WHOLE: Workout = { id: 'whole', name: 'Whole body', minutes: 40, place: 'home', slots: [
  { id: 'w1', move: 'goblet', sets: 3, reps: 10, lb: 25 }, { id: 'w2', move: 'push-up', sets: 3, reps: 8 }, { id: 'w3', move: 'rdl', sets: 3, reps: 12, lb: 25 },
  { id: 'w4', move: 'carry', sets: 3, reps: 40, lb: 25 }, { id: 'w5', move: 'dead-bug', sets: 2, reps: 8 },
] };
export const WEEK: readonly Workout[] = [LEGS, PRESS, WHOLE];

/* ---------------- days: Monday 4 January is day 0, today is Thursday the 7th ---------------- */

export const TODAY = 3;
export const TRIP = { from: 7, to: 11 } as const;
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const dayShort = (day: number) => DAY[((day % 7) + 7) % 7];
export const dayLong = (day: number) => LONG[((day % 7) + 7) % 7];
export const date = (day: number) => 4 + day;
export const dayDate = (day: number) => `${dayShort(day)} ${date(day)}`;
const PLAN_ON: Record<number, Workout> = { 1: LEGS, 3: PRESS, 5: WHOLE };
export const workoutOn = (day: number): Workout | null => PLAN_ON[day % 7] ?? null;
export type Stay = { from: number; to: number; place: string };
export const inStay = (day: number, stay: Stay | null) => !!stay && day >= stay.from && day <= stay.to;
/** Where the person trains on a day: a stay first, then the weekly habit, then home. */
export const placeOn = (day: number, stay: Stay | null) => (inStay(day, stay) ? stay!.place : day % 7 === 1 ? 'gym' : 'home');
export const workoutsIn = (from: number, to: number) => range(from, to, 1).flatMap((day) => { const workout = workoutOn(day); return workout ? [{ day, workout }] : []; });

/* ---------------- fitting a workout to a place ---------------- */

/** same: nothing changes. lighter: less load than planned. other: another movement, about as hard. wait: nothing here does this job. */
export type Kind = 'same' | 'lighter' | 'other' | 'wait';
export type Fit = { slot: Slot; kind: Kind; move: Move | null; sets: number; reps: number; lb?: number; note: string };
const has = (kit: Kit, thing: Thing) => kit.has[thing] === true && (thing !== 'dumbbells' || kit.pairs.length > 0);
export const canDo = (move: Move, kit: Kit) => move.needs.every((thing) => has(kit, thing));
/** The heaviest pair that is not heavier than what was planned, or null when even the lightest is too heavy. */
export const weightFor = (target: number, pairs: readonly number[]) => pairs.filter((lb) => lb <= target).pop() ?? null;
/** Lighter work asks for more repeats, up to a point. It does not make the two equal, and no version says it does. */
export function repsFor(reps: number, target: number, lb: number) {
  const share = lb / target, more = share >= 1 ? 0 : share >= 0.8 ? 2 : share >= 0.6 ? 4 : 6;
  return Math.max(reps, Math.min(15, reps + more));
}
const isDumbbell = (move: Move) => move.load === 'pair' || move.load === 'one';

export function fitSlot(slot: Slot, kit: Kit): Fit {
  const planned = MOVES[slot.move];
  if (canDo(planned, kit)) {
    if (!isDumbbell(planned) || slot.lb === undefined) return { slot, kind: 'same', move: planned, sets: slot.sets, reps: slot.reps, lb: slot.lb, note: 'As planned.' };
    const lb = weightFor(slot.lb, kit.pairs);
    if (lb === slot.lb) return { slot, kind: 'same', move: planned, sets: slot.sets, reps: slot.reps, lb, note: 'As planned.' };
    if (lb !== null) {
      const reps = planned.unit === 'steps' ? slot.reps : repsFor(slot.reps, slot.lb, lb);
      return { slot, kind: 'lighter', move: planned, sets: slot.sets, reps, lb, note: `${lb} lb is the closest here, planned was ${slot.lb}. ${reps > slot.reps ? 'More repeats make up some of the difference, not all of it.' : 'It counts as a lighter day.'}` };
    }
  }
  for (const id of LADDER[planned.job]) {
    const move = MOVES[id];
    if (id === slot.move || !canDo(move, kit)) continue;
    let lb: number | undefined, reps = move.reps;
    if (isDumbbell(move)) {
      const found = weightFor(move.usual!, kit.pairs);
      if (found === null) continue;
      lb = found; reps = move.unit === 'steps' ? move.reps : repsFor(move.reps, move.usual!, found);
    }
    return { slot, kind: move.heft < planned.heft || (lb !== undefined && lb < move.usual!) ? 'lighter' : 'other', move, sets: slot.sets, reps, lb, note: move.standIn };
  }
  return { slot, kind: 'wait', move: null, sets: 0, reps: 0, note: planned.job === 'carry' ? 'Needs something heavy to hold. It waits until you’re home.' : 'Nothing here does this job. It waits until you’re home.' };
}
export const fit = (workout: Workout, kit: Kit) => workout.slots.map((slot) => fitSlot(slot, kit));
export type Tally = Record<Kind, number> & { all: number };
export function tally(fits: readonly Fit[]): Tally {
  const count: Tally = { same: 0, lighter: 0, other: 0, wait: 0, all: fits.length };
  for (const one of fits) count[one.kind] += 1;
  return count;
}
export const tallyOf = (workouts: readonly Workout[], kit: Kit) => tally(workouts.flatMap((workout) => fit(workout, kit)));

/* ---------------- questions: ask only what changes something ---------------- */

/** What the workout still depends on. The thing that settles the most movements comes first; nothing is asked twice. */
export function nextQuestion(workout: Workout, kit: Kit): { thing: Thing; slots: Slot[] } | null {
  const asks = new Map<Thing, Slot[]>();
  for (const slot of workout.slots) {
    const ladder = [slot.move, ...LADDER[MOVES[slot.move].job].filter((id) => id !== slot.move)];
    // The best option that has not been ruled out decides what there is to ask about this movement.
    const best = ladder.map((id) => MOVES[id]).find((move) => !move.needs.some((thing) => kit.has[thing] === false));
    const open = best?.needs.find((thing) => kit.has[thing] === undefined);
    if (open) asks.set(open, [...(asks.get(open) ?? []), slot]);
  }
  let top: { thing: Thing; slots: Slot[] } | null = null;
  for (const [thing, slots] of asks) if (!top || slots.length > top.slots.length) top = { thing, slots };
  return top;
}

/* ---------------- steps between weights ---------------- */

/** The next pair up, and whether the step is big enough that more repeats should come first. */
export function nextStep(lb: number, pairs: readonly number[]) {
  const next = pairs.find((pair) => pair > lb) ?? null;
  return next === null ? null : { next, by: next - lb, big: (next - lb) / lb > 0.34 };
}
/** What one more thing would change across the week at a place. */
export function gain(kit: Kit, add: { thing?: Thing; pair?: number }, workouts: readonly Workout[] = WEEK) {
  const next: Kit = {
    has: { ...kit.has, ...(add.thing ? { [add.thing]: true } : {}), ...(add.pair ? { dumbbells: true } : {}) },
    pairs: add.pair ? [...new Set([...kit.pairs, add.pair])].sort((a, b) => a - b) : kit.pairs,
  };
  const names: string[] = [];
  for (const workout of workouts) for (const slot of workout.slots) {
    const before = fitSlot(slot, kit), after = fitSlot(slot, next);
    const better = after.kind !== 'wait' && after.move && (before.kind === 'wait' || !before.move || after.move.heft > before.move.heft
      || (after.move.id === before.move.id && (after.lb ?? 0) > (before.lb ?? 0)) || (after.kind === 'same' && before.kind !== 'same'));
    if (better && !names.includes(MOVES[slot.move].name)) names.push(MOVES[slot.move].name);
  }
  return { kit: next, names };
}

/* ---------------- words ---------------- */

const unitWord = { reps: '', seconds: ' seconds', steps: ' steps', 'each side': ' each side' } as const;
export const dose = (one: { sets: number; reps: number; move: Move | null }) => (one.move ? `${one.sets}\u00a0×\u00a0${one.reps}${unitWord[one.move.unit ?? 'reps']}` : 'Waits');
export const load = (lb: number | undefined, move: Move | null) => (lb === undefined || !move ? '' : move.load === 'pair' ? `${lb}\u00a0lb each` : `${lb}\u00a0lb`);
export const doseLoad = (one: Fit) => [dose(one), load(one.lb, one.move)].filter(Boolean).join(', ');
export const plannedText = (slot: Slot) => { const move = MOVES[slot.move]; return [dose({ ...slot, move }), load(slot.lb, move)].filter(Boolean).join(', '); };
export const names = (list: readonly string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);
export const KIND_WORD: Record<Kind, string> = { same: 'As planned', lighter: 'Lighter', other: 'Another way', wait: 'Waits' };
export const pairsText = (pairs: readonly number[]) => (pairs.length === 0 ? 'No dumbbells' : pairs.length > 3 ? `${pairs[0]} to ${pairs[pairs.length - 1]} lb` : `${names(pairs.map(String))} lb`);
/** Said about a week away wherever it is summed up. Honest, and never a score. */
export function weekTruth(count: Tally, span: 'week' | 'day' = 'week'): string {
  if (count.lighter === 0 && count.wait === 0) return 'Everything in these workouts is about as hard as planned.';
  const bits = [count.lighter ? `${count.lighter} of ${count.all} movements are lighter than planned` : '', count.wait ? `${count.wait} ${count.wait === 1 ? 'waits' : 'wait'} until you’re home` : ''].filter(Boolean);
  return `${bits.join(', and ')}. A lighter ${span}, not the same ${span}.`;
}

/* ---------------- coming home ---------------- */

/** The weights the person left. Sets done away are kept apart and never move these. */
export const LEFT: readonly { move: MoveId; lb: number; reps: number }[] = [
  { move: 'goblet', lb: 25, reps: 10 }, { move: 'rdl', lb: 25, reps: 12 }, { move: 'floor-press', lb: 25, reps: 10 }, { move: 'row', lb: 25, reps: 12 }, { move: 'press', lb: 15, reps: 8 }, { move: 'carry', lb: 25, reps: 40 },
];
/** One pair down for the first day back, where there is one. */
export const easier = (lb: number, pairs: readonly number[]) => pairs.filter((pair) => pair < lb).pop() ?? lb;
export const easeIn = (workout: Workout, kit: Kit): Workout => ({ ...workout, slots: workout.slots.map((slot) => (slot.lb === undefined ? slot : { ...slot, lb: easier(slot.lb, kit.pairs) })) });

/** A workout that never needs anything, for a day when nothing is known. */
export const FLOOR: Workout = { id: 'floor', name: 'Floor and a wall', minutes: 25, place: 'room', slots: [
  { id: 'f1', move: 'split-squat', sets: 3, reps: 10 }, { id: 'f2', move: 'push-up', sets: 3, reps: 8 }, { id: 'f3', move: 'bridge', sets: 3, reps: 12 }, { id: 'f4', move: 'side-leg', sets: 2, reps: 12 }, { id: 'f5', move: 'side-plank', sets: 2, reps: 30 },
] };
export const BAND: Workout = { id: 'band', name: 'One long band', minutes: 30, place: 'room', slots: [
  { id: 'b1', move: 'band-row', sets: 3, reps: 15 }, { id: 'b2', move: 'band-press', sets: 3, reps: 12 }, { id: 'b3', move: 'split-squat', sets: 3, reps: 10 }, { id: 'b4', move: 'dead-bug', sets: 2, reps: 8 },
] };
