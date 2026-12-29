// Draws one pose of the dressed figure on a clear canvas: only the person, what they hold and the shadow under them. The
// page's own colour shows through everywhere else. WebGL2, so web only.
import type { Body } from '../../shared/figure3d/body';
import { STRIDE, type Track } from '../../shared/figure3d/track';
import type { Figure } from './asset';
import type { Look } from './looks';
import { clamp, lookAt, mulM, norm, ortho, perspective, placeAlong, type M4 } from './matrix';
import { FS_BODY, FS_DEPTH, FS_FLOOR, FS_PROP, LEG_IN, SHADOW, TOUCHES, VS_BODY, VS_FLOOR, VS_PROP } from './shaders';
import { swell } from './skin';
import type { Frame } from './tracks';
import type { Dressed } from './wardrobe';

export type View = { /** In CSS pixels. */ w: number; h: number; yaw: number; pitch: number; zoom: number; /** Device pixels for one CSS pixel. */ scale: number };
/** A box that stands on the floor behind the person, to sit down to. In metres: its middle from front to back, and its half sizes. */
export type Seat = { z: number; wide: number; deep: number; high: number };
type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; parts: WebGLShader[]; checked: boolean; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

export class FigureRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext; private readonly figure: Figure; private readonly body: Body; private readonly dressed: Dressed;
  private programs = new Map<string, Prog>();
  private person!: WebGLVertexArrayObject; private cyl!: Mesh; private box!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private readonly palette: Float32Array; private readonly frames = new Map<Track, Bounds>();
  /** Elbow and wrist centres of both arms, and how far the trapezius swells on each side, in the frame being drawn. */
  private readonly fore = new Float32Array(12); private readonly swell = new Float32Array(6); private readonly middle = new Float32Array(8);
  private lost = false; private detail = SHADOW;
  /** How far the chest is lifted by a breath, in metres. */ breath = 0;
  /** Shows the bare form without colours, for checks. */ plain = false;
  onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, figure: Figure, body: Body, dressed: Dressed) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.canvas = canvas; this.gl = gl; this.figure = figure; this.body = body; this.dressed = dressed; this.palette = new Float32Array(body.names.length * 16);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  /** Whether the browser draws 3D without a graphics chip, which is many times slower. */
  get bySoftware(): boolean { const { gl } = this, info = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))); }
  /** For a device without the strength: a coarser shadow. */
  light(): void { this.detail = SHADOW / 2; }
  get ready(): boolean { return !this.lost; }
  dispose(): void { this.onRestored = undefined; this.lost = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.width = this.canvas.height = 0; }

  private build(): void {
    const { gl, dressed: d } = this; this.programs.clear();
    const buffer = (data: ArrayBufferView) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); return b; };
    this.person = gl.createVertexArray()!; gl.bindVertexArray(this.person);
    for (const [at, n, data] of [[0, 3, d.pos], [3, 3, d.nor], [5, 4, d.extra]] as const) { buffer(data); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); }
    buffer(d.bones); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    buffer(d.weights); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.quad = this.mesh(plane());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  private mesh(m: { v: number[]; i: number[] }): Mesh {
    const { gl } = this, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, count: m.i.length };
  }
  private start(id: string, vs: string, fs: string): Prog {
    const hit = this.programs.get(id); if (hit) return hit;
    const { gl } = this, p = gl.createProgram()!, parts = ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([t, s]) => { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); return sh; }); gl.linkProgram(p);
    const cache = new Map<string, WebGLUniformLocation | null>(), out: Prog = { p, parts, checked: false, u: (n) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    this.programs.set(id, out); return out;
  }
  private program(id: string, vs: string, fs: string): Prog {
    const { gl } = this, out = this.start(id, vs, fs);
    if (!out.checked) { out.checked = true; if (!gl.getProgramParameter(out.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(out.p) || out.parts.map((sh) => gl.getShaderInfoLog(sh)).join(' ')}`); }
    return out;
  }
  /** Hands every shader to the graphics driver, then says each time it is called whether they are all built. Never waits for them. */
  built(): boolean {
    const { gl } = this, all = ([['depth', VS_BODY, FS_DEPTH], ['prop-depth', VS_PROP, FS_DEPTH], ['floor', VS_FLOOR, FS_FLOOR], ['body', VS_BODY, FS_BODY], ['prop', VS_PROP, FS_PROP]] as const).map(([id, vs, fs]) => this.start(id, vs, fs)), ask = gl.getExtension('KHR_parallel_shader_compile');
    return !ask || all.every((x) => gl.getProgramParameter(x.p, ask.COMPLETION_STATUS_KHR));
  }

  /** The room a whole rep takes, so the camera never has to move during it. */
  private bounds(track: Track, seat: Seat | null): Bounds {
    const hit = this.frames.get(track); if (hit) return hit;
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.19; b.z0 -= 0.12; b.z1 += 0.13; b.r += 0.1 + (track.bells ? 0.04 : 0);
    if (seat) { b.z0 = Math.min(b.z0, seat.z - seat.deep); b.r = Math.max(b.r, seat.wide); }
    if (this.frames.size > 24) this.frames.clear(); this.frames.set(track, b); return b;
  }

  private writePose(row: Float32Array, /** How far empty hands curl: 0 leaves them to the engine. */ curl: number): void {
    // The body was sculpted with its arms a little out and its palms turned in, the middle of what joints do, so skin
    // stretches least. The engine counts from its own rest pose; `bind` is the step between the two.
    const { names } = this.body, { bind } = this.figure, P = this.palette, { gl } = this;
    for (let n = 0; n < names.length; n += 1) {
      const o = n * STRIDE, [ax, ay, az, aw] = [row[o], row[o + 1], row[o + 2], row[o + 3]], c = bind[n], [bx, by, bz, bw] = [-c[3], -c[4], -c[5], c[6]], q = n * 16;
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
      P.set([x, y, z, w], q + 12);
      for (let r = 0; r < 3; r += 1) { P[q + r * 4] = m[r * 3]; P[q + r * 4 + 1] = m[r * 3 + 1]; P[q + r * 4 + 2] = m[r * 3 + 2]; P[q + r * 4 + 3] = row[o + 4 + r] - (m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]); }
    }
    if (curl) this.easeHands(curl);
    ['ulnaL', 'handL', 'ulnaR', 'handR'].forEach((n, i) => { const o = names.indexOf(n) * STRIDE + 4; this.fore.set([row[o], row[o + 1], row[o + 2]], i * 3); });
    ['L', 'R'].forEach((S, i) => { const o = names.indexOf('shoH' + S) * 16 + 12; this.middle.set(P.subarray(o, o + 4), i * 4); });
    ['L', 'R'].forEach((S, i) => this.swell.set(swell(row, bind, names, S), i * 3));
    gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }

  private camera(b: Bounds, v: View): { vp: M4; eye: number[] } {
    const aspect = v.w / v.h, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw), depth = (b.z1 - b.z0) / 2, sp = Math.sin(v.pitch), cp = Math.cos(v.pitch);
    // Turning the person must not change their size, so the width allowed for is the widest of all sides.
    const wide = Math.max(Math.hypot(b.r * 0.92, depth * 0.72), depth, b.r), low = b.y0 - 0.08, tall = (b.y1 - low) / 2 * cp + Math.abs(sp) * Math.max(depth, b.r), dist = (Math.max(tall, wide / aspect) / Math.tan(FOV / 2) + Math.max(depth, b.r) * 0.6) * 1.03 / v.zoom;
    const c = [0, (low + b.y1) / 2, (b.z0 + b.z1) / 2], eye = [c[0] + cy * cp * dist, c[1] + sp * dist, c[2] + cz * cp * dist];
    return { vp: mulM(perspective(FOV, aspect, Math.max(0.1, dist - 5), dist + 9), lookAt(eye, c)), eye };
  }

  /** Draws one figure into the top left of the canvas, and returns the size of what it drew in device pixels. */
  render(frame: Frame, v: View, look: Look, seat: Seat | null): { w: number; h: number } | null {
    const { gl } = this, { track } = frame, w = Math.round(v.w * v.scale), h = Math.round(v.h * v.scale); if (this.lost || w < 2 || h < 2) return null;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const b = this.bounds(track, seat); this.writePose(frame.row, track.bells || track.exercise.root.mode !== 'stand' ? 0 : track.exercise.hands.mode === 'sides' ? 1 : 0.35);
    // The lamp stands to the left of the camera and goes round with it, as in a studio with the person on a turntable.
    // One lamp lights the body and casts the shadow, so the two always agree and the side you look at is always lit.
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm([-0.5 * cy + 0.62 * sy, 0.9, 0.5 * sy + 0.62 * cy]);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const svp = this.shadow(track, frame.row, b, L, seat), { vp, eye } = this.camera(b, v);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.floor(b, frame.row, vp, seat, look);
    const p = this.program('body', VS_BODY, FS_BODY); gl.useProgram(p.p); this.lamp(p, L, eye, look); gl.uniform1f(p.u('uPlain'), this.plain ? 1 : 0);
    for (const [n, c] of [['uSkin', look.skin], ['uFlush', look.flush], ['uHair', look.hair], ['uBrow', look.brow], ['uIris', look.iris], ['uShirt', look.shirt], ['uTrousers', look.trousers], ['uSock', look.sock], ['uShoe', look.shoe], ['uSole', look.sole]]) gl.uniform3fv(p.u(n), rgb(c));
    this.draw(p, vp, svp); this.props(track, frame.row, vp, svp, seat, L, eye, look);
    gl.bindVertexArray(null); return { w, h };
  }
  private lamp(p: Prog, L: number[], eye: number[], look: Look): void {
    const { gl } = this; gl.uniform3fv(p.u('uEye'), eye); gl.uniform3fv(p.u('uL'), L); gl.uniform1i(p.u('uSM'), 1); gl.uniform3fv(p.u('uSky'), look.sky); gl.uniform3fv(p.u('uGround'), look.ground); gl.uniform3fv(p.u('uLamp'), look.lamp); gl.uniform3fv(p.u('uRim'), look.rim);
  }
  /**
   * The engine closes every hand round a handle. With nothing to hold, each joint keeps only a part of that bend, which is how
   * fingers hang from a resting arm.
   */
  private easeHands(curl: number): void {
    const { names } = this.body, P = this.palette;
    for (const S of ['L', 'R']) for (const [f, rest] of [['th', 0.3], ['i', 0.2], ['m', 0.24], ['r', 0.28], ['l', 0.32]] as const) {
      const chain = names.map((n, i) => ({ n, i })).filter(({ n }) => n.endsWith(S) && n.length === f.length + 2 && n.startsWith(f) && /[ABC\d]/.test(n[f.length])).sort((a, b) => a.n < b.n ? -1 : 1);
      const keep = rest * curl; let up = P.slice(names.indexOf('hand' + S) * 16, names.indexOf('hand' + S) * 16 + 16), was = up;
      for (const { i } of chain) {
        const own = P.slice(i * 16, i * 16 + 16), [x, y, z, w] = [was[12], was[13], was[14], was[15]], [a, b, c, d] = [own[12], own[13], own[14], own[15]];
        // The turn against the bone before, in the sculpt's own space, made smaller.
        let q = [w * a - x * d - y * c + z * b, w * b + x * c - y * d - z * a, w * c - x * b + y * a - z * d, w * d + x * a + y * b + z * c]; if (q[3] < 0) q = q.map((v) => -v);
        const half = Math.acos(clamp(q[3], -1, 1)), k = half < 1e-4 ? keep : Math.sin(half * keep) / Math.sin(half), [u, v, t, r] = [q[0] * k, q[1] * k, q[2] * k, Math.cos(half * keep)];
        const [X, Y, Z, W] = [up[12], up[13], up[14], up[15]], nx = W * u + X * r + Y * t - Z * v, ny = W * v - X * t + Y * r + Z * u, nz = W * t + X * v - Y * u + Z * r, nw = W * r - X * u - Y * v - Z * t;
        const m = [1 - 2 * (ny * ny + nz * nz), 2 * (nx * ny - nw * nz), 2 * (nx * nz + nw * ny), 2 * (nx * ny + nw * nz), 1 - 2 * (nx * nx + nz * nz), 2 * (ny * nz - nw * nx), 2 * (nx * nz - nw * ny), 2 * (ny * nz + nw * nx), 1 - 2 * (nx * nx + ny * ny)], j = this.figure.bind[i], out = new Float32Array(16);
        for (let e = 0; e < 3; e += 1) { const at = up[e * 4] * j[0] + up[e * 4 + 1] * j[1] + up[e * 4 + 2] * j[2] + up[e * 4 + 3]; out.set([m[e * 3], m[e * 3 + 1], m[e * 3 + 2], at - (m[e * 3] * j[0] + m[e * 3 + 1] * j[1] + m[e * 3 + 2] * j[2])], e * 4); }
        out.set([nx, ny, nz, nw], 12); P.set(out, i * 16); up = out; was = own;
      }
    }
  }
  /** Draws the shadow map for the lamp, fitted round everything that can cast a shadow. */
  private shadow(track: Track, row: Float32Array, b: Bounds, L: number[], seat: Seat | null): M4 {
    const { gl } = this, c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-b.r, b.r]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.detail, this.detail); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS_BODY, FS_DEPTH); gl.useProgram(cast.p); this.draw(cast, svp, svp); this.props(track, row, svp, svp, seat);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    const k = this.detail / SHADOW; return k === 1 ? svp : mulM(new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1, 0, k - 1, k - 1, 0, 1]), svp);
  }
  private draw(p: Prog, vp: M4, svp: M4): void {
    const { gl } = this, joint = (n: string) => this.figure.bind[this.body.names.indexOf(n)].slice(0, 3);
    gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), joint('ulnaL')); gl.uniform3fv(p.u('uWrist'), joint('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell); gl.uniform4fv(p.u('uMid'), this.middle); gl.uniform1f(p.u('uBreath'), this.breath);
    gl.bindVertexArray(this.person); gl.drawElements(gl.TRIANGLES, this.dressed.indices.length, gl.UNSIGNED_INT, 0);
  }
  /** Every part of the body darkens the floor below it: sharply where it touches, faintly from higher up. */
  private floor(b: Bounds, row: Float32Array, vp: M4, seat: Seat | null, look: Look): void {
    const { gl } = this, p = this.program('floor', VS_FLOOR, FS_FLOOR), touch = new Float32Array(TOUCHES * 4), at = (n: string) => { const o = this.body.names.indexOf(n) * STRIDE + 4; return [row[o], row[o + 1], row[o + 2]]; }; gl.useProgram(p.p); let i = 0;
    const put = ([x, y, z]: number[], size: number, dark: number, from = 0) => { const h = Math.max(0, y - from), wide = size + h * 0.2; touch.set([x, z, dark * (size / wide) ** 1.3, 1 / (2 * wide * wide)], i * 4); i += 1; }, between = (a: number[], c: number[], k: number) => a.map((v, r) => v + (c[r] - v) * k);
    for (const S of ['L', 'R']) { const foot = at('foot' + S), toe = at('toe' + S), ahead = [toe[0] - foot[0], 0, toe[2] - foot[2]]; put(between(foot, [toe[0], foot[1], toe[2]], -0.05), 0.05, 0.62, 0.076); put(between(toe, [toe[0] + ahead[0], toe[1], toe[2] + ahead[2]], -0.05), 0.052, 0.7, 0.018); put(at('m1' + S), 0.045, 0.62, 0.03); put(at('tib' + S), 0.085, 0.5, 0.05); put(at('hum' + S), 0.12, 0.42, 0.06); }
    put(at('pelvis'), 0.17, 0.55, 0.1); put(at('L1'), 0.17, 0.5, 0.1); put(at('thorax'), 0.17, 0.5, 0.1); put(at('head'), 0.1, 0.5, 0.08);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniform3f(p.u('uC'), 0, 0, (b.z0 + b.z1) / 2); gl.uniform3fv(p.u('uInk'), rgb(look.shadow)); gl.uniform1f(p.u('uShade'), look.shade); gl.uniform2f(p.u('uSize'), this.canvas.width, this.canvas.height); gl.uniform4fv(p.u('uTouch'), touch); gl.uniform4f(p.u('uSeat'), seat?.z ?? 0, seat?.wide ?? 0, seat?.deep ?? 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** Dumbbells and the seat. Without a look only their depth is drawn, for the shadow. */
  private props(track: Track, row: Float32Array, vp: M4, svp: M4, seat: Seat | null, L?: number[], eye?: number[], look?: Look): void {
    const { gl } = this, p = look ? this.program('prop', VS_PROP, FS_PROP) : this.program('prop-depth', VS_PROP, FS_DEPTH), x = track.bones * STRIDE; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp);
    if (look) this.lamp(p, L!, eye!, look);
    const put = (m: Mesh, at: M4, part: 'steel' | 'weight' | 'seat', gloss = 0) => { if (look) { gl.uniform3fv(p.u('uColor'), rgb(look[part])); gl.uniform1f(p.u('uGloss'), gloss); } gl.uniformMatrix4fv(p.u('uM'), false, at); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    for (let i = 0; i < track.bells; i += 1) {
      const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]], on = (k: number) => at.map((a, r) => a + d[r] * k);
      put(this.cyl, placeAlong(at, d, [0.075, 0.0145, 0.0145]), 'steel', 0.25);
      for (const s of [-1, 1]) { put(this.cyl, placeAlong(on(s * 0.0985), d, [0.031, 0.046, 0.046]), 'weight', 0.05); put(this.cyl, placeAlong(on(s * 0.0985), d, [0.025, 0.049, 0.049]), 'weight', 0.05); }
    }
    if (seat) {
      const board = 0.0225, leg = 0.017, box = (x: number, y: number, z: number, w: number, h: number, d: number) => put(this.box, new Float32Array([w, 0, 0, 0, 0, h, 0, 0, 0, 0, d, 0, x, y, seat.z + z, 1]), 'seat');
      box(0, seat.high - board, 0, seat.wide, board, seat.deep); for (const x of [-1, 1]) for (const z of [-1, 1]) box(x * (seat.wide - LEG_IN), seat.high / 2 - board, z * (seat.deep - LEG_IN), leg, seat.high / 2 - board, leg);
    }
  }
}

/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
