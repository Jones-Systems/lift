// Draws one pose into any number of views on one canvas. Everything that depends on the pose (bone matrices,
// shadow map, props) is uploaded once per frame, then each view is a camera and a rectangle over that same data.
// Two views can therefore never show different moments of a rep: there is only one moment on the GPU.
import type { Body } from '../../../apps/form/src/features/shared/figure3d/body';
import { MUSCLES, type Exercise } from '../../../apps/form/src/features/shared/figure3d/exercise';
import { sampleTrack, STRIDE, type Track } from '../../../apps/form/src/features/shared/figure3d/track';
import type { PlayerFrame } from '../../../apps/form/src/features/shared/figure3d/player';
import { VERTEX_BYTES, type Asset, type Kind } from './asset';
import type { Look } from './looks';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './mat';

export type View = { /** Device-independent pixels inside the canvas, from the top left. */ x: number; y: number; w: number; h: number; yaw: number; pitch: number; zoom: number; /** Look here instead of at the middle of the movement. */ focus?: number[]; /** Camera distance, when several views must show the body at one size. See `fit`. */ distance?: number };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
export type Projected = (p: readonly number[]) => [number, number];
const MAX_POSES = 6;
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;

const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec4 aNor; layout(location=4) in vec4 aSt; layout(location=5) in vec4 aInf;
uniform sampler2D uBones; uniform vec3 uLo, uSize; uniform mat4 uVP, uSVP; uniform float uAct[33]; uniform float uHull, uPose; uniform vec3 uEye; uniform vec2 uPx;
out vec3 vPos, vNor, vRest; out vec3 vSt; out float vSeed; out vec2 vInf; out float vAct; flat out float vKind; out vec4 vShadow; out float vView;
mat3x4 bone(uint j){ int x=int(j)*3, y=int(uPose); return mat3x4(texelFetch(uBones,ivec2(x,y),0),texelFetch(uBones,ivec2(x+1,y),0),texelFetch(uBones,ivec2(x+2,y),0)); }
void main(){
  vec3 rest=uLo+aPos*uSize;
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vec4 r=vec4(rest,1.); vec3 p=r*m; vec3 n=normalize(vec4(aNor.xyz,0.)*m);
  int g=int(aInf.z*255.+.5); float a=g>=32?0.:uAct[g];
  if(aInf.w*255.>1.5){ int g2=int(aSt.x*127.+.5); a=mix(g2>=32?0.:uAct[g2],a,aSt.y); }
  vAct=a;
  vKind=floor(aInf.w*255.+.5); vInf=aInf.xy; vSt=aSt.xyz; vSeed=aSt.w*7.; vRest=rest; vPos=p; vNor=n; vShadow=uSVP*vec4(p,1.);
  gl_Position=uVP*vec4(p,1.); vView=gl_Position.w;
  if(uHull>0.){ vec4 q=uVP*vec4(p+n*.01,1.); vec2 d=q.xy/q.w-gl_Position.xy/gl_Position.w; d/=uPx; d=normalize(d+1e-6)*uHull; gl_Position.xy+=d*uPx*gl_Position.w; gl_Position.z+=.00025*gl_Position.w; }
}`;
const FS_HEAD = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vPos, vNor, vRest; in vec3 vSt; in float vSeed; in vec2 vInf; in float vAct; flat in float vKind; in vec4 vShadow; in float vView;
uniform vec3 uEye, uL, uPrimary, uSecondary; uniform float uEffort, uGhost, uShadow; uniform sampler2DShadow uSM; out vec4 col;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fade(vec3 q){ vec3 w=fwidth(q); return 1.-smoothstep(.35,1.1,max(w.x,max(w.y,w.z))); }
float fibre(vec3 s, float seed){ vec3 a=s*13.+seed, b=s*31.+seed*2.; return .5+(noise(a)-.5)*.75*fade(a)+(noise(b)-.5)*.55*fade(b); }
vec3 bump(vec3 n, float h, float k){ vec3 dx=dFdx(vPos), dy=dFdy(vPos); vec3 r1=cross(dy,n), r2=cross(n,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*k*r1+dFdy(h)*k*r2); return normalize(abs(det)*n-g+n*1e-12); }
float hatch(float x, float t){ float w=fwidth(x); float d=abs(fract(x)-.5)*2.; float th=clamp(t,0.,.96); float s=smoothstep(th+w*1.6,th-w*1.6,1.-(1.-d))*0.+smoothstep(1.-th-w*2.,1.-th+w*2.,d); return s*step(.015,t)*(1.-smoothstep(.55,1.,w))+ (smoothstep(.55,1.,w))*th*.8; }
float shorts(){ float w=fwidth(vRest.y)*.8+.0004; float hem=.700+.012*vRest.z; return smoothstep(hem-w,hem+w,vRest.y)*(1.-smoothstep(.975-w,.975+w,vRest.y))*step(abs(vRest.x),.205); }
float strandLine(vec3 s, float seed){ return s.x*9.+s.y*5.+s.z*9.+seed; }
float shade(vec3 n){ if(uShadow<=0.) return 1.; vec3 q=vShadow.xyz*.5+.5; float s=0.; q.z-=.0022; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(uSM,vec3(q.xy+vec2(x,y)*.0011,q.z)); return mix(1.,s/9.,uShadow); }
void main(){ vec3 V=normalize(uEye-vPos), N=normalize(vNor); if(!gl_FrontFacing) N=-N; vec3 L=uL, H=normalize(L+V); float kind=vKind, act=vAct; vec2 vTint=vec2(smoothstep(.52,.86,vAct),smoothstep(.16,.42,vAct)*(1.-smoothstep(.52,.86,vAct))); float sh=shade(N);
`;
const FS_HULL = `#version 300 es
precision highp float; in vec2 vInf; flat in float vKind; uniform vec3 uInk; uniform float uMask; out vec4 col; void main(){ if(uMask>.5&&vKind>1.5&&vInf.x<.5) discard; col=vec4(uInk,1.); }`;
const FS_DEPTH = `#version 300 es
precision highp float; in vec2 vInf; flat in float vKind; uniform float uMask; out vec4 col; void main(){ if(uMask>.5&&vKind>1.5&&vInf.x<.5) discard; col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; uniform float uHull; uniform vec2 uPx; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye; uniform float uFlat, uAlpha, uShadow; uniform sampler2DShadow uSM; out vec4 col;
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=vShadow.xyz*.5+.5; float s=uShadow>0.?mix(1.,texture(uSM,vec3(q.xy,q.z-.002)),uShadow):1.; float d=clamp(dot(n,uL)*.6+.4,0.,1.)*mix(.6,1.,s); vec3 c=uColor*mix(.45+.85*d,1.,uFlat)+(1.-uFlat)*.35*pow(max(dot(n,normalize(uL+V)),0.),40.)*s; float rim=pow(1.-abs(dot(n,V)),3.); col=vec4(c,mix(min(1.,uAlpha+rim*.35),1.,step(.99,uAlpha))); }`;
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec2 vP; in vec4 vShadow; uniform sampler2DShadow uSM; uniform vec3 uInk; uniform float uMode; uniform vec4 uFeet[2]; out vec4 col;
void main(){ float r=length(vP); float a=0.; 
 if(uMode<.5){ vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) s+=texture(uSM,vec3(q.xy+vec2(x,y)*.0032,q.z-.001)); a=(1.-s/25.)*.26*(1.-smoothstep(.6,2.2,r)); }
 else if(uMode<1.5){ vec2 g=vP*4., w=fwidth(g); vec2 l=1.-smoothstep(w*.4,w*1.4,.5-abs(fract(g-.5)-.5)-0.); l=1.-smoothstep(w*.3,w*1.3,abs(fract(g-.5)-.5)); a=max(l.x,l.y)*.20*(1.-smoothstep(.5,1.7,r)); }
 else { float x=vP.y*46.+vP.x*7.; float w=fwidth(x); float l=smoothstep(.36,.46,abs(fract(x)-.5)); a=mix(l,.2,smoothstep(.4,.9,w))*.42*(1.-smoothstep(.12,.62,length(vP*vec2(1.,.8)))); }
 for(int i=0;i<2;i++){ vec2 d=vP-uFeet[i].xy; float c=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z; a=max(a,0.)+c*(uMode<.5?.34:uMode<1.5?.12:0.)*(1.-a); }
 col=vec4(uInk,a); }`;
const VS_LINE = `#version 300 es
precision highp float; layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=2) in vec2 aC; layout(location=3) in vec4 aCol; uniform mat4 uVP; uniform vec2 uPx; out vec4 vCol; out float vSide;
void main(){ vec4 a=uVP*vec4(aA,1.), b=uVP*vec4(aB,1.); vec4 p=aC.x<.5?a:b; vec2 d=normalize((b.xy/b.w-a.xy/a.w)/uPx+1e-6); vec2 n=vec2(-d.y,d.x); p.xy+=n*aC.y*uPx*p.w; vCol=aCol; vSide=aC.y; gl_Position=p; }`;
const FS_LINE = `#version 300 es
precision highp float; in vec4 vCol; out vec4 col; void main(){ col=vCol; }`;
const VS_BG = `#version 300 es
precision highp float; out float vY; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vY=p.y; gl_Position=vec4(p*2.-1.,.99999,1.); }`;
const FS_BG = `#version 300 es
precision highp float; in float vY; uniform vec3 uTop, uBot; out vec4 col; float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } void main(){ col=vec4(mix(uBot,uTop,smoothstep(0.,1.,vY))+(n(gl_FragCoord.xy)-.5)/255.,1.); }`;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

export class FormRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private readonly asset: Asset;
  private readonly body: Body;
  private programs = new Map<string, Prog>();
  private vao!: WebGLVertexArrayObject;
  private cyl!: Mesh; private box!: Mesh; private quad!: Mesh;
  private lineVao!: WebGLVertexArrayObject; private lineBuf!: WebGLBuffer;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private palette: Float32Array; private ghostRow: Float32Array; private act = new Float32Array(33); private actGoal = new Float32Array(33);
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 };
  private goal: Bounds | null = null; private track: Track | null = null; private ghostsOf: Track | null = null;
  private lost = false;
  look: Look; scale = 1;
  /** The pose version each view last drew. They are always equal; tests assert it. */
  drawn: number[] = [];
  onLost?: () => void; onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, asset: Asset, body: Body, look: Look) {
    this.canvas = canvas; this.asset = asset; this.body = body; this.look = look;
    this.palette = new Float32Array(body.names.length * 12 * MAX_POSES);
    this.ghostRow = new Float32Array(body.names.length * STRIDE + 23);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.ghostsOf = null;
    this.vao = gl.createVertexArray()!; gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, this.asset.vertices, gl.STATIC_DRAW);
    const f = (l: number, n: number, t: number, norm: boolean, o: number) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, norm, VERTEX_BYTES, o); };
    f(0, 3, gl.UNSIGNED_SHORT, true, 0); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, VERTEX_BYTES, 8); f(2, 4, gl.UNSIGNED_BYTE, true, 12); f(3, 4, gl.BYTE, true, 16); f(4, 4, gl.BYTE, true, 20); f(5, 4, gl.UNSIGNED_BYTE, true, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.asset.indices, gl.STATIC_DRAW);
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.quad = this.mesh(plane());
    this.lineVao = gl.createVertexArray()!; gl.bindVertexArray(this.lineVao); this.lineBuf = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 4, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 48, o); });
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 3, MAX_POSES);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1024, 1024);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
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
    this.track = track;
    const e: Exercise = track.exercise;
    this.actGoal.fill(0);
    this.asset.header.groups.forEach((g, i) => { if (i > 31) return; this.actGoal[i] = e.muscles.primary.includes(g) ? 1 : e.muscles.secondary.includes(g) ? 0.5 : 0; });
    void MUSCLES;
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.2; b.z0 -= 0.14; b.z1 += 0.16; b.r += 0.14;
    if (track.hasBar) { let top = 0; for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; top = Math.max(top, track.data[o + 1]); b.z0 = Math.min(b.z0, track.data[o + 2] - 0.24); b.z1 = Math.max(b.z1, track.data[o + 2] + 0.24); } b.y1 = Math.max(b.y1, top + 0.24); b.r = Math.max(b.r, 0.46); }
    this.goal = b;
    if (instant) { this.bounds = b; this.goal = null; this.act.set(this.actGoal); }
  }
  /** Eases framing and highlight toward the current exercise. Returns true while still moving. */
  settle(stepMs: number): boolean {
    const k = 1 - Math.exp(-stepMs / 110); let moving = false;
    if (this.goal) { for (const n of ['y0', 'y1', 'z0', 'z1', 'r'] as const) { const d = this.goal[n] - this.bounds[n]; this.bounds[n] += d * k; if (Math.abs(d) > 0.001) moving = true; } if (!moving) { this.bounds = this.goal; this.goal = null; } }
    for (let i = 0; i < 32; i += 1) { const d = this.actGoal[i] - this.act[i]; if (Math.abs(d) > 0.004) { this.act[i] += d * k; moving = true; } else this.act[i] = this.actGoal[i]; }
    return moving;
  }

  private writePose(row: Float32Array, slot: number): void {
    const { names, rest } = this.body, P = this.palette, base = slot * names.length * 12;
    for (let n = 0; n < names.length; n += 1) {
      const o = n * STRIDE, x = row[o], y = row[o + 1], z = row[o + 2], w = row[o + 3], c = rest[names[n]], q = base + n * 12;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
      for (let r = 0; r < 3; r += 1) { P[q + r * 4] = m[r * 3]; P[q + r * 4 + 1] = m[r * 3 + 1]; P[q + r * 4 + 2] = m[r * 3 + 2]; P[q + r * 4 + 3] = row[o + 4 + r] - (m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]); }
    }
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, slot, names.length * 3, 1, gl.RGBA, gl.FLOAT, P, base);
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
  /** Maps a point in the scene to pixels inside a view, for labels drawn by the page. */
  projector(v: View): Projected { const { vp } = this.camera(v); return (p) => { const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13], w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; return [v.x + (x / w * 0.5 + 0.5) * v.w, v.y + (0.5 - y / w * 0.5) * v.h]; }; }

  render(frame: PlayerFrame, views: readonly View[], lines?: (v: View) => Line[]): void {
    const gl = this.gl, track = frame.track; if (this.lost || !track) return;
    const look = this.look, L = norm3([-0.42, 0.78, 0.55]);
    const W = Math.round(this.canvas.clientWidth * this.scale), H = Math.round(this.canvas.clientHeight * this.scale);
    if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.writePose(frame.row, 0);
    const ghosts = look.ghosts ?? 0;
    if (ghosts && this.ghostsOf !== track) { for (let i = 0; i < ghosts; i += 1) { const T = track.exercise.tempo; sampleTrack(track, (T.start + T.out * (i / (ghosts - 1)) * 0.9999) / track.seconds, this.ghostRow); this.writePose(this.ghostRow, i + 1); } this.ghostsOf = track; }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
    const b = this.bounds, c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], R = Math.max(b.r, (b.z1 - b.z0) / 2, (b.y1 - b.y0) / 2) * 1.35;
    const svp = mulM(ortho(R, R, 0.1, 9), lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    const kinds = look.layers.filter((l) => l.mode === 'solid').map((l) => l.kind);
    if (look.shadow > 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, 1024, 1024); gl.scissor(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT);
      const p = this.program('depth', VS, FS_DEPTH); gl.useProgram(p.p); this.common(p, svp, svp, [1, 1]); gl.uniform1f(p.u('uMask'), kinds.length > 1 ? 1 : 0);
      gl.bindVertexArray(this.vao); for (const k of kinds) this.draw(k);
      this.props(track, frame.row, svp, svp, L, [0, 0, 0], 0, true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    views.forEach((v, vi) => {
      const x = Math.round(v.x * this.scale), w = Math.round(v.w * this.scale), h = Math.round(v.h * this.scale), y = H - Math.round(v.y * this.scale) - h;
      if (w < 2 || h < 2) return;
      gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      const { vp, eye } = this.camera(v), px: [number, number] = [2 / w, 2 / h];
      // Light travels with the camera a little, so the working side is never in full shade from behind.
      const lit = norm3([Math.sin(v.yaw - 0.6) * 0.62, 0.78, Math.cos(v.yaw - 0.6) * 0.62]), key = look.shadow > 0 ? norm3([L[0] * 0.55 + lit[0] * 0.45, L[1], L[2] * 0.55 + lit[2] * 0.45]) : lit;
      const bg = this.program('bg', VS_BG, FS_BG); gl.useProgram(bg.p); gl.uniform3fv(bg.u('uTop'), rgb(look.bg[0])); gl.uniform3fv(bg.u('uBot'), rgb(look.bg[1])); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
      if (look.floor !== 'none' && v.pitch > -0.02) this.floor(track, frame.row, vp, svp, look);
      const surf = this.program('look:' + look.id, VS, FS_HEAD + look.shader + '\n}'); 
      const useSurf = () => { gl.useProgram(surf.p); this.common(surf, vp, svp, px); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), key); gl.uniform3fv(surf.u('uPrimary'), rgb(look.primary)); gl.uniform3fv(surf.u('uSecondary'), rgb(look.secondary)); gl.uniform1f(surf.u('uEffort'), frame.row[frame.row.length - 1]); gl.uniform1f(surf.u('uShadow'), look.shadow); gl.uniform1i(surf.u('uSM'), 1); gl.uniform1f(surf.u('uGhost'), 0); gl.bindVertexArray(this.vao); };
      const masked = kinds.length > 1 ? 1 : 0;
      const hulls = look.layers.filter((l) => l.hull);
      if (hulls.length) { const p = this.program('hull', VS, FS_HULL); gl.useProgram(p.p); this.common(p, vp, svp, px); gl.uniform3fv(p.u('uInk'), rgb(look.dark ? look.dim : look.ink)); gl.uniform1f(p.u('uMask'), masked); gl.bindVertexArray(this.vao); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); for (const l of hulls) { gl.uniform1f(p.u('uHull'), (l.hull as number) * this.scale); this.draw(l.kind); } gl.disable(gl.CULL_FACE); }
      useSurf();
      for (const l of look.layers) if (l.mode === 'solid') this.draw(l.kind);
      this.props(track, frame.row, vp, svp, key, eye, look.shadow, false);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const depthOnly = (pose: number, kind: Kind) => { const p = this.program('depth', VS, FS_DEPTH); gl.useProgram(p.p); this.common(p, vp, svp, px); gl.uniform1f(p.u('uMask'), 0); gl.uniform1f(p.u('uPose'), pose); gl.colorMask(false, false, false, false); gl.bindVertexArray(this.vao); this.draw(kind); gl.colorMask(true, true, true, true); };
      for (let g = 0; g < ghosts; g += 1) { depthOnly(g + 1, 'skin'); useSurf(); gl.uniform1f(surf.u('uPose'), g + 1); gl.uniform1f(surf.u('uGhost'), 0.62); gl.depthMask(false); this.draw('skin'); gl.depthMask(true); }
      for (const l of look.layers) {
        if (l.mode === 'solid') continue;
        // Only the nearest skin shows, so limbs in front do not double up into a bright muddle.
        depthOnly(0, l.kind); useSurf(); if (l.mode === 'glass') gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); this.draw(l.kind); gl.depthMask(true); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      if (lines) { const list = lines(v); if (list.length) this.lines(list, vp, px); }
      this.drawn[vi] = frame.version;
    });
    this.drawn.length = views.length;
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }
  private draw(k: Kind): void { const r = this.asset.ranges[k]; this.gl.drawElements(this.gl.TRIANGLES, r.count, this.gl.UNSIGNED_INT, r.first * 4); }
  private common(p: Prog, vp: M4, svp: M4, px: [number, number]): void {
    const gl = this.gl, { lo, hi } = this.asset.header;
    gl.uniform1i(p.u('uBones'), 0); gl.uniform3f(p.u('uLo'), lo[0], lo[1], lo[2]); gl.uniform3f(p.u('uSize'), hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1fv(p.u('uAct'), this.act); gl.uniform1f(p.u('uHull'), 0); gl.uniform1f(p.u('uPose'), 0); gl.uniform2f(p.u('uPx'), px[0], px[1]);
  }
  private floor(track: Track, row: Float32Array, vp: M4, svp: M4, look: Look): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), c = (this.bounds.z0 + this.bounds.z1) / 2; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), rgb(look.ink)); gl.uniform1f(p.u('uMode'), look.floor === 'shadow' ? 0 : look.floor === 'grid' ? 1 : 2);
    const feet = new Float32Array(8); ['footL', 'footR'].forEach((n, i) => { const o = this.body.names.indexOf(n) * STRIDE + 4, t = this.body.names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2 - c, Math.max(0, 1 - row[t + 1] * 6), 160], i * 4); });
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  private props(track: Track, row: Float32Array, vp: M4, svp: M4, L: number[], eye: number[], shadow: number, depth: boolean): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP), x = track.bones * STRIDE, look = this.look; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), depth ? 0 : shadow); gl.uniform1f(p.u('uFlat'), look.prop.flat);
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
  private lines(list: Line[], vp: M4, px: [number, number]): void {
    const gl = this.gl, v: number[] = [];
    for (const l of list) { const c = [...rgb(l.color), l.alpha ?? 1], w = (l.width ?? 1.5) * this.scale / 2; for (let i = 0; i + 1 < l.points.length; i += 1) { const a = l.points[i], b = l.points[i + 1]; if (l.dash && i % 2) continue; for (const [e, s] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) v.push(a[0], a[1], a[2], b[0], b[1], b[2], e, s * w, c[0], c[1], c[2], c[3]); } }
    const p = this.program('line', VS_LINE, FS_LINE); gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniform2f(p.u('uPx'), px[0], px[1]);
    gl.bindVertexArray(this.lineVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, 0, v.length / 12); gl.enable(gl.DEPTH_TEST);
  }
}
export type Line = { points: (readonly number[])[]; color: string; width?: number; alpha?: number; dash?: boolean };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
