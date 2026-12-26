// The host's own body language, in the shared figure's movement format. The feet stay where they are in every one of
// them, so the figure can flow from one gesture to the next, and into an exercise, without shuffling.
export const FEET = { width: 1.35, toeOut: 10 };
/** Arms hanging easily: soft elbows, palms toward the thighs. */
export const EASY_ARMS = { mode: 'free', elevation: 8, plane: 26, rotation: -4, bend: 13, pronation: 80 };
export const NO_LOAD = { kind: 'none', share: 0 };
const base = { version: 2, group: 'Gesture', root: { mode: 'stand', over: 'balance' }, load: NO_LOAD, feet: FEET, cues: ['Easy does it'], targets: {}, sources: [] };
/** The trunk of someone standing easy. Moves that lend only an arm keep it, so the arm fits the body it is lent to. */
const EASY_TRUNK = { knee: 5.5, pelvis: 1.8, lumbar: -1, neck: 0.7, retract: 3.5, elevate: 0.7 };
const calm = { primary: ['calves'], secondary: [], stabilizer: ['abs', 'erectors'] };
const arms = { primary: ['deltFront'], secondary: ['deltSide', 'biceps'], stabilizer: ['trapUpper', 'cuff'] };

export const rest = {
  ...base, id: 'on2-rest', name: 'Standing easy',
  hands: { ...EASY_ARMS, elevation: [8, 9.5], bend: [13, 15] },
  tempo: { first: 'lift', start: 0.1, out: 1.9, end: 0.1, back: 2.1 },
  pose: { knee: [6, 5], pelvis: [2, 1.5], lumbar: [0, -2], neck: [0, 1.5], retract: [2, 5], elevate: [0, 1.5] },
  muscles: calm,
};

export const wave = {
  ...base, id: 'on2-wave', name: 'Hello',
  hands: { mode: 'free', elevation: [56, 62], plane: 30, rotation: [66, 56], bend: [96, 133], pronation: [92, 84] },
  tempo: { first: 'lift', start: 0, out: 0.44, end: 0, back: 0.44 },
  pose: { ...EASY_TRUNK, wrist: [14, -10] },
  muscles: arms,
};

export const offer = {
  ...base, id: 'on2-offer', name: 'Here you go',
  hands: { mode: 'free', elevation: [20, 38], plane: [62, 34], rotation: [-8, 22], bend: [70, 56], pronation: [40, 12] },
  tempo: { first: 'lift', start: 0.05, out: 0.9, end: 0.8, back: 1.1 },
  pose: { knee: [7, 6], pelvis: [3, 2], lumbar: [2, -2], neck: [2, -2], retract: [0, 8], elevate: 0, wrist: [6, 18] },
  muscles: arms,
};

export const think = {
  ...base, id: 'on2-think', name: 'Hmm',
  hands: { mode: 'free', elevation: [45, 48.9], plane: [81, 83.4], rotation: [-39.5, -41.6], bend: [123, 126.3], pronation: 61.4 },
  tempo: { first: 'lift', start: 0.4, out: 1.2, end: 0.4, back: 1.2 },
  pose: { ...EASY_TRUNK, wrist: [16, 20] },
  muscles: arms,
};

export const heart = {
  ...base, id: 'on2-heart', name: 'From the heart',
  hands: { mode: 'free', elevation: [44, 45.9], plane: 67.5, rotation: [-63.5, -64.1], bend: [114, 115.4], pronation: 51.9 },
  tempo: { first: 'lift', start: 0.4, out: 1.2, end: 0.4, back: 1.2 },
  pose: { ...EASY_TRUNK, wrist: -1 },
  muscles: arms,
};

export const stretch = {
  ...base, id: 'on2-stretch', name: 'Big stretch', feet: { ...FEET, heel: [[0, 0], [0.6, 2], [1, 16]] },
  hands: { mode: 'free', elevation: [[0, 9], [0.5, 90], [1, 166]], plane: [[0, 24], [0.5, 50], [1, 40]], rotation: [[0, -6], [0.5, 20], [1, 48]], bend: [[0, 16], [0.5, 30], [1, 14]], pronation: [78, 90] },
  tempo: { first: 'lift', start: 0.1, out: 1.8, end: 0.7, back: 1.9 },
  pose: { knee: [6, 2], pelvis: [2, 0], lumbar: [0, -9], neck: [0, -8], retract: [2, 6], elevate: [0, 8], wrist: [5, 14] },
  muscles: { primary: ['lats'], secondary: ['deltSide', 'calves'], stabilizer: ['trapUpper', 'serratus', 'abs'] },
};

export const cheer = {
  ...base, id: 'on2-cheer', name: 'Hooray', feet: { ...FEET, heel: [[0, 0], [0.45, 0], [1, 22]] },
  hands: { mode: 'free', elevation: [38, 134], plane: [[0, 56], [0.5, 26], [1, 8]], rotation: [[0, 24], [1, 72]], bend: [[0, 112], [0.5, 80], [1, 20]], pronation: [72, 84] },
  tempo: { first: 'lift', start: 0.1, out: 0.85, end: 0.45, back: 1 },
  pose: { knee: [30, 4], pelvis: [14, 0], lumbar: [6, -8], neck: [-6, -10], retract: [2, 6], elevate: [0, 6], wrist: [0, 14] },
  muscles: { primary: ['calves'], secondary: ['quads', 'deltSide'], stabilizer: ['gluteMax', 'trapUpper', 'abs'] },
};
