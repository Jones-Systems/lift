// The exercises both themed apps draw from. Fictional demo content written for Form; every entry has an authored clip
// in features/shared/figure, so nothing here is ever shown without its real movement.
import { exerciseClips } from '../../features/shared/figure/exercises';
import type { CompiledClip } from '../../features/shared/figure/clip';

export type ExerciseId =
  | 'goblet-squat' | 'split-squat' | 'floor-press' | 'push-up' | 'wall-push-up' | 'overhead-press' | 'one-arm-row'
  | 'bicep-curl' | 'romanian-deadlift' | 'glute-bridge' | 'calf-raise' | 'dead-bug' | 'plank';
/** What the hands hold, so a renderer can draw it. `goblet` is one dumbbell held upright at the chest. */
export type HeldLoad = 'none' | 'goblet' | 'pair' | 'single';
export type Area = 'legs' | 'push' | 'pull' | 'core';

export type Exercise = Readonly<{
  id: ExerciseId;
  name: string;
  /** Fits a chart label or a small mark. */
  short: string;
  clip: CompiledClip;
  area: Area;
  held: HeldLoad;
  /** Weight is per hand, so it counts twice in total weight lifted. */
  each: boolean;
  /** What a "rep" is called: most are reps, a plank counts seconds. */
  unit: 'reps' | 'seconds';
  /** The one line that stays on screen while logging. */
  cue: string;
  /** Three plain steps: set up, move, finish. */
  steps: readonly [string, string, string];
  /** What it helps with in daily life. */
  why: string;
  reps: number;
  kg: number;
  swaps: readonly ExerciseId[];
}>;

const make = (exercise: Omit<Exercise, 'clip'>, clip: string): Exercise => ({ ...exercise, clip: exerciseClips[clip] });

export const EXERCISES: Readonly<Record<ExerciseId, Exercise>> = {
  'goblet-squat': make({
    id: 'goblet-squat', name: 'Goblet squat', short: 'Squat', area: 'legs', held: 'goblet', each: false, unit: 'reps',
    cue: 'Sit between your feet.',
    steps: ['Hold one dumbbell upright at your chest.', 'Sit down between your feet, chest tall.', 'Press the floor away to stand.'],
    why: 'Makes chairs, stairs and gardening feel easier.', reps: 10, kg: 12, swaps: ['split-squat', 'glute-bridge'],
  }, 'squat'),
  'split-squat': make({
    id: 'split-squat', name: 'Split squat', short: 'Split squat', area: 'legs', held: 'none', each: false, unit: 'reps',
    cue: 'Drop straight down.',
    steps: ['Take one long step and keep both feet still.', 'Lower the back knee toward the floor.', 'Push through the front foot to rise.'],
    why: 'Builds balance for steps and curbs.', reps: 8, kg: 0, swaps: ['goblet-squat', 'glute-bridge'],
  }, 'split-squat'),
  'floor-press': make({
    id: 'floor-press', name: 'Dumbbell floor press', short: 'Press', area: 'push', held: 'pair', each: true, unit: 'reps',
    cue: 'Lower with control.',
    steps: ['Lie back, knees bent, dumbbells over your chest.', 'Lower until your elbows touch the floor.', 'Press up without locking hard.'],
    why: 'For pushing doors, carts and yourself up.', reps: 10, kg: 8, swaps: ['push-up', 'wall-push-up', 'overhead-press'],
  }, 'floor-press'),
  'push-up': make({
    id: 'push-up', name: 'Push-up', short: 'Push-up', area: 'push', held: 'none', each: false, unit: 'reps',
    cue: 'Move as one long line.',
    steps: ['Hands under your shoulders, body long.', 'Lower your chest toward the floor.', 'Push the floor away.'],
    why: 'Strong arms, chest and middle together.', reps: 8, kg: 0, swaps: ['wall-push-up', 'floor-press'],
  }, 'push-up'),
  'wall-push-up': make({
    id: 'wall-push-up', name: 'Wall push-up', short: 'Wall push-up', area: 'push', held: 'none', each: false, unit: 'reps',
    cue: 'Step back to make it harder.',
    steps: ['Stand an arm away, hands on the wall.', 'Bend your elbows and lean in.', 'Push back to tall.'],
    why: 'A kind start for shoulders and wrists.', reps: 12, kg: 0, swaps: ['push-up', 'floor-press'],
  }, 'wall-push-up'),
  'overhead-press': make({
    id: 'overhead-press', name: 'Overhead press', short: 'Overhead press', area: 'push', held: 'pair', each: true, unit: 'reps',
    cue: 'Reach for the ceiling.',
    steps: ['Dumbbells at your shoulders, feet steady.', 'Press up until your arms are long.', 'Bring them back slowly.'],
    why: 'For high shelves and overhead bins.', reps: 8, kg: 6, swaps: ['floor-press', 'wall-push-up'],
  }, 'overhead-press'),
  'one-arm-row': make({
    id: 'one-arm-row', name: 'One-arm dumbbell row', short: 'Row', area: 'pull', held: 'single', each: false, unit: 'reps',
    cue: 'Pull toward your hip.',
    steps: ['Hinge forward, one hand on your front knee.', 'Pull the dumbbell toward your hip.', 'Lower until your arm is long.'],
    why: 'Helps you carry bags and sit taller.', reps: 12, kg: 10, swaps: ['bicep-curl'],
  }, 'supported-row'),
  'bicep-curl': make({
    id: 'bicep-curl', name: 'Biceps curl', short: 'Curl', area: 'pull', held: 'pair', each: true, unit: 'reps',
    cue: 'Keep your elbows still.',
    steps: ['Stand tall, palms facing forward.', 'Curl the dumbbells to your shoulders.', 'Lower all the way.'],
    why: 'For lifting groceries and grandkids.', reps: 10, kg: 6, swaps: ['one-arm-row'],
  }, 'bicep-curl'),
  'romanian-deadlift': make({
    id: 'romanian-deadlift', name: 'Romanian deadlift', short: 'Deadlift', area: 'legs', held: 'pair', each: true, unit: 'reps',
    cue: 'Send your hips back.',
    steps: ['Stand tall, dumbbells at your thighs.', 'Send your hips back, back long.', 'Squeeze and stand up.'],
    why: 'Teaches your back and hips to share the lift.', reps: 10, kg: 14, swaps: ['glute-bridge', 'split-squat'],
  }, 'romanian-deadlift'),
  'glute-bridge': make({
    id: 'glute-bridge', name: 'Glute bridge', short: 'Bridge', area: 'legs', held: 'none', each: false, unit: 'reps',
    cue: 'Lift from your hips.',
    steps: ['Lie back, feet flat and close.', 'Lift your hips into one long line.', 'Lower gently.'],
    why: 'Wakes up hips after a day of sitting.', reps: 12, kg: 0, swaps: ['romanian-deadlift', 'split-squat'],
  }, 'glute-bridge'),
  'calf-raise': make({
    id: 'calf-raise', name: 'Standing calf raise', short: 'Calf raise', area: 'legs', held: 'none', each: false, unit: 'reps',
    cue: 'Rise, pause, lower.',
    steps: ['Stand tall, a wall nearby if you like.', 'Rise onto the balls of your feet.', 'Pause, then lower slowly.'],
    why: 'Springier steps and steadier ankles.', reps: 12, kg: 0, swaps: ['split-squat', 'goblet-squat'],
  }, 'calf-raise'),
  'dead-bug': make({
    id: 'dead-bug', name: 'Dead bug', short: 'Dead bug', area: 'core', held: 'none', each: false, unit: 'reps',
    cue: 'Keep your back heavy.',
    steps: ['Lie back, arms up, knees over hips.', 'Reach one arm and the opposite leg away.', 'Come back and change sides.'],
    why: 'A steady middle that protects your back.', reps: 8, kg: 0, swaps: ['plank'],
  }, 'dead-bug'),
  plank: make({
    id: 'plank', name: 'Forearm plank', short: 'Plank', area: 'core', held: 'none', each: false, unit: 'seconds',
    cue: 'Breathe and stay long.',
    steps: ['Forearms down, elbows under shoulders.', 'Lift into one long line.', 'Breathe until time is up.'],
    why: 'Endurance for standing and walking tall.', reps: 30, kg: 0, swaps: ['dead-bug'],
  }, 'forearm-plank'),
};
export const EXERCISE_IDS = Object.keys(EXERCISES) as ExerciseId[];

/** `12 kg`, `8 kg each` or `bodyweight`: the only way either theme says a load. */
export function loadText(id: ExerciseId, kg: number): string {
  if (kg <= 0) return 'bodyweight';
  return `${numberText(kg)} kg${EXERCISES[id].each ? ' each' : ''}`;
}
/** `10 reps` or `30 seconds`. */
export function repsText(id: ExerciseId, reps: number): string {
  const unit = EXERCISES[id].unit;
  return `${reps} ${reps === 1 ? unit.slice(0, -1) : unit}`;
}
/** `10 × 12 kg`, `12 reps, bodyweight`. */
export function setText(id: ExerciseId, set: { reps: number; kg: number }): string {
  return set.kg > 0 ? `${set.reps} × ${loadText(id, set.kg)}` : `${repsText(id, set.reps)}, bodyweight`;
}
export function setVolume(id: ExerciseId, set: { reps: number; kg: number }): number {
  return EXERCISES[id].unit === 'seconds' ? 0 : set.reps * set.kg * (EXERCISES[id].each ? 2 : 1);
}
/** Whole or half kilograms without a trailing zero; thousands separated. */
export function numberText(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const [whole, fraction] = String(rounded).split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? `.${fraction}` : '');
}

/** Exercise snacks: a few minutes, no kit, no changing. They count toward minutes and never toward weight lifted. */
export type Snack = Readonly<{ id: string; name: string; minutes: number; exerciseId: ExerciseId; line: string }>;
export const SNACKS: readonly Snack[] = [
  { id: 'kettle', name: 'Kettle calf raises', minutes: 2, exerciseId: 'calf-raise', line: 'While the kettle boils.' },
  { id: 'wall', name: 'Wall push-ups', minutes: 3, exerciseId: 'wall-push-up', line: 'Any wall will do.' },
  { id: 'bridge', name: 'Morning bridges', minutes: 4, exerciseId: 'glute-bridge', line: 'Before you leave the bed.' },
];
