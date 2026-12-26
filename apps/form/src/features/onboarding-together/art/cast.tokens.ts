// Numbers and colours for the cast and the stage: palettes, rig joints, poses, places and timings.
// Person units: a 240 x 320 box, head at the top, waist at the bottom. Angles are degrees.
import { thread } from '../tokens';

export const box = { w: 240, h: 320 } as const;

export type Palette = {
  skin: string; skinShade: string; skinDeep: string; skinLight: string; blush: string; ink: string; iris: string; lip: string;
  hair: string; hairShade: string; hairLight: string; brow: string;
  top: string; topShade: string; topDeep: string; topLight: string;
  under: string; underShade: string;
  band: readonly [string, string, string];
};

export const palettes = {
  coral: {
    skin: '#EBBE9B', skinShade: '#D39C78', skinDeep: '#A8694A', skinLight: '#F8D7BA', blush: '#D97B5A', ink: '#3A2C24', iris: '#56707A', lip: '#B8604C',
    hair: '#D3D2CA', hairShade: '#A5A69D', hairLight: '#EFEEE7', brow: '#8D8A80',
    top: '#D56C41', topShade: '#B55330', topDeep: '#8F3F23', topLight: '#E28560',
    under: '#F3E6CD', underShade: '#D8C6A3',
    band: ['#DDA23A', '#0B6957', '#F7EAD0'],
  },
  sky: {
    skin: '#875A41', skinShade: '#6B4431', skinDeep: '#452A1E', skinLight: '#A17255', blush: '#A2553B', ink: '#20140F', iris: '#2E1C14', lip: '#6E3A2E',
    hair: '#2D2420', hairShade: '#1F1815', hairLight: '#5A4E47', brow: '#2A1F1A',
    top: '#4C7893', topShade: '#3A6079', topDeep: '#2B4B61', topLight: '#6E98B0',
    under: '#F3EBD9', underShade: '#D3C8AF',
    band: ['#D9774C', '#DDA23A', '#F7EAD0'],
  },
  fern: {
    skin: '#F2CFB3', skinShade: '#DDAC8B', skinDeep: '#AF7455', skinLight: '#FCE4D0', blush: '#DE8566', ink: '#41291D', iris: '#5C6E48', lip: '#BE6350',
    hair: '#A85A30', hairShade: '#823F1F', hairLight: '#C77C4B', brow: '#8A4D2C',
    top: '#45795B', topShade: '#336147', topDeep: '#254A36', topLight: '#659678',
    under: '#F6ECD6', underShade: '#DCCDA9',
    band: ['#DDA23A', '#D9774C', '#F7EAD0'],
  },
  marigold: {
    skin: '#DDB48B', skinShade: '#C2946A', skinDeep: '#8F6340', skinLight: '#EED0AE', blush: '#CB7B53', ink: '#382A20', iris: '#4B382A', lip: '#A65F49',
    hair: '#ECE8DE', hairShade: '#C2BBAC', hairLight: '#FBF9F3', brow: '#C9C2B4',
    top: '#D9A445', topShade: '#B98530', topDeep: '#8F6420', topLight: '#E8BF70',
    under: '#F7F1E3', underShade: '#D8CDB4',
    band: ['#9C4B38', '#4C7893', '#F7EAD0'],
  },
  plum: {
    skin: '#C08A64', skinShade: '#A06D4A', skinDeep: '#6F442B', skinLight: '#D6A680', blush: '#BF6846', ink: '#2F1C13', iris: '#3A2417', lip: '#99503F',
    hair: '#9E4F3B', hairShade: '#7B392A', hairLight: '#B96D56', brow: '#3F281C',
    top: '#BCCBAC', topShade: '#9BAF89', topDeep: '#778E66', topLight: '#D4DEC7',
    under: '#D4DEC7', underShade: '#9BAF89',
    band: ['#D9774C', '#0B6957', '#F7EAD0'],
  },
} as const satisfies Record<string, Palette>;

/** Teeth and the inside of a laugh. */
export const mouth = { teeth: '#F8F0E2', dark: '#5E2A20', white: '#F3EADC' } as const;

/** Joints per person: shoulders of the viewer's left arm (the right one mirrors) and arm thickness. */
export const joints = {
  coral: { x: 57, y: 209, arm: 1 },
  sky: { x: 49, y: 208, arm: 1.1 },
  fern: { x: 59, y: 209, arm: 0.97 },
  marigold: { x: 52, y: 209, arm: 1.06 },
  plum: { x: 57, y: 209, arm: 1 },
} as const;

export const limb = { upper: 84, fore: 76 } as const;

/** Upper arm angle from hanging (outward is positive) and elbow angle. */
export const arms = {
  rest: { up: 7, bend: -12 },
  /** Upper arms while the forearms lie on the page's edge. */
  tuck: { up: 10, bend: -20 },
  /** A raised hand beside the face, never in front of it. */
  wave: { up: 21, bend: 149 },
  /** A hand on the chest. */
  chest: { up: 30, bend: -152 },
  /** Round a neighbour's shoulders. */
  hug: { up: 72, bend: -58 },
} as const;
export const waveSwing = 8;

/** Folded arms ride this far below the edge while hidden. */
export const foldHidden = 84;
/** Unit y of the line the folded arms rest on. */
export const foldLine = 302;
/** When someone leans in, the shoulders come down almost as far as the head. */
export const leanBody = 0.86;
/** Shoulders sit this much higher than they are drawn, so necks stay short. */
export const shoulders = -12;

export const headPivot = { x: 120, y: 170 } as const;
/** How far the features travel for each gaze, in units, to suggest a turned head. */
export const gazeShift = {
  front: { x: 0, y: 0, turn: 0 },
  left: { x: -5, y: 0.5, turn: -3.5 },
  right: { x: 5, y: 0.5, turn: 3.5 },
  down: { x: 0, y: 4, turn: 0 },
} as const;

export const life = {
  /** A blink now and then, and nothing else while nobody touches the screen. */
  blinkShut: 90, blinkOpen: 150, blinkEvery: 5200, blinkSpread: 1900, narrow: 0.08,
  settle: 700, wave: 340,
  /** An answer is met with one small nod towards the others and a warmer smile. */
  nod: 260, nodDip: 3, sway: 2.2, cock: 3, glad: 1500,
  /** Between two others there is less room to lean before a face goes behind a shoulder. */
  swayBeside: 1.2, cockBeside: 2.4,
} as const;

/** How people move from place to place: they arrive and stop, without a bounce. */
export const ease = { stiffness: 88, damping: 19, mass: 1 } as const;

/** Each person's place in the queue so nobody moves or blinks in step. */
export const order = { coral: 0, sky: 1, fern: 2, marigold: 3, plum: 4 } as const;

/** Layer frames in person units: [x, y, width, height]. */
export const frames = {
  back: [64, 32, 112, 150],
  body: [18, 118, 204, 304],
  head: [58, 30, 124, 154],
  face: [74, 76, 92, 78],
  eyes: [82, 84, 76, 32],
  upper: [-24, -22, 48, 124],
  fore: [-24, -18, 48, 150],
  fold: [2, 244, 236, 68],
  hand: [-32, -8, 44, 44],
} as const;

/** Portraits: the part of a person shown, spacing between friends, and how much the back row is raised. */
export const portrait = { x: 36, y: 34, w: 168, h: 176, step: 80, tight: 74, raise: 12 } as const;
/** Room around a person for raised arms, as a share of the box, before the waist is cropped. */
export const reach = { side: 1, top: 0.2, bleed: 0.3 } as const;

// ---- The stage ----

/** Where one person stands. x is a share of the width; `line` is the unit y that meets the page's edge. */
export type Spot = {
  id: 'coral' | 'friend' | 'sky' | 'fern' | 'marigold' | 'plum';
  x: number;
  /** Size against the space above the edge: 1 fills it from the header down to the edge. */
  size: number;
  z: number;
  pose: 'rest' | 'lean' | 'wave' | 'chest' | 'hug';
  gaze?: 'front' | 'left' | 'right' | 'down';
  side?: 'left' | 'right';
  line?: number;
  dip?: number;
  tilt?: number;
  /** Side on which a neighbour's hand rests, and whose. */
  held?: readonly [who: 'coral' | 'friend' | 'sky' | 'fern' | 'marigold' | 'plum', side: 'left' | 'right'];
  mood?: 'warm' | 'kind';
};

export const stageFit = {
  /** Header row kept clear of faces: at its round buttons, and under the pill in the middle. */
  header: 57, pill: 51, button: 64, half: 44,
  designWidth: 390,
  /** Points per unit for a spot of size 1 on a 390-point-wide screen, and the scale people are drawn at. */
  full: 1.2, widest: 1.7,
  /** How much one, two or more people may grow when there is room, and the smallest anyone gets. */
  grow: [1.25, 1.16, 1.08], smallest: 0.26, rounds: 6,
  /** Share of the width one, two or more people take at scale 1, and the margin above them beside the header text. */
  span: [0.42, 0.74, 0.92], margin: 8,
  /** The group photo keeps its two rows, sits this far under the words, and spreads out more than it shrinks. */
  photo: 1.12, under: 24, underShare: 0.13, wide: 1.6,
  /** Unit y down to which someone must show before they lift a hand or have one on their arm. */
  gesture: 224,
  /** Units from hair to chin that always show, and the points the woven band needs below the chin. */
  face: 112, band: 13,
  /** The deepest lean and how far folded arms may sink. */
  dipMost: 80, foldCrop: 20,
  /** Unit y of the edge for someone standing. */
  lineRest: 262,
  press: 5, slope: 0.55, counter: 1.1,
  /** Below this much room the welcome is one row, then three people, then only colour. */
  rowBelow: 230, fewBelow: 88, noneBelow: 40,
  /** How much bigger faces must get before people move beside the header text instead of under it. */
  worth: 1.15,
  /** When everyone would be smaller than this, you stand there on your own. */
  lone: 0.36,
  enter: 0.42, gone: 700, stagger: 28, start: 18,
  drift: { stiffness: 14, damping: 9, mass: 1 },
} as const;

export const fieldFor = {
  welcome: 'dawn', company: 'apricot', sharing: 'rose', note: 'honey', goal: 'sky', experience: 'apricot', week: 'sand', place: 'mint',
  care: 'rose', feel: 'honey', look: 'sky', plan: 'dawn', invite: 'sand', keep: 'mint', door: 'apricot', cheer: 'honey',
} as const;

export const pale = {
  apricot: '#FFF1DE', dawn: '#FFF3D6', rose: '#FFEFE6', sky: '#EAF6F7', mint: '#EDF5E8', sand: '#F9F2E1', honey: '#FFF4D3',
} as const;

export const ribbon = { strands: 6, gap: 9.5, thread: 4.6, samples: 26, opacity: 0.4, least: 150, designWidth: 390, margin: 0.15 } as const;
/** Skein colours: thread tints lighter than anyone's clothes. */
export const weaves = [
  ['#FFD98A', '#FFF3D2', '#F9BE94', '#FFE9BF', '#FFD98A', '#FFF3D2', '#F9BE94'],
  ['#CFE3C0', '#FFF6E0', '#A9D3D8', '#FFF6E0', '#CFE3C0', '#FFE3A2', '#A9D3D8'],
  ['#FFF3D2', '#F9BE94', '#FFE3A2', '#FFF3D2', '#CFE3C0', '#FFE3A2', '#F9BE94'],
] as const;
/** Where the three skeins drift: [x, y] as shares of the window and a turn in degrees. The first row is the welcome, where they stay clear of the words. */
export const drift = [
  [[0, 0.06, 0], [0, 0.02, 0], [0.7, 0, 0]],
  [[-0.08, -0.25, 6], [0.1, -0.46, -4], [-0.04, 0.02, 3]],
  [[0.1, -0.3, -6], [-0.06, -0.4, 5], [0.08, -0.03, -4]],
  [[0.02, -0.2, 9], [0.06, -0.5, -7], [-0.1, 0.04, 6]],
] as const;

export const glow = { size: 1.5, opacity: 0.85, solo: 1.25, lift: 0.12, colour: '#FFF9EA' } as const;
/** What someone has beside them when they start alone: a mug, and a notebook with reading glasses. Sizes in points, places as shares. */
export const bits = { mug: 40, book: 64, mugX: 0.105, bookX: 0.885, smallest: 0.62, mugRise: 1.16, bookRise: 0.44, sink: 110 } as const;

/** Unit y of the top of each person's hair. */
export const crown = { coral: 41, sky: 39, fern: 41, marigold: 40, plum: 38 } as const;
