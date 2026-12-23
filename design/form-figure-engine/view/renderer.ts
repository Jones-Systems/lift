// Draws one pose into any number of views on one canvas. Everything that depends on the pose (bone matrices,
// shadow map, props) is uploaded once per frame, then each view is a camera and a rectangle over that same data.
// Two views can therefore never show different moments of a rep: there is only one moment on the GPU.
import type { Body } from '../../../apps/form/src/features/shared/figure3d/body';
import type { Exercise } from '../../../apps/form/src/features/shared/figure3d/exercise';
import { STRIDE, type Track } from '../../../apps/form/src/features/shared/figure3d/track';
import type { PlayerFrame } from '../../../apps/form/src/features/shared/figure3d/player';
import type { Asset } from './asset';
import { buildForm, relax } from './forms';
import type { Look } from './looks';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './mat';

export type View = { /** Device-independent pixels inside the canvas, from the top left. */ x: number; y: number; w: number; h: number; yaw: number; pitch: number; zoom: number; /** Look here instead of at the middle of the movement. */ focus?: number[]; /** Camera distance, when several views must show the body at one size. See `fit`. */ distance?: number };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;

const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra; layout(location=6) in vec4 aTint;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform float uMix, uFlex;
out vec3 vPos, vNor, vRest; out float vAo, vNear, vArm, vHead; out vec2 vTint; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*3; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vTint=mix(aTint.xy,aTint.zw,uMix); vec3 at=aPos+aNor*(vTint.x+.4*vTint.y)*uFlex;
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m); vRest=aPos; vAo=aExtra.x; vNear=aExtra.y; vArm=aExtra.z; vHead=aExtra.w; vShadow=uSVP*vec4(vPos,1.); gl_Position=uVP*vec4(vPos,1.);
}`;
// vRest is the form standing still, so clothes, grain and fingerprints stay put on the body as it moves.
const FS_HEAD = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vPos, vNor, vRest; in float vAo, vNear, vArm, vHead; in vec2 vTint; in vec4 vShadow;
uniform vec3 uEye, uL, uPrimary, uSecondary; uniform vec4 uHead; uniform float uShadow; uniform sampler2DShadow uSM; out vec4 col;
vec3 N, V, L, H; float sh;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fade(vec3 q){ vec3 w=fwidth(q); return 1.-smoothstep(.35,1.1,max(w.x,max(w.y,w.z))); }
vec3 bump(vec3 n, float h, float k){ vec3 dx=dFdx(vPos), dy=dFdy(vPos); vec3 r1=cross(dy,n), r2=cross(n,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*k*r1+dFdy(h)*k*r2); return normalize(abs(det)*n-g+n*1e-12); }
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float shorts(){ return edge(.690,vRest.y)*(1.-edge(.985,vRest.y))*step(vArm,.5); }
float shoes(){ return 1.-edge(.095-.16*max(0.,vRest.z-.09),vRest.y); }
float tee(){ return edge(.985,vRest.y)*(1.-edge(1.435+.35*max(0.,abs(vRest.x)-.05),vRest.y))*max(step(vArm,.5),edge(1.235,vRest.y)); }
/** Head coordinates: 0 at the middle, 1 at the ear. */
vec3 headAt(){ return (vRest-uHead.xyz)/uHead.w; }
float hair(){ vec3 q=headAt(); float line=mix(-.35,.50,smoothstep(-.25,.75,q.z)); line+=.10*sin(q.x*3.+.6)*smoothstep(.3,.9,q.z); return edge(line,q.y)*step(.5,vHead); }
/** Working muscles in one colour, helping muscles in the other. Where both meet, the working one wins. */
vec3 paint(vec3 base, float e){ float w=max(e,fwidth(vTint.x)+fwidth(vTint.y)); base=mix(base,uSecondary,smoothstep(.46-w,.46+w,vTint.y)*.92); return mix(base,uPrimary,smoothstep(.46-w,.46+w,vTint.x)*.94); }
/** Two eyes and a small smile, drawn on the front of the head. */
vec3 face(vec3 base, vec3 ink, float blush){
  vec3 q=headAt(); if(q.z<.15||vHead<.5) return base; vec2 p=vec2(abs(q.x),q.y); float w=fwidth(q.y)+.004;
  base=mix(base,mix(base,vec3(1.,.40,.38),.6),blush*(1.-smoothstep(.08,.22,length((p-vec2(.56,-.24))*vec2(1.,1.3)))));
  float e=length((p-vec2(.34,.04))*vec2(1.3,.85))-.105, m=max(abs(length(p-vec2(0.,-.18))-.25)-.028,p.y+.27); 
  base=mix(base,ink,1.-smoothstep(-w,w,min(e,m))); return mix(base,vec3(1.),1.-smoothstep(-w,w,length(vec2(q.x-sign(q.x)*.34-.03,q.y-.085))-.030)); }
/** Broad, even light. A higher wrap is softer. */
vec3 soft(vec3 base, float wrap){ float d=clamp((dot(N,L)+wrap)/(1.+wrap),0.,1.)*mix(.55,1.,sh), ao=mix(.55,1.,vAo); return base*(d*vec3(.80,.77,.73)+(.42+.12*N.y)*ao*vec3(.97,.98,1.)); }
/** Studio softboxes mirrored in a shiny surface. */
float gloss(float k){ vec3 r=reflect(-V,N); float a=smoothstep(.80,.90,dot(r,normalize(L+vec3(0.,.35,0.)))), b=smoothstep(.55,.62,r.y)*(1.-smoothstep(.70,.78,r.y))*.25; return k*(a+b*.6+.35*pow(1.-max(dot(N,V),0.),4.))*mix(.5,1.,sh); }
float shade(){ if(uShadow<=0.) return 1.; vec3 q=vShadow.xyz*.5+.5; float s=0.; q.z-=.0030; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(uSM,vec3(q.xy+vec2(x,y)*.0014,q.z)); return mix(1.,s/9.,uShadow); }
void main(){ V=normalize(uEye-vPos); N=normalize(vNor); if(!gl_FrontFacing) N=-N; L=uL; H=normalize(L+V); sh=shade();
`;
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; uniform float uHull; uniform vec2 uPx; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye; uniform float uFlat, uAlpha, uShadow; uniform sampler2DShadow uSM; out vec4 col;
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=vShadow.xyz*.5+.5; float s=uShadow>0.?mix(1.,texture(uSM,vec3(q.xy,q.z-.002)),uShadow):1.; float d=clamp(dot(n,uL)*.6+.4,0.,1.)*mix(.6,1.,s); vec3 c=uColor*mix(.45+.85*d,1.,uFlat)+(1.-uFlat)*.35*pow(max(dot(n,normalize(uL+V)),0.),40.)*s; float rim=pow(1.-abs(dot(n,V)),3.); col=vec4(c,mix(min(1.,uAlpha+rim*.35),1.,step(.99,uAlpha))); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec2 vP; in vec4 vShadow; uniform sampler2DShadow uSM; uniform vec3 uInk; uniform vec4 uFeet[2]; out vec4 col;
void main(){ float r=length(vP); float a=0.;
 { vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) s+=texture(uSM,vec3(q.xy+vec2(x,y)*.0032,q.z-.001)); a=(1.-s/25.)*.26*(1.-smoothstep(.6,2.2,r)); }
 for(int i=0;i<2;i++){ vec2 d=vP-uFeet[i].xy; float c=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z; a=max(a,0.)+c*.34*(1.-a); }
 col=vec4(uInk,a); }`;
const VS_BG = `#version 300 es
precision highp float; out float vY; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vY=p.y; gl_Position=vec4(p*2.-1.,.99999,1.); }`;
const FS_BG = `#version 300 es
precision highp float; in float vY; uniform vec3 uTop, uBot; out vec4 col; float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } void main(){ col=vec4(mix(uBot,uTop,smoothstep(0.,1.,vY))+(n(gl_FragCoord.xy)-.5)/255.,1.); }`;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };
type Drawn = { vao: WebGLVertexArrayObject; head: number[] };

export class FormRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private readonly asset: Asset;
  private readonly body: Body;
  private programs = new Map<string, Prog>();
  private forms = new Map<string, Drawn>(); private tintBuf!: WebGLBuffer; private boneBuf!: WebGLBuffer; private weightBuf!: WebGLBuffer; private indexBuf!: WebGLBuffer;
  private cyl!: Mesh; private box!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private palette: Float32Array;
  /** Per vertex: working and helping before the change, then after it. `mix` runs from one to the other. */
  private tint: Float32Array; private mix = 1;
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 };
  private goal: Bounds | null = null;
  private lost = false;
  look: Look; scale = 1;
  /** The pose version each view last drew. They are always equal; tests assert it. */
  drawn: number[] = [];
  onLost?: () => void; onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, asset: Asset, body: Body, look: Look) {
    this.canvas = canvas; this.asset = asset; this.body = body; this.look = look;
    this.palette = new Float32Array(body.names.length * 12);
    this.tint = new Float32Array(asset.skin.count * 4);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.forms.clear();
    const { skin } = this.asset, buffer = (data: BufferSource, use: number = gl.STATIC_DRAW) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
    this.boneBuf = buffer(skin.bones as BufferSource); this.weightBuf = buffer(skin.weights as BufferSource); this.tintBuf = buffer(this.tint as BufferSource, gl.DYNAMIC_DRAW);
    this.indexBuf = gl.createBuffer()!; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, skin.indices as BufferSource, gl.STATIC_DRAW);
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.quad = this.mesh(plane());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 3, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1024, 1024);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }
  /** Shapes a look's body ahead of time. */
  prepare(look: Look): void { if (!this.lost) this.form(look); }
  /** Builds a form the first time a look asks for it. Every form shares the skeleton, weights and triangles. */
  private form(look: Look): Drawn {
    const hit = this.forms.get(look.id); if (hit) return hit;
    const gl = this.gl, f = buildForm(this.asset.skin, this.body, look.shape), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const put = (at: number, n: number, b: WebGLBuffer) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); };
    [f.pos, f.nor, f.extra].forEach((data, i) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); put([0, 3, 5][i], i === 2 ? 4 : 3, b); });
    put(6, 4, this.tintBuf);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boneBuf); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.weightBuf); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bindVertexArray(null);
    const out = { vao, head: f.head }; this.forms.set(look.id, out); return out;
  }
  private mesh(m: { v: number[]; i: number[] }): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW);
    return { vao, count: m.i.length };
  }
  private program(id: string, vs: string, fs: string): Prog {
    const hit = this.programs.get(id); if (hit) return hit;
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(sh)}`); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(p)}`);
    const cache = new Map<string, WebGLUniformLocation | null>();
    const out: Prog = { p, u: (n) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    this.programs.set(id, out); return out;
  }

  /** Call when the exercise changes: sets which muscles light up and how the camera frames the whole rep. */
  setTrack(track: Track, instant = false): void {
    const e: Exercise = track.exercise, { skin, header } = this.asset, T = this.tint, k = smooth(0, 1, this.mix);
    const role = header.groups.map((g) => (e.muscles.primary as string[]).includes(g) ? 1 : (e.muscles.secondary as string[]).includes(g) ? 2 : 0), of = (g: number, r: number) => (role[g] === r ? 1 : 0), inner = header.groups.indexOf('adductors');
    let now: Float32Array = new Float32Array(skin.count * 2);
    for (let v = 0; v < skin.count; v += 1) { const [a, b, w] = [skin.muscle[v * 3], skin.muscle[v * 3 + 1], skin.muscle[v * 3 + 2] / 255]; const y = skin.rest[v * 3 + 1];
      // Inner thigh colour stops below the groin, so it reads as part of each leg.
      const k = (g: number) => (g === inner ? 1 - smooth(0.74, 0.79, y) : 1); for (let r = 0; r < 2; r += 1) now[v * 2 + r] = Math.max(of(a, r + 1) * w * k(a) + of(b, r + 1) * (1 - w) * k(b), of(skin.deep[v], r + 1)); }
    // The scan's muscle map is fine-grained. A few passes give each highlight one clean, rounded outline.
    now = relax(skin, now, 2, 5);
    // A change part way through another starts from what is on screen, so quick switching never flashes.
    for (let v = 0; v < skin.count; v += 1) for (let r = 0; r < 2; r += 1) { const o = v * 4 + r; T[o] += (T[o + 2] - T[o]) * k; T[o + 2] = now[v * 2 + r]; }
    this.mix = instant ? 1 : 0;
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.tintBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, T as BufferSource);
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.2; b.z0 -= 0.14; b.z1 += 0.16; b.r += 0.14;
    if (track.hasBar) { let top = 0; for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; top = Math.max(top, track.data[o + 1]); b.z0 = Math.min(b.z0, track.data[o + 2] - 0.24); b.z1 = Math.max(b.z1, track.data[o + 2] + 0.24); } b.y1 = Math.max(b.y1, top + 0.24); b.r = Math.max(b.r, 0.46); }
    this.goal = b;
    if (instant) { this.bounds = b; this.goal = null; }
  }
  /** Eases framing and highlight toward the current exercise. Returns true while still moving. */
  settle(stepMs: number): boolean {
    const k = 1 - Math.exp(-stepMs / 110); let moving = false;
    if (this.goal) { for (const n of ['y0', 'y1', 'z0', 'z1', 'r'] as const) { const d = this.goal[n] - this.bounds[n]; this.bounds[n] += d * k; if (Math.abs(d) > 0.001) moving = true; } if (!moving) { this.bounds = this.goal; this.goal = null; } }
    if (this.mix < 1) { this.mix = Math.min(1, this.mix + stepMs / 320); moving = true; }
    return moving;
  }

  private writePose(row: Float32Array): void {
    const { names, rest } = this.body, P = this.palette;
    for (let n = 0; n < names.length; n += 1) {
      const o = n * STRIDE, x = row[o], y = row[o + 1], z = row[o + 2], w = row[o + 3], c = rest[names[n]], q = n * 12;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
      for (let r = 0; r < 3; r += 1) { P[q + r * 4] = m[r * 3]; P[q + r * 4 + 1] = m[r * 3 + 1]; P[q + r * 4 + 2] = m[r * 3 + 2]; P[q + r * 4 + 3] = row[o + 4 + r] - (m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]); }
    }
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 3, 1, gl.RGBA, gl.FLOAT, P);
  }

  /** Distance at which the whole rep fits this view. */
  fit(v: View): number {
    const b = this.bounds, fov = FOV, aspect = v.w / v.h, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw);
    const depth = (b.z1 - b.z0) / 2, wide = Math.abs(cz) * b.r + Math.abs(cy) * depth, tall = (b.y1 - b.y0) / 2 * Math.cos(v.pitch) + Math.abs(Math.sin(v.pitch)) * Math.max(depth, b.r);
    const back = Math.abs(cz) * depth + Math.abs(cy) * b.r;
    return (Math.max(tall, wide / aspect) / Math.tan(fov / 2) + back * 0.6) * 1.07;
  }
  camera(v: View): { vp: M4; eye: number[] } {
    const b = this.bounds, fov = FOV, aspect = v.w / v.h, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw), dist = (v.distance ?? this.fit(v)) / v.zoom;
    const c = v.focus ?? [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], cp = Math.cos(v.pitch);
    const eye = [c[0] + cy * cp * dist, c[1] + Math.sin(v.pitch) * dist, c[2] + cz * cp * dist];
    return { vp: mulM(perspective(fov, aspect, Math.max(0.1, dist - 5), dist + 9), lookAt(eye, c)), eye };
  }

  render(frame: PlayerFrame, views: readonly View[]): void {
    const gl = this.gl, track = frame.track; if (this.lost || !track) return;
    const look = this.look, L = norm3([-0.42, 0.78, 0.55]);
    const W = Math.round(this.canvas.clientWidth * this.scale), H = Math.round(this.canvas.clientHeight * this.scale);
    if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.writePose(frame.row); const body = this.form(look);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
    const b = this.bounds, c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], R = Math.max(b.r, (b.z1 - b.z0) / 2, (b.y1 - b.y0) / 2) * 1.35;
    const svp = mulM(ortho(R, R, 0.1, 9), lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, 1024, 1024); gl.scissor(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS, FS_FLAT); gl.useProgram(cast.p); this.draw(cast, body, svp, svp);
    this.props(track, frame.row, svp, svp, L, [0, 0, 0], true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    views.forEach((v, vi) => {
      const x = Math.round(v.x * this.scale), w = Math.round(v.w * this.scale), h = Math.round(v.h * this.scale), y = H - Math.round(v.y * this.scale) - h;
      if (w < 2 || h < 2) return;
      gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      const { vp, eye } = this.camera(v);
      // Light travels with the camera a little, so the working side is never in full shade from behind.
      const lit = norm3([Math.sin(v.yaw - 0.6) * 0.62, 0.78, Math.cos(v.yaw - 0.6) * 0.62]), key = norm3([L[0] * 0.55 + lit[0] * 0.45, L[1], L[2] * 0.55 + lit[2] * 0.45]);
      const bg = this.program('bg', VS_BG, FS_BG); gl.useProgram(bg.p); gl.uniform3fv(bg.u('uTop'), rgb(look.bg[0])); gl.uniform3fv(bg.u('uBot'), rgb(look.bg[1])); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
      if (v.pitch > -0.02) this.floor(track, frame.row, vp, svp, look);
      const surf = this.program('look:' + look.id, VS, FS_HEAD + look.shader + '\n}');
      gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), key); gl.uniform3fv(surf.u('uPrimary'), rgb(look.primary)); gl.uniform3fv(surf.u('uSecondary'), rgb(look.secondary)); gl.uniform1f(surf.u('uShadow'), 1); gl.uniform1i(surf.u('uSM'), 1); gl.uniform1f(surf.u('uFlex'), look.flex * frame.row[frame.row.length - 1]);
      this.draw(surf, body, vp, svp);
      this.props(track, frame.row, vp, svp, key, eye, false);
      this.drawn[vi] = frame.version;
    });
    this.drawn.length = views.length;
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }
  private draw(p: Prog, body: Drawn, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1f(p.u('uMix'), smooth(0, 1, this.mix));
    gl.uniform4fv(p.u('uHead'), body.head); gl.bindVertexArray(body.vao); gl.drawElements(gl.TRIANGLES, this.asset.skin.indices.length, gl.UNSIGNED_INT, 0);
  }
  private floor(track: Track, row: Float32Array, vp: M4, svp: M4, look: Look): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), c = (this.bounds.z0 + this.bounds.z1) / 2; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), rgb(look.ink));
    const feet = new Float32Array(8); ['footL', 'footR'].forEach((n, i) => { const o = this.body.names.indexOf(n) * STRIDE + 4, t = this.body.names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2 - c, Math.max(0, 1 - row[t + 1] * 6), 160], i * 4); });
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  private props(track: Track, row: Float32Array, vp: M4, svp: M4, L: number[], eye: number[], depth: boolean): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP), x = track.bones * STRIDE, look = this.look; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), depth ? 0 : 1); gl.uniform1f(p.u('uFlat'), look.prop.flat);
    const base = rgb(look.prop.color), put = (m: Mesh, mat: M4, k = 1, alpha = 1) => { gl.uniform3f(p.u('uColor'), base[0] * k, base[1] * k, base[2] * k); gl.uniform1f(p.u('uAlpha'), alpha); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    const X = [1, 0, 0], late: (() => void)[] = [];
    if (track.hasBar) {
      const [, y, z] = [0, row[x + 1], row[x + 2]];
      put(this.cyl, placeAlong([0, y, z], X, [1.31, 0.014, 0.014]), 1.5);
      // From the side a plate would hide the lift, so it thins to a rim exactly as the camera comes round.
      const side = Math.abs(eye[0]) / (Math.hypot(eye[0], eye[1] - y, eye[2] - z) || 1), a = depth ? 1 : 1 - 0.9 * smooth(0.35, 0.8, side);
      for (const s of [-1, 1]) { put(this.cyl, placeAlong([s * 0.86, y, z], X, [0.2, 0.025, 0.025]), 1.5, a); put(this.cyl, placeAlong([s * 0.665, y, z], X, [0.012, 0.04, 0.04]), 1.5, a); late.push(() => { put(this.cyl, placeAlong([s * 0.70, y, z], X, [0.024, 0.225, 0.225]), 1, a); put(this.cyl, placeAlong([s * 0.75, y, z], X, [0.02, 0.17, 0.17]), 0.8, a); }); }
    }
    if (track.hasFixedBar) put(this.cyl, placeAlong([0, row[x + 16], row[x + 17]], X, [0.75, 0.014, 0.014]), 1.3);
    for (let i = 0; i < track.bells; i += 1) { const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]]; put(this.cyl, placeAlong(at, d, [0.075, 0.014, 0.014]), 1.5); for (const s of [-1, 1]) put(this.cyl, placeAlong([at[0] + d[0] * s * 0.1, at[1] + d[1] * s * 0.1, at[2] + d[2] * s * 0.1], d, [0.034, 0.055, 0.055])); }
    if (track.bench) { const { height: h, from, to } = track.bench, c = (from + to) / 2, l = (to - from) / 2; put(this.box, placeAlong([0, h - 0.035, c], X, [0.14, 0.035, l + 0.09])); for (const z of [from + 0.12, to - 0.05]) put(this.box, placeAlong([0, (h - 0.07) / 2, z], X, [0.03, (h - 0.07) / 2, 0.03]), 1.3); }
    if (late.length) { if (!depth) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } for (const f of late) f(); gl.disable(gl.BLEND); }
  }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
