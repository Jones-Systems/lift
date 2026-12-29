// Draws the shared 3D person on one canvas, in plain clothes and even light, on nothing but a floor shadow. WebGL2, web only.
// Adapted from variants/d/body/renderer.ts: no mat, scenery, muscle colours or toy face, and it can draw into a part of its canvas.
import type { Body } from '../../../shared/figure3d/body';
import { PLATE, STRIDE, type Track } from '../../../shared/figure3d/track';
import type { PlayerFrame } from '../../../shared/figure3d/player';
import type { Figure } from '../../../../variants/d/body/asset';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from '../../../../variants/d/body/mat';
import type { Look } from '../tokens';
import { buildSurface, dressGLSL, EYE, HEM, SHOE_TOP, SOCK_TOP, SWELL, swell, WAIST, type Shape } from './surface';

export type View = { /** Device-independent pixels inside the canvas, from the top left. */ x: number; y: number; w: number; h: number; yaw: number; pitch: number; zoom: number; /** Moves the picture up by this share of the view's height, to leave room for words below. */ rise?: number; /** Look here instead of at the middle of the movement. */ focus?: number[]; /** Camera distance, when several views must show the body at one size. See `fit`. */ distance?: number; /** Moves the picture right by this share of the view's width. */ shift?: number };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;
const SHADOW = 2048;
const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
/**
 * How much lamplight reaches a point of the shadow map. The depths are compared here rather than by the graphics chip, because
 * Safari on some iPhone chips answers "in shadow" for everything when the chip is asked.
 */
const LIT = `
float open1(vec2 u, float z){ return step(z,texture(uSM,u).r); }
float lit(vec3 q){ vec2 p=q.xy*SIDE-.5, f=fract(p), a=(floor(p)+.5)/SIDE; float e=1./SIDE; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }`.replaceAll('SIDE', SHADOW.toFixed(1));
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2];
out vec3 vPos, vNor, vRest; out float vAo, vArm, vHead; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vec3 at=aPos;
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // Averaging matrices flattens a twisted limb like a sweet wrapper. The forearm turns its palm by up to 160 degrees,
  // so there the rotations are averaged instead. Its core stays on the straight line from elbow to wrist (uFore): the two
  // forearm bones turn about different centres, and averaging where they put it would bow the arm outward.
  if(aExtra.z>.5){
    vec3 side=vec3(aPos.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aPos.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Skin that lies against skin at rest is open to the light once the bones that hold it turn apart, as in a lifted arm's pit.
  // Averaging turns that disagree shrinks the matrix, so its size tells how far apart they are.
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=aPos; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)); vArm=aExtra.z; vHead=aExtra.w; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes and face stay put as it moves.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vArm, vHead; in vec4 vShadow;
uniform vec3 uEye, uL, uSkin, uLip, uHair, uFace, uTop, uTrim, uShorts, uSock, uShoe, uSole, uShade, uRim; uniform sampler2D uSM; out vec4 col;
DRESS
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float into(float d){ float w=fwidth(d)*.8+.0004; return 1.-smoothstep(-w,w,d); }
float band(float d, float a, float b){ return into(a-d)*into(d-b); }
${LIT}
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0014; float s=lit(q); for(int k=0;k<4;k++) s+=lit(q+vec3(vec2(k%2==0?-1.:1.,k<2?-1.:1.)*.0015,0)); return s/5.; }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor), H=normalize(uL+V); float sh=mix(1.,shade(),smoothstep(0.,.3,dot(N,uL)));
  float shorts=edge(HEM,p.y)*(1.-edge(WAIST,p.y))*step(vArm,.5), dTop=teeAt(p,vArm), top=into(dTop), hair=vHead>.5?into(hairAt(p)):0., shoe=1.-edge(SHOE,p.y), sock=(1.-edge(SOCK,p.y))*(1.-shoe);
  vec3 base=uSkin;
  // A plain adult face: eyes, brows and lips in quiet tones over the sculpted nose and mouth.
  if(vHead>.5&&p.z>.06){ vec2 q=vec2(abs(p.x),p.y)-vec2(EYE).xy; float open=max(length(q/vec2(.0118,.0054))-1.,q.y-.0036); base=mix(base,vec3(.78,.74,.70),into(open*.005)); base=mix(base,uFace,into(max(length(q-vec2(0.,.0004))-.0058,open*.005)));
    base=mix(base,uFace,into(max(abs(length(q/vec2(.0126,.0058))-1.)*.006-.0009,-q.y+.0012))*.75); base=mix(base,uHair,into(max(abs(q.y-.0225+9.*(q.x-.002)*(q.x-.002))-.0021,abs(q.x-.001)-.0135))*.72);
    base=mix(base,uLip,(1.-smoothstep(.55,1.,length(vec2(p.x/.022,(p.y-1.5035)/.0065))))*.6); }
  base=mix(base,uShorts,shorts); base=mix(base,uTop,top); base=mix(base,uTrim,top*band(dTop,-.012,0.));
  base=mix(base,uSock,sock); base=mix(base,uShoe,shoe); base=mix(base,uSole,shoe*(1.-edge(.02,p.y))); base=mix(base,uHair,hair);
  float cloth=max(shorts,top);
  // Light and shade are two tints of the same colour, so nothing on the figure ever turns grey.
  float d=smoothstep(-.55,.8,dot(N,uL))*mix(.42,1.,sh), ao=smoothstep(-.25,.75,vAo), f=1.-max(dot(N,V),0.);
  vec3 c=base*mix(uShade,vec3(1.04,1.03,1.015),d*mix(.55,1.,ao));
  c+=uRim*pow(f,3.)*(.16+.14*N.y); c+=pow(max(dot(N,H),0.),14.)*sh*mix(.08,.02,max(cloth,hair));
  col=vec4(c,1.);
}`.replace('DRESS', () => dressGLSL).replaceAll('HEM', HEM.toFixed(4)).replace('WAIST', WAIST.toFixed(4)).replace('SHOE', SHOE_TOP.toFixed(4)).replace('SOCK', SOCK_TOP.toFixed(4)).replace('vec2(EYE).xy', `vec2(${EYE.slice(0, 2).map((x) => x.toFixed(4))})`);
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye; uniform float uFlat, uAlpha, uShadow; uniform sampler2D uSM; out vec4 col;${LIT}
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=vShadow.xyz*.5+.5; float s=uShadow>0.?mix(1.,lit(vec3(q.xy,q.z-.002)),uShadow):1.; float d=clamp(dot(n,uL)*.6+.4,0.,1.)*mix(.6,1.,s); vec3 c=uColor*mix(.45+.85*d,1.,uFlat)+(1.-uFlat)*.35*pow(max(dot(n,normalize(uL+V)),0.),40.)*s; float rim=pow(1.-abs(dot(n,V)),3.); col=vec4(c,mix(min(1.,uAlpha+rim*.35),1.,step(.99,uAlpha))); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk; uniform float uShade; uniform vec4 uFeet[2]; out vec4 col;${LIT}
void main(){ float r=length(vP), a=0.;
 { vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) s+=open1(q.xy+vec2(x,y)*.0026,q.z-.0008); a=max(a,(1.-s/25.)*uShade*(1.-smoothstep(1.1,2.6,r))); }
 for(int i=0;i<2;i++){ vec2 d=vP-uFeet[i].xy; float c=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z; a+=c*uShade*(1.-a); }
 col=vec4(uInk*a,a); }`;
const VS_BG = `#version 300 es
precision highp float; out vec2 vP; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vP=p; gl_Position=vec4(p*2.-1.,.99999,1.); }`;
/** One tone, a little lighter behind the person. */
const FS_BG = `#version 300 es
precision highp float; in vec2 vP; uniform vec3 uTone, uGlow; uniform float uCover, uTall; out vec4 col;
void main(){ vec2 p=vec2(vP.x-.5,(vP.y-.46)*uTall); col=vec4(mix(uGlow,uTone,smoothstep(0.,.62,length(p))),uCover); }`;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

export class FormRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private readonly figure: Figure;
  private readonly body: Body;
  private programs = new Map<string, Prog>();
  private forms = new Map<string, WebGLVertexArrayObject>(); private boneBuf!: WebGLBuffer; private weightBuf!: WebGLBuffer; private indexBuf!: WebGLBuffer;
  private cyl!: Mesh; private box!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private palette: Float32Array;
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 };
  private lost = false;
  look: Look; shape: Shape; scale = 1;
  private shown: Track | null = null;
  onLost?: () => void; onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, figure: Figure, body: Body, look: Look, shape: Shape) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.figure = figure; this.body = body; this.look = look; this.shape = shape;
    this.palette = new Float32Array(body.names.length * 16);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.forms.clear();
    const { figure } = this, buffer = (data: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    this.boneBuf = buffer(figure.bones as BufferSource); this.weightBuf = buffer(figure.weights as BufferSource);
    this.indexBuf = gl.createBuffer()!; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices as BufferSource, gl.STATIC_DRAW);
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.quad = this.mesh(plane());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }
  /** All builds share the skeleton, weights and triangles. */
  private form(shape: Shape): WebGLVertexArrayObject {
    const id = JSON.stringify(shape), hit = this.forms.get(id); if (hit) return hit;
    const gl = this.gl, f = buildSurface(this.figure, this.body.names, shape), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const put = (at: number, n: number, b: WebGLBuffer) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); };
    [f.pos, f.nor, f.extra].forEach((data, i) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); put([0, 3, 5][i], i === 2 ? 4 : 3, b); });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boneBuf); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.weightBuf); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bindVertexArray(null);
    this.forms.set(id, vao); return vao;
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

  /** How the camera frames the whole rep. Runs when the pose on screen changes exercise, never before. */
  private setTrack(track: Track): void {
    this.shown = track;
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.2; b.z0 -= 0.14; b.z1 += 0.16; b.r += 0.14;
    if (track.hasBar) { let top = 0; for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; top = Math.max(top, track.data[o + 1]); b.z0 = Math.min(b.z0, track.data[o + 2] - 0.24); b.z1 = Math.max(b.z1, track.data[o + 2] + 0.24); } b.y1 = Math.max(b.y1, top + 0.24); b.r = Math.max(b.r, 0.46); }
    this.bounds = b;
  }
  /** Brings the framing in line with a frame. `render` does this too; call it first when cameras depend on `fit`. */
  follow(frame: PlayerFrame): void { if (!this.lost && frame.track && frame.track !== this.shown) this.setTrack(frame.track); }

  /** Elbow and wrist centres of both arms in the frame being drawn. */
  private readonly fore = new Float32Array(12);
  /** How far the trapezius swells on each side in the frame being drawn. */
  private readonly swell = new Float32Array(6);
  private writePose(row: Float32Array): void {
    // The body was sculpted with its arms a little out and its palms turned in, the middle of what joints do, so skin
    // stretches least. The engine counts from its own rest pose; `bind` is the step between the two.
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
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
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
    const lens = perspective(fov, aspect, Math.max(0.1, dist - 5), dist + 9); lens[9] -= 2 * (v.rise ?? 0); lens[8] -= 2 * (v.shift ?? 0);
    return { vp: mulM(lens, lookAt(eye, c)), eye };
  }

  render(frame: PlayerFrame, views: readonly View[]): void {
    const gl = this.gl, track = frame.track; if (this.lost || !track) return;
    const W = Math.round(this.canvas.clientWidth * this.scale), H = Math.round(this.canvas.clientHeight * this.scale);
    if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.follow(frame); this.writePose(frame.row);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
    views.forEach((v) => {
      const x = Math.round(v.x * this.scale), w = Math.round(v.w * this.scale), h = Math.round(v.h * this.scale), y = H - Math.round(v.y * this.scale) - h;
      if (w < 2 || h < 2) return;
      // The lamp stands to the left of the camera and goes round with it, as in a studio with the figure on a turntable.
      // One lamp lights the body and casts the shadow, so the two always agree and the side you look at is always lit.
      const look = this.look, body = this.form(this.shape), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm3([-0.46 * cy + 0.52 * sy, 0.84, 0.46 * sy + 0.52 * cy]);
      const svp = this.shadow(track, frame.row, body, L);
      gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      const { vp, eye } = this.camera(v);
      const bg = this.program('bg', VS_BG, FS_BG), backdrop = (cover: number) => { gl.useProgram(bg.p); gl.uniform3fv(bg.u('uTone'), rgb(look.tone)); gl.uniform3fv(bg.u('uGlow'), rgb(look.glow)); gl.uniform1f(bg.u('uTall'), h / w); gl.uniform1f(bg.u('uCover'), cover); gl.bindVertexArray(this.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      gl.depthMask(false); backdrop(1); gl.depthMask(true);
      if (v.pitch > -0.02) this.floor(track, frame.row, vp, svp, look);
      const surf = this.program('body', VS, FS_BODY); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L); gl.uniform1i(surf.u('uSM'), 1);
      for (const [n, c] of [['uSkin', look.skin], ['uLip', look.lip], ['uHair', look.hair], ['uFace', look.face], ['uTop', look.top], ['uTrim', look.trim], ['uShorts', look.shorts], ['uSock', look.sock], ['uShoe', look.shoe], ['uSole', look.sole], ['uShade', look.shadeTint], ['uRim', look.rim]]) gl.uniform3fv(surf.u(n), rgb(c));
      this.draw(surf, body, vp, svp);
      this.props(track, frame.row, vp, svp, L, eye, look);
      // Between exercises the whole picture, body, equipment and shadow together, goes back into the background.
      if (frame.opacity < 1) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); backdrop(1 - frame.opacity); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
    });
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }
  /** Draws the shadow map for one lamp, fitted round everything that can cast a shadow, the whole bar included. */
  private shadow(track: Track, row: Float32Array, body: WebGLVertexArrayObject, L: number[]): M4 {
    const gl = this.gl, b = this.bounds, wide = Math.max(b.r, track.hasBar ? 1.34 : 0, track.hasFixedBar ? 0.78 : 0), c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-wide, wide]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.scissor(0, 0, SHADOW, SHADOW); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS, FS_FLAT); gl.useProgram(cast.p); this.draw(cast, body, svp, svp); this.props(track, row, svp, svp, L, [0, 0, 0], null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private jointAt(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }
  private draw(p: Prog, body: WebGLVertexArrayObject, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, this.figure.indices.length, gl.UNSIGNED_INT, 0);
  }
  private floor(track: Track, row: Float32Array, vp: M4, svp: M4, look: Look): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), c = (this.bounds.z0 + this.bounds.z1) / 2; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), rgb(look.shadow)); gl.uniform1f(p.u('uShade'), look.shade);
    const feet = new Float32Array(8); ['footL', 'footR'].forEach((n, i) => { const o = this.body.names.indexOf(n) * STRIDE + 4, t = this.body.names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2 - c, Math.max(0, 1 - row[t + 1] * 6), 160], i * 4); });
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  private props(track: Track, row: Float32Array, vp: M4, svp: M4, L: number[], eye: number[], look: Look | null): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, depth = !look, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP), x = track.bones * STRIDE; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), depth ? 0 : 1); gl.uniform1f(p.u('uFlat'), 0.35);
    type Part = 'steel' | 'plate' | 'plateInner' | 'bench'; const put = (m: Mesh, mat: M4, part: Part, alpha = 1) => { gl.uniform3fv(p.u('uColor'), look ? rgb(look[part]) : [0, 0, 0]); gl.uniform1f(p.u('uAlpha'), alpha); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    const X = [1, 0, 0], late: (() => void)[] = [];
    if (track.hasBar) {
      const [, y, z] = [0, row[x + 1], row[x + 2]];
      // The bar curves from the hands out; sleeves and plates tilt with it.
      const bend = row[x + 23], drop = (at: number) => { const k = Math.max(0, Math.abs(at) - 0.18) / 0.52; return bend * k * k * (1.5 - 0.5 * Math.min(k, 1)); };
      const cuts = [-1.05, -0.66, -0.5, -0.34, -0.18, 0.18, 0.34, 0.5, 0.66, 1.05];
      for (let i = 0; i + 1 < cuts.length; i += 1) { const [a, b] = [cuts[i], cuts[i + 1]], ya = Math.abs(a) > 1 ? y - drop(0.7) - (drop(0.7) - drop(0.64)) * 5.8 : y - drop(a), yb = Math.abs(b) > 1 ? y - drop(0.7) - (drop(0.7) - drop(0.64)) * 5.8 : y - drop(b), l = Math.hypot(b - a, yb - ya); put(this.cyl, placeAlong([(a + b) / 2, (ya + yb) / 2, z], [(b - a) / l, (yb - ya) / l, 0], [l / 2 + 0.001, 0.015, 0.015]), 'steel'); }
      // From the side a plate would hide the lift, so it thins to a rim exactly as the camera comes round.
      const side = Math.abs(eye[0]) / (Math.hypot(eye[0], eye[1] - y, eye[2] - z) || 1), a = depth ? 1 : 1 - 0.78 * smooth(0.72, 0.96, side);
      for (const s of [-1, 1]) {
        const tilt = (drop(0.7) - drop(0.64)) / 0.06, N = norm3([s, -tilt, 0]), on = (at: number) => [s * at, y - drop(0.7) - tilt * (at - 0.7), z];
        put(this.cyl, placeAlong(on(0.86), N, [0.2, 0.026, 0.026]), 'steel', a); put(this.cyl, placeAlong(on(0.665), N, [0.012, 0.042, 0.042]), 'steel', a);
        late.push(() => { put(this.cyl, placeAlong(on(0.70), N, [0.027, PLATE, PLATE]), 'plate', a); put(this.cyl, placeAlong(on(0.70), N, [0.03, 0.105, 0.105]), 'plateInner', a); put(this.cyl, placeAlong(on(0.755), N, [0.022, 0.15, 0.15]), 'plate', a); put(this.cyl, placeAlong(on(0.755), N, [0.025, 0.07, 0.07]), 'plateInner', a); });
      }
    }
    if (track.hasFixedBar) put(this.cyl, placeAlong([0, row[x + 16], row[x + 17]], X, [0.75, 0.016, 0.016]), 'steel');
    for (let i = 0; i < track.bells; i += 1) { const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]]; put(this.cyl, placeAlong(at, d, [0.075, 0.015, 0.015]), 'steel'); for (const s of [-1, 1]) put(this.cyl, placeAlong([at[0] + d[0] * s * 0.1, at[1] + d[1] * s * 0.1, at[2] + d[2] * s * 0.1], d, [0.036, 0.058, 0.058]), 'plate'); }
    if (track.bench) { const { height: h, from, to } = track.bench, c = (from + to) / 2, l = (to - from) / 2; put(this.box, placeAlong([0, h - 0.035, c], X, [0.14, 0.035, l + 0.09]), 'bench'); for (const z of [from + 0.12, to - 0.05]) put(this.box, placeAlong([0, (h - 0.07) / 2, z], X, [0.03, (h - 0.07) / 2, 0.03]), 'steel'); }
    if (late.length) { if (!depth) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } for (const f of late) f(); gl.disable(gl.BLEND); }
  }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
