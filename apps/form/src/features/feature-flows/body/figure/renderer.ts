// Draws a pose on one clear canvas: a dressed adult in even light, with whatever they hold. WebGL2, so web only.
// Skinning, shadow and equipment come from Form's figure engine study. The clothes, the hair, the light, the straight side
// view, the paler second body and the tape round a part of the body are this design's. No muscles are marked: a camera
// cannot see them.
import type { Body } from '../../../shared/figure3d/body';
import { EXTRA, PLATE, STRIDE } from '../../../shared/figure3d/track';
import type { Figure } from './asset';
import { LOOK, type Look } from './look.tokens';
import { lookAt, mulM, ortho, placeAlong, type M4 } from './mat';
import type { Band, Solid } from './types';
import { buildSurface, dressGLSL, EYE, SHOE_TOP, SWELL, swell, TROUSER_HEM, WAIST, type Shape } from './surface';





export type Shot = {
  row: Float32Array; bar: boolean;
  /** A second body in one pale tone, behind the first. */ ghost?: Float32Array | null; ghostStrength?: number;
  /** Yaw -90 degrees is the side view, facing right. Pixels per metre and the place of the floor point under `focus` keep drawings exact. */
  yaw: number; pitch: number; perMetre: number; /** Canvas place, in points, of `focus`. */ x: number; y: number; focus: readonly number[];
  band?: Band | null; bandShown?: number; solids?: readonly Solid[]; breath?: number; opacity?: number;
};


const SHADOW = 2048;
/** Seen almost level, a long shadow is only a streak along the floor, so it is left out; the shade under the feet stays. */
const cast = (pitch: number) => Math.min(1, Math.max(0, (pitch - 0.06) / 0.1));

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
  vec3 at=aPos;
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
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes and the tape stay put as it moves.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vArm, vHead; in vec4 vShadow;
uniform vec3 uView, uL, uSkin, uHair, uTop, uTrousers, uShoe, uSole, uEyeInk, uShade, uRim, uTape; uniform vec4 uBand; uniform float uOpacity; uniform sampler2D uSM; out vec4 col;
DRESS
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float into(float d){ float w=fwidth(d)*.8+.0004; return 1.-smoothstep(-w,w,d); }
${LIT}
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0016; float s=lit(q); for(int k=0;k<8;k++){ float a=float(k)*.785; s+=lit(q+vec3(vec2(cos(a),sin(a))*(k%2==0?.0014:.0028),0)); } return s/9.; }
void main(){
  vec3 p=vRest, V=uView, N=normalize(vNor), H=normalize(uL+V); float sh=mix(1.,shade(),smoothstep(0.,.3,dot(N,uL)));
  float legs=edge(HEM,p.y)*(1.-edge(WAIST,p.y))*step(vArm,.5), dTop=shirtAt(p,vArm), top=into(dTop), hair=vHead>.5?1.-smoothstep(-.012,.006,hairAt(p)+.0035*sin(p.x*410.+p.y*260.)*sin(p.z*380.-p.y*190.)):0., shoe=1.-edge(SHOE,p.y);
  vec3 base=uSkin;
  // The sculpt gives the face its shape. Only the eyes and the brows are a little darker than the skin.
  if(vHead>.5&&p.z>.05){ vec2 q=vec2(abs(p.x),p.y)-vec2(EYE).xy; base=mix(base,uEyeInk,(1.-smoothstep(.7,1.15,length(q/vec2(.0135,.0052))))*.62);
    base=mix(base,uHair*.8,(1.-smoothstep(.55,1.2,length((q-vec2(.002,.0225+.1*(q.x)))/vec2(.0185,.0042))))*.6); base=mix(base,uSkin*vec3(.80,.62,.58),(1.-smoothstep(.5,1.2,length((p.xy-vec2(0.,1.5085+3.*p.x*p.x))/vec2(.023,.0052))))*.5); }
  base=mix(base,uTrousers,legs); base=mix(base,uTop,top); base=mix(base,uTop*.9,top*into(abs(dTop+.013)-.0008));
  base=mix(base,uShoe,shoe); base=mix(base,uSole,shoe*(1.-edge(.022,p.y))); base=mix(base,uHair,hair);
  float cloth=max(max(legs,top),max(hair,shoe));
  float d=smoothstep(-.6,.95,dot(N,uL))*mix(.5,1.,sh), ao=smoothstep(-.25,.8,vAo), f=1.-max(dot(N,V),0.), sky=.5+.5*N.y;
  vec3 c=base*mix(uShade,vec3(1.03,1.02,1.),d*mix(.6,1.,ao)); c*=mix(.86,1.04,sky);
  c=mix(c,base*mix(uShade,vec3(1.),.62+.3*smoothstep(0.,.09,p.y)),shoe*.75); c+=(uRim*pow(f,3.2)*(.20+.22*max(N.y,0.))+pow(max(dot(N,H),0.),18.)*sh*mix(.09,.012,cloth))*(1.-shoe);
  // The tape: a flat band that lies on the clothes, with a thin shadow under it.
  if(uBand.w>0.){ float t=uBand.x<.5?p.y-uBand.y:uBand.x<1.5?p.y-uBand.y:dot(p-vec3(.176,1.338,-.0045),vec3(.4295,-.9031,.0052))-uBand.y; bool on=uBand.x<.5?vArm<.5:uBand.x<1.5?(vArm<.5&&p.x>0.):(vArm>.5&&p.x>0.);
    if(on){ float half_=uBand.z; c*=1.-.35*(1.-smoothstep(half_,half_+.012,abs(t)))*uBand.w; float in_=into(abs(t)-half_)*uBand.w; vec3 tape=uTape*mix(.62,1.08,d)*(1.+.12*sky); c=mix(c,tape,in_); } }
  col=vec4(c,1.)*uOpacity;
}`.replace('DRESS', () => dressGLSL).replaceAll('HEM', TROUSER_HEM.toFixed(4)).replace('WAIST', WAIST.toFixed(4)).replace('SHOE', SHOE_TOP.toFixed(4)).replace('vec2(EYE).xy', `vec2(${EYE.slice(0, 2).map((x) => x.toFixed(4))})`);
/** The body to compare with: one tone, a little lighter at its edge, and nothing seen through it but the page. */
const FS_GHOST = `#version 300 es
precision highp float; in vec3 vPos, vNor, vRest; in float vAo, vArm, vHead; in vec4 vShadow; uniform vec3 uView, uTone; uniform float uStrength; out vec4 col;
void main(){ float f=1.-abs(dot(normalize(vNor),uView)); float a=uStrength*mix(.34,.95,smoothstep(.35,1.,f)); col=vec4(uTone*a,a); }`;
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uView; uniform float uFlat, uAlpha, uShadow, uOpacity; uniform sampler2D uSM; out vec4 col;${LIT}
void main(){ vec3 n=normalize(vNor), V=uView; vec3 q=vShadow.xyz*.5+.5; float s=uShadow>0.?mix(1.,lit(vec3(q.xy,q.z-.002)),uShadow):1.; float d=clamp(dot(n,uL)*.6+.4,0.,1.)*mix(.6,1.,s); vec3 c=uColor*mix(.45+.85*d,1.,uFlat)+(1.-uFlat)*.35*pow(max(dot(n,normalize(uL+V)),0.),40.)*s; float rim=pow(1.-abs(dot(n,V)),3.); float a=mix(min(1.,uAlpha+rim*.35),1.,step(.99,uAlpha))*uOpacity; col=vec4(c*a,a); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk; uniform float uShade; uniform vec4 uFeet[2]; out vec4 col;${LIT}
void main(){ float r=length(vP), a=0.;
 { vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++) s+=open1(q.xy+vec2(x,y)*.0032,q.z-.0008); a=(1.-s/49.)*uShade*(1.-smoothstep(.7,2.,r)); }
 for(int i=0;i<2;i++){ vec2 d=vP-uFeet[i].xy; float c=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z; a+=c*uShade*(1.-a); }
 col=vec4(uInk*a,a); }`;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

export class FormRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private programs = new Map<string, Prog>();
  private skin!: Mesh; private cyl!: Mesh; private box!: Mesh; private ring!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private readonly palette: Float32Array;
  private lost = false; private readonly look: Look = LOOK;
  /** Elbow and wrist centres of both arms, and how far the trapezius swells, in the pose being drawn. */
  private readonly fore = new Float32Array(12); private readonly swell = new Float32Array(6);
  scale = 1;
  onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, private readonly figure: Figure, private readonly body: Body, private readonly shape: Shape, private readonly saved: Float32Array | null = null) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.palette = new Float32Array(body.names.length * 16);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear();
    const { figure } = this, f = buildSurface(figure, this.body.names, this.shape, this.saved), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const buffer = (data: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); };
    for (const [at, n, data] of [[0, 3, f.pos], [3, 3, f.nor], [5, 4, f.extra]] as const) { buffer(data as BufferSource); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); }
    buffer(figure.bones as BufferSource); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    buffer(figure.weights as BufferSource); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.skin = { vao, count: figure.indices.length };
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.ring = this.mesh(hoop(72)); this.quad = this.mesh(plane());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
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
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }

  /** A camera with no perspective: one metre is the same length everywhere, so lines laid over the picture are exact. */
  private camera(s: Shot, W: number, H: number): { vp: M4; view: number[] } {
    const cp = Math.cos(s.pitch), view = [Math.sin(s.yaw) * cp, Math.sin(s.pitch), Math.cos(s.yaw) * cp], f = s.focus, eye = [f[0] + view[0] * 6, f[1] + view[1] * 6, f[2] + view[2] * 6];
    const lens = ortho(W / 2 / s.perMetre, H / 2 / s.perMetre, 0.5, 14); lens[12] += s.x / W * 2 - 1; lens[13] += 1 - s.y / H * 2;
    return { vp: mulM(lens, lookAt(eye, [...f])), view };
  }

  render(s: Shot): void {
    const gl = this.gl; if (this.lost) return;
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight, w = Math.round(W * this.scale), h = Math.round(H * this.scale); if (w < 2 || h < 2) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const { vp, view } = this.camera(s, W, H), cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), look = this.look, opacity = s.opacity ?? 1;
    // One lamp, high and a little to the left of the camera, as light from a tall window. It lights and it casts the shadow.
    const L = norm3([-0.42 * cy + 0.55 * sy, 0.86, 0.42 * sy + 0.55 * cy]);
    this.writePose(s.row); const svp = this.shadow(s, L);
    gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (s.ghost && (s.ghostStrength ?? 1) > 0.01) {
      this.writePose(s.ghost); const g = this.program('ghost', VS, FS_GHOST); gl.useProgram(g.p); gl.uniform3fv(g.u('uView'), view); gl.uniform3fv(g.u('uTone'), rgb(look.ghost)); gl.uniform1f(g.u('uStrength'), (s.ghostStrength ?? 1) * opacity);
      this.draw(g, vp, svp); gl.clear(gl.DEPTH_BUFFER_BIT); this.writePose(s.row);
    }
    if (s.pitch > -0.02) this.floor(s, vp, svp, opacity);
    const p = this.program('body', VS, FS_BODY); gl.useProgram(p.p); gl.uniform3fv(p.u('uView'), view); gl.uniform3fv(p.u('uL'), L); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uOpacity'), opacity); gl.uniform1f(p.u('uBreath'), s.breath ?? 0);
    for (const [n, c] of [['uSkin', look.skin], ['uHair', look.hair], ['uTop', look.top], ['uTrousers', look.trousers], ['uShoe', look.shoe], ['uSole', look.sole], ['uEyeInk', look.eye], ['uShade', look.shade], ['uRim', look.rim], ['uTape', look.tape]] as const) gl.uniform3fv(p.u(n), rgb(c));
    const b = s.band; gl.uniform4f(p.u('uBand'), b?.on === 'arm' ? 2 : b?.on === 'thigh' ? 1 : 0, b?.at ?? 0, 0.0085, b ? s.bandShown ?? 1 : 0);
    this.draw(p, vp, svp); this.props(s, vp, svp, L, view, opacity, false);
    gl.bindVertexArray(null);
  }
  /** Draws the shadow map, fitted round everything that can cast a shadow. */
  private shadow(s: Shot, L: number[]): M4 {
    const gl = this.gl, wide = s.bar ? 1.34 : 0.55, c = [0, 0.95, 0], view = lookAt([L[0] * 4.5, c[1] + L[1] * 4.5, L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-wide, wide]) for (const y of [0, 1.85]) for (const z of [-0.65, 0.65]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS, FS_FLAT); gl.useProgram(cast.p); this.draw(cast, svp, svp); this.props(s, svp, svp, L, [0, 0, 1], 1, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private jointAt(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }
  private draw(p: Prog, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(this.skin.vao); gl.drawElements(gl.TRIANGLES, this.skin.count, gl.UNSIGNED_INT, 0);
  }
  private floor(s: Shot, vp: M4, svp: M4, opacity: number): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), row = s.row, names = this.body.names; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, 0); gl.uniform3fv(p.u('uInk'), rgb(this.look.shadow)); gl.uniform1f(p.u('uShade'), this.look.shadowStrength * opacity * cast(s.pitch));
    const feet = new Float32Array(8); ['footL', 'footR'].forEach((n, i) => { const o = names.indexOf(n) * STRIDE + 4, t = names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2, 1, 130], i * 4); });
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  private props(s: Shot, vp: M4, svp: M4, L: number[], view: number[], opacity: number, depth: boolean): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, look = this.look, row = s.row, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP), x = row.length - EXTRA; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uView'), view); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), depth ? 0 : 1); gl.uniform1f(p.u('uOpacity'), opacity);
    const put = (m: Mesh, mat: M4, color: string, alpha = 1, flat = 0.3) => { gl.uniform3fv(p.u('uColor'), rgb(color)); gl.uniform1f(p.u('uFlat'), flat); gl.uniform1f(p.u('uAlpha'), alpha); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    if (opacity < 1 && !depth) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    if (!depth) for (const o of s.solids ?? []) put(o.kind === 'box' ? this.box : this.cyl, placeAlong([...o.at], [...(o.dir ?? [1, 0, 0])], [...o.size]), o.color, 1, o.flat);
    if (s.bar) {
      const y = row[x + 1], z = row[x + 2], late: (() => void)[] = [];
      // The bar curves from the hands out; sleeves and plates tilt with it.
      const bend = row[x + 23], drop = (at: number) => { const k = Math.max(0, Math.abs(at) - 0.18) / 0.52; return bend * k * k * (1.5 - 0.5 * Math.min(k, 1)); };
      const cuts = [-1.05, -0.66, -0.5, -0.34, -0.18, 0.18, 0.34, 0.5, 0.66, 1.05];
      for (let i = 0; i + 1 < cuts.length; i += 1) { const [a, b] = [cuts[i], cuts[i + 1]], ya = Math.abs(a) > 1 ? y - drop(0.7) - (drop(0.7) - drop(0.64)) * 5.8 : y - drop(a), yb = Math.abs(b) > 1 ? y - drop(0.7) - (drop(0.7) - drop(0.64)) * 5.8 : y - drop(b), l = Math.hypot(b - a, yb - ya); put(this.cyl, placeAlong([(a + b) / 2, (ya + yb) / 2, z], [(b - a) / l, (yb - ya) / l, 0], [l / 2 + 0.001, 0.015, 0.015]), look.steel); }
      // From the side a plate would hide the head and the shoulders, so of the near one only its thin edge is drawn.
      const turned = Math.abs(view[0]), a = depth ? 1 : 1 - smooth(0.45, 0.8, turned), R = PLATE * PLATE_SHARE;
      for (const k of [-1, 1]) {
        const near = k * view[0] > 0, alpha = near ? a : 1, tilt = (drop(0.7) - drop(0.64)) / 0.06, N = norm3([k, -tilt, 0]), on = (at: number) => [k * at, y - drop(0.7) - tilt * (at - 0.7), z];
        put(this.cyl, placeAlong(on(0.86), N, [0.2, 0.026, 0.026]), look.steel); put(this.cyl, placeAlong(on(0.665), N, [0.012, 0.042, 0.042]), look.steel);
        const plates = () => { if (near && !depth && a < 1) put(this.ring, placeAlong(on(0.70), N, [0.027, R, R]), look.plateInner, 0.9 * (1 - a), 1); if (alpha < 0.01) return; put(this.cyl, placeAlong(on(0.70), N, [0.027, R, R]), look.plate, alpha); put(this.cyl, placeAlong(on(0.70), N, [0.03, 0.05, 0.05]), look.plateInner, alpha); };
        if (near) late.push(plates); else plates();
      }
      if (!depth) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      for (const f of late) f(); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.disable(gl.BLEND);
  }
}
/** Twenty kilograms on a bar of twenty: a middling plate, not a full-size one. */
export const PLATE_SHARE = 0.8;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
/** A thin flat hoop across x: the edge of a plate. */
function hoop(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(1, y, z, 1, 0, 0, 1, y * 0.972, z * 0.972, 1, 0, 0); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
