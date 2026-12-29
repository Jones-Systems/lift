// One made-up person, one set of numbers. Every total on every screen is added up from these sessions, so Today, Progress and
// History can never disagree. Nothing here is anyone's real training.
export type SetPlan = { reps: number; /** Pounds. Null means bodyweight. */ lb: number | null };
/** A set as it was done: with which movement, and how many more reps felt possible. */
export type SetDone = SetPlan & { move?: string; left?: number };
export type Move = { id: string; name: string; short: string; kind: 'barbell' | 'dumbbells' | 'bodyweight'; muscles: string[]; helpers: string[]; cues: string[]; /** The same three cues, said the friendly way. */ kindCues: string[]; swaps: string[] };
export type Item = { move: string; sets: SetPlan[]; rest: number };
export type Workout = { id: string; name: string; warm: string; minutes: number; items: Item[] };

const move = (id: string, name: string, short: string, kind: Move['kind'], muscles: string[], helpers: string[], cues: string[], kindCues: string[], swaps: string[]): Move => ({ id, name, short, kind, muscles, helpers, cues, kindCues, swaps });
/** Muscles and cues follow the exercise files of the shared 3D figure. */
export const MOVES: Record<string, Move> = Object.fromEntries([
  move('back-squat', 'Back squat', 'Squat', 'barbell', ['Quads', 'Glutes'], ['Inner thighs', 'Lower back'], ['Bar over mid-foot', 'Knees in line with toes', 'Whole foot flat'], ['Keep the bar over the middle of your feet', 'Let your knees follow your toes', 'Feel your whole foot on the floor'], ['reverse-lunge', 'romanian-deadlift', 'deadlift']),
  move('bent-over-row', 'Bent-over row', 'Row', 'barbell', ['Lats', 'Middle traps', 'Rhomboids'], ['Rear shoulders', 'Biceps'], ['Torso angle fixed', 'Bar to the belly', 'Elbows lead'], ['Keep your back at one easy angle', 'Bring the bar towards your belly', 'Let your elbows lead the way'], ['pull-up', 'deadlift']),
  move('push-up', 'Push-up', 'Push-up', 'bodyweight', ['Chest', 'Triceps'], ['Front shoulders', 'Serratus'], ['Head, hips and heels in line', 'Elbows about 45° from ribs', 'Shoulder blades move freely'], ['Make one long line from head to heels', 'Let your elbows angle back a little', 'Let your shoulder blades glide'], ['bench-press', 'overhead-press']),
  move('calf-raise', 'Calf raise', 'Calves', 'dumbbells', ['Calves'], [], ['Rise over big and second toe', 'Pause at the top', 'Lower until heels touch'], ['Rise up over your big toe', 'Enjoy a little pause at the top', 'Come all the way back down'], ['reverse-lunge', 'back-squat', 'romanian-deadlift']),
  move('deadlift', 'Deadlift', 'Deadlift', 'barbell', ['Glutes', 'Hamstrings', 'Lower back'], ['Quads', 'Inner thighs'], ['Bar against the legs', 'Push the floor away first', 'Finish tall, no lean'], ['Keep the bar close to your legs', 'Push the floor away', 'Finish standing tall'], ['romanian-deadlift', 'back-squat', 'reverse-lunge']),
  move('overhead-press', 'Overhead press', 'Press', 'barbell', ['Front shoulders', 'Side shoulders', 'Triceps'], ['Upper traps', 'Lower traps', 'Serratus'], ['Head back, then under', 'Bar over mid-foot', 'Ribs down, legs still'], ['Make room for the bar with your chin', 'Finish with the bar over your feet', 'Keep your ribs and legs quiet'], ['push-up', 'bench-press', 'lateral-raise']),
  move('pull-up', 'Pull-up', 'Pull-up', 'bodyweight', ['Lats', 'Biceps'], ['Lower traps', 'Rear shoulders'], ['Start from straight arms', 'Elbows down to ribs', 'Legs quiet'], ['Start from long, straight arms', 'Bring your elbows down to your ribs', 'Let your legs stay quiet'], ['bent-over-row', 'biceps-curl']),
  move('reverse-lunge', 'Reverse lunge', 'Lunge', 'dumbbells', ['Quads', 'Glutes'], ['Side glutes', 'Hamstrings'], ['Front foot flat', 'Drop straight down', 'Front knee over toes'], ['Keep your front foot flat', 'Drop straight down between your feet', 'Let your front knee follow your toes'], ['back-squat', 'romanian-deadlift', 'calf-raise']),
  move('bench-press', 'Bench press', 'Bench', 'barbell', ['Chest', 'Triceps'], ['Front shoulders'], ['Shoulder blades back and down', 'Elbows halfway out', 'Bar to lower chest'], ['Settle your shoulder blades into the bench', 'Let your elbows sit halfway out', 'Bring the bar to your lower chest'], ['push-up', 'overhead-press']),
  move('romanian-deadlift', 'Romanian deadlift', 'RDL', 'barbell', ['Hamstrings', 'Glutes'], ['Lower back', 'Inner thighs'], ['Hips back, shins still', 'Bar skims the thighs', 'Spine keeps one shape'], ['Send your hips back', 'Let the bar skim your thighs', 'Keep your back in one easy shape'], ['deadlift', 'back-squat', 'reverse-lunge']),
  move('lateral-raise', 'Lateral raise', 'Raise', 'dumbbells', ['Side shoulders'], ['Front shoulders', 'Upper traps'], ['Raise slightly forward', 'Stop at shoulder height', 'Shoulders away from ears'], ['Raise a little in front of you', 'Stop when your hands are level with your shoulders', 'Keep your shoulders away from your ears'], ['overhead-press', 'push-up']),
  move('biceps-curl', 'Biceps curl', 'Curl', 'dumbbells', ['Biceps'], ['Forearms'], ['Elbows beside ribs', 'Palms turn up', 'Lower slower than you lift'], ['Keep your elbows by your ribs', 'Turn your palms up as you lift', 'Take your time on the way down'], ['bent-over-row', 'pull-up']),
].map(m => [m.id, m]));

const s = (...list: [number, number | null][]): SetPlan[] => list.map(([reps, lb]) => ({ reps, lb }));
export const WORKOUTS: Record<string, Workout> = {
  squat: { id: 'squat', name: 'Squat and row', warm: 'Strong legs, happy back', minutes: 38, items: [
    { move: 'back-squat', sets: s([8, 95], [8, 105], [6, 115]), rest: 120 }, { move: 'bent-over-row', sets: s([10, 65], [10, 65], [8, 75]), rest: 90 },
    { move: 'push-up', sets: s([10, null], [10, null], [8, null]), rest: 60 }, { move: 'calf-raise', sets: s([12, 40], [12, 40]), rest: 45 }] },
  hinge: { id: 'hinge', name: 'Deadlift and press', warm: 'Stand tall, reach high', minutes: 42, items: [
    { move: 'deadlift', sets: s([6, 135], [6, 145], [5, 155]), rest: 150 }, { move: 'overhead-press', sets: s([8, 55], [8, 55], [6, 60]), rest: 90 },
    { move: 'pull-up', sets: s([5, null], [4, null], [4, null]), rest: 90 }, { move: 'reverse-lunge', sets: s([8, 40], [8, 40]), rest: 60 }] },
  bench: { id: 'bench', name: 'Bench and hinge', warm: 'Open chest, easy hips', minutes: 40, items: [
    { move: 'bench-press', sets: s([8, 85], [8, 90], [6, 95]), rest: 120 }, { move: 'romanian-deadlift', sets: s([10, 95], [10, 95], [8, 105]), rest: 90 },
    { move: 'lateral-raise', sets: s([12, 20], [12, 20]), rest: 45 }, { move: 'biceps-curl', sets: s([12, 30], [10, 30]), rest: 45 }] },
  snack: { id: 'snack', name: 'Exercise snack', warm: 'A little movement break', minutes: 6, items: [{ move: 'calf-raise', sets: s([15, 30], [15, 30]), rest: 30 }] },
};

/** The made-up present: a Tuesday morning. */
export const TODAY = Date.UTC(2026, 9, 13);
export const DAY = 86400000;
export type Session = { id: string; at: number; workout: string; minutes: number; lb: number; sets: number; reps: number; /** Sets that were planned, when fewer were done. */ of?: number; /** What was really done, when it is known. */ items?: Item[] };
export const setLb = (x: SetPlan) => (x.lb ?? 0) * x.reps;
export const itemLb = (i: Item) => i.sets.reduce((n, x) => n + setLb(x), 0);
export const workoutLb = (w: Workout) => w.items.reduce((n, i) => n + itemLb(i), 0);
export const setCount = (w: Workout) => w.items.reduce((n, i) => n + i.sets.length, 0);
const reps = (w: Workout) => w.items.reduce((n, i) => n + i.sets.reduce((m, x) => m + x.reps, 0), 0);

/** 30 weeks back from yesterday. Weights climb slowly, two weeks are lighter, a few days are missed. */
export const SESSIONS: Session[] = (() => {
  const out: Session[] = [], cycle: [number, string][] = [[2, 'squat'], [4, 'hinge'], [6, 'bench']];
  let seed = 7; const roll = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let week = 30; week >= 0; week -= 1) {
    const sunday = TODAY - 2 * DAY - week * 7 * DAY, light = week === 21 || week === 9 ? 0.6 : 1, grown = 0.62 + 0.38 * (1 - week / 30) ** 0.8;
    const add = (day: number, id: string, minutes: number, factor: number) => { const at = sunday + day * DAY; if (at >= TODAY) return; const w = WORKOUTS[id]; out.push({ id: `${week}-${day}-${id}`, at, workout: id, minutes, lb: Math.round(workoutLb(w) * factor / 5) * 5, sets: setCount(w), reps: reps(w) }); };
    for (const [day, id] of cycle) { const missed = roll() < 0.13, m = WORKOUTS[id].minutes + Math.round((roll() - 0.45) * 8); if (!missed) add(day, id, m, grown * light * (0.97 + roll() * 0.05)); }
    for (const day of [1, 3, 5]) if (roll() < 0.42) add(day, 'snack', 5 + Math.round(roll() * 4), 1);
  }
  return out.sort((a, b) => a.at - b.at);
})();

export type Coming = { at: number; workout: string };
export const COMING: Coming[] = [[0, 'squat'], [2, 'hinge'], [4, 'bench'], [7, 'squat'], [9, 'hinge'], [11, 'bench']].map(([d, workout]) => ({ at: TODAY + (d as number) * DAY, workout: workout as string }));
/** The person's training group this week: how many of the planned workouts are done. */
/** The days ahead with the workouts this person has put on them. */
export const comingOf = (week: string[]): Coming[] => COMING.map((c, n) => ({ ...c, workout: week[n] ?? c.workout }));
export const GROUP = { name: 'Morning group', people: 6, done: 11, planned: 18, today: 3 };

const fmt = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }); return (at: number) => f.format(at); };
export const dayName = fmt({ weekday: 'long' }), dayShort = fmt({ weekday: 'short' }), dayNumber = fmt({ day: 'numeric' }), monthDay = fmt({ month: 'short', day: 'numeric' }), monthName = fmt({ month: 'long' }), monthShort = fmt({ month: 'short' });
export const commas = (n: number) => Math.round(n).toLocaleString('en-US');
export const load = (x: SetPlan) => x.lb === null ? 'bodyweight' : `${x.lb} lb`;
export const clock = (sec: number) => { const n = Math.max(0, Math.round(sec)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
