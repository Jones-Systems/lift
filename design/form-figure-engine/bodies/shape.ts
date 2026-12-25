// A rough study: the same figure with other bone lengths. One stretch per bone moves the joints below that bone and the skin
// the bone holds, so the two cannot come apart. The model file, its skin weights and its muscle map stay as they are.
import { createBody, type AnatomyHeader, type Body } from '../../../apps/form/src/features/shared/figure3d/body';
import type { Vec } from '../../../apps/form/src/features/shared/figure3d/math';

/** Centimetres longer or shorter than the figure's own bones, then one size for the whole body. The trunk is measured from hip joint to shoulder joint. */
export type Change = { thigh?: number; shin?: number; trunk?: number; foot?: number; size?: number };
/** Three rows of three, for each bone in the order of `body.names`. */
export type Stretch = number[][];
export type Shaped = { body: Body; stretch: Stretch; /** Where a point on the middle of the figure's own trunk or head ends up: height, then forward. */ skin: (y: number, z: number) => [number, number]; size: number };

/** The figure's feet are short: 24.1 cm, where people of its height have 26.0 (ANSUR II, men and women alike in number). */
export const FOOT = 1.9;
/** Three people of one height, who trade three centimetres between thigh and trunk, and one tall person. */
export const PEOPLE: { id: string; name: string; note: string; change: Change }[] = [
  { id: 'average', name: 'Average', note: '170 cm tall', change: { foot: FOOT } },
  { id: 'thighs', name: 'Long thighs', note: '170 cm. Thighs 3 cm longer, trunk 3 cm shorter', change: { foot: FOOT, thigh: 3, trunk: -3 } },
  { id: 'trunk', name: 'Long trunk', note: '170 cm. Thighs 3 cm shorter, trunk 3 cm longer', change: { foot: FOOT, thigh: -3, trunk: 3 } },
  { id: 'tall', name: 'Tall', note: '190 cm, with average proportions', change: { foot: FOOT, size: 190 / 169.8 } },
];

const SAME = [1, 0, 0, 0, 1, 0, 0, 0, 1], TRUNK = ['pelvis', 'L5', 'L4', 'L3', 'L2', 'L1', 'thorax'];
const by = (m: number[], v: readonly number[]): Vec => [0, 3, 6].map((r) => m[r] * v[0] + m[r + 1] * v[1] + m[r + 2] * v[2]) as Vec;
const less = (a: readonly number[], b: readonly number[]): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const plus = (a: readonly number[], b: readonly number[]): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** Longer by `k` along `way`, unchanged across it. */
const along = (way: Vec, k: number): number[] => { const l = Math.hypot(...way), u = way.map((x) => x / l); return SAME.map((one, i) => one + (k - 1) * u[Math.floor(i / 3)] * u[i % 3]); };

export function shapeBody(header: AnatomyHeader, change: Change): Shaped {
  const joint = Object.fromEntries(header.joints.map((j) => [j.n, j.c as Vec])), names = header.joints.map((j) => j.n), parent = Object.fromEntries(header.joints.map((j) => [j.n, names[j.p]])), mark = header.landmarks as Record<string, Vec>;
  const span = (a: string, b: string): number => Math.hypot(...less(joint[b], joint[a])) * 100, own = Object.fromEntries(names.map((n) => [n, SAME])), size = change.size ?? 1;
  const tall = 1 + (change.trunk ?? 0) / ((joint.humL[1] - joint.femL[1]) * 100);
  for (const n of TRUNK) own[n] = along([0, 1, 0], tall);
  for (const S of ['L', 'R']) {
    own['fem' + S] = along(less(joint['tib' + S], joint['fem' + S]), 1 + (change.thigh ?? 0) / span('fem' + S, 'tib' + S));
    own['tib' + S] = along(less(joint['foot' + S], joint['tib' + S]), 1 + (change.shin ?? 0) / span('tib' + S, 'foot' + S));
    // A foot grows along the floor, from heel to second toe, and keeps its height.
    const heel = mark['heel' + S], ball = mark['mt2' + S];
    own['foot' + S] = own['toe' + S] = along([ball[0] - heel[0], 0, ball[2] - heel[2]], 1 + (change.foot ?? 0) / 24.1);
    // The helpers that carry the skin over a joint take half from each side of it.
    for (const [n, a, b] of [['pat', 'fem', 'tib'], ['kneeH', 'fem', 'tib'], ['hipH', 'pelvis', 'fem']]) if (own[n + S]) own[n + S] = own[a + (a === 'pelvis' ? '' : S)].map((x, i) => (x + own[b + S][i]) / 2);
  }
  if (size !== 1) for (const n of names) own[n] = own[n].map((x) => x * size);
  const at: Record<string, Vec> = {};
  const move = (bone: string, p: Vec): Vec => plus(at[bone], by(own[bone], less(p, joint[bone])));
  for (const n of names) at[n] = parent[n] ? move(parent[n], joint[n]) : joint[n];
  const isAxis = (n: string): boolean => /Ax[LR]$/.test(n), marks = Object.fromEntries(Object.entries(mark).map(([n, p]) => [n, isAxis(n) ? p : move((n.startsWith('ulna') ? 'rad' : 'foot') + n.slice(-1), p)]));
  // Longer legs lift the whole body, so that the soles are back on the floor.
  const lift = mark.heelL[1] - marks.heelL[1], up = (p: Vec): Vec => [p[0], p[1] + lift, p[2]];
  const skin = (y: number, z: number): [number, number] => { const bone = [...TRUNK, 'neckA', 'neckB', 'head'].filter((n) => joint[n][1] <= y).pop() ?? 'pelvis', p = move(bone, [0, y, z]); return [p[1] + lift, p[2]]; };
  const body = createBody({
    ...header, joints: header.joints.map((j) => ({ ...j, c: up(at[j.n]) })), outline: header.outline.map(([y, front, back]) => [skin(y, 0)[0], skin(y, front)[1], skin(y, back)[1]]),
    landmarks: Object.fromEntries(Object.entries(marks).map(([n, p]) => [n, isAxis(n) ? p : up(p)])),
  } as AnatomyHeader);
  return { body, stretch: names.map((n) => own[n]), skin, size };
}
