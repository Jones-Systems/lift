// Sample workout for the ten workout layouts. Everything here is invented; nothing is sent or kept.
import type { MoveId } from '../../../variants/d/moves';

export type Item = {
  /** Stays the same when the movement is swapped, so logged sets keep their place. */ key: string;
  move: MoveId; name: string; sets: number; reps: number;
  /** Kilograms, or 0 for the body alone. */ weight: number; bodyweight?: boolean; each?: boolean; step: number;
  /** What was logged last time, or null when there is none. */ last: string | null;
};
export type Move = { name: string; reps: number; weight: number; bodyweight?: boolean; each?: boolean; step: number; last: string | null; cues: readonly [string, string, string]; needs: string; feel: string };

export const MOVES: Partial<Record<MoveId, Move>> = {
  'back-squat': { name: 'Back squat', reps: 10, weight: 40, step: 2.5, last: '10 at 37.5 kg', needs: 'Bar and rack', cues: ['Sit down between your feet', 'Keep your whole foot on the floor', 'Let your knees follow your toes'], feel: 'The front of your thighs should do most of the work.' },
  'bench-press': { name: 'Bench press', reps: 10, weight: 30, step: 2.5, last: '10 at 30 kg', needs: 'Bar and bench', cues: ['Bring the bar to your lower chest', 'Keep your forearms upright', 'Squeeze your shoulder blades into the bench'], feel: 'Your chest and the backs of your arms should do most of the work.' },
  'bent-over-row': { name: 'Bent-over row', reps: 12, weight: 30, step: 2.5, last: '12 at 27.5 kg', needs: 'Bar', cues: ['Pull toward your belly', 'Keep your back at one angle', 'Lead with your elbows'], feel: 'You should feel this across your upper back.' },
  'romanian-deadlift': { name: 'Romanian deadlift', reps: 10, weight: 40, step: 2.5, last: '10 at 40 kg', needs: 'Bar', cues: ['Send your hips back', 'Keep the bar close to your thighs', 'Hold your back in one long shape'], feel: 'You should feel a stretch down the backs of your thighs.' },
  'calf-raise': { name: 'Calf raise', reps: 12, weight: 8, each: true, step: 1, last: '12 at 8 kg each', needs: 'Two dumbbells', cues: ['Rise over your big toe', 'Pause at the top', 'Lower until your heels touch'], feel: 'Your calves should do the work.' },
  'push-up': { name: 'Push-up', reps: 8, weight: 0, bodyweight: true, step: 2.5, last: null, needs: 'No equipment', cues: ['Keep one long line from head to heels', 'Angle your elbows back', 'Lower with control'], feel: 'Your chest and the backs of your arms should do most of the work.' },
  'reverse-lunge': { name: 'Reverse lunge', reps: 8, weight: 6, each: true, step: 1, last: '8 at 6 kg each', needs: 'Two dumbbells', cues: ['Drop straight down between both feet', 'Keep your front foot flat', 'Let your front knee follow your toes'], feel: 'Your front leg should do most of the work.' },
  'overhead-press': { name: 'Overhead press', reps: 8, weight: 20, step: 2.5, last: '8 at 20 kg', needs: 'Bar', cues: ['Keep your ribs down', 'Finish with the bar over your shoulders', 'Keep your legs still'], feel: 'Your shoulders should do most of the work.' },
  'biceps-curl': { name: 'Biceps curl', reps: 12, weight: 6, each: true, step: 1, last: '12 at 6 kg each', needs: 'Two dumbbells', cues: ['Keep your elbows beside your ribs', 'Turn your palms up as you lift', 'Lower slower than you lift'], feel: 'The fronts of your upper arms should do the work.' },
  deadlift: { name: 'Deadlift', reps: 6, weight: 50, step: 2.5, last: '6 at 50 kg', needs: 'Bar', cues: ['Push the floor away', 'Keep the bar against your legs', 'Finish tall without leaning back'], feel: 'Your hips and the backs of your legs should do most of the work.' },
};
export const moveOf = (id: MoveId): Move => MOVES[id]!;

/** What each movement can be swapped for, with the reason someone might pick it. */
export const SWAPS: Partial<Record<MoveId, readonly { id: MoveId; why: string }[]>> = {
  'back-squat': [{ id: 'reverse-lunge', why: 'Dumbbells, no rack' }, { id: 'deadlift', why: 'Legs and hips, no rack' }],
  'reverse-lunge': [{ id: 'back-squat', why: 'Both feet on the floor' }, { id: 'deadlift', why: 'Legs and hips, no rack' }],
  'bench-press': [{ id: 'push-up', why: 'No bench needed' }, { id: 'overhead-press', why: 'Standing, same bar' }],
  'push-up': [{ id: 'bench-press', why: 'Lying on a bench' }, { id: 'overhead-press', why: 'Standing' }],
  'bent-over-row': [{ id: 'biceps-curl', why: 'Standing upright' }, { id: 'deadlift', why: 'Same bar' }],
  'romanian-deadlift': [{ id: 'deadlift', why: 'Starts from the floor' }, { id: 'reverse-lunge', why: 'Dumbbells, no bar' }],
  'calf-raise': [{ id: 'reverse-lunge', why: 'Same dumbbells, whole leg' }, { id: 'biceps-curl', why: 'Same dumbbells, for arms' }],
  'overhead-press': [{ id: 'push-up', why: 'No bar needed' }, { id: 'bench-press', why: 'Lying on a bench' }],
  'biceps-curl': [{ id: 'bent-over-row', why: 'Back and arms together' }, { id: 'calf-raise', why: 'Same dumbbells, for legs' }],
  deadlift: [{ id: 'romanian-deadlift', why: 'Starts from standing' }, { id: 'reverse-lunge', why: 'Dumbbells, no bar' }],
};

export const itemFrom = (key: string, id: MoveId, sets: number): Item => {
  const { name, reps, weight, bodyweight, each, step, last } = moveOf(id);
  return { key, move: id, name, sets, reps, weight, bodyweight, each, step, last };
};
export const WORKOUT = {
  name: 'Full-body strength', minutes: 35,
  items: [itemFrom('a', 'back-squat', 3), itemFrom('b', 'bench-press', 3), itemFrom('c', 'bent-over-row', 3), itemFrom('d', 'romanian-deadlift', 1), itemFrom('e', 'calf-raise', 1)],
};
/** About how long one set takes with its rest, from the plan's own total. */
export const MINUTES_PER_SET = WORKOUT.minutes / WORKOUT.items.reduce((n, i) => n + i.sets, 0);
export const REST_SECONDS = 90;

export const TITLES = [
  '1. One cue at a time', '2. Reps left, weight right', '3. The whole workout, open', '4. Along the clock', '5. A conversation',
  '6. Everything under your thumb', '7. Prop the phone up', '8. Cues on soft light', '9. Two still moments', '10. Open list, settled',
] as const;
