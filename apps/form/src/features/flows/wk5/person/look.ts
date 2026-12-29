// The shared 3D person, dressed plainly and drawn straight onto the page: even light, no mat, no backdrop, no muscle colours.
// The shared renderer keeps its colours and proportions in its shader text, so the few lines that differ are swapped as the
// text goes to the graphics chip. A line that is no longer there is reported, and the person then shows as the renderer has it.
import type { Look, Show } from '../../../../variants/d/body/looks';

const plain: Look['main'] = ['#b98b6e', '#b98b6e', '#b98b6e'];
export const LOOK: Look = {
  sky: ['#e4ecee', '#e4ecee'], disc: '#d8dedd', mat: '#e4ecee', matEdge: '#e4ecee', main: plain, help: plain, halo: ['#ffffff', '#ffffff'],
  skin: '#c39275', blush: '#b98267', hair: '#4b403b', face: '#3a302c', top: '#cfd3cc', trim: '#cfd3cc', shorts: '#5d747a', sock: '#e6e7e2', shoe: '#7c8a8c', sole: '#e6e7e2',
  shadeTint: '#8f8f94', shadow: '#12302c', shade: 0.26, steel: '#c3cbcd', plate: '#55686d', plateInner: '#6b7d82', bench: '#6b7d82',
};
export const SHOW: Show = { id: 'plain', name: 'Plain', solid: 0 };
export const SHAPE = { definition: 0.6, mass: 0 } as const;

const SWAPS: readonly (readonly [string, string])[] = [
  ['*1.120,aExtra.w)', '*1.02,aExtra.w)'],
  ['base=mix(base,mix(uBlush,uFace,.45),into(smile));', 'base=mix(base,uBlush,into(smile)*.55);'],
  ['vec2(.0078,.0115)', 'vec2(.0062,.0066)'],
  ['col=vec4(c,uCover); }', 'col=vec4(0.); }'],
  ['*step(0.,past)*.5*uShade', '*0.'],
];

/** Hands the renderer a see-through canvas whose shaders draw this look. */
export function plainCanvas(): HTMLCanvasElement {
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
  window.setTimeout(() => { if (ready && missing.size) console.warn('The person’s plain look no longer matches the shared renderer', [...missing]); }, 8000);
  return canvas;
}
