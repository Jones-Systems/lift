// How the shared 3D person is dressed and lit here: training clothes in blue-greys, even light, no mat and no backdrop.
// The shared renderer keeps some colours and proportions in its shader text, so the few lines that differ are swapped as
// the text goes to the graphics chip. A line that is no longer there is reported, and the person shows as the renderer has it.
import type { Look, Show } from '../../../../variants/d/body/looks';
import type { Dress } from './types';

const ramp = (c: string): Look['main'] => [c, c, c];
const base = {
  sky: ['#e9eff4', '#e9eff4'], disc: '#dfe8ef', mat: '#e9eff4', matEdge: '#e9eff4', main: ramp('#c4683f'), help: ramp('#c4683f'), halo: ['#ffffff', '#ffffff'],
  skin: '#bd8f74', blush: '#b38064', hair: '#4a423f', face: '#3a302c', top: '#8ea6b8', trim: '#8ea6b8', shorts: '#2c4257', sock: '#dfe6ec', shoe: '#51677a', sole: '#eef2f5',
  shadeTint: '#8b93a0', shadow: '#16283a', shade: 0.24, steel: '#c3cbcd', plate: '#55686d', plateInner: '#6b7d82', bench: '#6b7d82',
} as const satisfies Look;
const LOOKS: Record<Dress, Look> = {
  steel: base,
  night: { ...base, disc: '#6f9cc0', top: '#5f7f99', trim: '#5f7f99', shorts: '#31495f', shoe: '#8fa6b8', sole: '#c9d6e0', sock: '#aebfcc', shadeTint: '#5b7390', shadow: '#050d16', shade: 0.5 },
  cast: { ...base, disc: '#ffffff', skin: '#c79d84', blush: '#bd8d73', hair: '#6a605c', top: '#e8edf1', trim: '#e8edf1', shorts: '#b9c6d1', sock: '#f3f6f8', shoe: '#9dafbd', sole: '#f6f8fa', shadeTint: '#a3adb8', shade: 0.2 },
  field: { ...base, disc: '#a9c6de', top: '#d7e2eb', trim: '#d7e2eb', shorts: '#1d3247', shoe: '#e4ebf1', sock: '#e4ebf1', shadeTint: '#6d8194', shadow: '#0d2338', shade: 0.36 },
};
export const lookFor = (dress: Dress, tint?: string): Look => (tint ? { ...LOOKS[dress], main: ramp(tint), help: ramp(tint) } : LOOKS[dress]);
export const SHOW: Show = { id: 'plain', name: 'Plain', solid: 0.92, flat: true };
export const SHAPE = { definition: 0.62, mass: 0 } as const;

const SWAPS: readonly (readonly [string, string])[] = [
  ['*1.120,aExtra.w)', '*1.02,aExtra.w)'],
  ['base=mix(base,mix(uBlush,uFace,.45),into(smile));', 'base=mix(base,uBlush,into(smile)*.55);'],
  ['vec2(.0078,.0115)', 'vec2(.0062,.0066)'],
  ['col=vec4(c,uCover); }', 'col=vec4(0.); }'],
];
/** Hands the renderer a see-through canvas whose shaders draw this look. */
export function clearCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), real = canvas.getContext.bind(canvas) as (kind: string, options?: object) => unknown;
  let ready: WebGL2RenderingContext | null = null;
  const missing = new Set(SWAPS.map(([from]) => from));
  canvas.getContext = ((kind: string, options?: object) => {
    if (ready) return ready;
    const gl = real(kind, { ...options, alpha: true, premultipliedAlpha: true }) as WebGL2RenderingContext | null;
    if (!gl) return null;
    const send = gl.shaderSource.bind(gl);
    gl.shaderSource = (shader, source) => {
      let text = source;
      for (const [from, to] of SWAPS) if (text.includes(from)) { text = text.replaceAll(from, to); missing.delete(from); }
      send(shader, text);
    };
    ready = gl; return gl;
  }) as typeof canvas.getContext;
  window.setTimeout(() => { if (ready && missing.size) console.warn('The plain look no longer matches the shared renderer', [...missing]); }, 8000);
  return canvas;
}
