// What the first check asks someone to do, in the library's own shape so the same person can show it. These are not in the library's list.
// Design draft: a physical therapist has not read the steps.
import type { MovementItem, Muscle } from '../contract';

const care = 'Stop if you feel pain, or if you feel unwell.';
const item = (id: string, name: string, everyday: string, steps: string[], cues: string[], works: [main: Muscle[], also: Muscle[], steady: Muscle[]], more: Partial<MovementItem> = {}): MovementItem => ({
  id, name, everyday, steps, cues, care, family: 'middle', level: 1, gear: [], loadLabel: 'Bodyweight', start: { sets: 1, reps: 1 }, words: [], main: works[0], also: works[1], steady: works[2], ...more,
});
const sides = (make: (side: 'left' | 'right') => MovementItem) => [make('left'), make('right')];

export const checkMoves: MovementItem[] = [
  item('check-shoulders', 'Arms overhead', 'The reach you use for a high shelf.',
    ['Stand with your back to a wall, heels a small step in front of it.', 'Raise both arms in front of you, thumbs leading, elbows straight.', 'Go as high as is comfortable and see where your thumbs get to.'],
    ['Keep your lower back where it is.', 'Breathe out as your arms go up.'], [['shoulders'], ['upper-back'], ['middle']], { family: 'back', gear: ['wall'] }),
  ...sides((side) => item(`check-hips-${side}`, `${side === 'left' ? 'Left' : 'Right'} knee up`, 'The lift you use for a high step or getting into a car.',
    ['Stand tall beside a counter with one hand on it.', `Lift your ${side} knee as high as is comfortable.`, 'Look down and see where it stops, next to your hip.'],
    ['Stand tall. Don’t lean back.', 'Keep your hand on the counter.'], [['front-thighs'], ['middle'], ['glutes', 'calves']], { family: 'hips', perSide: true })),
  ...sides((side) => item(`check-ankles-${side}`, `${side === 'left' ? 'Left' : 'Right'} knee to the wall`, 'The bend you use for stairs, squats and low chairs.',
    [`Face a wall with your ${side} foot forward and your hands on the wall.`, 'Keep that heel down and bend the knee until it touches the wall.', 'Move the foot back a little and try again. Stop at the last place your knee still touches.'],
    ['Keep your heel down.', 'Point your knee over your toes.'], [['calves'], ['front-thighs'], ['glutes']], { family: 'legs', gear: ['wall'], perSide: true })),
  ...sides((side) => item(`check-balance-${side}`, `Stand on your ${side} leg`, 'What you do on every stair and every curb.',
    ['Stand beside a counter with one hand just above it.', `Lift your other foot, so you stand on your ${side} leg.`, 'Stay up to ten seconds. Touch the counter or put your foot down whenever you need to.'],
    ['Look at one spot ahead of you.', 'Touching the counter is fine.'], [['glutes'], ['calves'], ['middle']], { family: 'legs', perSide: true, start: { sets: 1, seconds: 10 } })),
  item('check-pushup', 'Push-up at a counter', 'The push you use for a heavy door or getting up off the floor.',
    ['Put your hands on a counter that can’t move, a little wider than your shoulders.', 'Step back until your body is one straight line.', 'Bend your elbows, bring your chest toward the edge, then push away.'],
    ['Move as one piece.', 'Stop while you could still do a few more.'], [['chest'], ['back-arms', 'shoulders'], ['middle']], { family: 'chest', start: { sets: 2, reps: 6 } }),
  ...sides((side) => item(`check-side-${side}`, side === 'left' ? 'Side hold, knees down' : 'Side hold on your right', 'Keeps you upright when you carry a bag on one side.',
    [`Lie on your ${side} side with your elbow under your shoulder and your knees bent.`, 'Lift your hips until shoulders, hips and knees make one line.', 'Hold and keep breathing. Come down when it gets hard to keep the line.'],
    ['Push the floor away with your elbow.', 'Keep breathing.'], [['middle'], ['glutes', 'shoulders'], ['upper-back']], { perSide: true, start: { sets: 3, seconds: 8 } })),
  ...sides((side) => item(`check-lean-${side}`, 'Side hold at a wall', 'The same hold, without getting down on the floor.',
    [`Stand with your ${side} side to a wall and your forearm on it.`, 'Move your feet away from the wall until your body leans in one straight line.', 'Hold and keep breathing. Step in when you have had enough.'],
    ['Stay long, from your ear to your ankle.', 'Keep breathing.'], [['middle'], ['glutes', 'shoulders'], ['upper-back']], { gear: ['wall'], perSide: true, start: { sets: 3, seconds: 8 } })),
];
