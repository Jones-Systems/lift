// Draws one pose on one see-through canvas: a dressed, softly lit adult, the weights and a soft shadow. WebGL2, so web only.
import type { Body } from '../../../../../features/shared/figure3d/body';
import type { PlayerFrame } from '../../../../../features/shared/figure3d/player';
import { PLATE, STRIDE, type Track } from '../../../../../features/shared/figure3d/track';
import type { Figure } from './asset';
import { FOV, fitDistance, type Reach } from './frame';
import { LOOK, lightness, rgb, SHADOW_DEPTH } from './looks';
import { lookAt, ortho, perspective, placeAlong, times, unit, type M4, type V3 } from './matrix';
import { FS_BODY, FS_DEPTH, FS_FLOOR, FS_PROP, SHADOW_SIZE, VS_BODY, VS_FLOOR, VS_PROP } from './shaders';
import { cushion, cylinder, plane, type Solid } from './shapes';
import { buildSurface, swell } from './surface';

export type View = { yaw: number; pitch: number };
export type Tone = { /** The page round the body, as #rrggbb. */ back: string; /** The pool of colour under the feet. Null leaves only the shadow. */ floor: string | null };
type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
type Program = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };
/** The weights keep a real bar's thickness. Only a deadlift needs full-size plates, because they set how high the bar lies. */
const BAR_END = 0.98, PLATES_AT = 0.7, LIGHT_PLATE = 0.165;
/** Half the width of the stand that holds a pull-up bar. */
const RACK = 0.62;
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class BodyRenderer {
  readonly canvas: HTMLCanvasElement;
  /** Device pixels per point. */ scale = 1;
  /** How far the pool under the feet has come up, 0 to 1. */ pool = 1;
  tone: Tone = { back: '#ffffff', floor: null };
  onLost?: () => void; onRestored?: () => void;
  private gl!: WebGL2RenderingContext;
  private readonly figure: Figure; private readonly body: Body; private readonly palette: Float32Array;
  /** Elbow and wrist centres of both arms, and how far the trapezius swells on each side, in the pose being drawn. */
  private readonly fore = new Float32Array(12); private readonly swell = new Float32Array(6);
  private programs = new Map<string, Program>(); private skin!: WebGLVertexArrayObject; private corners = 0; private cylinder!: Mesh; private cushion!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 }; private shown: Track | null = null; private lost = false;

  constructor(canvas: HTMLCanvasElement, figure: Figure, body: Body) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.figure = figure; this.body = body; this.palette = new Float32Array(body.names.length * 16);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear();
    const { figure } = this, surface = buildSurface(figure), put = (at: number, size: number, data: BufferSource) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(at);
      if (at === 1) gl.vertexAttribIPointer(at, size, gl.UNSIGNED_BYTE, 0, 0); else if (at === 2) gl.vertexAttribPointer(at, size, gl.UNSIGNED_BYTE, true, 0, 0); else gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
    };
    this.skin = gl.createVertexArray()!; gl.bindVertexArray(this.skin);
    [surface.pos, surface.bones, surface.weights, surface.nor, surface.rest, surface.extra].forEach((data, at) => put(at, at === 1 || at === 2 ? 4 : 3, data as BufferSource));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, surface.indices as BufferSource, gl.STATIC_DRAW); this.corners = surface.indices.length;
    this.cylinder = this.mesh(cylinder(48)); this.cushion = this.mesh(cushion([0.12, 0.6, 0.18])); this.quad = this.mesh(plane());
    const texture = (format: number, w: number, h: number) => {
      const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    this.boneTex = texture(gl.RGBA32F, this.body.names.length * 4, 1); this.shadowTex = texture(gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
  }
  private mesh(m: Solid): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    for (const at of [0, 1]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 24, at * 12); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW);
    return { vao, count: m.i.length };
  }
  private program(id: string, vs: string, fs: string): Program {
    const gl = this.gl, hit = this.programs.get(id); if (hit) { gl.useProgram(hit.p); return hit; }
    const p = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const shader = gl.createShader(type)!; gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(shader)}`);
      gl.attachShader(p, shader);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(p)}`);
    const places = new Map<string, WebGLUniformLocation | null>(), made: Program = { p, u: (n) => { if (!places.has(n)) places.set(n, gl.getUniformLocation(p, n)); return places.get(n)!; } };
    this.programs.set(id, made); gl.useProgram(p); return made;
  }

  /** How much room the whole rep takes, weights included, so the camera never has to follow. */
  private measure(track: Track): void {
    const b: Bounds = { y0: -0.06, y1: 0, z0: 9, z1: -9, r: 0 }, place = track.bones * STRIDE; this.shown = track;
    for (let s = 0; s < track.samples; s += 6) {
      const at = s * track.row;
      for (let n = 0; n < track.bones; n += 1) { const o = at + n * STRIDE + 4; b.y1 = Math.max(b.y1, track.data[o + 1]); b.z0 = Math.min(b.z0, track.data[o + 2]); b.z1 = Math.max(b.z1, track.data[o + 2]); b.r = Math.max(b.r, Math.abs(track.data[o])); }
    }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.19; b.z0 -= 0.13; b.z1 += 0.14; b.r += 0.13;
    if (track.hasBar) {
      const plate = this.plate(track);
      for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + place; b.y1 = Math.max(b.y1, track.data[o + 1] + plate); b.z0 = Math.min(b.z0, track.data[o + 2] - plate); b.z1 = Math.max(b.z1, track.data[o + 2] + plate); }
      b.r = Math.max(b.r, BAR_END - 0.06);
    }
    if (track.hasFixedBar) b.r = Math.max(b.r, RACK + 0.04);
    this.bounds = b;
  }
  private plate(track: Track): number { return track.id === 'deadlift' ? PLATE : LIGHT_PLATE; }

  /** The height, width and depth the whole rep takes on screen, seen from this side, in metres. */
  reach(track: Track, { yaw, pitch }: View): Reach {
    if (track !== this.shown) this.measure(track);
    const b = this.bounds, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), depth = (b.z1 - b.z0) / 2;
    return { tall: (b.y1 - b.y0) / 2 * Math.cos(pitch) + Math.sin(Math.abs(pitch)) * Math.max(depth, Math.min(b.r, 0.5)), wide: c * b.r + s * depth, near: c * depth + s * b.r };
  }

  private writePose(row: Float32Array): void {
    // The body was sculpted with its arms a little out and its palms turned in, the middle of what joints do, so skin
    // stretches least. The engine counts from its own rest pose; `bind` is the step between the two.
    const { names } = this.body, { bind } = this.figure, P = this.palette, gl = this.gl;
    for (let n = 0; n < names.length; n += 1) {
      const o = n * STRIDE, [ax, ay, az, aw] = [row[o], row[o + 1], row[o + 2], row[o + 3]], c = bind[n], [bx, by, bz, bw] = [-c[3], -c[4], -c[5], c[6]], q = n * 16;
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
      P.set([x, y, z, w], q + 12);
      for (let r = 0; r < 3; r += 1) { P[q + r * 4] = m[r * 3]; P[q + r * 4 + 1] = m[r * 3 + 1]; P[q + r * 4 + 2] = m[r * 3 + 2]; P[q + r * 4 + 3] = row[o + 4 + r] - (m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]); }
    }
    ['ulnaL', 'handL', 'ulnaR', 'handR'].forEach((n, i) => { const o = names.indexOf(n) * STRIDE + 4; this.fore.set([row[o], row[o + 1], row[o + 2]], i * 3); });
    ['L', 'R'].forEach((side, i) => this.swell.set(swell(row, bind, names, side), i * 3));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }

  render(frame: PlayerFrame, view: View): void {
    const gl = this.gl, track = frame.track, W = Math.round(this.canvas.clientWidth * this.scale), H = Math.round(this.canvas.clientHeight * this.scale); if (this.lost || !track || W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const distance = fitDistance(this.reach(track, view), W / H), b = this.bounds, c: V3 = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch);
    const eye: V3 = [c[0] + sy * cp * distance, c[1] + Math.sin(view.pitch) * distance, c[2] + cy * cp * distance], vp = times(perspective(FOV, W / H, Math.max(0.1, distance - 5), distance + 9), lookAt(eye, c));
    // The lamp hangs high to the left of the camera and goes round with it, as in a studio with the figure on a turntable.
    const lamp = unit([-0.4 * cy + 0.36 * sy, 1.5, 0.4 * sy + 0.36 * cy]), fill = unit([0.5 * cy + 0.85 * sy, 0.25, -0.5 * sy + 0.85 * cy]);
    this.writePose(frame.row); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const svp = this.castShadow(track, frame.row, lamp);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // On a dark page a soft light round the outline keeps the dark clothes apart from it. A pale page needs hardly any.
    const rim = rgb(this.tone.back).map((x) => (0.35 + 0.65 * x) * (lightness(this.tone.back) < 0.45 ? 0.62 : 0.2));
    this.floor(track, frame.row, vp, svp);
    const p = this.program('body', VS_BODY, FS_BODY); gl.uniform3fv(p.u('uEye'), eye); gl.uniform3fv(p.u('uL'), lamp); gl.uniform3fv(p.u('uFill'), fill); gl.uniform1i(p.u('uSM'), 1); gl.uniform3fv(p.u('uRim'), rim);
    for (const [name, color] of [['uSkin', LOOK.skin], ['uFlush', LOOK.flush], ['uHair', LOOK.hair], ['uGrey', LOOK.grey], ['uIris', LOOK.eye], ['uShirt', LOOK.shirt], ['uShorts', LOOK.shorts], ['uSock', LOOK.sock], ['uShoe', LOOK.shoe], ['uSole', LOOK.sole], ['uShade', LOOK.shade]]) gl.uniform3fv(p.u(name), rgb(color));
    this.drawBody(p, vp, svp); this.weights(track, frame.row, vp, svp, { lamp, fill, eye, rim }); gl.bindVertexArray(null);
  }

  /** Draws the shadow map, fitted round everything that can cast a shadow, the whole bar included. */
  private castShadow(track: Track, row: Float32Array, lamp: V3): M4 {
    const gl = this.gl, b = this.bounds, wide = Math.max(b.r, track.hasBar ? BAR_END + 0.1 : 0), c: V3 = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + lamp[0] * 4.5, c[1] + lamp[1] * 4.5, c[2] + lamp[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-wide, wide]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = times(ortho(X * 1.05, Y * 1.05, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE); gl.clear(gl.DEPTH_BUFFER_BIT);
    this.drawBody(this.program('depth', VS_BODY, FS_DEPTH), svp, svp); this.weights(track, row, svp, svp, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private drawBody(p: Program, vp: M4, svp: M4): void {
    const gl = this.gl, joint = (name: string) => this.figure.bind[this.body.names.indexOf(name)].slice(0, 3);
    gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), joint('ulnaL')); gl.uniform3fv(p.u('uWrist'), joint('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(this.skin); gl.drawElements(gl.TRIANGLES, this.corners, gl.UNSIGNED_INT, 0);
  }
  private floor(track: Track, row: Float32Array, vp: M4, svp: M4): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), b = this.bounds, { back, floor } = this.tone, feet = new Float32Array(8), names = this.body.names;
    ['footL', 'footR'].forEach((n, i) => { const o = names.indexOf(n) * STRIDE + 4, t = names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2, Math.max(0, 1 - row[t + 1] * 6), 190], i * 4); });
    const ground = rgb(floor ?? back), ink = floor ? ground.map((x) => x * 0.3) : [0.09, 0.1, 0.09];
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3fv(p.u('uFloor'), ground); gl.uniform3fv(p.u('uInk'), ink); gl.uniform1f(p.u('uDark'), SHADOW_DEPTH); gl.uniform4fv(p.u('uFeet'), feet);
    gl.uniform1f(p.u('uMid'), (b.z0 + b.z1) / 2); gl.uniform3f(p.u('uPool'), Math.max(1.05, track.hasBar ? 1.3 : 0), Math.max(1.05, (b.z1 - b.z0) / 2 + 0.5), floor ? this.pool : 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** Bars, plates, dumbbells and the bench. Without light it only fills the shadow map. */
  private weights(track: Track, row: Float32Array, vp: M4, svp: M4, light: { lamp: V3; fill: V3; eye: V3; rim: number[] } | null): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, p = light ? this.program('prop', VS_PROP, FS_PROP) : this.program('prop-depth', VS_PROP, FS_DEPTH), x = track.bones * STRIDE;
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp);
    if (light) { gl.uniform3fv(p.u('uL'), light.lamp); gl.uniform3fv(p.u('uFill'), light.fill); gl.uniform3fv(p.u('uEye'), light.eye); gl.uniform3fv(p.u('uRim'), light.rim); gl.uniform3fv(p.u('uShade'), [0.42, 0.42, 0.43]); gl.uniform1i(p.u('uSM'), 1); }
    const put = (m: Mesh, at: M4, part: 'bar' | 'plate' | 'hub' | 'pad' | 'frame', alpha = 1) => {
      if (light) { gl.uniform3fv(p.u('uColor'), rgb(LOOK[part])); gl.uniform1f(p.u('uAlpha'), alpha); gl.uniform1f(p.u('uGloss'), part === 'bar' ? 0.2 : part === 'pad' ? 0 : 0.05); }
      gl.uniformMatrix4fv(p.u('uM'), false, at); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    };
    if (track.bench) {
      const { height: h, from, to } = track.bench, mid = (from + to) / 2, half = (to - from) / 2 + 0.09;
      put(this.cushion, placeAlong([0, h - 0.035, mid], [1, 0, 0], [0.14, 0.035, half]), 'pad');
      for (const z of [from + 0.1, to - 0.03]) { put(this.cylinder, placeAlong([0, (h - 0.07) / 2, z], [0, 1, 0], [(h - 0.07) / 2, 0.022, 0.022]), 'frame'); put(this.cylinder, placeAlong([0, 0.018, z], [1, 0, 0], [0.2, 0.018, 0.018]), 'frame'); }
    }
    if (track.hasFixedBar) {
      const y = row[x + 16], z = row[x + 17]; put(this.cylinder, placeAlong([0, y, z], [1, 0, 0], [RACK, 0.016, 0.016]), 'bar');
      for (const s of [-1, 1]) { put(this.cylinder, placeAlong([s * RACK, y / 2 + 0.012, z], [0, 1, 0], [y / 2 + 0.012, 0.022, 0.022]), 'frame'); put(this.cylinder, placeAlong([s * RACK, 0.02, z], [0, 0, 1], [0.24, 0.02, 0.02]), 'frame'); }
    }
    for (let i = 0; i < track.bells; i += 1) {
      const o = x + 3 + i * 3, at: V3 = [row[o], row[o + 1], row[o + 2]], d: V3 = [row[o + 6], row[o + 7], row[o + 8]]; put(this.cylinder, placeAlong(at, d, [0.075, 0.014, 0.014]), 'bar');
      for (const s of [-1, 1]) for (const [far, thick, wide] of [[0.088, 0.02, 0.054], [0.121, 0.013, 0.045]]) put(this.cylinder, placeAlong([at[0] + d[0] * s * far, at[1] + d[1] * s * far, at[2] + d[2] * s * far], d, [thick, wide, wide]), 'plate');
    }
    if (track.hasBar) this.barbell(row[x + 1], row[x + 2], row[x + 23], this.plate(track), light?.eye ?? null, put);
  }
  /** The bar curves from the hands out under its load; sleeves and plates tilt with it. */
  private barbell(y: number, z: number, bend: number, plate: number, eye: V3 | null, put: (m: Mesh, at: M4, part: 'bar' | 'plate' | 'hub', alpha?: number) => void): void {
    const gl = this.gl, drop = (at: number) => { const k = Math.max(0, Math.abs(at) - 0.18) / 0.52; return bend * k * k * (1.5 - 0.5 * Math.min(k, 1)); }, tilt = (drop(PLATES_AT) - drop(0.64)) / 0.06, cuts = [-0.66, -0.5, -0.34, -0.18, 0.18, 0.34, 0.5, 0.66];
    for (let i = 0; i + 1 < cuts.length; i += 1) { const [a, b] = [cuts[i], cuts[i + 1]], ya = y - drop(a), yb = y - drop(b), l = Math.hypot(b - a, yb - ya); put(this.cylinder, placeAlong([(a + b) / 2, (ya + yb) / 2, z], [(b - a) / l, (yb - ya) / l, 0], [l / 2 * 1.25, 0.0145, 0.0145]), 'bar'); }
    // Seen from the end a plate would hide the lift, so it turns to glass as the camera comes round.
    const end = eye ? Math.abs(eye[0]) / (Math.hypot(eye[0], eye[1] - y, eye[2] - z) || 1) : 0, solid = 1 - 0.8 * ease(0.84, 0.97, end), sides = eye && eye[0] > 0 ? [-1, 1] : [1, -1];
    for (const s of sides) {
      const out = unit([s, -tilt, 0]), on = (at: number): V3 => [s * at, y - drop(PLATES_AT) - tilt * (at - PLATES_AT), z], see = s === sides[1] ? solid : 1;
      if (see < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      put(this.cylinder, placeAlong(on((0.66 + BAR_END) / 2), out, [(BAR_END - 0.66) / 2, 0.024, 0.024]), 'bar', see); put(this.cylinder, placeAlong(on(0.665), out, [0.011, 0.036, 0.036]), 'hub', see);
      put(this.cylinder, placeAlong(on(PLATES_AT), out, [0.024, plate, plate]), 'plate', see); put(this.cylinder, placeAlong(on(PLATES_AT), out, [0.027, plate * 0.42, plate * 0.42]), 'hub', see);
      put(this.cylinder, placeAlong(on(0.745), out, [0.02, plate * 0.72, plate * 0.72]), 'plate', see); gl.disable(gl.BLEND);
    }
  }
}
