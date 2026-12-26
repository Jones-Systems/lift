import { compileClip, type CompiledClip } from '../../../features/shared/figure/clip';
import { contactPoint, PART_COUNT, RIG_PAINT_ORDER, RIG_PARTS } from '../../../features/shared/figure/rig';
import type { MoveId } from '../data/sample';
import bentOverRow from './clips/bent-over-row.json';
import calfRaise from './clips/calf-raise.json';
import gobletSquat from './clips/goblet-squat.json';
import overheadPress from './clips/overhead-press.json';
import pushUp from './clips/push-up.json';
import romanianDeadlift from './clips/romanian-deadlift.json';
import sitToStand from './clips/sit-to-stand.json';
import splitSquat from './clips/split-squat.json';

const clips: Record<MoveId, CompiledClip> = {
  'goblet-squat': compileClip(gobletSquat), 'romanian-deadlift': compileClip(romanianDeadlift), 'push-up': compileClip(pushUp),
  'bent-over-row': compileClip(bentOverRow), 'overhead-press': compileClip(overheadPress), 'split-squat': compileClip(splitSquat),
  'calf-raise': compileClip(calfRaise), 'sit-to-stand': compileClip(sitToStand),
};
export const clipFor = (move: MoveId): CompiledClip => clips[move];
/** What the figure carries, so the picture matches the words. */
export const loadFor = (move: MoveId): 'one' | 'two' | null => move === 'goblet-squat' ? 'one'
  : move === 'romanian-deadlift' || move === 'bent-over-row' || move === 'overhead-press' ? 'two' : null;

/** How the drawing sits in its square: closer for small movements, further back for tall or long ones. */
type Frame = { zoom: number; x: number };
const frames: Record<MoveId, Frame> = {
  'goblet-squat': { zoom: 1.12, x: 112 }, 'romanian-deadlift': { zoom: 1.12, x: 116 }, 'push-up': { zoom: 1.08, x: 118 },
  'bent-over-row': { zoom: 1.12, x: 112 }, 'overhead-press': { zoom: 0.95, x: 116 }, 'split-squat': { zoom: 1.1, x: 112 },
  'calf-raise': { zoom: 1.12, x: 118 }, 'sit-to-stand': { zoom: 1.12, x: 106 },
};
export const frameFor = (move: MoveId) => frames[move];

/**
 * Each written step belongs to a stretch of the movement, so a page can light the step the figure is on
 * and hold the figure where a step ends. `hold` and `travel` give the step for each key pose, in order.
 */
type Beats = { hold: number[]; travel: number[]; end: number[] };
const beats: Record<MoveId, Beats> = {
  'goblet-squat': { hold: [0, 1, 2], travel: [1, 2, 2], end: [0, 1, 2] },
  'romanian-deadlift': { hold: [0, 1, 2], travel: [1, 2, 2], end: [0, 1, 2] },
  'push-up': { hold: [0, 1, 1, 1, 2, 2], travel: [1, 1, 1, 2, 2, 2], end: [0, 3, 5] },
  'bent-over-row': { hold: [0, 1, 1], travel: [1, 1, 2], end: [0, 2, 0] },
  'overhead-press': { hold: [0, 1, 1, 2], travel: [1, 1, 2, 2], end: [0, 2, 3] },
  'split-squat': { hold: [0, 1, 1, 1, 2, 2], travel: [1, 1, 1, 2, 2, 2], end: [0, 3, 4] },
  'calf-raise': { hold: [0, 1, 2], travel: [1, 2, 2], end: [0, 1, 2] },
  'sit-to-stand': { hold: [0, 1, 1, 1, 2, 2], travel: [1, 1, 1, 2, 2, 2], end: [0, 3, 4] },
};
export const beatsFor = (move: MoveId) => beats[move];
/** The written step at a point in the cycle. */
export function stepAt(clip: CompiledClip, beat: Beats, phase: number): number {
  'worklet';
  let t = (phase - Math.floor(phase)) * clip.cycleMs;
  for (let i = 0; i < clip.keys.length; i += 1) {
    if (t < clip.holds[i]) return beat.hold[i];
    t -= clip.holds[i];
    if (t < clip.travels[i]) return beat.travel[i];
    t -= clip.travels[i];
  }
  return beat.hold[0];
}
/** Where in the cycle a key pose begins. */
export const phaseOf = (clip: CompiledClip, key: number) =>
  clip.holds.slice(0, key).reduce((n, v, i) => n + v + clip.travels[i], 0) / clip.cycleMs;

// ---- The drawing. Paths are in the rig's rest pose: standing, facing right, hip at the origin.

export type Tone = 'skin' | 'shirt' | 'trousers' | 'shoe' | 'sole' | 'sock' | 'hair' | 'metal' | 'metalLight';
/** `deep` is how far the tone is taken toward ink; `line` draws a stroke instead of a fill. */
export type Mark = { d: string; tone: Tone; deep?: number; line?: number };
export type Piece = { at: number; far?: boolean; pivot: readonly [number, number]; reach: number; marks: Mark[]; halo?: boolean };

/** Extra moving places after the rig's own: the front of each shoe, and a weight held in both hands. */
const TOE_NEAR = PART_COUNT, TOE_FAR = PART_COUNT + 1, HELD = PART_COUNT + 2;
const BALL: readonly [number, number] = [13, 3.5];

const torso: Mark[] = [
  { tone: 'shirt', d: 'M-10.6 4C-11.8 -6 -9.6 -13 -9.8 -20C-10.2 -30 -14 -37 -13.2 -47C-12.6 -53 -8.4 -57 -4.8 -59.2L5.4 -57C9.6 -55 12 -50.4 12.7 -44.5C13.5 -37 11.6 -30 11.4 -22C11.2 -12 11.8 -4 11.2 4C5 5.4 -5 5.4 -10.6 4Z' },
  { tone: 'shirt', deep: 0.16, d: 'M-10.6 4C-11.8 -6 -9.6 -13 -9.8 -20C-10.2 -30 -14 -37 -13.2 -47C-12.6 -53 -8.4 -57 -4.8 -59.2C-7.6 -51 -8.4 -43 -6.2 -33C-4.6 -24 -6.2 -10 -4.4 5C-7 5 -9 4.6 -10.6 4Z' },
  { tone: 'shirt', deep: 0.3, line: 1.3, d: 'M-4.8 -58.6C-2.2 -55.4 3 -54.4 5.6 -56.6' },
];
const pelvis: Mark[] = [{ tone: 'trousers', d: 'M-10.6 -6H11C12 0 11.7 6 9.4 10.6C4.4 13.8 -5.4 14 -9.6 11.2C-13.8 7.4 -13.4 -0.4 -10.6 -6Z' }];
const thighShape = 'M-10.4 2C-10.6 -4.6 -6 -8 0 -8C6 -8 10.3 -4 10.3 2C10.5 16 9 34 7 47.6C6.6 52.4 3.6 55 0 55C-4 55 -6.6 52.2 -7 47.8C-7.6 34 -10.8 18 -10.4 2Z';
const thigh: Mark[] = [
  { tone: 'trousers', d: thighShape },
  { tone: 'trousers', deep: 0.22, d: 'M-10.4 4C-10.6 18 -7.6 34 -7 47.8C-6.6 52.2 -4 55 0 55C-3 50 -2.6 40 -4 30C-5 21 -8 14 -10.4 4Z' },
];
const shinShape = 'M-7 47.4C-7 43.4 -3.8 41 0 41C4 41 7 44 7 48C6.9 60 5.8 74 5.2 87H-4.7C-5 77 -8.6 67 -8 56.6C-7.8 52.4 -7 50.4 -7 47.4Z';
const shin: Mark[] = [
  { tone: 'sock', d: 'M-3.7 84H3.9L3.7 94H-3.7Z' },
  { tone: 'trousers', d: shinShape },
  { tone: 'trousers', deep: 0.22, d: 'M-7 49C-7.2 51.4 -7.8 53.4 -8 56.6C-8.6 67 -5 77 -4.7 87H-1.4C-1.2 77 -3.8 68 -3.8 59C-3.8 55 -5.4 51.6 -7 49Z' },
];
const heelShape = 'M-5.4 87.4C-2.4 89 2.6 88.9 4.7 87C6.6 89.6 10.6 90.8 14.6 91.7C16.6 93.6 16.4 96.8 14.6 98H-6.6C-8.2 95.6 -7.2 91 -5.4 87.4Z';
const heel: Mark[] = [{ tone: 'shoe', d: heelShape }, { tone: 'sole', d: 'M-7.4 95.9H15.9C15.8 96.9 15.4 97.5 14.6 98H-6.6C-7 97.4 -7.3 96.7 -7.4 95.9Z' }];
const toeShape = 'M12.4 91.4C18 91.8 24.4 93 25.5 96C25.9 97.4 25.1 98 23.8 98H12.4C10.4 96.4 10.4 93 12.4 91.4Z';
const toe: Mark[] = [{ tone: 'shoe', d: toeShape }, { tone: 'sole', d: 'M11.2 95.9H25.4C25.9 97.4 25.1 98 23.8 98H12.4C11.8 97.4 11.4 96.7 11.2 95.9Z' }];
const upperArmShape = 'M-4.8 -40H4.8C5 -31 4.7 -24 4.5 -18C4.4 -15.2 2.4 -13.5 0 -13.5C-2.6 -13.5 -4.5 -15.2 -4.6 -18C-4.8 -24 -5.2 -31 -4.8 -40Z';
const sleeveShape = 'M-7.3 -50C-7.5 -56 -3.8 -59.6 0 -59.6C4.4 -59.6 7.5 -56 7.5 -51C7.7 -45 7.2 -39 6.8 -32.6C3 -31.4 -3.4 -31.4 -7 -32.6C-7.2 -39 -7.5 -45 -7.3 -50Z';
const upperArm: Mark[] = [
  { tone: 'skin', d: upperArmShape }, { tone: 'shirt', d: sleeveShape },
  { tone: 'shirt', deep: 0.16, d: 'M-7.3 -50C-7.4 -53 -6.4 -55.6 -4.8 -57.4C-4.4 -48 -3 -40 -3 -31.6C-4.6 -31.8 -6 -32.2 -7 -32.6C-7.2 -39 -7.5 -45 -7.3 -50Z' },
];
const forearmShape = 'M-4.5 -18.6C-4.5 -21.4 -2.4 -22.6 0 -22.6C2.8 -22.6 4.6 -20.6 4.8 -18C5.4 -9 4.2 1 3.2 13.5H-2.9C-3.4 3 -5.6 -8 -4.5 -18.6Z';
const forearm: Mark[] = [{ tone: 'skin', d: forearmShape }];
const hands = {
  easy: 'M-2.9 10.4C-4.4 14 -4.7 19 -3.4 23C-2.4 26 1.2 26.2 2.4 23.8C3.8 21.4 4.5 17.6 4.2 14.8C4 13 3.6 11.6 3.1 10.4Z',
  grip: 'M-3 10.4C-5.6 12.4 -6 19.4 -4.8 21.8C-3 23.8 3.6 23.8 5 21.8C6.2 19.4 5.8 12.4 3.1 10.4Z',
  flat: 'M3.2 10.6C3.8 14.4 1.4 17.6 0 20.6C-0.8 23.6 -1.2 27 -2.6 27.8C-4 28 -4.2 26 -4.2 23V10.8C-2.4 8.4 1.8 8.4 3.2 10.6Z',
};
const headShape = 'M-5.8 -47C-5.4 -53 -5.8 -57.4 -7.6 -60.6C-12.6 -64.6 -13.4 -73 -10 -78.8C-6.6 -84.4 1.6 -85.6 6.8 -82C9.4 -80.2 10.9 -77.4 11 -74.6C11 -73 10.8 -72 11.2 -71.2L14 -67.4C14.3 -66.5 13.5 -66 12.3 -65.9C12.5 -65 12.7 -64.4 12.3 -63.8C12.6 -63 12.2 -62.6 11.8 -62.2C11.9 -60.4 10.6 -58.9 8.6 -58.7C7 -58.5 5.9 -57.8 5.7 -56C5.5 -53 5.8 -50 6.6 -47Z';
const head: Mark[] = [
  { tone: 'skin', d: headShape },
  { tone: 'skin', deep: 0.2, d: 'M-5.8 -47C-5.4 -53 -5.8 -57.4 -7.6 -60.6C-4.6 -62.4 -1.8 -62 0.6 -60.4C2.6 -59 4.2 -58 5.9 -57.6C5.5 -53 5.8 -50 6.6 -47Z' },
  { tone: 'hair', d: 'M-8.6 -59.4C-14 -64.2 -14.8 -74 -11 -80.2C-6.8 -86.8 3 -87.8 8.8 -83.4C11 -81.6 11.7 -79 11.2 -77.2C8.4 -79.6 5.4 -79.2 3.2 -77.4C1.4 -75.8 1.8 -73.4 0.8 -71.2C0.2 -69.8 -1 -69.8 -1.2 -68C-1.6 -65.4 -3.2 -63.4 -5 -60.8C-6 -59.4 -7.4 -58.6 -8.6 -59.4Z' },
  { tone: 'skin', deep: 0.12, d: 'M-2.6 -70.6C-0.8 -71.8 1.2 -70.6 1 -68.6C0.8 -66.8 -0.4 -65.2 -1.8 -65.6C-3.2 -66.2 -3.8 -69.4 -2.6 -70.6Z' },
];
/** A dumbbell lying across the palm, drawn in the hand's own frame so it turns with the wrist. */
const carried: Mark[] = [
  { tone: 'metal', d: 'M-7 15H7V19H-7ZM-13.5 9.4H-8.6Q-6.6 9.4 -6.6 11.4V22.6Q-6.6 24.6 -8.6 24.6H-13.5Q-15.8 24.6 -15.8 22.4V11.6Q-15.8 9.4 -13.5 9.4ZM8.6 9.4H13.5Q15.8 9.4 15.8 11.6V22.4Q15.8 24.6 13.5 24.6H8.6Q6.6 24.6 6.6 22.6V11.4Q6.6 9.4 8.6 9.4Z' },
  { tone: 'metalLight', line: 1.1, d: 'M-13.6 12V22M13.4 12V22' },
];
/** One dumbbell held upright against the chest. */
const held: Mark[] = [
  { tone: 'metal', d: 'M-2.2 -8H2.2V8H-2.2ZM-6.2 -17H6.2Q8.2 -17 8.2 -15V-9.4Q8.2 -7.2 6 -7.2H-6Q-8.2 -7.2 -8.2 -9.4V-15Q-8.2 -17 -6.2 -17ZM-6 7.2H6Q8.2 7.2 8.2 9.4V15Q8.2 17 6.2 17H-6.2Q-8.2 17 -8.2 15V9.4Q-8.2 7.2 -6 7.2Z' },
  { tone: 'metalLight', line: 1.1, d: 'M-5.4 -14.8H5.4M-5.4 14.8H5.4' },
];

const limb = (index: number, marks: Mark[], halo = false): Piece => ({ at: index, far: RIG_PARTS[index].side === 'far', pivot: RIG_PARTS[index].pivot, reach: RIG_PARTS[index].reach, marks, halo });
const front = (at: number): Piece => ({ at, far: at === TOE_FAR, pivot: [13, 95.5], reach: 16, marks: toe });
/** Back to front. A halo is a thin gap of ground colour, so a near limb stays clear of what is behind it. */
export function piecesFor(move: MoveId): Piece[] {
  const load = loadFor(move);
  const [aFar, bFar, hFar] = RIG_PAINT_ORDER;
  const palm: Mark[] = [{ tone: 'skin', d: hands[move === 'push-up' ? 'flat' : load ? 'grip' : 'easy'] }];
  const weight = (index: number): Piece[] => load === 'two' ? [{ ...limb(index, carried), reach: 22 }] : [];
  return [
    limb(aFar, upperArm), limb(bFar, forearm), ...weight(hFar), limb(hFar, palm),
    limb(12, thigh), limb(13, shin), front(TOE_FAR), limb(14, heel),
    limb(9, thigh, true), limb(10, shin, true),
    limb(0, pelvis), limb(9, thigh), limb(10, shin), front(TOE_NEAR), limb(11, heel), limb(2, head), limb(1, torso),
    ...(load === 'one' ? [{ at: HELD, pivot: [0, 0] as const, reach: 20, marks: held }] : []),
    limb(3, upperArm, true), limb(4, forearm, true), limb(5, palm, true),
    limb(3, upperArm), limb(4, forearm), ...weight(5), limb(5, palm),
  ];
}
/** The chair for sit to stand: its seat meets the figure at the bottom. */
export const chair = 'M57.5 182.6L52.4 126.6Q52.2 124 54.8 123.8Q57.2 123.6 57.6 126.2L63.4 181.8H107.4Q110 181.8 110 184.4V186Q110 188.6 107.4 188.6H105.8L109 224.6Q109.2 226.4 107.4 226.4H106Q104.6 226.4 104.4 225L99.6 188.6H67.4L60.4 225Q60.2 226.4 58.8 226.4H57.2Q55.4 226.4 55.8 224.6L62 188.6H60.4Q57.8 188.6 57.6 186Z';
export const chairFor = (move: MoveId) => move === 'sit-to-stand' ? chair : null;

/**
 * Adds the shoe fronts and the held weight to a solved pose. The rig's foot is one stiff card; here it bends
 * at the ball, so a lifted heel rolls over the toes. `plant` keeps the ball of the near foot where it began.
 */
export function finishPose(solved: number[], plant: boolean): number[] {
  'worklet';
  if (plant) {
    const [x, y] = contactPoint(solved, 11, BALL);
    const homeX = contactPoint(solved, 11, [24, 6])[0] - 11;
    const dx = homeX - x, dy = 222.5 - y;
    for (let i = 0; i < solved.length; i += 3) { solved[i] += dx; solved[i + 1] += dy; }
  }
  for (const foot of [11, 14]) {
    const [x, y] = contactPoint(solved, foot, BALL), turn = solved[foot * 3 + 2];
    solved.push(x, y, turn - Math.min(74, Math.max(0, turn)));
  }
  const [hx, hy] = contactPoint(solved, 5, [0, 6]), lean = solved[5];
  const tilt = lean * 0.55, r = (tilt * Math.PI) / 180;
  solved.push(hx + 3 * Math.cos(r) - 7 * Math.sin(r), hy + 3 * Math.sin(r) + 7 * Math.cos(r), tilt);
  return solved;
}
export const plantsBall = (move: MoveId) => move === 'calf-raise';
