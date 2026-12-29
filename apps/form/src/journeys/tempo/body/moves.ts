// The movements the 3D person can show, built on the shared engine's exercise files. A file is only numbers: how the body
// is supported, what the hands do and a few joint channels. Where Tempo's version differs, the difference is written here.
import type { Body } from '../../../features/shared/figure3d/body';
import type { Exercise } from '../../../features/shared/figure3d/exercise';
import { EXERCISE_FILES } from '../../../features/shared/figure3d/exercises';
import { add, mul, rotate, sub, turn, type Quat, type Vec } from '../../../features/shared/figure3d/math';
import { STRIDE, type Track } from '../../../features/shared/figure3d/track';
import type { Movement } from '../../athlete/contract';
import { compile } from './compile';
import { compileFloor } from './floor';
import type { Person } from './looks.tokens';
import { arms, feet, mat } from './stances.tokens';

/** A plain block of furniture: its middle and half its size, in metres. */
export type Block = { at: Vec; half: Vec; part: 'bench' | 'steel' | 'wood' };
export type Bell = { at: Vec; dir: Vec };
export type Scene = {
  id: Movement; track: Track; person: Person;
  /** Where the camera starts: turn and height, in radians. */ view: readonly [yaw: number, pitch: number];
  blocks: Block[]; bells(row: Float32Array): Bell[];
};
type File = Omit<Exercise, 'id' | 'name' | 'version'>;
const from = (id: keyof typeof EXERCISE_FILES) => EXERCISE_FILES[id] as unknown as Exercise;
const none = { kind: 'none', share: 0 } as const, light = { kind: 'dumbbells', share: 0.2 } as const;
const file = (id: Movement, base: Exercise, change: Partial<File>): Exercise => ({ ...base, ...change, id, pose: { ...base.pose, ...change.pose } });
const X: Vec = [1, 0, 0], Y: Vec = [0, 1, 0];

const spot = (track: Track, row: Float32Array | number, bone: number): Vec => {
  const [data, o] = typeof row === 'number' ? [track.data, row * track.row] : [row, 0], q = o + bone * STRIDE + 4;
  return [data[q], data[q + 1], data[q + 2]];
};
const extra = (track: Track, row: Float32Array, at: number): Vec => { const o = track.bones * STRIDE + at; return [row[o], row[o + 1], row[o + 2]]; };
/** The row in the middle of the pause at the far end of the rep. */
const farRow = (track: Track) => { const { start, out, end } = track.exercise.tempo; return Math.round((start + out + end / 2) / track.seconds * track.samples) % track.samples; };

/** The bar's path, carried by a dumbbell in each hand. */
const pair = (body: Body, track: Track) => {
  const h = track.exercise.hands, half = ('grip' in h ? h.grip : 1) * body.biacromial / 2;
  return (row: Float32Array): Bell[] => { const [, y, z] = extra(track, row, 0); return [1, -1].map(k => ({ at: [k * half, y, z], dir: X })); };
};
const own = (track: Track, which = [0, 1]) => (row: Float32Array): Bell[] => which.map(i => ({ at: extra(track, row, 3 + i * 3), dir: extra(track, row, 9 + i * 3) }));
const empty = () => [];

/** Turns the whole body about the line of the toes, as when the hands stand on a desk instead of the floor. The hands stay flat. */
function raise(body: Body, track: Track, degrees: number): Track {
  const data = track.data.slice(), spin = turn(X, -degrees), back = turn(X, degrees), toe = body.names.indexOf('toeL');
  const centre: Vec = [0, 0, track.data[toe * STRIDE + 6]];
  const hand = body.names.map(name => /^(hand|th[ABC]|[imrl][123])[LR]$/.test(name));
  for (let i = 0; i < track.samples; i++) {
    const o = i * track.row, wrist = { L: [0, 0, 0] as Vec, R: [0, 0, 0] as Vec };
    const place = (p: Vec) => add(centre, rotate(spin, sub(p, centre)));
    for (const S of ['L', 'R'] as const) wrist[S] = place(spot(track, i, body.names.indexOf('hand' + S)));
    for (let n = 0; n < track.bones; n++) {
      const q = o + n * STRIDE, S = body.names[n].endsWith('L') ? 'L' : 'R';
      let r = mul(spin, [...track.data.slice(q, q + 4)] as Quat), p = place(spot(track, i, n));
      if (hand[n]) { r = mul(back, r); p = add(wrist[S], rotate(back, sub(p, wrist[S]))); }
      data.set(r, q); data.set(p, q + 4);
    }
  }
  return { ...track, data };
}
/** One arm of `other` on the body of `track`. Both must hold the trunk still in the same place. */
function borrowArm(body: Body, track: Track, other: Track, side: 'L' | 'R'): Track {
  const data = track.data.slice();
  body.names.forEach((name, n) => {
    if (!/^(clav|scap|hum|ulna|rad|hand|th[ABC]|[imrl][123]|shoH|elbH)/.test(name) || !name.endsWith(side)) return;
    for (let i = 0; i < track.samples; i++) { const o = i * track.row + n * STRIDE; data.set(other.data.subarray(o, o + STRIDE), o); }
  });
  return { ...track, data };
}

const squat: Partial<File> = {
  root: { mode: 'stand', over: 'balance' }, load: none, feet: feet.squat, elbows: undefined,
  tempo: { first: 'lower', start: 0.6, out: 2, end: 0.35, back: 1.7 },
  pose: { knee: [6, 98], pelvis: [4, 30], lumbar: [0, 10], neck: [-4, -26], chin: [2, 10], retract: 4, wrist: 0, elevate: 0 },
};

type Build = (body: Body) => Promise<Omit<Scene, 'id'>>;
const builds: Record<Movement, Build> = {
  'bodyweight-squat': async body => {
    const track = await compile(body, file('bodyweight-squat', from('back-squat'), { ...squat,
      hands: arms.reach }));
    const hips = spot(track, farRow(track), body.names.indexOf('pelvis')), seat = hips[1] - 0.115, z = hips[2] - 0.1;
    return { track, person: 'one', view: [0.92, 0.12], bells: empty, blocks: [
      { at: [0, seat - 0.022, z], half: [0.23, 0.022, 0.21], part: 'wood' },
      ...[1, -1].flatMap(a => [1, -1].map((b): Block => ({ at: [a * 0.2, (seat - 0.044) / 2, z + b * 0.18], half: [0.018, (seat - 0.044) / 2, 0.018], part: 'wood' }))),
    ] };
  },
  'goblet-squat': async body => {
    const track = await compile(body, file('goblet-squat', from('back-squat'), { ...squat, load: { kind: 'dumbbells', share: 0.12 },
      hands: arms.goblet, pose: { ...squat.pose, retract: 0, wrist: 0 } }));
    // One dumbbell, held upright between both hands.
    return { track, person: 'one', view: [0.72, 0.12], blocks: [], bells: row => { const [l, r] = [extra(track, row, 3), extra(track, row, 6)]; return [{ at: [0, (l[1] + r[1]) / 2 - 0.03, (l[2] + r[2]) / 2 + 0.01], dir: Y }]; } };
  },
  'dumbbell-hinge': async body => {
    const track = await compile(body, file('dumbbell-hinge', from('romanian-deadlift'), {}));
    return { track, person: 'three', view: [1.02, 0.12], blocks: [], bells: pair(body, track) };
  },
  'overhead-press': async body => {
    const track = await compile(body, file('overhead-press', from('overhead-press'), { load: { kind: 'dumbbells', share: 0.2 } }));
    return { track, person: 'two', view: [0.5, 0.1], blocks: [], bells: pair(body, track) };
  },
  'floor-press': async body => {
    const track = await compile(body, file('floor-press', from('bench-press'), { root: { mode: 'bench', ...mat }, load: { kind: 'dumbbells', share: 0.3 },
      hands: { mode: 'bar', grip: 1.75, from: 'lockout', to: { chest: [0.05, 0.13] }, bow: 0.02 }, feet: feet.press }));
    return { track, person: 'two', view: [2.2, 0.36], bells: pair(body, track), blocks: [{ at: [0, 0.012, -0.5], half: [0.36, 0.012, 0.95], part: 'bench' }] };
  },
  'supported-row': async body => {
    const stance: Partial<File> = { root: { mode: 'stand', over: [-0.2, -0.2] }, load: light, elbows: undefined, feet: feet.row,
      tempo: { first: 'lift', start: 0.4, out: 1.2, end: 0.35, back: 1.7 }, pose: { knee: 34, pelvis: 58, lumbar: 3, neck: -30, retract: [-6, 22], elevate: 0, wrist: 4 } };
    const row = await compile(body, file('supported-row', from('bent-over-row'), { ...stance, hands: arms.row }));
    const rest = await compile(body, file('supported-row', from('bent-over-row'), { ...stance, pose: { ...stance.pose, retract: -4, wrist: 62 }, hands: arms.lean }));
    const track = borrowArm(body, row, rest, 'L'), hand = spot(track, 0, body.names.indexOf('handL')), top = hand[1] - 0.035;
    return { track, person: 'three', view: [-0.95, 0.16], bells: own(track, [1]), blocks: [
      { at: [hand[0] - 0.02, top - 0.035, hand[2] + 0.16], half: [0.14, 0.035, 0.3], part: 'bench' },
      ...[-0.08, 0.4].map((z): Block => ({ at: [hand[0] - 0.02, (top - 0.07) / 2, hand[2] + z], half: [0.03, (top - 0.07) / 2, 0.03], part: 'steel' })),
    ] };
  },
  'bicep-curl': async body => { const track = await compile(body, file('bicep-curl', from('biceps-curl'), {})); return { track, person: 'one', view: [0.6, 0.1], blocks: [], bells: own(track) }; },
  'calf-raise': async body => {
    const track = await compile(body, file('calf-raise', from('calf-raise'), { load: none, hands: arms.loose, elbows: undefined }));
    return { track, person: 'two', view: [1.05, 0.1], blocks: [], bells: empty };
  },
  'push-up': async body => { const track = await compile(body, file('push-up', from('push-up'), {})); return { track, person: 'three', view: [1.12, 0.16], blocks: [], bells: empty }; },
  'wall-push-up': async body => {
    const flat = await compile(body, file('wall-push-up', from('push-up'), { pose: { elbow: [4, 104] } })), track = raise(body, flat, 34);
    const hand = spot(track, 0, body.names.indexOf('handL')), top = hand[1] - 0.03, z = hand[2] + 0.22;
    return { track, person: 'two', view: [1.18, 0.12], bells: empty, blocks: [
      { at: [0, top - 0.02, z], half: [0.56, 0.02, 0.3], part: 'wood' },
      ...[1, -1].flatMap(a => [1, -1].map((b): Block => ({ at: [a * 0.5, (top - 0.04) / 2, z + b * 0.24], half: [0.022, (top - 0.04) / 2, 0.022], part: 'steel' }))),
    ] };
  },
  'split-squat': async body => {
    const track = await compile(body, file('split-squat', from('reverse-lunge'), { load: none }));
    return { track, person: 'one', view: [1.05, 0.12], blocks: [], bells: empty };
  },
  'glute-bridge': async body => ({ track: await compileFloor(body, 'glute-bridge'), person: 'three', view: [1.15, 0.24], blocks: [], bells: empty }),
  'dead-bug': async body => ({ track: await compileFloor(body, 'dead-bug'), person: 'one', view: [1.1, 0.3], blocks: [], bells: empty }),
  'forearm-plank': async body => ({ track: await compileFloor(body, 'forearm-plank'), person: 'two', view: [1.12, 0.18], blocks: [], bells: empty }),
};
/** Makes each scene once, a little at a time, so a page never stops moving while a new exercise is being worked out. */
export function createScenes(body: Body) {
  const made = new Map<Movement, Scene>(), making = new Map<Movement, Promise<Scene>>();
  const make = (id: Movement): Promise<Scene> => {
    let work = making.get(id);
    if (!work) { work = builds[id](body).then(built => { const scene = { id, ...built }; made.set(id, scene); return scene; }); making.set(id, work); }
    return work;
  };
  return { ready: (id: Movement) => made.get(id), make };
}
