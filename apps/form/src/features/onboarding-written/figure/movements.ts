// The movements the figure can show, in the words the plan uses. Each one plays its own exercise file, so what stands on the
// page is always the movement that is named: a dumbbell squat is a dumbbell squat, never another lift in its place.
import anatomy from '../../../../assets/figure/anatomy.json';
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import bodyweightCalfRaise from './exercises/bodyweight-calf-raise.json';
import bodyweightSquat from './exercises/bodyweight-squat.json';
import bridge from './exercises/bridge.json';
import chairSquat from './exercises/chair-squat.json';
import dumbbellRdl from './exercises/dumbbell-rdl.json';
import dumbbellRow from './exercises/dumbbell-row.json';
import dumbbellSquat from './exercises/dumbbell-squat.json';
import floorPress from './exercises/floor-press.json';
import oneArmRow from './exercises/one-arm-row.json';

export type Movement = {
  id: string; name: string;
  /** Two or three plain points to think about while doing it. */ cues: readonly string[];
  /** Where the picture starts: turn round the body and height of the eye in radians, then closeness. */ view: readonly [yaw: number, pitch: number, zoom: number];
  /** The moment of the repetition, 0 to 1, that explains the movement best on its own. */ still: number;
  exercise: unknown;
};
const move = (id: string, name: string, cues: string[], view: Movement['view'], still: number, exercise: unknown = EXERCISE_FILES[id]): Movement => ({ id, name, cues, view, still, exercise });

export const MOVEMENTS: readonly Movement[] = [
  move('dumbbell-squat', 'Dumbbell squat', ['Sit down between your feet, as low as is comfortable.', 'Let your knees follow your toes.', 'Keep your whole foot on the floor.'], [0.85, 0.1, 1], 0.52, dumbbellSquat),
  move('bodyweight-squat', 'Bodyweight squat', ['Reach forward as you sit down.', 'Go as low as is comfortable.', 'Keep your whole foot on the floor.'], [0.85, 0.1, 1], 0.52, bodyweightSquat),
  move('chair-squat', 'Squat to a chair', ['Stand just in front of a sturdy chair.', 'Reach your hips back until you touch the seat.', 'Stand up without rocking forward.'], [1.05, 0.12, 1], 0.52, chairSquat),
  move('floor-press', 'Dumbbell floor press', ['Lie on the floor with your knees bent.', 'Lower until your upper arms touch the floor.', 'Press up, palms facing each other.'], [1.0, 0.3, 1], 0.52, floorPress),
  move('bridge', 'Glute bridge', ['Lie on your back with your knees bent.', 'Press through your heels to lift your hips.', 'Pause, then lower slowly.'], [1.2, 0.18, 1], 0.5, bridge),
  move('one-arm-row', 'One-arm row on a chair', ['Rest one hand on the seat of a sturdy chair.', 'Pull the dumbbell toward your hip.', 'Lower slowly, then change sides.'], [-0.95, 0.12, 1], 0.42, oneArmRow),
  move('dumbbell-rdl', 'Romanian deadlift with dumbbells', ['Push your hips back and keep your shins still.', 'Let your arms hang long, with the weights close to your legs.', 'Keep your back the same shape throughout.'], [1.05, 0.1, 1], 0.55, dumbbellRdl),
  move('dumbbell-row', 'Dumbbell row', ['Keep the angle of your back the same.', 'Pull the weights toward your hips.', 'Lower until your arms are long.'], [1.0, 0.12, 1], 0.42, dumbbellRow),
  move('push-up', 'Push-up', ['Keep one straight line from head to heels.', 'Lower your chest between your hands.', 'Push the floor away.'], [0.95, 0.16, 1], 0.5),
  move('calf-raise', 'Calf raise', ['Rise onto the balls of your feet.', 'Pause at the top.', 'Lower slowly until your heels touch.'], [0.75, 0.1, 1], 0.42, bodyweightCalfRaise),
  move('lateral-raise', 'Lateral raise', ['Raise your arms a little in front of you, not straight out.', 'Stop at shoulder height.', 'Keep your shoulders away from your ears.'], [0.42, 0.08, 1], 0.42),
  move('biceps-curl', 'Biceps curl', ['Keep your elbows beside your ribs.', 'Turn your palms up as you lift.', 'Lower more slowly than you lift.'], [0.6, 0.08, 1], 0.46),
  move('reverse-lunge', 'Reverse lunge', ['Step back and drop straight down.', 'Keep your front foot flat.', 'Push through the front foot to stand.'], [1.05, 0.1, 1], 0.55),
  move('back-squat', 'Back squat', ['Keep the bar over the middle of your feet.', 'Let your knees follow your toes.', 'Keep your whole foot on the floor.'], [0.7, 0.12, 1], 0.56),
  move('romanian-deadlift', 'Romanian deadlift', ['Push your hips back and keep your shins still.', 'Let the bar slide close to your thighs.', 'Keep your back the same shape throughout.'], [0.95, 0.12, 1], 0.55),
  move('bent-over-row', 'Bent-over row', ['Keep the angle of your back the same.', 'Pull the bar toward your belly.', 'Lead with your elbows.'], [0.95, 0.14, 1], 0.4),
  move('bench-press', 'Bench press', ['Keep both feet on the floor.', 'Lower the bar to your chest with control.', 'Press it up over your shoulders.'], [0.95, 0.3, 1], 0.5),
  move('overhead-press', 'Overhead press', ['Keep your ribs down and your legs still.', 'Move your chin back to let the bar pass.', 'Finish with the bar over the middle of your feet.'], [0.6, 0.08, 1], 0.45),
];

const BY_ID = new Map(MOVEMENTS.map((m) => [m.id, m]));
export const movement = (id: string): Movement | undefined => BY_ID.get(id);
/** Whether the figure truly shows this movement. */
export const hasFigure = (id: string): boolean => BY_ID.has(id);

/** Shown on every screen where the figure stands. The licence of the body scan asks for it. */
export const FIGURE_CREDIT: string = anatomy.attribution;
/** What was changed, and where the body itself comes from. For the page that opens from the credit. */
export const FIGURE_CREDIT_DETAIL = `${anatomy.modified} Body: ${anatomy.body}.`;
