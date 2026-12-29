// The sample workout: three movements the 3D person already knows, in the words a coach would use beside you.
export type MoveId = 'back-squat' | 'bench-press' | 'push-up';
export type Cue = Readonly<{
  /** What to do, short enough to read from the floor. */ say: string; /** One line more, opened by tapping the cue. */ more: string;
  /** The moment of the rep that shows it, 0 to 1, and what that moment is called. */ at: number; moment: string;
}>;
export type Move = Readonly<{
  id: MoveId; name: string; sets: number; reps: number; /** Null for bodyweight. */ kg: number | null; /** Seconds. */ rest: number;
  cues: readonly Cue[]; /** Where the camera stands: turn, height, closeness. */ view: readonly [number, number, number];
}>;

export const PLAN: readonly Move[] = [
  { id: 'back-squat', name: 'Back squat', sets: 3, reps: 8, kg: 40, rest: 90, view: [0.62, 0.14, 1.02], cues: [
    { say: 'Breathe in and brace', more: 'Tighten your middle before you move, and keep it tight all the way down.', at: 0.03, moment: 'Standing tall' },
    { say: 'Knees follow your toes', more: 'Sit down between your hips. Stop where your whole foot still stays flat.', at: 0.575, moment: 'Lowest point' },
    { say: 'Bar over the middle of your foot', more: 'Push the floor away. Let your hips and chest come up together.', at: 0.78, moment: 'On the way up' },
  ] },
  { id: 'bench-press', name: 'Bench press', sets: 3, reps: 8, kg: 30, rest: 90, view: [2.55, 0.5, 1.04], cues: [
    { say: 'Shoulder blades back and down', more: 'Squeeze them into the bench and keep them there for the whole set.', at: 0.03, moment: 'Arms straight' },
    { say: 'Bar to lower chest', more: 'Elbows about halfway between your sides and straight out.', at: 0.575, moment: 'Lowest point' },
    { say: 'Forearms upright', more: 'Press up with the bar over your wrists, your wrists over your elbows and your feet flat.', at: 0.78, moment: 'On the way up' },
  ] },
  { id: 'push-up', name: 'Push-up', sets: 2, reps: 10, kg: null, rest: 60, view: [0.86, 0.18, 1.04], cues: [
    { say: 'Head to heels in one line', more: 'Tighten your middle so your hips neither sag nor lift.', at: 0.03, moment: 'Arms straight' },
    { say: 'Elbows angle back', more: 'About halfway between your sides and straight out.', at: 0.595, moment: 'Lowest point' },
    { say: 'Push the floor away', more: 'Let your shoulder blades glide apart as you reach the top.', at: 0.96, moment: 'At the top' },
  ] },
];
export const KG_STEP = 2.5, MAX_REPS = 30, MAX_KG = 250, INTRO_REPS = 2;
export const totalSets = PLAN.reduce((n, m) => n + m.sets, 0);
