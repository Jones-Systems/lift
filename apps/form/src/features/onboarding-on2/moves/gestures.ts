// The host's own body language, in the shared figure's movement format. The feet stay where they are in every one of
// them, so the figure can flow from one gesture to the next, and into an exercise, without shuffling.
/** Between the feet, as a share of the hips. */
const APART = 1.35;
export const FEET = { width: APART, toeOut: 10 };
/** Degrees a hanging arm stays clear of the body. */
const CLEAR = 8;
/** Arms hanging easily: soft elbows, palms toward the thighs. */
export const EASY_ARMS = { mode: 'free', elevation: CLEAR, plane: 26, rotation: -4, bend: 13, pronation: 80 };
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

/** When the foot goes up during a step: it leaves the floor softly and lands softly. The engine lifts a foot by how far it has gone back, so this only counts, over a tenth of a millimetre. */
const footUp = Array.from({ length: 12 }, (_, i): [number, number] => { const d = i / 11, up = (1 - (1 - d * d) ** 1.5) ** 2; return [d, 0.0002 * (1 - Math.asin(up) / Math.PI)]; });

/**
 * One step of a walk on the spot: from standing to the right knee raised, the hips over the left foot. The other half of
 * the walk is this step mirrored, and the arms swing against the legs; both are added in hands.ts, because the engine
 * lifts only the right foot and moves both arms alike.
 */
export const march = {
  ...base, id: 'on2-march', name: 'Easy walk',
  hands: EASY_ARMS,
  tempo: { first: 'lift', start: 0, out: 0.8, end: 0, back: 0.8 },
  feet: { ...FEET, rear: { back: footUp, lift: 0.19, heel: [[0, 0], [0.25, 3], [0.5, 13], [0.75, 30], [1, 42]], shift: [0, 0.065] } },
  pose: { knee: [[0, 6], [0.5, 6.6], [1, 8]], pelvis: 1.8, lumbar: 0, neck: 0, retract: 3, elevate: 0.5 },
  muscles: { primary: ['hipflex'], secondary: ['calves', 'gluteMed'], stabilizer: ['quads', 'abs', 'obliques'] },
};

/** Sitting easy on a chair, the hands resting on the thighs, breathing slowly. */
export const sit = {
  ...base, id: 'on2-sit', name: 'Sitting easy', root: { mode: 'stand', over: [-0.36, -0.36] },
  hands: { mode: 'free', elevation: [23.7, 22.8], plane: [50.5, 59.2], rotation: [-31.9, -28.9], bend: [50.3, 41.8], pronation: [149.8, 152.4] },
  tempo: { first: 'lift', start: 0.1, out: 1.9, end: 0.1, back: 2.1 },
  pose: { knee: 84, pelvis: [-3, -4], lumbar: [11, 8], neck: [-3, -1], retract: [1, 4], elevate: [0, 1.5], wrist: [24.7, 25.6] },
  muscles: calm,
};

/** Standing for slow circles of the shoulders: hands.ts lays the fingertips on them and leads the elbows round. */
export const shoulderRoll = {
  ...base, id: 'on2-shoulder-roll', name: 'Shoulder circles',
  hands: EASY_ARMS,
  tempo: { first: 'lift', start: 0, out: 1.9, end: 0, back: 1.9 },
  pose: { knee: 6, pelvis: 2, lumbar: 0, neck: 0, retract: 2, elevate: 0 },
  muscles: { primary: ['trapUpper'], secondary: ['trapMid', 'rhomboids'], stabilizer: ['serratus', 'deltSide'] },
};

/** Standing tall, hands on the hips, chin a little up, breathing quietly. hands.ts puts the weight on one hip and fits each hand to its side. */
export const proud = {
  ...base, id: 'on2-proud', name: 'Standing proud',
  hands: { mode: 'free', elevation: [44, 45], plane: -18, rotation: -48, bend: 92, pronation: 96 },
  tempo: { first: 'lift', start: 0.2, out: 1.8, end: 0.1, back: 2.1 },
  pose: { knee: 5, pelvis: [2, 1], lumbar: [-2, -4], neck: [-5, -7], retract: [8, 12], elevate: [0, 1.5], wrist: 0 },
  muscles: calm,
};
