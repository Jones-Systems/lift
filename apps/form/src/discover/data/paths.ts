import type { MovementItem, Step } from '../contract';

/**
 * The ways movements lead to each other, gentlest first. Only real steps are here: the same kind of movement, asking for more.
 * A movement that is merely similar, or whose next step this library does not have, stands on its own and says so.
 * Written for this library and not checked by a trainer or a clinician.
 *
 * Steps the library would need to fill what is missing:
 * - between push-up and one-arm push-up: a close-hands push-up, and a one-arm push-up with the hand on a bench
 * - after single-leg deadlift: the same with a dumbbell. After single-leg calf raise: the same off a step
 * - after bent-over row: a bodyweight row under a bar, then a pull-up (Extreme)
 * - Extreme for hips: a Nordic hamstring lower. For shoulders: a handstand push-up. For the core: a dragon flag
 */
type Link = { /** What changes going up. */ up: string; /** When to move up. */ ready: string; /** What changes going back. */ down: string; /** When to go back. */ back: string };
type Path = [first: string, ...rest: [Link, string][]];

const paths: Path[] = [
  ['sit-to-stand',
    [{ up: 'Take the chair away and hold yourself up at the bottom.', ready: 'You can stand without your hands and sit without dropping, every time.', down: 'A chair catches you, so you can rest between each one.', back: 'You lose your balance at the bottom, or your heels lift.' }, 'bodyweight-squat'],
    [{ up: 'Hold a dumbbell at your chest to give your legs more to lift.', ready: 'All your sets feel smooth and you could do a few more.', down: 'Put the dumbbell down and reach your arms forward for balance.', back: 'The weight pulls you forward, or your last ones get rushed.' }, 'goblet-squat'],
    [{ up: 'One leg does the work, with a chair to sit back onto.', ready: 'A heavier dumbbell feels steady and both legs share the work evenly.', down: 'Both feet share the lift, and you hold a weight instead.', back: 'You drop onto the seat, or your knee drifts inward.' }, 'single-leg-sit'],
    [{ up: 'No chair. You go lower and hold yourself there on one leg.', ready: 'You can sit down slowly and rise on either leg without a wobble. This step often takes months.', down: 'A chair behind you sets how far you go, and catches you.', back: 'Your heel lifts, or you need to push off with the other foot.' }, 'single-leg-squat']],
  ['step-up',
    [{ up: 'Sink lower, with one foot in front and one behind.', ready: 'You can step up without pushing off the back foot, on both sides.', down: 'Step up onto something low, so your legs bend less.', back: 'Your front heel lifts, or the back knee lands hard.' }, 'split-squat'],
    [{ up: 'Step back and return each time, so balance joins in.', ready: 'You can go down and up without your feet or knees wobbling.', down: 'Your feet stay where they are and you move up and down.', back: 'You have to catch yourself when you step.' }, 'reverse-lunge']],
  ['calf-raise',
    [{ up: 'Let one leg do all the lifting.', ready: 'You rise all the way up, pause, and lower slowly through every set.', down: 'Share the lift between both feet.', back: 'You only get partway up, or your ankle rolls outward.' }, 'single-leg-calf-raise']],
  ['hip-hinge',
    [{ up: 'The same movement with a dumbbell in each hand.', ready: 'Your back stays long and the bend comes from your hips every time.', down: 'Leave the weights and rest your hands on your hips.', back: 'Your back rounds, or you feel it in your lower back more than your legs.' }, 'dumbbell-hinge'],
    [{ up: 'Put the weights down and balance on one leg.', ready: 'The weights stay close to your legs and your back stays long to the last one.', down: 'Keep both feet down, so balance is easy.', back: 'Your hips turn to the side, or you keep touching down.' }, 'single-leg-deadlift']],
  ['glute-bridge',
    [{ up: 'Stay up, and lift one foot at a time.', ready: 'You can hold your hips high for a few breaths without a cramp.', down: 'Both feet stay down the whole time.', back: 'Your hips drop each time a foot leaves the floor.' }, 'bridge-march'],
    [{ up: 'Lower and lift all the way with one foot down.', ready: 'Your hips stay level as you change feet, through every set.', down: 'Your hips stay up, and each foot only leaves the floor for a moment.', back: 'One side of your hips dips, or the back of your leg cramps.' }, 'single-leg-bridge']],
  ['wall-push-up',
    [{ up: 'Hands on a bench, so your arms take more of your weight.', ready: 'Your chest nears the wall and you push away smoothly through every set.', down: 'Stand up and push from a wall, which is much lighter.', back: 'Your hips sag, or your shoulders creep up to your ears.' }, 'incline-push-up'],
    [{ up: 'Hands on the floor, with your knees down to help.', ready: 'Your body stays in one line from head to heels to the last one.', down: 'Hands on a bench takes some weight off your arms.', back: 'You can only bend your elbows a little.' }, 'knee-push-up'],
    [{ up: 'Lift your knees, so your whole body comes along.', ready: 'Your chest comes close to the floor and your hips move with it.', down: 'Knees down, so you lift less of your weight.', back: 'Your hips sag or lead the way up.' }, 'push-up'],
    [{ up: 'One hand on the floor, and feet wide to balance you.', ready: 'Full push-ups with your hands close together feel easy. This is a big step and often takes many months.', down: 'Both hands share your weight again.', back: 'Your body twists, or your shoulder feels strained.' }, 'one-arm-push-up']],
  ['supported-row',
    [{ up: 'No bench to lean on, so your back holds you steady too.', ready: 'Your trunk stays still while your arm moves, on both sides.', down: 'Lean on a bench and row one arm at a time.', back: 'Your lower back tires before your arms do, or you swing.' }, 'bent-over-row']],
  ['back-lift',
    [{ up: 'Reach your arms out in front, so there is more to lift.', ready: 'You can pause at the top for a breath and your neck stays easy.', down: 'Arms by your sides make you lighter to lift.', back: 'You feel a pinch in your lower back, or you have to jerk up.' }, 'long-arm-back-lift']],
  ['triceps-kickback',
    [{ up: 'Hold one weight overhead, for a longer reach.', ready: 'Your upper arms stay still, and reaching overhead is comfortable.', down: 'Keep your arms low, with a light weight in each hand.', back: 'Your back arches, or overhead feels tight.' }, 'overhead-triceps']],
  ['standing-march',
    [{ up: 'Hold a weight in one hand as you step.', ready: 'You can lift each knee slowly without holding on.', down: 'The same steps with your hands free.', back: 'You lean toward the weight, or away from it.' }, 'suitcase-carry']],
  ['toe-taps',
    [{ up: 'Reach the whole leg long, with the opposite arm.', ready: 'Your back stays settled on the floor as each foot taps.', down: 'Knees stay bent and your arms rest on the floor.', back: 'Your back lifts off the floor as you reach.' }, 'dead-bug']],
  ['knee-plank',
    [{ up: 'Lift your knees and balance on your toes.', ready: 'You can hold one straight line for the whole time and breathe easily.', down: 'Rest your knees on the floor and hold the same line.', back: 'Your hips sink, or you hold your breath.' }, 'forearm-plank'],
    [{ up: 'Lift one foot at a time while you hold.', ready: 'You finish every hold still and breathing easily.', down: 'Both feet stay down.', back: 'Your hips rock from side to side.' }, 'plank-leg-lift']],
];

/** For a movement with no next step here: how to change the movement itself. */
export const alone: Record<string, { easier: string; harder: string }> = {
  'wall-sit': { easier: 'Slide up the wall, so your knees bend less.', harder: 'Slide a little lower, or stay a few breaths longer.' },
  'side-leg-lift': { easier: 'Hold a counter and lift only a little.', harder: 'Let go of the counter and lower more slowly.' },
  'floor-press': { easier: 'Choose lighter dumbbells, or press one arm at a time.', harder: 'Choose a heavier pair, or lower more slowly.' },
  'reverse-fly': { easier: 'Use no weights at all and open your arms the same way.', harder: 'Pause with your arms wide before you lower.' },
  'overhead-press': { easier: 'Sit on a sturdy chair, or press one arm at a time.', harder: 'Choose a slightly heavier pair, or lower more slowly.' },
  'side-raise': { easier: 'Bend your elbows, or lift only partway.', harder: 'Pause at shoulder height, then lower slowly.' },
  'hammer-curl': { easier: 'Choose a lighter pair, or lift one arm at a time.', harder: 'Choose a heavier pair, or lower more slowly.' },
  'bicep-curl': { easier: 'Choose a lighter pair, or turn your thumbs up, which often feels easier.', harder: 'Choose a heavier pair, or lower more slowly.' },
  'bird-dog': { easier: 'Move only the leg, with both hands down.', harder: 'Stay long for a slow breath before you change sides.' },
};

const neighbours: Record<string, Pick<MovementItem, 'easier' | 'harder'>> = {};
for (const [first, ...rest] of paths) {
  let below = first;
  for (const [{ up, ready, down, back }, above] of rest) {
    const higher: Step = { id: above, how: up, when: ready }, lower: Step = { id: below, how: down, when: back };
    neighbours[below] = { ...neighbours[below], harder: higher };
    neighbours[above] = { ...neighbours[above], easier: lower };
    below = above;
  }
}
/** The step before and the step after, each with what changes and when to take it. */
export const stepsFrom = (id: string) => neighbours[id] ?? {};
const pathIds = paths.map(([first, ...rest]) => [first, ...rest.map(([, id]) => id)]);
/** Every step of the path a movement is on, gentlest first. Just itself when it stands alone. */
export const pathOf = (id: string) => pathIds.find(ids => ids.includes(id)) ?? [id];
