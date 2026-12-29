// Draws one pose on one clear canvas: a dressed, evenly lit person with a soft shadow at their feet. WebGL2, so web only.
// Skinning follows design/form-figure-engine/view/renderer.ts; the clothes, light and equipment are this feature's.
import type { Body } from '../../shared/figure3d/body';
import { PLATE, STRIDE, type Track } from '../../shared/figure3d/track';
import type { Figure } from './asset';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './mat';
import type { Surroundings } from './moves';
import { FS_BODY, FS_FLAT, FS_FLOOR, FS_NONE, FS_PROP, SHADOW, VS_BODY, VS_FLOOR, VS_PROP } from './shaders';
import { folded, plane, rounded, turned, type Solid } from './solids';
import { swell, type Dressed } from './surface';
import type { Look } from './tokens';

export type View = { /** Points. */ w: number; h: number; yaw: number; pitch: number; zoom: number };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;
/** Space kept round the person at the closest edge, as a share of the picture. */
const MARGIN = 1.05;
export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };
/** What a prop is made of (tokens.ts) and how it takes the light. */
type Paint = { of: keyof Look; shine?: number; alpha?: number };

const DUMBBELL_HEAD: [number, number][] = [[-0.034, 0], [-0.034, 0.042], [-0.028, 0.05], [0.028, 0.05], [0.034, 0.042], [0.034, 0]];
const SOLIDS: Record<string, () => Solid> = {
  rod: () => turned([[-1, 0], [-1, 1], [1, 1], [1, 0]]), head: () => turned(DUMBBELL_HEAD), plate: () => turned([[-0.018, 0], [-0.018, 0.13], [-0.012, 0.135], [-0.012, 0.2], [-0.018, 0.205], [-0.018, PLATE - 0.008], [-0.01, PLATE], [0.01, PLATE], [0.018, PLATE - 0.008], [0.018, 0.205], [0.012, 0.2], [0.012, 0.135], [0.018, 0.13], [0.018, 0]]),
  seat: () => rounded([0.215, 0.021, 0.205], 0.016), rail: () => rounded([0.2, 0.05, 0.011], 0.01), leg: () => turned([[-1, 0], [-1, 0.013], [1, 0.0185], [1, 0]], 20), post: () => rounded([0.0155, 0.5, 0.0125], 0.009),
  pad: () => rounded([0.14, 0.035, 0.57], 0.02), foot: () => rounded([0.03, 0.5, 0.03], 0.006), top: () => rounded([0.46, 0.017, 0.24], 0.009), front: () => rounded([0.44, 0.5, 0.21], 0.006), line: () => rounded([0.0015, 0.5, 0.002], 0.001),
  riser: () => rounded([0.42, 0.5, 0.5], 0.0004), tread: () => rounded([0.43, 0.0165, 0.5], 0.008), door: () => rounded([0.41, 0.99, 0.022], 0.004), leaf: () => rounded([0.022, 0.99, 0.31], 0.004), gather: () => folded(1, 1), fall: () => folded(0.62, 1.12), plane,
};
/** A plain wooden chair: seat height, and how far the front edge of the seat stands from the middle of the seat. */
export const CHAIR = { seat: 0.46, deep: 0.205 };
/** Steps drawn of a staircase: the one that is used and the one after it. */
const STEPS = 2;

export class FormRenderer {
  private gl!: WebGL2RenderingContext; private programs = new Map<string, Prog>(); private meshes = new Map<string, Mesh>();
  private person!: WebGLVertexArrayObject; private tintBuf!: WebGLBuffer; private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private readonly palette: Float32Array; private readonly tint: Float32Array; private near?: Float32Array;
  private readonly fore = new Float32Array(12); private readonly swell = new Float32Array(6);
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 }; private shown: Track | null = null; private around: Surroundings = {}; private lost = false;
  /** Canvas pixels for each point. */ scale = 1; /** 0 to 1: how much of the focus tone lies on the main muscles. */ focus = 0;
  onRestored?: () => void; onLost?: () => void;

  constructor(readonly canvas: HTMLCanvasElement, private readonly figure: Figure, private readonly dressed: Dressed, private readonly body: Body, readonly look: Look) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.palette = new Float32Array(body.names.length * 16); this.tint = new Float32Array(dressed.count);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.shown = null; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.meshes.clear();
    const d = this.dressed, vao = gl.createVertexArray()!; gl.bindVertexArray(vao); this.person = vao;
    const floats = (at: number, n: number, data: Float32Array, use: number = gl.STATIC_DRAW) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, use); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); return b; };
    floats(0, 3, d.pos); floats(3, 3, d.nor); floats(4, 3, d.rest); floats(5, 4, d.extra); this.tintBuf = floats(6, 1, this.tint, gl.DYNAMIC_DRAW);
    const bytes = (at: number, data: Uint8Array, whole: boolean) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); if (whole) gl.vertexAttribIPointer(at, 4, gl.UNSIGNED_BYTE, 0, 0); else gl.vertexAttribPointer(at, 4, gl.UNSIGNED_BYTE, true, 0, 0); };
    bytes(1, d.bones, true); bytes(2, d.weights, false); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  private mesh(id: string): Mesh {
    const hit = this.meshes.get(id); if (hit) return hit;
    const gl = this.gl, m = SOLIDS[id](), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    const made = { vao, count: m.i.length }; this.meshes.set(id, made); return made;
  }
  private program(id: string, vs: string, fs: string): Prog {
    const hit = this.programs.get(id); if (hit) return hit;
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(sh)}`); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(p)}`);
    const cache = new Map<string, WebGLUniformLocation | null>(), out: Prog = { p, u: (n) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    this.programs.set(id, out); return out;
  }

  /** What stands round a movement, which muscles `focus` tints, and how the camera frames the whole repetition. */
  follow(track: Track, around: Surroundings, main: readonly string[]): void {
    if (this.lost || track === this.shown) return; this.shown = track; this.around = around;
    const { figure, dressed: d, tint } = this, own = figure.labels.map((l) => main.includes(l.group) || (!!l.over && main.includes(l.over)) ? 1 : 0), t = new Float32Array(figure.count);
    for (let v = 0; v < figure.count; v += 1) t[v] = (own[figure.label[v]] + own[figure.other[v]]) / 2;
    this.soften(t); for (let v = 0; v < d.count; v += 1) tint[v] = t[d.from[v]];
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.tintBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, tint as BufferSource);
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.19; b.z0 -= 0.12; b.z1 += 0.14; b.r += 0.12;
    if (track.hasBar) { let top = 0; for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; top = Math.max(top, track.data[o + 1]); b.z0 = Math.min(b.z0, track.data[o + 2] - 0.24); b.z1 = Math.max(b.z1, track.data[o + 2] + 0.24); } b.y1 = Math.max(b.y1, top + 0.24); b.r = Math.max(b.r, 0.84); }
    if (around.chair) { b.z0 = Math.min(b.z0, around.chair.at - CHAIR.deep - 0.06); b.z1 = Math.max(b.z1, around.chair.at + CHAIR.deep + 0.08); b.r = Math.max(b.r, Math.abs(around.chair.aside ?? 0) + 0.2); }
    if (around.band && around.band !== 'feet') { b.z1 = Math.max(b.z1, around.band.door[0] + 0.06); b.y1 = Math.max(b.y1, 1.99); }
    if (around.towel) { b.z1 = Math.max(b.z1, around.towel.edge + 0.65); b.y1 = Math.max(b.y1, 1.99); }
    if (around.stair) { b.z1 = Math.max(b.z1, around.stair.edge + around.stair.run * STEPS + 0.03); b.r = Math.max(b.r, 0.44); }
    if (around.counter) { b.z1 = Math.max(b.z1, around.counter.edge + 0.5); b.r = Math.max(b.r, 0.46); }
    this.bounds = b;
  }
  /** Evens the tone out over neighbouring points, so its edge is a soft line and not a row of triangle corners. */
  private soften(t: Float32Array): void {
    const f = this.figure.indices, next = new Float32Array(t.length), n = this.near ??= f.reduce((sum, v) => { sum[v] += 2; return sum; }, new Float32Array(this.figure.count));
    for (let pass = 0; pass < 60; pass += 1) { next.fill(0); for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2]; next[a] += t[b] + t[c]; next[b] += t[a] + t[c]; next[c] += t[a] + t[b]; } for (let v = 0; v < t.length; v += 1) t[v] = 0.4 * t[v] + 0.6 * next[v] / (n[v] || 1); }
  }

  private writePose(row: Float32Array): void {
    // The body was sculpted with its arms a little out and its palms turned in. The engine counts from its own rest pose;
    // `bind` is the step between the two.
    const { names } = this.body, { bind } = this.figure, P = this.palette;
    for (let n = 0; n < names.length; n += 1) {
      const o = n * STRIDE, [ax, ay, az, aw] = [row[o], row[o + 1], row[o + 2], row[o + 3]], c = bind[n], [bx, by, bz, bw] = [-c[3], -c[4], -c[5], c[6]], q = n * 16;
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
      P.set([x, y, z, w], q + 12);
      for (let r = 0; r < 3; r += 1) { P[q + r * 4] = m[r * 3]; P[q + r * 4 + 1] = m[r * 3 + 1]; P[q + r * 4 + 2] = m[r * 3 + 2]; P[q + r * 4 + 3] = row[o + 4 + r] - (m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]); }
    }
    ['ulnaL', 'handL', 'ulnaR', 'handR'].forEach((n, i) => { const o = names.indexOf(n) * STRIDE + 4; this.fore.set([row[o], row[o + 1], row[o + 2]], i * 3); });
    ['L', 'R'].forEach((S, i) => this.swell.set(swell(row, bind, names, S), i * 3));
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }

  /** Half the width and height of the whole repetition seen from an angle, and how deep it reaches toward the camera. */
  private extent(v: Pick<View, 'yaw' | 'pitch'>): { wide: number; tall: number; back: number } {
    const b = this.bounds, cy = Math.abs(Math.sin(v.yaw)), cz = Math.abs(Math.cos(v.yaw)), depth = (b.z1 - b.z0) / 2, back = cz * depth + cy * b.r;
    return { wide: cz * b.r + cy * depth, tall: (b.y1 - b.y0) / 2 * Math.cos(v.pitch) + Math.abs(Math.sin(v.pitch)) * back, back };
  }
  /** The width of a picture for each point of its height at which the person fills both. */
  aspect(v: Pick<View, 'yaw' | 'pitch'>): number { const { wide, tall } = this.extent(v); return wide / tall; }
  /** The person keeps one size for a given width or height, so a saved picture and the live body lie exactly on each other. */
  private camera(v: View): { vp: M4; eye: number[] } {
    const b = this.bounds, aspect = v.w / v.h, { wide, tall, back } = this.extent(v), dist = Math.max(tall, wide / aspect) * (MARGIN / Math.tan(FOV / 2) + back * 0.6 / tall) / v.zoom;
    const c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], cp = Math.cos(v.pitch), eye = [c[0] + Math.sin(v.yaw) * cp * dist, c[1] + Math.sin(v.pitch) * dist, c[2] + Math.cos(v.yaw) * cp * dist];
    return { vp: mulM(perspective(FOV, aspect, Math.max(0.1, dist - 5), dist + 9), lookAt(eye, c)), eye };
  }

  render(track: Track, row: Float32Array, v: View): void {
    const gl = this.gl; if (this.lost) return; const W = Math.round(v.w * this.scale), H = Math.round(v.h * this.scale); if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.writePose(row); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // The lamp stands up on the right of the camera and goes round with it, so the side you look at is always lit.
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm3([0.5 * cy + 0.62 * sy, 1.05, -0.5 * sy + 0.62 * cy]), svp = this.shadow(track, row, L), { vp, eye } = this.camera(v);
    gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const look = this.look, p = this.program('body', VS_BODY, FS_BODY); gl.useProgram(p.p); gl.uniform3fv(p.u('uEye'), eye); gl.uniform3fv(p.u('uL'), L); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uFocus'), this.focus);
    for (const [n, c] of [['uSkin', look.skin], ['uWarm', look.skinWarm], ['uLip', look.lip], ['uHair', look.hair], ['uGrey', look.hairGrey], ['uBrow', look.brow], ['uIris', look.eye], ['uWhite', look.eyeWhite], ['uShirt', look.shirt], ['uTrousers', look.trousers], ['uShoe', look.shoe], ['uSole', look.sole], ['uLace', look.lace], ['uFocusTone', look.focus]]) gl.uniform3fv(p.u(n), rgb(c));
    this.draw(p, vp, svp); this.floor(row, vp, svp); this.props(track, row, vp, svp, L, eye, true); gl.bindVertexArray(null);
  }
  /** Draws the shadow map, fitted round everything that can cast a shadow. */
  private shadow(track: Track, row: Float32Array, L: number[]): M4 {
    const gl = this.gl, b = this.bounds, wide = Math.max(b.r, track.hasBar ? 1.1 : 0), c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c); let X = 0, Y = 0;
    for (const x of [-wide, wide]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view), p = this.program('depth', VS_BODY, FS_FLAT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p.p); this.draw(p, svp, svp); this.props(track, row, svp, svp, L, [0, 0, 0], false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0); return svp;
  }
  private jointAt(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }
  private draw(p: Prog, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(this.person); gl.drawElements(gl.TRIANGLES, this.dressed.indices.length, gl.UNSIGNED_INT, 0);
  }
  private floor(row: Float32Array, vp: M4, svp: M4): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), m = this.mesh('plane'), c = (this.bounds.z0 + this.bounds.z1) / 2; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), rgb(this.look.shadow)); gl.uniform1f(p.u('uShade'), this.look.shade); gl.uniform1f(p.u('uWide'), this.canvas.width);
    // Darkest where something touches the floor: under each toe and each heel, fading as it lifts.
    const at = (n: string) => this.body.names.indexOf(n) * STRIDE + 4, spots = new Float32Array(16);
    ['L', 'R'].forEach((S, i) => { const t = at('toe' + S), f = at('foot' + S); spots.set([row[t], row[t + 2] + 0.01 - c, Math.max(0, 1 - Math.max(0, row[t + 1] - 0.02) * 9), 230], i * 8); spots.set([row[f], row[f + 2] - 0.02 - c, Math.max(0, 1 - Math.max(0, row[f + 1] - 0.08) * 9), 260], i * 8 + 4); });
    gl.uniform4fv(p.u('uFeet'), spots); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** A length of band between two places. */
  private strap(put: (id: string, at: M4, paint: Paint) => void, a: number[], b: number[], thick: number): void {
    const v = [0, 1, 2].map((c) => b[c] - a[c]), l = Math.hypot(v[0], v[1], v[2]); put('rod', placeAlong([0, 1, 2].map((c) => (a[c] + b[c]) / 2), norm3(v), [l / 2, thick, thick]), { of: 'band' });
  }
  /** A length of towel between two places, wide and thin. */
  private cloth(put: (id: string, at: M4, paint: Paint) => void, id: string, a: number[], b: number[], wide: number, thin: number): void {
    const v = [0, 1, 2].map((c) => b[c] - a[c]), l = Math.hypot(v[0], v[1], v[2]), u = v.map((c) => c / l), side = norm3([0, u[2], -u[1]]), flat = [u[1] * side[2] - u[2] * side[1], u[2] * side[0] - u[0] * side[2], u[0] * side[1] - u[1] * side[0]];
    put(id, new Float32Array([...u.map((c) => c * l / 2), 0, ...side.map((c) => c * wide), 0, ...flat.map((c) => c * thin), 0, ...[0, 1, 2].map((c) => (a[c] + b[c]) / 2), 1]), { of: 'towel' });
  }
  /** A door handle: a short neck out of the door and a bar across it. */
  private knob(put: (id: string, at: M4, paint: Paint) => void, at: number[], out: number[]): void {
    const end = [0, 1, 2].map((c) => at[c] + out[c] * 0.05), side = out[0] ? [0, 0, 1] : [1, 0, 0]; put('rod', placeAlong([0, 1, 2].map((c) => (at[c] + end[c]) / 2), out, [0.026, 0.01, 0.01]), { of: 'iron' }); put('rod', placeAlong([0, 1, 2].map((c) => end[c] + side[c] * 0.045), side, [0.06, 0.009, 0.009]), { of: 'iron', shine: 0.08 });
  }
  private props(track: Track, row: Float32Array, vp: M4, svp: M4, L: number[], eye: number[], lit: boolean): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, p = lit ? this.program('prop', VS_PROP, FS_PROP) : this.program('prop-depth', VS_PROP, FS_NONE), x = track.bones * STRIDE; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); if (lit) { gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); }
    const put = (id: string, at: M4, { of, shine = 0.03, alpha = 1 }: Paint) => { const m = this.mesh(id); if (lit) { gl.uniform3fv(p.u('uColor'), rgb(this.look[of] as string)); gl.uniform1f(p.u('uAlpha'), alpha); gl.uniform1f(p.u('uShine'), shine); } gl.uniformMatrix4fv(p.u('uM'), false, at); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    const move = (X: number, Y: number, Z: number, sx = 1, sy = 1, sz = 1): M4 => new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, X, Y, Z, 1]), late: (() => void)[] = [];
    if (track.hasBar) {
      const y = row[x + 1], z = row[x + 2], bend = row[x + 23], drop = (at: number) => { const k = Math.max(0, Math.abs(at) - 0.18) / 0.52; return bend * k * k * (1.5 - 0.5 * Math.min(k, 1)); };
      const cuts = [-0.66, -0.5, -0.34, -0.18, 0.18, 0.34, 0.5, 0.66];
      for (let i = 0; i + 1 < cuts.length; i += 1) { const [a, b] = [cuts[i], cuts[i + 1]], ya = y - drop(a), yb = y - drop(b), l = Math.hypot(b - a, yb - ya); put('rod', placeAlong([(a + b) / 2, (ya + yb) / 2, z], [(b - a) / l, (yb - ya) / l, 0], [l / 2 + 0.001, 0.014, 0.014]), { of: 'handle', shine: 0.16 }); }
      // From the side a plate would hide the movement, so it thins as the camera comes round.
      const side = Math.abs(eye[0]) / (Math.hypot(eye[0], eye[1] - y, eye[2] - z) || 1), a = lit ? 1 - 0.8 * smooth(0.88, 0.985, side) : 1;
      for (const s of [-1, 1]) {
        const tilt = (drop(0.7) - drop(0.64)) / 0.06, N = norm3([s, -tilt, 0]), on = (at: number) => [s * at, y - drop(0.7) - tilt * (at - 0.7), z];
        late.push(() => { put('rod', placeAlong(on(0.75), N, [0.1, 0.025, 0.025]), { of: 'handle', shine: 0.16, alpha: a }); put('plate', placeAlong(on(0.705), N, [1, 1, 1]), { of: 'iron', alpha: a }); });
      }
    }
    const { band } = this.around;
    for (let i = 0; i < (this.around.towel ? 0 : track.bells); i += 1) {
      const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]]; put('rod', placeAlong(at, d, [band ? 0.058 : 0.075, 0.0145, 0.0145]), { of: band ? 'iron' : 'handle', shine: band ? 0.03 : 0.14 });
      if (band) {
        // Two short straps leave the ends of the handle and meet, and the band runs on from there to where it is fixed: in the door, or under the ball of the foot, so it passes in front of the arm.
        const k = i ? -1 : 1, f = this.body.names.indexOf(i ? 'toeR' : 'toeL') * STRIDE + 4, end = band === 'feet' ? [row[f] + k * 0.035, 0.012, row[f + 2] - 0.01] : [k * 0.012, band.door[1], band.door[0]], way = norm3([end[0] - at[0], end[1] - at[1], end[2] - at[2]]), join = [0, 1, 2].map((c) => at[c] + way[c] * 0.12);
        for (const s of [-1, 1]) this.strap(put, [0, 1, 2].map((c) => at[c] + d[c] * s * 0.056), join, 0.005); this.strap(put, join, end, 0.0075); continue;
      }
      for (const s of [-1, 1]) put('head', placeAlong([at[0] + d[0] * s * 0.1, at[1] + d[1] * s * 0.1, at[2] + d[2] * s * 0.1], d, [1, 1, 1]), { of: 'iron', shine: 0.05 });
    }
    if (track.bench) { const { height: h, from, to } = track.bench, c = (from + to) / 2; put('pad', move(0, h - 0.035, c), { of: 'bench' }); for (const z of [from + 0.12, to - 0.05]) put('foot', move(0, (h - 0.07) / 2, z, 1, h - 0.07, 1), { of: 'handle' }); }
    if (band && band !== 'feet') { const [z, y] = band.door; put('door', move(0, 0.99, z + 0.022), { of: 'door' }); put('rod', placeAlong([0, y, z - 0.004], [1, 0, 0], [0.028, 0.012, 0.012]), { of: 'iron' }); this.knob(put, [-0.345, 0.98, z], [0, 0, -1]); }
    if (this.around.towel) {
      const { edge, level } = this.around.towel; put('leaf', move(0, 0.99, edge + 0.31), { of: 'door' });
      for (let i = 0; i < 2; i += 1) {
        const k = i ? -1 : 1, o = x + 3 + i * 3, hand = [row[o], row[o + 1], row[o + 2]], d = [row[o + 6], row[o + 7], row[o + 8]], from = [k * 0.062, level, edge + 0.075]; this.knob(put, [k * 0.022, level, edge + 0.07], [k, 0, 0]);
        // Each half of the towel comes round its handle, is gathered in the hand and hangs open below it.
        const down = d[1] < 0 ? 1 : -1, below = (l: number) => [hand[0] + d[0] * down * l, hand[1] + d[1] * down * l - 0.3 * l * l, hand[2] + d[2] * down * l];
        this.cloth(put, 'gather', from, [0, 1, 2].map((c) => hand[c] - d[c] * down * 0.03), 0.021, 0.012); this.cloth(put, 'gather', [0, 1, 2].map((c) => hand[c] - d[c] * down * 0.05), below(0.05), 0.017, 0.015); this.cloth(put, 'fall', below(0.035), below(0.24), 0.036, 0.011);
        this.cloth(put, 'gather', [k * 0.062, level, edge + 0.06], [k * 0.062, level - 0.002, edge + 0.098], 0.021, 0.018);
      }
    }
    if (this.around.chair) {
      // Built as it stands with its back away from the camera's left, then moved, and turned round when it faces the person.
      const { at: z, level: h = CHAIR.seat, aside = 0, facing } = this.around.chair, f = facing ? -1 : 1;
      const set = (id: string, m: M4) => { for (const c of [0, 4, 8, 12]) { m[c] *= f; m[c + 2] *= f; } m[12] += aside; m[14] += z; put(id, m, { of: id === 'seat' ? 'seat' : 'wood' }); };
      set('seat', move(0, h - 0.021, 0));
      for (const s of [-1, 1]) { set('leg', placeAlong([s * 0.186, (h - 0.04) / 2, 0.176], norm3([-s * 0.03, 1, -0.02]), [(h - 0.04) / 2, 1, 1])); set('leg', placeAlong([s * 0.186, (h - 0.04) / 2, -0.186], norm3([-s * 0.03, 1, 0.07]), [(h - 0.04) / 2, 1, 1])); set('post', tiltX(s * 0.182, h + 0.17, -0.205, 0.42, -0.13)); }
      set('rail', tiltX(0, h + 0.31, -0.223, 1, -0.13));
    }
    if (this.around.stair) {
      const { edge, rise, run, rail } = this.around.stair, along = norm3([0, rise, run]), over = (z: number) => rise + (z - edge) * rise / run + rail.above;
      for (let i = 0; i < STEPS; i += 1) { const top = rise * (i + 1) - 0.033, low = i ? rise * i - 0.033 : 0, long = run * (STEPS - i) - 0.02; put('riser', move(0, (top + low) / 2, edge + run * i + 0.02 + long / 2, 1, top - low, long), { of: 'cabinet' }); put('tread', move(0, rise * (i + 1) - 0.0165, edge + run * (i + 0.5) + (i ? 0 : 0.01), 1, 1, run + (i ? 0 : 0.02)), { of: 'worktop' }); }
      const from = edge + 0.02, to = edge + run * STEPS - 0.05; put('rod', placeAlong([-rail.x, over((from + to) / 2), (from + to) / 2], along, [Math.hypot(to - from, (to - from) * rise / run) / 2 + 0.05, 0.019, 0.019]), { of: 'wood', shine: 0.06 });
      for (const [z, foot] of [[from + 0.03, rise], [to - 0.02, rise * STEPS]]) put('rod', placeAlong([-rail.x, (foot + over(z)) / 2, z], [0, 1, 0], [(over(z) - foot) / 2, 0.012, 0.012]), { of: 'iron' });
    }
    if (this.around.counter) { const { edge, level: height } = this.around.counter, tall = height - 0.034 - 0.09; put('top', move(0, height - 0.017, edge + 0.24), { of: 'worktop' }); put('front', move(0, 0.045, edge + 0.265, 0.96, 0.09, 0.95), { of: 'gap' }); put('front', move(0, 0.09 + tall / 2, edge + 0.24, 1, tall, 1), { of: 'cabinet' }); put('line', move(0, 0.09 + tall / 2, edge + 0.0295, 1, tall * 0.985, 1), { of: 'gap' }); }
    if (late.length) { if (lit) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } for (const f of late) f(); gl.disable(gl.BLEND); }
  }
}
/** Stands a part at a place, leaning back by an angle, with its height scaled. */
const tiltX = (x: number, y: number, z: number, tall: number, lean: number): M4 => { const c = Math.cos(lean), s = Math.sin(lean); return new Float32Array([1, 0, 0, 0, 0, c * tall, s * tall, 0, 0, -s, c, 0, x, y, z, 1]); };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
