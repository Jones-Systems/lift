// Numbers and colours for the cast and the stage: palettes, rig joints, poses, places and timings.
// Person units: a 240 x 320 box, head at the top, waist at the bottom. Angles are degrees.
import { thread } from '../tokens';

export const box = { w: 240, h: 320 } as const;

export type Palette = {
  skin: string; skinShade: string; skinDeep: string; skinLight: string; blush: string; ink: string; iris: string; lip: string;
  hair: string; hairShade: string; hairLight: string; brow: string;
  top: string; topShade: string; topDeep: string; topLight: string;
  under: string; underShade: string;
  /** A plain strap on the wrist: its stitching and itself. */
  band: readonly [string, string];
};

export const palettes = {
  coral: {
    skin: '#E6BD9F', skinShade: '#CD9E80', skinDeep: '#9C6A50', skinLight: '#F3D7C0', blush: '#CC7D64', ink: '#3A302A', iris: '#5C6E75', lip: '#AC6555',
    hair: '#C5C4BD', hairShade: '#9C9D96', hairLight: '#DEDDD7', brow: '#8A877F',
    top: '#B4623F', topShade: '#97502F', topDeep: '#784026', topLight: '#C37C5B',
    under: '#EEE3CF', underShade: '#D0C2A6',
    band: ['#C9B48A', '#3F5F54'],
  },
  sky: {
    skin: '#82593F', skinShade: '#684531', skinDeep: '#452C20', skinLight: '#997059', blush: '#94533E', ink: '#201612', iris: '#2E1F18', lip: '#70423A',
    hair: '#2E2825', hairShade: '#211C1A', hairLight: '#524A45', brow: '#2C2320',
    top: '#4D6B7D', topShade: '#3D5767', topDeep: '#2F4452', topLight: '#6A8799',
    under: '#ECE5D7', underShade: '#CBC1AC',
    band: ['#C9B48A', '#8A5C46'],
  },
  fern: {
    skin: '#EBCBB3', skinShade: '#D4A98E', skinDeep: '#A2725A', skinLight: '#F6E0CF', blush: '#CF846C', ink: '#3D2B22', iris: '#5F6C50', lip: '#AF6656',
    hair: '#8E5A3E', hairShade: '#6D432E', hairLight: '#A67556', brow: '#7C5039',
    top: '#5A7359', topShade: '#485E48', topDeep: '#374938', topLight: '#758C72',
    under: '#EFE6D4', underShade: '#D2C5A9',
    band: ['#C9B48A', '#8A5C46'],
  },
  marigold: {
    skin: '#D6B08B', skinShade: '#BB916C', skinDeep: '#8A6447', skinLight: '#E6CBAD', blush: '#BD7A59', ink: '#372C24', iris: '#4C3D31', lip: '#9B6150',
    hair: '#E1DDD3', hairShade: '#B9B3A6', hairLight: '#F1EEE7', brow: '#BEB8AB',
    top: '#BD9650', topShade: '#A07C3E', topDeep: '#7D602F', topLight: '#CCAC72',
    under: '#F0EADC', underShade: '#CFC5AF',
    band: ['#C9B48A', '#5B4636'],
  },
  plum: {
    skin: '#B98863', skinShade: '#9A6C4C', skinDeep: '#6C4530', skinLight: '#CDA280', blush: '#B06A4D', ink: '#2D1E17', iris: '#3A281D', lip: '#935546',
    hair: '#955B49', hairShade: '#774638', hairLight: '#A9725F', brow: '#3F2B21',
    top: '#B3BBA6', topShade: '#969F88', topDeep: '#757E68', topLight: '#C8CEBD',
    under: '#C8CEBD', underShade: '#969F88',
    band: ['#C9B48A', '#4D6B7D'],
  },
} as const satisfies Record<string, Palette>;

/** Teeth, the shadow behind them and the white of an eye. */
export const mouth = { teeth: '#EFE6D8', dark: '#6B4034', white: '#EFE8DC' } as const;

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
  /** A hand on the chest. */
  chest: { up: 30, bend: -152 },
  /** Round a neighbour's shoulders. */
  hug: { up: 72, bend: -58 },
} as const;

/** Folded arms ride this far below the edge while hidden. */
export const foldHidden = 84;
/** Unit y of the line the folded arms rest on. */
export const foldLine = 302;
/** When someone leans in, the shoulders come down almost as far as the head. */
export const leanBody = 0.86;
/** Shoulders sit this much higher than they are drawn, so necks stay short. */
export const shoulders = -17;

export const headPivot = { x: 120, y: 170 } as const;
/** Heads are shown a little smaller than they are drawn, for grown-up proportions. */
export const headSize = 0.94;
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
  settle: 700,
  /** An answer is met with one small, slow lean towards the others and a warmer smile. */
  nod: 460, nodDip: 2, sway: 1.4, cock: 2, glad: 1900,
  /** Between two others there is less room to lean before a face goes behind a shoulder. */
  swayBeside: 0.9, cockBeside: 1.6,
} as const;

/** How people move from place to place: they arrive and stop, without a bounce. */
export const ease = { stiffness: 70, damping: 18, mass: 1 } as const;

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
export const portrait = { x: 36, y: 38, w: 168, h: 172, step: 80, tight: 74, raise: 12 } as const;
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
  pose: 'rest' | 'lean' | 'chest' | 'hug';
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
  drift: { stiffness: 12, damping: 9, mass: 1 },
} as const;

export const fieldFor = {
  welcome: 'dawn', company: 'apricot', sharing: 'rose', note: 'honey', goal: 'sky', experience: 'apricot', week: 'sand', place: 'mint',
  care: 'rose', feel: 'honey', look: 'sky', plan: 'dawn', invite: 'sand', keep: 'mint', door: 'apricot', cheer: 'honey',
} as const;

export const pale = {
  apricot: '#F8EFE3', dawn: '#FAF3E3', rose: '#F7EEE8', sky: '#EEF3F2', mint: '#F0F3EB', sand: '#F7F2E8', honey: '#FAF4E1',
} as const;

/** Two fine threads that run side by side and cross, barely there behind the people. */
export const ribbon = { gap: 9, thread: 1.1, turns: 2.6, phase: 0.1, samples: 26, opacity: 0.45, least: 150, designWidth: 390, margin: 0.15, colours: ['#FFFDF6', '#BC8A6C'] } as const;
/** Where the threads drift: [x, y] as shares of the window and a turn in degrees. The first row is the welcome, where they stay clear of the words. */
export const drift = [
  [0, 0.06, 0], [-0.08, -0.25, 6], [0.1, -0.3, -6], [0.02, -0.2, 9],
] as const;

export const glow = { size: 1.5, opacity: 0.75, solo: 1.25, lift: 0.12, colour: '#FDF9F0' } as const;
/** What someone has beside them when they start alone: a mug, and a notebook with reading glasses. Sizes in points, places as shares. */
export const bits = { mug: 40, book: 64, mugX: 0.105, bookX: 0.885, smallest: 0.62, mugRise: 1.16, bookRise: 0.44, sink: 110 } as const;

/** Unit y of the top of each person's hair. */
export const crown = { coral: 49, sky: 47, fern: 49, marigold: 48, plum: 46 } as const;
