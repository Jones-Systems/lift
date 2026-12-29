// Draws one pose of the 3D person on a clear canvas, so the screen's own light shows behind them. WebGL2, so web only.
// Adapted from Open Mat 3D (skinning, light and shadow are the same); clothes, face and equipment are Tempo's.
import type { Body } from '../../../features/shared/figure3d/body';
import { STRIDE, type Track } from '../../../features/shared/figure3d/track';
import type { Figure } from './asset';
import { HEAD_SCALE, type Look } from './looks.tokens';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './mat';
import type { Scene } from './moves';
import { ADULT, buildSurface, dressGLSL, EYE, SHOE_TOP, SOCK_TOP, SWELL, swell } from './surface';

export type View = { /** Size in device-independent pixels. */ w: number; h: number; yaw: number; pitch: number };
type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;
const SHADOW = 2048;
/** The head grows about the top of the neck. */
const NECK = [0, 1.485, 0.02];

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
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform float uBreath;
out vec3 vPos, vNor, vRest; out float vAo, vArm, vHead; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vec3 at=mix(aPos,NECK+(aPos-NECK)*HEAD,aExtra.w);
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // A breath lifts the ribs a little, most at the front of the chest.
  if(uBreath>0.&&aExtra.z<.5){ vec3 c=(at-vec3(0.,1.25,.07))/vec3(.19,.17,.15); vPos+=(vNor+vec3(0.,.5,0.))*uBreath*exp(-dot(c,c)); }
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
}`.replaceAll('NECK', vec3(NECK)).replaceAll('HEAD', HEAD_SCALE.toFixed(3)).replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes and face stay put as it moves.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vArm, vHead; in vec4 vShadow;
uniform vec3 uEye, uL, uSkin, uBlush, uHair, uIris, uWhite, uTop, uTrim, uTrousers, uSock, uShoe, uSole, uShade, uRim; uniform sampler2D uSM; out vec4 col;
DRESS
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float into(float d){ float w=fwidth(d)*.8+.0004; return 1.-smoothstep(-w,w,d); }
float soft(float d, float w){ return 1.-smoothstep(-w,w,d); }
float speck(vec3 i){ return fract(sin(dot(i,vec3(12.9898,78.233,37.719)))*43758.5453); }
float grain(vec3 q){ vec3 i=floor(q), f=fract(q); f*=f*(3.-2.*f); vec2 e=vec2(0.,1.);
  return mix(mix(mix(speck(i),speck(i+e.yxx),f.x),mix(speck(i+e.xyx),speck(i+e.yyx),f.x),f.y),mix(mix(speck(i+e.xxy),speck(i+e.yxy),f.x),mix(speck(i+e.xyy),speck(i+e.yyy),f.x),f.y),f.z); }
${LIT}
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0014; float s=lit(q); for(int k=0;k<4;k++) s+=lit(q+vec3(vec2(k%2==0?-1.:1.,k<2?-1.:1.)*.0015,0)); return s/5.; }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor), H=normalize(uL+V); float sh=mix(1.,shade(),smoothstep(0.,.3,dot(N,uL)));
  float dTee=teeAt(p,vArm), tee=into(dTee), hair=0., strand=0., shoe=1.-edge(SHOE,p.y), sock=(1.-edge(SOCK,p.y))*(1.-shoe), legs=step(vArm,.5)*edge(SOCK,p.y)*(1.-edge(.95,p.y));
  // Cropped hair thins out over the temples and nape and has a soft, uneven line at the forehead.
  if(vHead>.5&&p.y>1.46){ float top=smoothstep(1.58,1.66,p.y), front=smoothstep(.02,.07,p.z), w=mix(.017,.007,front);
    strand=grain(p*vec3(260.,70.,mix(260.,70.,top)))*.65+grain(p*vec3(520.,150.,mix(520.,150.,top))+7.)*.35;
    hair=1.-smoothstep(-w,w*.45,hairAt(p)+(strand-.5)*w*1.3); }
  vec3 base=uSkin;
  if(vHead>.5&&p.z>.05){
    // A quiet face: eyes under lids, brows, lips and a little warmth in the cheeks, no larger than life.
    vec2 q=vec2(abs(p.x),p.y)-EYES; float cheek=length((q-vec2(.012,-.036))/vec2(.022,.017)); base=mix(base,uBlush,(1.-smoothstep(.2,1.,cheek))*.3);
    float lens=max(length((q-vec2(0.,-.0095))/vec2(.0165,.0135))-1.,length((q-vec2(0.,.0095))/vec2(.0165,.0135))-1.); base=mix(base,uShade*uSkin,soft(lens-.22,.2)*.55); base=mix(base,uWhite*.86,soft(lens*.01,.0009));
    base=mix(base,uIris,soft(length(q-vec2(0.,.0004))-.0043,.0009)*soft(lens*.01,.0009));
    float brow=max(abs(q.y-.0185+9.*(q.x-.001)*(q.x-.001))-.0022,abs(q.x-.0015)-.0125); base=mix(base,mix(uHair,uIris,.35),soft(brow,.0016)*.75);
    float lips=length(vec2(p.x/.0225,(p.y-1.5015)/.0062))-1.; base=mix(base,uBlush*.86,soft(lips*.006,.0018)*.55); }
  base=mix(base,uTrousers,legs); base=mix(base,uTop,tee); base=mix(base,uTrim,tee*soft(-dTee-.011,.0008));
  base=mix(base,uSock,sock); base=mix(base,uShoe,shoe); base=mix(base,uSole,shoe*(1.-edge(.02,p.y))); base=mix(base,uHair*(.74+.5*strand),hair*.97);
  float cloth=max(legs,tee);
  // Light and shade are two tints of the same colour, so nothing on the figure ever turns grey.
  float d=smoothstep(-.6,.85,dot(N,uL))*mix(.5,1.,sh), ao=smoothstep(-.25,.75,vAo), f=1.-max(dot(N,V),0.);
  vec3 c=base*mix(uShade,vec3(1.04,1.03,1.01),d*mix(.62,1.,ao));
  c+=uRim*pow(f,3.)*(.14+.16*N.y); c+=pow(max(dot(N,H),0.),18.)*sh*mix(.07,.015,max(cloth,hair));
  col=vec4(c,1.);
}`.replace('DRESS', () => dressGLSL).replace('SHOE', SHOE_TOP.toFixed(4)).replaceAll('SOCK', SOCK_TOP.toFixed(4)).replace('EYES', `vec2(${EYE.slice(0, 2).map((x) => x.toFixed(4))})`);
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye; uniform float uFlat, uShadow; uniform sampler2D uSM; out vec4 col;${LIT}
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=vShadow.xyz*.5+.5; float s=uShadow>0.?mix(1.,lit(vec3(q.xy,q.z-.002)),uShadow):1.; float d=clamp(dot(n,uL)*.6+.4,0.,1.)*mix(.6,1.,s); vec3 c=uColor*mix(.45+.85*d,1.,uFlat)+(1.-uFlat)*.35*pow(max(dot(n,normalize(uL+V)),0.),40.)*s; col=vec4(c,1.); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk; uniform float uShade; uniform vec4 uFeet[2]; out vec4 col;${LIT}
void main(){ float r=length(vP), a; vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++) s+=open1(q.xy+vec2(x,y)*.0036,q.z-.0008); a=(1.-s/49.)*uShade*(1.-smoothstep(.8,2.,r));
 for(int i=0;i<2;i++){ vec2 d=vP-uFeet[i].xy; float c=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z; a+=c*uShade*(1.-a); }
 col=vec4(uInk*a,a); }`;
const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

export class PersonRenderer {
  readonly canvas: HTMLCanvasElement; scale = 1;
  onRestored?: () => void;
  private gl!: WebGL2RenderingContext; private readonly figure: Figure; private readonly body: Body;
  private programs = new Map<string, Prog>(); private skin!: WebGLVertexArrayObject;
  private cyl!: Mesh; private box!: Mesh; private quad!: Mesh; private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private readonly palette: Float32Array; private readonly surface: ReturnType<typeof buildSurface>; private readonly rooms = new Map<Scene, Bounds>(); private lost = false;
  /** Elbow and wrist centres of both arms, and how far the trapezius swells on each side, in the frame being drawn. */
  private readonly fore = new Float32Array(12); private readonly swell = new Float32Array(6);

  constructor(canvas: HTMLCanvasElement, figure: Figure, body: Body) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.figure = figure; this.body = body; this.palette = new Float32Array(body.names.length * 16); this.surface = buildSurface(figure, body.names, ADULT);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear();
    const { figure } = this, f = this.surface, buffer = (data: ArrayBufferView) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as unknown as BufferSource, gl.STATIC_DRAW); return b; };
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.quad = this.mesh(plane());
    this.skin = gl.createVertexArray()!; gl.bindVertexArray(this.skin);
    [[0, 3, f.pos], [3, 3, f.nor], [5, 4, f.extra]].forEach(([at, n, data]) => { buffer(data as Float32Array); gl.enableVertexAttribArray(at as number); gl.vertexAttribPointer(at as number, n as number, gl.FLOAT, false, 0, 0); });
    buffer(figure.bones); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    buffer(figure.weights); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null);
    const texture = (kind: number, w: number, h: number) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    this.boneTex = texture(gl.RGBA32F, this.body.names.length * 4, 1); this.shadowTex = texture(gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  private mesh(m: { v: number[]; i: number[] }): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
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

  /** Room the whole rep needs, equipment included, so the person never changes size while moving. */
  private room(scene: Scene): Bounds {
    const hit = this.rooms.get(scene); if (hit) return hit;
    const { track } = scene, b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 }, row = new Float32Array(track.row);
    const take = (x: number, y: number, z: number, pad: number) => { b.y1 = Math.max(b.y1, y + pad); b.z0 = Math.min(b.z0, z - pad); b.z1 = Math.max(b.z1, z + pad); b.r = Math.max(b.r, Math.abs(x) + pad); };
    for (let s = 0; s < track.samples; s += 6) {
      row.set(track.data.subarray(s * track.row, (s + 1) * track.row));
      this.body.names.forEach((name, n) => take(row[n * STRIDE + 4], row[n * STRIDE + 5], row[n * STRIDE + 6], name === 'head' ? 0.13 : /^(foot|toe)/.test(name) ? 0.05 : 0.08));
      for (const bell of scene.bells(row)) take(...bell.at, 0.1);
    }
    for (const { at, half } of scene.blocks) for (const k of [-1, 1]) take(Math.abs(at[0]) + half[0], at[1] + half[1], at[2] + k * half[2], 0);
    this.rooms.set(scene, b); return b;
  }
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


  private camera(b: Bounds, v: View): { vp: M4; eye: number[] } {
    const aspect = v.w / v.h, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), sp = Math.sin(v.pitch), cp = Math.cos(v.pitch);
    const depth = (b.z1 - b.z0) / 2, wide = Math.abs(cy) * b.r + Math.abs(sy) * depth, back = Math.abs(cy) * depth + Math.abs(sy) * b.r, tall = (b.y1 - b.y0) / 2 * cp + Math.abs(sp) * back;
    // As near as the whole box allows: someone on the floor, long and low, comes closer than the round estimate would let them.
    const slope = Math.tan(FOV / 2); let near = 0;
    for (const x of [-b.r, b.r]) for (const y of [-(b.y1 - b.y0) / 2, (b.y1 - b.y0) / 2]) for (const z of [-depth, depth]) {
      const along = (sy * x + cy * z) * cp + sp * y, side = Math.abs(cy * x - sy * z), up = Math.abs(cp * y - sp * (sy * x + cy * z));
      near = Math.max(near, along + Math.max(up, side / aspect) / slope);
    }
    const dist = Math.min((Math.max(tall, wide / aspect) / slope + back * 0.6) * 1.05, near * 1.02), c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2];
    const eye = [c[0] + sy * cp * dist, c[1] + sp * dist, c[2] + cy * cp * dist];
    return { vp: mulM(perspective(FOV, aspect, Math.max(0.1, dist - 5), dist + 9), lookAt(eye, c)), eye };
  }

  render(scene: Scene, row: Float32Array, v: View, look: Look, breath = 0): void {
    const gl = this.gl; if (this.lost) return;
    const W = Math.round(v.w * this.scale), H = Math.round(v.h * this.scale); if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const b = this.room(scene); this.writePose(row);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    // The lamp stands to the left of the camera and goes round with it, so the side you look at is always lit.
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm3([-0.4 * cy + 0.62 * sy, 0.78, 0.4 * sy + 0.62 * cy]);
    const svp = this.shadow(scene, row, b, L);
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { vp, eye } = this.camera(b, v);
    this.floor(row, b, vp, svp, look);
    const surf = this.program('body', VS, FS_BODY); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L); gl.uniform1i(surf.u('uSM'), 1); gl.uniform1f(surf.u('uBreath'), breath);
    for (const [n, c] of [['uSkin', look.skin], ['uBlush', look.blush], ['uHair', look.hair], ['uIris', look.eye], ['uWhite', look.white], ['uTop', look.top], ['uTrim', look.trim], ['uTrousers', look.trousers], ['uSock', look.sock], ['uShoe', look.shoe], ['uSole', look.sole], ['uShade', look.shade], ['uRim', look.rim]]) gl.uniform3fv(surf.u(n), rgb(c));
    this.draw(surf, vp, svp);
    this.props(scene, row, vp, svp, L, eye, look);
    gl.bindVertexArray(null);
  }
  private shadow(scene: Scene, row: Float32Array, b: Bounds, L: number[]): M4 {
    const gl = this.gl, c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-b.r, b.r]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS, FS_FLAT); gl.useProgram(cast.p); this.draw(cast, svp, svp); this.props(scene, row, svp, svp, L, [0, 0, 0], null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private jointAt(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }
  private draw(p: Prog, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(this.skin); gl.drawElements(gl.TRIANGLES, this.figure.indices.length, gl.UNSIGNED_INT, 0);
  }
  /** Only the shadow is drawn: the floor itself is the screen. */
  private floor(row: Float32Array, b: Bounds, vp: M4, svp: M4, look: Look): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), c = (b.z0 + b.z1) / 2, { names } = this.body; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), rgb(look.shadow)); gl.uniform1f(p.u('uShade'), 0.42);
    const feet = new Float32Array(8); ['L', 'R'].forEach((S, i) => { const o = names.indexOf('foot' + S) * STRIDE + 4, t = names.indexOf('toe' + S) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2 - c, Math.max(0, 1 - row[t + 1] * 6), 130], i * 4); });
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  private props(scene: Scene, row: Float32Array, vp: M4, svp: M4, L: number[], eye: number[], look: Look | null): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, depth = !look, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP); gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), depth ? 0 : 1); gl.uniform1f(p.u('uFlat'), 0.35);
    const put = (m: Mesh, mat: M4, part: 'steel' | 'plate' | 'bench' | 'wood') => { gl.uniform3fv(p.u('uColor'), look ? rgb(look[part]) : [0, 0, 0]); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    for (const { at, dir } of scene.bells(row)) {
      const end = (k: number): number[] => at.map((x, i) => x + dir[i] * k);
      put(this.cyl, placeAlong(at, dir, [0.075, 0.015, 0.015]), 'steel');
      for (const s of [-1, 1]) { put(this.cyl, placeAlong(end(s * 0.1), dir, [0.034, 0.056, 0.056]), 'plate'); put(this.cyl, placeAlong(end(s * 0.103), dir, [0.034, 0.03, 0.03]), 'steel'); }
    }
    for (const { at, half, part } of scene.blocks) put(this.box, placeAlong(at, [1, 0, 0], half), part);
  }
}
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
