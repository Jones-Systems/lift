// The exercises the host shows, in the shared figure's movement format. All but the lunge stand on the same feet as the
// gestures, so the figure goes from talking to moving without a step.
import { EASY_ARMS, FEET, NO_LOAD } from './gestures';

const stand = { mode: 'stand', over: 'balance' };
const bells = (share: number) => ({ kind: 'dumbbells', share });
const base = { version: 2, root: stand, load: NO_LOAD, feet: FEET, targets: {}, sources: [] };
/** From arms at the sides to arms held out in front, to balance the hips as they go back. */
const REACH = { mode: 'free', elevation: [8, 118], plane: [[0, 26], [0.3, 66], [1, 80]], rotation: [-4, 4], bend: [13, 10], pronation: [80, 100] };
const LEGS = { primary: ['quads', 'gluteMax'], secondary: ['adductors'], stabilizer: ['hams', 'calves', 'gluteMed', 'abs', 'erectors'] };
const HINGE = { primary: ['hams', 'gluteMax'], secondary: ['erectors', 'adductors'], stabilizer: ['quads', 'abs', 'lats'] };
const PRESS = { primary: ['deltFront', 'deltSide'], secondary: ['triceps', 'trapUpper', 'serratus'], stabilizer: ['trapLower', 'abs', 'erectors', 'cuff'] };

/** An upper arm that swings from `from` to `to` degrees behind the trunk, a little out to the side. It passes straight through hanging, where angles alone would spin. */
function rowing(from: number, to: number, start: number, end: number): { elevation: [number, number][]; plane: [number, number][] } {
  const at = Array.from({ length: 11 }, (_, i) => i / 10), deg = 180 / Math.PI;
  const aim = (d: number) => { const a = (from + (to - from) * d) / deg, x = start + (end - start) * d; return [Math.atan2(Math.hypot(x, Math.sin(a)), Math.cos(a)) * deg, Math.atan2(-Math.sin(a), x) * deg]; };
  return { elevation: at.map((d) => [d, aim(d)[0]]), plane: at.map((d) => [d, aim(d)[1]]) };
}

export const sitToStand = {
  ...base, id: 'on2-sit-to-stand', name: 'Sit to stand', group: 'Squat', hands: REACH,
  tempo: { first: 'lower', start: 0.3, out: 2.2, end: 0.7, back: 1.9 },
  pose: { knee: [8, 95.5], pelvis: [[0, 2], [0.5, 22], [1, 28]], lumbar: [0, 11], neck: [0, -30], retract: [3, -5], elevate: [0.5, 3] },
  muscles: LEGS, cues: ['Reach forward and send your hips back', 'Sit down softly, no rush', 'Press through your feet to stand tall'],
};

export const squat = {
  ...base, id: 'on2-squat', name: 'Bodyweight squat', group: 'Squat', hands: REACH,
  tempo: { first: 'lower', start: 0.3, out: 2, end: 0.25, back: 1.7 },
  pose: { knee: [8, 108], pelvis: [2, 23], lumbar: [0, 13], neck: [0, -28], retract: [3, -5], elevate: [0.5, 3] },
  muscles: LEGS, cues: ['Sit back as if into a low chair', 'Knees follow your toes', 'Whole foot stays on the floor'],
};

export const frontSquat = {
  ...base, id: 'on2-front-squat', name: 'Dumbbell front squat', group: 'Squat', load: bells(0.2),
  hands: { mode: 'free', elevation: [30, 36], plane: [66, 70], rotation: 18, bend: [134, 133], pronation: 70 },
  tempo: { first: 'lower', start: 0.3, out: 2.1, end: 0.2, back: 1.8 },
  pose: { knee: [6, 108], pelvis: [2, 20], lumbar: [0, 10], neck: [0, -24], retract: 2, elevate: 0, wrist: -3 },
  muscles: { ...LEGS, stabilizer: [...LEGS.stabilizer, 'deltFront', 'biceps'] }, cues: ['Rest the weights by your shoulders', 'Chest up as you sit down', 'Knees follow your toes'],
};

export const hinge = {
  ...base, id: 'on2-hinge', name: 'Hip hinge', group: 'Hinge',
  hands: { mode: 'free', elevation: [[0, 8], [0.3, 20], [0.65, 28], [1, 40]], plane: [[0, 26], [0.3, 84], [1, 90]], rotation: [[0, -4], [0.3, -13], [1, -16]], bend: [[0, 13], [0.3, 13], [1, 8]], pronation: [[0, 80], [0.3, 140], [1, 160]] },
  tempo: { first: 'lower', start: 0.3, out: 2, end: 0.4, back: 1.8 },
  pose: { knee: [[0, 6], [0.4, 20], [1, 24]], pelvis: [[0, 2], [0.5, 27], [1, 56]], lumbar: [0, 5], neck: [0, -24], retract: 2, wrist: [0, 14] },
  muscles: HINGE, cues: ['Push your hips back to the wall behind you', 'Let your hands slide down your thighs', 'Keep your back long'],
};

export const dbHinge = {
  ...base, id: 'on2-db-hinge', name: 'Dumbbell hip hinge', group: 'Hinge', load: bells(0.3),
  hands: { mode: 'free', elevation: [14, 58], plane: [[0, 40], [0.3, 66], [1, 82]], rotation: [-20, -6], bend: [12, 6], pronation: [110, 130] },
  tempo: { first: 'lower', start: 0.3, out: 2.1, end: 0.35, back: 1.9 },
  pose: { knee: [[0, 6], [0.4, 21], [1, 25]], pelvis: [[0, 2], [0.5, 28], [1, 58]], lumbar: [0, 5], neck: [0, -20], retract: 2, wrist: 8 },
  muscles: { ...HINGE, stabilizer: [...HINGE.stabilizer, 'forearm', 'trapMid'] }, cues: ['Push your hips back, knees soft', 'Weights stay close to your legs', 'Keep your back long'],
};

/** The feet under the hips, so the step back runs straight. */
const HIP_WIDTH = 1;
export const lunge = {
  ...base, id: 'on2-lunge', name: 'Reverse lunge', group: 'Lunge', hands: { mode: 'free', elevation: [8, 12], plane: [26, 40], rotation: -4, bend: [13, 26], pronation: 80 },
  tempo: { first: 'lower', start: 0.3, out: 2.2, end: 0.25, back: 1.9 },
  feet: {
    width: HIP_WIDTH, toeOut: 3,
    rear: {
      back: [[0, 0], [0.12, 0.053], [0.25, 0.397], [0.37, 0.719], [0.48, 0.895], [0.58, 1.046], [0.75, 1.046], [1, 1.046]], lift: 0.05,
      heel: [[0, 0], [0.12, 22], [0.25, 58], [0.37, 75], [0.48, 75], [0.58, 73], [0.75, 64], [1, 56]],
      shift: [[0, 0], [0.12, 0.028], [0.25, 0.05], [0.37, 0.05], [0.48, 0.05], [0.58, 0.045], [0.75, 0.04], [1, 0.04]],
      weight: [[0, 0], [0.12, 0.003], [0.25, 0.03], [0.37, 0.08], [0.48, 0.11], [0.58, 0.17], [0.75, 0.255], [1, 0.279]],
    },
  },
  pose: {
    knee: [[0, 5], [0.12, 7.6], [0.25, 11.3], [0.37, 33.6], [0.48, 53.8], [0.58, 76.3], [0.75, 86.8], [1, 98.7]],
    pelvis: [[0, 3], [0.12, 4.5], [0.25, 11.9], [0.37, 21.2], [0.48, 28.1], [0.58, 25.3], [0.75, 19.2], [1, 13.2]],
    lumbar: 0, neck: [[0, 0], [0.12, -2], [0.25, -9], [0.37, -17], [0.48, -20], [0.58, -20], [0.75, -15], [1, -11]], retract: 2,
  },
  muscles: { primary: ['quads', 'gluteMax'], secondary: ['gluteMed', 'adductors', 'hams'], stabilizer: ['calves', 'abs', 'obliques', 'erectors'] },
  cues: ['Take one easy step back', 'Lower straight down between your feet', 'Push through the front foot to return'],
};

export const calfRaise = {
  ...base, id: 'on2-calf-raise', name: 'Calf raise', group: 'Legs', hands: { ...EASY_ARMS, elevation: [8, 13] }, feet: { ...FEET, heel: [0, 35] },
  tempo: { first: 'lift', start: 0.3, out: 1.1, end: 0.6, back: 1.5 },
  pose: { knee: [6, 5], pelvis: 2, lumbar: 0, neck: [0, -2], retract: [2, 5] },
  muscles: { primary: ['calves'], secondary: [], stabilizer: ['quads', 'gluteMax', 'abs', 'shin'] },
  cues: ['Rise up tall onto the balls of your feet', 'Pause for a moment at the top', 'Lower slowly until your heels touch'],
};

export const dbPress = {
  ...base, id: 'on2-db-press', name: 'Dumbbell shoulder press', group: 'Press', load: bells(0.12),
  hands: { mode: 'free', elevation: [40, 166], plane: [42, 42], rotation: [48, 48], bend: [[0, 136], [1, 10]], pronation: [84, 96] },
  tempo: { first: 'lift', start: 0.3, out: 1.6, end: 0.4, back: 1.9 },
  pose: { knee: 6, pelvis: 2, lumbar: [-1, -5], neck: [0, -3], retract: 4, elevate: [0, 4], wrist: [8, 14] },
  muscles: PRESS, cues: ['Start with the weights by your shoulders', 'Press up until your arms are long', 'Lower slowly with your ribs down'],
};

export const reachPress = {
  ...base, id: 'on2-reach-press', name: 'Reach overhead', group: 'Press',
  hands: { mode: 'free', elevation: [34, 160], plane: [50, 44], rotation: [40, 46], bend: [[0, 134], [1, 14]], pronation: [70, 90] },
  tempo: { first: 'lift', start: 0.3, out: 1.7, end: 0.5, back: 1.9 },
  pose: { knee: 6, pelvis: 2, lumbar: [0, -5], neck: [0, -4], retract: 4, elevate: [0, 3], wrist: [6, 12] },
  muscles: PRESS, cues: ['Start with your hands by your shoulders', 'Reach up as high as feels good', 'Lower slowly and breathe'],
};

export const dbRow = {
  ...base, id: 'on2-db-row', name: 'Dumbbell row', group: 'Pull', load: bells(0.2),
  hands: { mode: 'free', ...rowing(-47, 48, 0.2, 0.46), rotation: 0, bend: [4, 98], pronation: 90 },
  tempo: { first: 'lift', start: 0.3, out: 1.2, end: 0.35, back: 1.6 },
  pose: { knee: 26, pelvis: 46, lumbar: 5, neck: -24, retract: [-6, 22], elevate: [0, -2] },
  muscles: { primary: ['lats', 'trapMid', 'rhomboids'], secondary: ['deltRear', 'biceps', 'trapLower'], stabilizer: ['erectors', 'hams', 'gluteMax', 'forearm', 'abs'] },
  cues: ['Lean over with a long back', 'Pull your elbows up past your ribs', 'Lower the weights with control'],
};

/** Degrees up from hanging, which is just under the shoulders. */
const CHEST_HIGH = 86;
export const bandPull = {
  ...base, id: 'on2-band-pull', name: 'Band pull-apart', group: 'Pull',
  hands: { mode: 'free', elevation: CHEST_HIGH, plane: [84, 6], rotation: [0, 0], bend: [10, 12], pronation: 90 },
  tempo: { first: 'lift', start: 0.3, out: 1.3, end: 0.4, back: 1.7 },
  pose: { knee: [12, 5], pelvis: 1.5, lumbar: [0, -2], neck: [2, -1], retract: [-6, 20], elevate: -2 },
  muscles: { primary: ['deltRear', 'rhomboids', 'trapMid'], secondary: ['cuff', 'trapLower'], stabilizer: ['triceps', 'forearm', 'abs'] },
  cues: ['Hold the band out in front of your chest', 'Open your arms wide', 'Shoulders stay low and easy'],
};

export const liftUp = {
  ...base, id: 'on2-lift-up', name: 'Pick up and lift', group: 'Everyday',
  hands: { mode: 'free', elevation: [[0, 56], [0.3, 48], [0.65, 90], [1, 160]], plane: [[0, 82], [0.6, 80], [1, 62]], rotation: [[0, -4], [0.6, 4], [1, 26]], bend: [[0, 12], [0.3, 56], [0.62, 88], [1, 16]], pronation: 84 },
  tempo: { first: 'lift', start: 0.3, out: 2.1, end: 0.6, back: 2.3 },
  pose: { knee: [[0, 104], [0.35, 68], [0.7, 26], [1, 6]], pelvis: [[0, 34], [0.35, 27], [0.7, 11], [1, 0]], lumbar: [[0, 14], [0.7, 2], [1, -6]], neck: [[0, -30], [0.6, -8], [1, -8]], retract: [-4, 5], elevate: [0, 3] },
  muscles: { primary: ['quads', 'gluteMax'], secondary: ['deltFront', 'adductors'], stabilizer: ['erectors', 'hams', 'abs', 'trapUpper'] },
  cues: ['Squat down close to what you are lifting', 'Stand up tall with it', 'Lift it overhead, elbows soft'],
};

/** Standing on one foot, then on the other. This file lifts the right foot, late, once the hips are over the left one. hands.ts lifts the left foot first and gives each side half the time. */
export const balance = {
  ...base, id: 'on2-balance', name: 'One-leg stand', group: 'Everyday',
  hands: { mode: 'free', elevation: [[0, 8], [0.5, 24], [1, 34]], plane: [26, 16], rotation: [-4, 0], bend: [13, 16], pronation: [80, 96] },
  tempo: { first: 'lift', start: 0.4, out: 2.8, end: 4, back: 2.8 },
  feet: { ...FEET, rear: { back: [[0, 0.0002], [0.4, 0.0002], [0.5, 0.000198], [0.6, 0.00019], [0.7, 0.000175], [0.8, 0.000152], [0.9, 0.00012], [1, 0.0001]], lift: 0.15, heel: [[0, 0], [0.3, 4], [0.5, 13], [0.75, 24], [1, 30]], shift: [[0, 0], [0.5, 0.085], [1, 0.115]] } },
  pose: { knee: [[0, 6], [1, 5]], pelvis: [2, 1], lumbar: [0, -1], neck: 0, retract: [3, 5], elevate: [0.5, 0] },
  muscles: { primary: ['gluteMed'], secondary: ['calves', 'quads'], stabilizer: ['gluteMax', 'abs', 'obliques', 'shin'] },
  cues: ['Stand beside a wall or a sturdy chair', 'Lift one foot a little and stand tall', 'Look straight ahead and breathe'],
};
