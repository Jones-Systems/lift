// The movements this flow can offer, what each one needs, and which body parts it loads. Everything the screen says about
// a replacement is worked out from here and from the figure's own exercise files, so the words always match the picture.
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';

export type Kit = 'rack' | 'bench' | 'barbell' | 'dumbbells' | 'pull-up bar';
export type Sore = 'knee' | 'lower back' | 'shoulder' | 'wrist' | 'elbow';
export type Weight = { /** Pounds. */ lb: number; step: number; each: boolean };
export type Move = {
  id: string; name: string; /** For small places. */ short: string;
  /** Movements that feel alike share a pattern. Only one of each is offered. */ pattern: string;
  /** The figure's exercise file, and how it is held here. */ file: string; hold: 'as filed' | 'dumbbells' | 'dumbbells at sides' | 'nothing';
  needs: readonly Kit[]; /** What somebody else may be using, most likely first. */ busy: string | null;
  /** The parts it asks most of. */ loads: readonly Sore[];
  sets: number; reps: number; eachLeg?: boolean; weight: Weight | null;
  /** The one thing that is different about it. */ gist: string; /** What you hold, stand on or need. */ kit: string;
  /** Why it leaves a sore part alone, as plain facts about the movement. */ spares?: Partial<Record<Sore, string>>;
  /** When it was last done, if ever. */ last?: string;
  cue: string; view: readonly [yaw: number, pitch: number, zoom: number]; /** The far end of the movement, as a share of the rep. */ far: number;
};

const lb = (n: number, each = false, step = 5): Weight => ({ lb: n, step, each });

export const MOVES: readonly Move[] = [
  { id: 'back-squat', name: 'Back squat', short: 'Squat', pattern: 'squat', file: 'back-squat', hold: 'as filed', needs: ['rack', 'barbell'], busy: 'The rack is taken', loads: ['knee', 'lower back', 'shoulder'], sets: 3, reps: 8, weight: lb(95), gist: 'Bar across your upper back', kit: 'A barbell and the rack', last: 'Friday', cue: 'Sit down between your feet.', view: [0.62, 0.16, 1], far: 0.5 },
  { id: 'dumbbell-squat', name: 'Dumbbell squat', short: 'Squat', pattern: 'squat', file: 'back-squat', hold: 'dumbbells at sides', needs: ['dumbbells'], busy: 'The dumbbells are taken', loads: ['knee'], sets: 3, reps: 10, weight: lb(25, true), gist: 'Same movement, weights at your sides', kit: 'Two dumbbells', spares: { 'lower back': 'The weight hangs at your sides, not on your back.', shoulder: 'Your arms hang straight down.' }, last: 'Dec 8', cue: 'Sit down between your feet.', view: [0.62, 0.16, 1], far: 0.5 },
  { id: 'bodyweight-squat', name: 'Bodyweight squat', short: 'Squat', pattern: 'squat', file: 'back-squat', hold: 'nothing', needs: [], busy: null, loads: ['knee'], sets: 3, reps: 12, weight: null, gist: 'Same movement, no weight', kit: 'Only floor space', spares: { 'lower back': 'There is no weight on your back.', shoulder: 'Your arms hang straight down.' }, cue: 'Sit down between your feet.', view: [0.62, 0.16, 1], far: 0.5 },
  { id: 'reverse-lunge', name: 'Reverse lunge', short: 'Lunge', pattern: 'lunge', file: 'reverse-lunge', hold: 'as filed', needs: ['dumbbells'], busy: 'The dumbbells are taken', loads: ['knee'], sets: 3, reps: 8, eachLeg: true, weight: lb(15, true), gist: 'One leg at a time', kit: 'Two dumbbells', spares: { 'lower back': 'Your back stays close to upright.', shoulder: 'Your arms hang straight down.' }, last: 'Nov 24', cue: 'Drop straight down.', view: [1, 0.14, 1], far: 0.52 },
  { id: 'bodyweight-lunge', name: 'Bodyweight lunge', short: 'Lunge', pattern: 'lunge', file: 'reverse-lunge', hold: 'nothing', needs: [], busy: null, loads: ['knee'], sets: 3, reps: 10, eachLeg: true, weight: null, gist: 'One leg at a time', kit: 'Only floor space', spares: { 'lower back': 'Your back stays close to upright.', shoulder: 'Your arms hang straight down.' }, cue: 'Drop straight down.', view: [1, 0.14, 1], far: 0.52 },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', short: 'RDL', pattern: 'hinge', file: 'romanian-deadlift', hold: 'as filed', needs: ['barbell'], busy: 'The barbell is taken', loads: ['lower back'], sets: 3, reps: 10, weight: lb(75), gist: 'Hips go back, knees stay soft', kit: 'A barbell', spares: { knee: 'Your knees stay almost straight.', shoulder: 'Your arms hang straight down.' }, last: 'Dec 11', cue: 'Send your hips back.', view: [1.15, 0.16, 1], far: 0.5 },
  { id: 'dumbbell-rdl', name: 'Dumbbell Romanian deadlift', short: 'RDL', pattern: 'hinge', file: 'romanian-deadlift', hold: 'dumbbells', needs: ['dumbbells'], busy: 'The dumbbells are taken', loads: ['lower back'], sets: 3, reps: 10, weight: lb(25, true), gist: 'Hips go back, knees stay soft', kit: 'Two dumbbells', spares: { knee: 'Your knees stay almost straight.', shoulder: 'Your arms hang straight down.' }, cue: 'Send your hips back.', view: [1.15, 0.16, 1], far: 0.5 },
  { id: 'deadlift', name: 'Deadlift', short: 'Deadlift', pattern: 'floor pull', file: 'deadlift', hold: 'as filed', needs: ['barbell'], busy: 'The barbell is taken', loads: ['lower back'], sets: 3, reps: 6, weight: lb(115), gist: 'Lift the bar from the floor', kit: 'A barbell on the floor', spares: { knee: 'Your knees bend less than in a squat.', shoulder: 'Your arms hang straight down.' }, last: 'Dec 15', cue: 'Push the floor away.', view: [1, 0.18, 1], far: 0.02 },
  { id: 'bench-press', name: 'Bench press', short: 'Bench', pattern: 'press', file: 'bench-press', hold: 'as filed', needs: ['bench', 'barbell'], busy: 'The bench is taken', loads: ['shoulder', 'wrist', 'elbow'], sets: 3, reps: 8, weight: lb(85), gist: 'Bar to your chest and up', kit: 'A barbell and the bench', last: 'Friday', cue: 'Lower it with control.', view: [2.2, 0.42, 1], far: 0.5 },
  { id: 'dumbbell-bench', name: 'Dumbbell bench press', short: 'Bench', pattern: 'press', file: 'bench-press', hold: 'dumbbells', needs: ['bench', 'dumbbells'], busy: 'The bench is taken', loads: ['shoulder', 'elbow'], sets: 3, reps: 10, weight: lb(30, true), gist: 'Same movement, one weight in each hand', kit: 'Two dumbbells and a bench', spares: { wrist: 'Each hand can turn to where it is comfortable.' }, last: 'Dec 4', cue: 'Lower them together.', view: [2.2, 0.42, 1], far: 0.5 },
  { id: 'push-up', name: 'Push-up', short: 'Push-up', pattern: 'push-up', file: 'push-up', hold: 'as filed', needs: [], busy: null, loads: ['shoulder', 'wrist', 'elbow'], sets: 3, reps: 8, weight: null, gist: 'On the floor, no weight', kit: 'Only floor space', last: 'Dec 18', cue: 'Keep one long line.', view: [0.98, 0.2, 1], far: 0.5 },
  { id: 'overhead-press', name: 'Overhead press', short: 'Press', pattern: 'overhead', file: 'overhead-press', hold: 'as filed', needs: ['barbell'], busy: 'The barbell is taken', loads: ['shoulder', 'wrist', 'elbow', 'lower back'], sets: 3, reps: 8, weight: lb(45), gist: 'Standing, straight up', kit: 'A barbell', last: 'Dec 15', cue: 'Ribs down, legs still.', view: [0.55, 0.12, 1], far: 0.5 },
  { id: 'dumbbell-press', name: 'Dumbbell overhead press', short: 'Press', pattern: 'overhead', file: 'overhead-press', hold: 'dumbbells', needs: ['dumbbells'], busy: 'The dumbbells are taken', loads: ['shoulder', 'elbow', 'lower back'], sets: 3, reps: 10, weight: lb(15, true), gist: 'Standing, straight up', kit: 'Two dumbbells', spares: { wrist: 'Each hand can turn to where it is comfortable.' }, cue: 'Ribs down, legs still.', view: [0.55, 0.12, 1], far: 0.5 },
  { id: 'bent-over-row', name: 'Bent-over row', short: 'Row', pattern: 'row', file: 'bent-over-row', hold: 'as filed', needs: ['barbell'], busy: 'The barbell is taken', loads: ['lower back', 'elbow'], sets: 3, reps: 10, weight: lb(65), gist: 'Bar to your belly', kit: 'A barbell', last: 'Friday', cue: 'Pull toward your belly.', view: [1.05, 0.2, 1], far: 0.42 },
  { id: 'dumbbell-row', name: 'Dumbbell row', short: 'Row', pattern: 'row', file: 'bent-over-row', hold: 'dumbbells', needs: ['dumbbells'], busy: 'The dumbbells are taken', loads: ['lower back', 'elbow'], sets: 3, reps: 10, weight: lb(25, true), gist: 'Same movement, one weight in each hand', kit: 'Two dumbbells', last: 'Dec 1', cue: 'Pull toward your belly.', view: [1.05, 0.2, 1], far: 0.42 },
  { id: 'pull-up', name: 'Pull-up', short: 'Pull-up', pattern: 'pull-up', file: 'pull-up', hold: 'as filed', needs: ['pull-up bar'], busy: 'The bar is taken', loads: ['shoulder', 'elbow'], sets: 3, reps: 4, weight: null, gist: 'Hanging, pulling yourself up', kit: 'A pull-up bar', spares: { 'lower back': 'You hang straight instead of leaning over.' }, last: 'Nov 17', cue: 'Drive your elbows down.', view: [2.4, 0.1, 1], far: 0.5 },
  { id: 'biceps-curl', name: 'Biceps curl', short: 'Curl', pattern: 'curl', file: 'biceps-curl', hold: 'as filed', needs: ['dumbbells'], busy: 'The dumbbells are taken', loads: ['elbow'], sets: 3, reps: 10, weight: lb(15, true), gist: 'Arms only, standing tall', kit: 'Two dumbbells', spares: { 'lower back': 'You stand upright instead of leaning over.' }, last: 'Dec 18', cue: 'Lower slower than you lift.', view: [0.6, 0.12, 1], far: 0.45 },
];
export const moveOf = (id: string): Move => { const m = MOVES.find((x) => x.id === id); if (!m) throw new Error(`No movement called ${id}`); return m; };

/** Muscle groups in everyday words. Two groups may share a word. */
const WORD: Record<string, string> = {
  biceps: 'biceps', calves: 'calves', deltFront: 'front shoulders', deltRear: 'rear shoulders', deltSide: 'side shoulders', erectors: 'lower back', forearm: 'forearms',
  gluteMax: 'glutes', gluteMed: 'side glutes', hams: 'hamstrings', lats: 'lats', pecs: 'chest', quads: 'quads', rhomboids: 'mid back', serratus: 'side ribs', trapLower: 'lower traps', trapMid: 'mid back', trapUpper: 'upper traps', triceps: 'triceps', adductors: 'inner thighs',
};
type File = { hands: unknown; root: unknown; load: { kind: string; share: number }; muscles: { primary: string[]; secondary: string[]; stabilizer: string[] } };
const fileOf = (m: Move): File => EXERCISE_FILES[m.file] as File;
const words = (groups: readonly string[]): string[] => [...new Set(groups.map((g) => WORD[g] ?? g))];
export const list = (x: readonly string[]): string => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}`);
export const sentence = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);
export const mainMuscles = (m: Move): string[] => words(fileOf(m).muscles.primary);

/** What two movements have in common, what the new one adds, and what it leaves out. */
export function compareMuscles(from: Move, to: Move): { same: string[]; adds: string[]; leaves: string[] } {
  const a = fileOf(from).muscles, b = fileOf(to).muscles, had = words([...a.primary, ...a.secondary]), has = words([...b.primary, ...b.secondary]), main = words(b.primary);
  return { same: main.filter((x) => had.includes(x)), adds: main.filter((x) => !had.includes(x)), leaves: words(a.primary).filter((x) => !has.includes(x)) };
}

/** The exercise file the figure plays. Compared with another movement, only the shared main muscles are marked. */
export function figureFile(m: Move, against: Move | null): unknown {
  const f = fileOf(m), held = m.hold === 'nothing' || m.hold === 'dumbbells at sides'
    ? { ...f, root: { mode: 'stand', over: 'balance' }, hands: { mode: 'sides' }, elbows: [[0.35, 0, -1], [0.35, 0, -1]], load: m.hold === 'nothing' ? { kind: 'none', share: 0 } : { kind: 'dumbbells', share: 0.3 } } : f;
  if (!against) return held;
  const o = fileOf(against).muscles, had = words([...o.primary, ...o.secondary]), same = f.muscles.primary.filter((g) => had.includes(WORD[g] ?? g));
  return { ...held, muscles: { primary: same.length ? same : f.muscles.primary, secondary: [], stabilizer: [] } };
}
