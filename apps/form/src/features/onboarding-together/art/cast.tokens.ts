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
  cheer: { up: 138, bend: 30 },
  hug: { up: 84, bend: -8 },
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
  settle: 700, wave: 230, nod: 170, hop: 13, nodDip: 9,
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
  hand: [-24, -40, 56, 56],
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
  joy?: boolean;
};

export const stageFit = {
  /** Header row kept clear, and the smaller margin used when the picture is very low. */
  header: 56, low: 34, lowBelow: 120,
  /** Largest size of a person, in points per unit, for a 390-point-wide screen. */
  widest: 1.18, designWidth: 390,
  /** On tall pictures (welcome, cheering) people take this share of the height above the edge. */
  tallFrom: 300, tallShare: 0.55,
  /** Units from hair to forearms of someone leaning right in; the unit y of raised hands. */
  near: 168, handsTop: -8,
  press: 5, lineRest: 262, slope: 0.55, counter: 1.1,
  enter: 0.42, gone: 900, stagger: 55, rise: 0.5, raise: 1500,
  drift: { stiffness: 16, damping: 9, mass: 1 },
} as const;

export const fieldFor = {
  welcome: 'dawn', company: 'apricot', sharing: 'rose', note: 'honey', goal: 'sky', experience: 'apricot', week: 'sand', place: 'mint',
  care: 'rose', feel: 'honey', look: 'sky', plan: 'dawn', invite: 'sand', keep: 'mint', door: 'apricot', cheer: 'honey',
} as const;

export const pale = {
  apricot: '#FFF1DE', dawn: '#FFF3D6', rose: '#FFEFE6', sky: '#EAF6F7', mint: '#EDF5E8', sand: '#F9F2E1', honey: '#FFF4D3',
} as const;

export const ribbon = { wide: 50, pitch: 17, dip: 17, samples: 90, opacity: 0.5, over: 0.35 } as const;
/** Ribbon weaves: thread tints lighter than anyone's clothes. */
export const weaves = [
  ['#F4A270', '#FFF6E2', '#FFCE5B', '#FFF6E2'],
  ['#8FBFC6', '#FFF9EC', '#BCD7AD', '#FFF9EC'],
  ['#FFCE5B', '#FFF6E2', '#EC8758', '#FFF6E2'],
] as const;
/** Where the three ribbons drift for each scene: [x, y] as shares of the window and a turn in degrees. */
export const drift = [
  [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
  [[-0.1, 0.06, 5], [0.12, -0.05, -6], [-0.05, 0.05, 4]],
  [[0.1, -0.06, -7], [-0.08, 0.04, 5], [0.1, -0.04, -5]],
  [[0.03, 0.1, 8], [0.06, -0.08, -4], [-0.12, 0.02, 7]],
] as const;

export const glow = { size: 1.5, opacity: 0.85, solo: 1.25, lift: 0.12, colour: '#FFF9EA' } as const;
export const bits = { mug: 44, bird: 40, mugX: 0.13, birdX: 0.86, mugRise: 1.32, birdRise: 0.94, sink: 120, flyX: 160, flyY: 90 } as const;

/** Unit y of the top of each person's hair. */
export const crown = { coral: 26, sky: 25, fern: 8, marigold: 33, plum: 25 } as const;
