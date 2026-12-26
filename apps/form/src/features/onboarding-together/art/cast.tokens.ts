// Numbers and colours for the cast and the stage: palettes, rig joints, poses, places and timings.
// Person units: a 240 x 320 box, head at the top, waist at the bottom. Angles are degrees.
import { thread } from '../tokens';

export const box = { w: 240, h: 320 } as const;

export type Palette = {
  skin: string; skinShade: string; skinLight: string; blush: string; ink: string; lip: string;
  hair: string; hairShade: string; hairLight: string;
  top: string; topShade: string; topDeep: string; topLight: string;
  under: string; underShade: string;
  band: readonly [string, string, string];
};

export const palettes = {
  coral: {
    skin: '#F2BE95', skinShade: '#DD9D74', skinLight: '#FCD8B6', blush: '#EA7B55', ink: '#3B2A20', lip: '#A8432F',
    hair: '#E2E1DA', hairShade: '#B3B4A8', hairLight: '#FAF9F3',
    top: thread.coral, topShade: '#CD5F33', topDeep: '#A84A26', topLight: '#F59A70',
    under: '#F59A70', underShade: '#CD5F33',
    band: ['#F6B638', '#0B6957', '#FFF6DF'],
  },
  sky: {
    skin: '#80523A', skinShade: '#643C29', skinLight: '#9E6D4F', blush: '#BC5C3C', ink: '#24150F', lip: '#57241C',
    hair: '#2E211B', hairShade: '#1F1612', hairLight: '#4F3C32',
    top: thread.sky, topShade: '#376784', topDeep: '#294F67', topLight: '#6B9DB8',
    under: '#FBF7EA', underShade: '#DCD5BF',
    band: ['#EC8758', '#F6B638', '#FFF6DF'],
  },
  fern: {
    skin: '#FCDDC2', skinShade: '#ECBA97', skinLight: '#FFEDDC', blush: '#F0926F', ink: '#4A2C1E', lip: '#BA4E38',
    hair: '#D9702E', hairShade: '#B2521D', hairLight: '#F19B58',
    top: thread.fern, topShade: '#317050', topDeep: '#24583E', topLight: '#6EAD88',
    under: '#FFF3D9', underShade: '#E2CFA4',
    band: ['#F6B638', '#EC8758', '#FFF6DF'],
  },
  marigold: {
    skin: '#DEB07F', skinShade: '#BF8D5B', skinLight: '#F0CCA0', blush: '#D97A4C', ink: '#3E2A1C', lip: '#95442E',
    hair: '#F8F5EC', hairShade: '#D3CCBC', hairLight: '#FFFFFF',
    top: thread.marigold, topShade: '#D99618', topDeep: '#AE740E', topLight: '#FFD06B',
    under: '#FFFBF0', underShade: '#E4D9BF',
    band: ['#A04A36', '#467C9B', '#FFF6DF'],
  },
  plum: {
    skin: '#BE8158', skinShade: '#9D623F', skinLight: '#D69E75', blush: '#D2673F', ink: '#3A2015', lip: '#8C3A2B',
    hair: '#A9503A', hairShade: '#83392A', hairLight: '#C97058',
    top: '#C9DDBC', topShade: '#A6C295', topDeep: '#84A572', topLight: '#E2EED8',
    under: '#E2EED8', underShade: '#A6C295',
    band: ['#EC8758', '#0B6957', '#FFF6DF'],
  },
} as const satisfies Record<string, Palette>;

/** White of teeth, mouth and tongue shared by every open smile. */
export const mouth = { teeth: '#FFFCF4', dark: '#6B2A1D', tongue: '#E67F62' } as const;

/** Joints per person: shoulders of the viewer's left arm (the right one mirrors) and arm thickness. */
export const joints = {
  coral: { x: 62, y: 210, arm: 1 },
  sky: { x: 50, y: 208, arm: 1.12 },
  fern: { x: 66, y: 210, arm: 0.94 },
  marigold: { x: 58, y: 212, arm: 1.04 },
  plum: { x: 56, y: 212, arm: 1.08 },
} as const;

export const limb = { upper: 72, fore: 66 } as const;

/** Upper arm angle from hanging (outward is positive) and elbow angle. */
export const arms = {
  rest: { up: 7, bend: -12 },
  tuck: { up: 14, bend: -30 },
  wave: { up: 58, bend: 116 },
  cheer: { up: 154, bend: 14 },
  high: { up: 170, bend: 6 },
  /** The inner arm of a pair whose hands meet above and between their heads. */
  join: { up: 158, bend: 8 },
  hug: { up: 76, bend: -62 },
} as const;
export const waveSwing = 20;

/** Folded arms ride this far below the edge while hidden. */
export const foldHidden = 110;
/** Unit y of the line the folded arms rest on. */
export const foldLine = 302;

export const headPivot = { x: 120, y: 170 } as const;
/** How far the features travel for each gaze, in units, to suggest a turned head. */
export const gazeShift = {
  front: { x: 0, y: 0, turn: 0 },
  left: { x: -7, y: 1, turn: -5 },
  right: { x: 7, y: 1, turn: 5 },
  down: { x: 0, y: 7, turn: 0 },
} as const;

export const life = {
  /** A slow breath, a blink now and then. */
  breath: 2600, breathLift: 1.6, blinkShut: 80, blinkOpen: 130, blinkEvery: 4300, blinkSpread: 1700,
  settle: 700, wave: 230,
  /** A reaction: a lean towards the others, a tilt of the head, a small nod and happy eyes. Never upward. */
  nod: 150, nodDip: 5, sway: 6, cock: 7, glad: 1000,
  /** Between two others there is less room to lean before a face goes behind a shoulder. */
  swayBeside: 2, cockBeside: 5,
  /** Raising an arm: the forearm folds up first, so it never sweeps across a neighbour. */
  foldUp: 130, foldAngle: 172, lower: 220, meet: 520,
} as const;

/** Each person's place in the queue so nobody moves or blinks in step. */
export const order = { coral: 0, sky: 1, fern: 2, marigold: 3, plum: 4 } as const;

/** Layer frames in person units: [x, y, width, height]. */
export const frames = {
  back: [44, 20, 152, 156],
  body: [16, 120, 208, 300],
  head: [44, -4, 152, 190],
  face: [58, 62, 124, 98],
  eyes: [78, 80, 84, 40],
  upper: [-26, -26, 52, 120],
  fore: [-26, -24, 52, 156],
  fold: [2, 212, 236, 100],
  hand: [-32, -36, 64, 60],
} as const;

/** Portraits: the part of a person shown, spacing between friends, and how much the back row is raised. */
export const portrait = { x: 24, y: 0, w: 192, h: 226, step: 118, tight: 96, raise: 16, back: 0.9 } as const;
/** Room around a person for raised arms, as a share of the box, before the waist is cropped. */
export const reach = { side: 1, top: 0.4, bleed: 0.3 } as const;

// ---- The stage ----

/** Where one person stands. x is a share of the width; `line` is the unit y that meets the page's edge. */
export type Spot = {
  id: 'coral' | 'friend' | 'sky' | 'fern' | 'marigold' | 'plum';
  x: number;
  /** Size against the space above the edge: 1 fills it from the header down to the edge. */
  size: number;
  z: number;
  pose: 'rest' | 'lean' | 'wave' | 'cheer' | 'hug';
  gaze?: 'front' | 'left' | 'right' | 'down';
  side?: 'left' | 'right';
  line?: number;
  dip?: number;
  tilt?: number;
  /** Side on which a neighbour's hand rests, and whose. */
  held?: readonly [who: 'coral' | 'friend' | 'sky' | 'fern' | 'marigold' | 'plum', side: 'left' | 'right'];
  mood?: 'joy' | 'kind';
  /** Arm straight up, for a place without room at the side. */
  high?: boolean;
  /** Hand in hand above the heads with this person. */
  join?: 'coral' | 'friend';
};

export const stageFit = {
  /** Header row kept clear of faces: at its round buttons, and under the pill in the middle. */
  header: 57, pill: 51, button: 64, half: 44,
  designWidth: 390,
  /** Points per unit for a spot of size 1 on a 390-point-wide screen, and the scale people are drawn at. */
  full: 1.04, widest: 1.42,
  /** How much one, two or more people may grow when there is room, and the smallest anyone gets. */
  grow: [1.3, 1.1, 1.04], smallest: 0.3, rounds: 6,
  /** Share of the width one, two or more people take at scale 1, and the margin above them beside the header text. */
  span: [0.42, 0.72, 0.9], raised: 0.2, margin: 8,
  /** On the welcome picture people spread out more than they shrink, so the group still fills the width. */
  wide: 1.3,
  /** Units from hair to chin that always show, and the points the woven band needs below the chin. */
  face: 127, band: 15,
  /** The deepest lean and how far folded arms may sink. */
  dipMost: 102, foldCrop: 24,
  /** Unit y of the edge for someone standing, and the length of a raised arm. */
  lineRest: 262, armLength: 197,
  press: 5, slope: 0.55, counter: 1.1,
  /** Below this much room the welcome group is three people. */
  fewBelow: 150, noneBelow: 40,
  /** How much bigger faces must get before people move beside the header text instead of under it. */
  worth: 1.15,
  enter: 0.42, gone: 700, stagger: 28, start: 26, raise: 1500,
  drift: { stiffness: 16, damping: 9, mass: 1 },
} as const;

export const fieldFor = {
  welcome: 'dawn', company: 'apricot', sharing: 'rose', note: 'honey', goal: 'sky', experience: 'apricot', week: 'sand', place: 'mint',
  care: 'rose', feel: 'honey', look: 'sky', plan: 'dawn', invite: 'sand', keep: 'mint', door: 'apricot', cheer: 'honey',
} as const;

export const pale = {
  apricot: '#FFF1DE', dawn: '#FFF3D6', rose: '#FFEFE6', sky: '#EAF6F7', mint: '#EDF5E8', sand: '#F9F2E1', honey: '#FFF4D3',
} as const;

export const ribbon = { strands: 7, gap: 9.5, thread: 6.4, samples: 26, opacity: 0.7, designWidth: 390, margin: 0.15 } as const;
/** Skein colours: thread tints lighter than anyone's clothes. */
export const weaves = [
  ['#FFD98A', '#FFF3D2', '#F9BE94', '#FFE9BF', '#FFD98A', '#FFF3D2', '#F9BE94'],
  ['#CFE3C0', '#FFF6E0', '#A9D3D8', '#FFF6E0', '#CFE3C0', '#FFE3A2', '#A9D3D8'],
  ['#FFF3D2', '#F9BE94', '#FFE3A2', '#FFF3D2', '#CFE3C0', '#FFE3A2', '#F9BE94'],
] as const;
/** Where the three skeins drift: [x, y] as shares of the window and a turn in degrees. The first row is the welcome. */
export const drift = [
  [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
  [[-0.08, -0.25, 6], [0.1, -0.46, -4], [-0.04, 0.02, 3]],
  [[0.1, -0.3, -6], [-0.06, -0.4, 5], [0.08, -0.03, -4]],
  [[0.02, -0.2, 9], [0.06, -0.5, -7], [-0.1, 0.04, 6]],
] as const;

export const glow = { size: 1.5, opacity: 0.85, solo: 1.25, lift: 0.12, colour: '#FFF9EA' } as const;
/** Where a friend's hand lies on the shoulder of someone leaning on folded arms. */
export const foldShoulder = { x: 64, y: 254 } as const;
export const bits = { mug: 44, bird: 40, armX: 84, armRise: 58, mugX: 0.1, birdX: 0.905, smallest: 0.62, mugRise: 1.32, birdRise: 0.94, sink: 120, flyX: 160, flyY: 90 } as const;

/** Unit y of the top of each person's hair. */
export const crown = { coral: 26, sky: 25, fern: 8, marigold: 33, plum: 25 } as const;
