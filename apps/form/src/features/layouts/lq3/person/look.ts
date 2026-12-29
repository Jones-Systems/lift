// The shared 3D person in plain training clothes, drawn straight onto the page: no mat, no backdrop, no muscle colours.
// The renderer keeps proportions and face in its shader text, so the few lines that differ are swapped on their way to the
// graphics chip. If one is no longer there, the person simply keeps the renderer's own version of it.
import type { Look, Show } from '../../../../variants/d/body/looks';
import type { MoveId, Part } from '../plan';
import type { LookId, Pose } from './types';

const flat = (c: string): Look['main'] => [c, c, c];
const base: Look = {
  sky: ['#e4ecee', '#e4ecee'], disc: '#d8dedd', mat: '#e4ecee', matEdge: '#e4ecee', main: flat('#b98b6e'), help: flat('#b98b6e'), halo: ['#ffffff', '#ffffff'],
  skin: '#c39275', blush: '#b98267', hair: '#57504b', face: '#3a302c', top: '#5f7f80', trim: '#5f7f80', shorts: '#2f4a4b', sock: '#dfe2dd', shoe: '#5b6d70', sole: '#dfe2dd',
  shadeTint: '#8f8f94', shadow: '#12302c', shade: 0.24, steel: '#aebabd', plate: '#3f5559', plateInner: '#5c7277', bench: '#5c7277',
};
export const LOOKS: Readonly<Record<LookId, Look>> = {
  calm: base,
  night: { ...base, disc: '#9fd0c1', skin: '#c99a7d', hair: '#6d645d', top: '#dfe8e2', trim: '#dfe8e2', shorts: '#8fb3a9', shoe: '#c9d6d0', sock: '#eef1ec', sole: '#eef1ec', shadeTint: '#5d7f7a', shadow: '#041311', shade: 0.5, steel: '#c4d3cf', plate: '#7fa198', plateInner: '#a7c2ba' },
  clay: { ...base, disc: '#ffffff', skin: '#e9e2d6', blush: '#e4dccf', hair: '#d9d1c4', face: '#a79e90', top: '#eee8dd', trim: '#eee8dd', shorts: '#ddd5c8', sock: '#ece6db', shoe: '#d6cec1', sole: '#ece6db', shadeTint: '#b7a893', shadow: '#5a4a36', shade: 0.3, steel: '#0b6957', plate: '#0b6957', plateInner: '#2b8573' },
};
export const SHOW: Show = { id: 'plain', name: 'Plain', solid: 0 };
export const SHAPE = { definition: 0.55, mass: 0 } as const;
export const VIEW: Readonly<Record<Pose, readonly [number, number, number]>> = {
  stand: [0.5, 0.08, 1.1],
  'back-squat': [0.8, 0.12, 0.98], 'bent-over-row': [0.95, 0.12, 0.96], 'push-up': [0.86, 0.2, 1.04], 'reverse-lunge': [1.05, 0.1, 1.02], 'overhead-press': [0.55, 0.1, 1],
};
/** Seen from the side, where a plate thins out of the way and hips, knees and feet show best. */
export const SIDE: Readonly<Record<MoveId, readonly [number, number, number]>> = {
  'back-squat': [1.3, 0.08, 1], 'bent-over-row': [1.32, 0.08, 1], 'push-up': [1.2, 0.16, 1.02], 'reverse-lunge': [1.22, 0.08, 1], 'overhead-press': [1.2, 0.08, 1],
};
/** The far end of each movement, which explains it best when nothing moves. */
export const FAR: Readonly<Record<MoveId, number>> = { 'back-squat': 0.5, 'bent-over-row': 0.48, 'push-up': 0.5, 'reverse-lunge': 0.52, 'overhead-press': 0.5 };
/** Where a part of the body is: a joint, and how far from it the skin lies. */
export const SPOT: Readonly<Record<Part, readonly [joint: string, dx: number, dy: number, dz: number]>> = {
  feet: ['foot', 0, -0.03, 0.08], knees: ['tib', 0, 0.02, 0.06], hips: ['fem', 0.07, 0.02, -0.05], back: ['L2', 0.03, 0, -0.12], chest: ['thorax', 0.08, 0.02, 0.14], elbows: ['ulna', 0, 0, -0.04], shoulders: ['neckA', 0.06, 0.02, -0.08], head: ['head', 0.05, 0.08, 0],
};

const SWAPS: readonly (readonly [string, string])[] = [
  ['*1.120,aExtra.w)', '*1.0,aExtra.w)'], ['vec2(.0078,.0115)', 'vec2(.0062,.0062)'], ['base=mix(base,mix(uBlush,uFace,.45),into(smile));', 'base=mix(base,uBlush,into(smile)*.55);'],
  ['col=vec4(c,uCover); }', 'col=vec4(0.); }'], ['*step(0.,past)*.5*uShade', '*0.'],
];
/** A see-through canvas whose shaders draw this look. */
export function plainCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), real = canvas.getContext.bind(canvas) as (kind: string, options?: object) => unknown;
  let ready: WebGL2RenderingContext | null = null;
  canvas.getContext = ((kind: string, options?: object) => {
    if (ready) return ready;
    const gl = real(kind, { ...options, alpha: true, premultipliedAlpha: true }) as WebGL2RenderingContext | null;
    if (!gl) return null;
    const send = gl.shaderSource.bind(gl);
    gl.shaderSource = (shader, source) => send(shader, SWAPS.reduce((text, [from, to]) => text.replaceAll(from, to), source));
    // A thinned-out plate has to leave its own share of see-through behind, or it would shine on the page.
    const blend = gl.blendFunc.bind(gl); gl.blendFunc = (from, to) => { if (from === gl.SRC_ALPHA) gl.blendFuncSeparate(from, to, gl.ONE, to); else blend(from, to); };
    ready = gl; return gl;
  }) as typeof canvas.getContext;
  return canvas;
}
