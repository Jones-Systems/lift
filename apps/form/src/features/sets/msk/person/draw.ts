// The app's own renderer with this set's supports: a plain seat, step, counter or bar instead of gym equipment, and
// everyday clothes in quiet colours. Web only.
import type { PlayerFrame } from '../../../shared/figure3d/player';
import type { Track } from '../../../shared/figure3d/track';
import { FormRenderer } from '../../../../variants/d/body/renderer';
import type { Look } from '../../../../variants/d/body/looks';
import { placeAlong } from '../../../../variants/d/body/mat';
import type { Prop } from './poses';

const clothes = {
  skin: '#c4967a', blush: '#c08d72', hair: '#463c36', face: '#2b2624', top: '#6d8c88', trim: '#64827e', shorts: '#3b5054', sock: '#e4e7e4', shoe: '#5c6b6c', sole: '#d3d9d7',
  shadeTint: '#94908b', shadow: '#36524f', shade: 0.24, steel: '#aebabc', plate: '#465c61', plateInner: '#5b7175', bench: '#b9a68c',
  main: ['#8db3a8', '#4b9383', '#0b6957'], help: ['#afc5c4', '#8fb0b0', '#75a0a1'], halo: ['#4b9383', '#8fb0b0'],
} as const;
export const lookOn = (ground: string, mat: string, edge: string): Look => ({ ...clothes, sky: [ground, ground], disc: ground, mat, matEdge: edge }) as unknown as Look;

type Inner = { gl: WebGL2RenderingContext; bounds: { y0: number; y1: number; z0: number; z1: number; r: number }; box: { vao: WebGLVertexArrayObject; count: number }; cyl: { vao: WebGLVertexArrayObject; count: number }; program: (n: string, vs: string, fs: string) => { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }; props: (...a: unknown[]) => void; shown: Track | null };
const rgb = (h: string): number[] => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255));

/** Gives a renderer this set's supports. The shared class stays as it is. */
export function withSupports(renderer: FormRenderer, supports: (id: string) => readonly Prop[]): void {
  const r = renderer as unknown as Inner, own = r.props.bind(renderer), follow = renderer.follow.bind(renderer);
  renderer.follow = (frame: PlayerFrame) => {
    const before = r.shown; follow(frame); if (r.shown === before || !frame.track) return;
    for (const p of supports(frame.track.id)) { const b = r.bounds; b.y1 = Math.max(b.y1, p.at[1] + p.half[1] + 0.03); b.z0 = Math.min(b.z0, p.at[2] - p.half[2]); b.z1 = Math.max(b.z1, p.at[2] + p.half[2]); b.r = Math.max(b.r, Math.min(0.62, Math.abs(p.at[0]) + p.half[0])); }
  };
  r.props = (...a: unknown[]) => {
    own(...a); const track = a[0] as Track, look = a[6] as Look | null, gl = r.gl;
    const put = (m: { vao: WebGLVertexArrayObject; count: number }, mat: ArrayLike<number>, color: string) => { const u = locate(gl); gl.uniform3fv(u.color, look ? rgb(color) : [0, 0, 0]); gl.uniform1f(u.alpha, 1); gl.uniformMatrix4fv(u.at, false, mat as Float32Array); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    for (const p of supports(track.id)) {
      const [x, y, z] = p.at, [w, h, d] = p.half, rod = p.kind === 'rod';
      put(rod ? r.cyl : r.box, placeAlong([x, y, z], [1, 0, 0], [w, h, d]), rod ? clothes.steel : clothes.bench);
      if (p.legs) for (const sx of [-1, 1]) for (const sz of rod ? [0] : [-1, 1]) { const t = rod ? 0.018 : 0.018, tall = (y - h) / 2; put(r.box, placeAlong([x + sx * (w - t), tall, z + sz * (d - t)], [1, 0, 0], [t, tall, t]), clothes.steel); }
    }
  };
}
function locate(gl: WebGL2RenderingContext) { const p = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram; return { color: gl.getUniformLocation(p, 'uColor'), alpha: gl.getUniformLocation(p, 'uAlpha'), at: gl.getUniformLocation(p, 'uM') }; }
