// Draws one pose of a dressed adult, and the one piece of furniture a movement needs, on a see-through canvas. WebGL2, so
// web only. Skinning, forearm twist and the shadow map come from design/form-figure-engine/view/renderer.ts; clothes,
// face, light and furniture belong to this design.
import type { Body } from '../../shared/figure3d/body';
import { STRIDE } from '../../shared/figure3d/track';
import type { Figure } from './asset';
import { faceGLSL } from './face';
import { BESIDE, FURNITURE, seatOf, type FurnitureId, type Seat, type Solid, type SolidId } from './furniture';
import { GRIP, IRON, PAD, WOOD, type Adult, type Room } from './looks';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './mat';
import { ARM, buildSurface, dressGLSL, LEG_HEM, narrowed, SWELL, swell, TOP_HEM } from './surface';

export type Bounds = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
export type View = { w: number; h: number; yaw: number; pitch: number; zoom: number; focusY?: number; /** Moves the picture right by this share of its width. */ shift?: number };
export type Bell = { at: readonly number[]; dir: readonly number[] };
export type Scene = {
  /** A turn and a place for every bone, as in the engine's tracks. */ row: Float32Array; bells: readonly Bell[]; furniture: FurnitureId | null; /** Whether the seat carries the body. */ seated: boolean;
  bounds: Bounds; adult: Adult; room: Room; /** Metres the chest is lifted by a breath. */ breath: number;
};
/** A long lens: proportions stay true and the near side does not loom. */
const FOV = 0.27;
const SHADOW = 2048;

const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(5)).join()})`;
/** Depths are compared here and not by the graphics chip: Safari on some iPhone chips answers "in shadow" for everything. */
const LIT = `
float open1(vec2 u, float z){ vec2 e=abs(u-.5); return max(step(z,texture(uSM,u).r),step(.499,max(e.x,e.y))); }
float lit(vec3 q){ vec2 p=q.xy*SIDE-.5, f=fract(p), a=(floor(p)+.5)/SIDE; float e=1./SIDE; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }
float shade(vec4 s, float lift){ vec3 q=s.xyz*.5+.5; q.z-=lift; float n=lit(q)*2.; for(int k=0;k<14;k++){ float a=float(k)*2.3999; n+=lit(q+vec3(cos(a),sin(a),0.)*.0021*sqrt(float(k)+1.)); } return n/16.; }`.replaceAll('SIDE', SHADOW.toFixed(1));
/** One lamp from the upper left, soft light from the room and a little warmth from the floor. Shade is tinted, never grey. */
const LIGHT = `
uniform vec3 uL, uEye, uSky, uGround, uSide, uBack; uniform float uRim, uKey;
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 shown(vec3 c){ c=c/(1.+max(max(c.r,c.g),max(c.b,0.))*.16); return pow(c,vec3(1./2.2)); }
vec3 lamp(vec3 base, vec3 N, vec3 V, float sh, float ao, float wrap, vec3 bleed){
  float d=dot(N,uL), k=max(0.,(d+wrap)/(1.+wrap)); k*=mix(1.,sh,smoothstep(-.1,.25,d));
  vec3 edge=bleed*max(0.,.5-abs(k-.24)*2.4)*.55;
  vec3 room=mix(lin(uGround),lin(uSky),N.y*.5+.5)*(.34+.66*ao)*.5;
  float side=max(0.,dot(N,uSide))*.3*(.4+.6*ao);
  float n=dot(N,V), f=pow(1.-max(n,.1),3.2)*smoothstep(-.02,.2,n);
  return base*(vec3(1.,.965,.915)*k*.8*uKey+edge+room+lin(uSky)*side)+lin(uSky)*f*uRim*smoothstep(-.1,.7,dot(N,uBack))*(.4+.6*ao)*(.35+.65*sh);
}`;
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=4) in vec3 aRest; layout(location=5) in vec4 aExtra;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform float uBreath; uniform vec4 uSeat; uniform vec3 uEye;
out vec3 vPos, vNor, vRest, vLocal; out vec4 vExtra, vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vPos=vec4(aPos,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(aRest.x),aRest.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[aRest.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(aRest.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  if(uBreath>0.&&aExtra.z<.5){ vec3 c=(aRest-vec3(0.,1.25,.07))/vec3(.19,.17,.15); vPos+=(vNor+vec3(0.,.5,0.))*uBreath*exp(-dot(c,c)); }
  // Averaging matrices flattens a twisted limb like a sweet wrapper, so the forearm averages rotations instead. Its core
  // stays on the straight line from elbow to wrist (uFore).
  if(aExtra.z>.5){
    vec3 side=vec3(aRest.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(aPos-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aRest.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,aPos-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Flesh and cloth flatten on the seat instead of sinking through it.
  if(uSeat.x>0.&&aExtra.z<.5){ float in1=smoothstep(uSeat.y+.012,uSeat.y-.03,vPos.z)*smoothstep(uSeat.z-.02,uSeat.z+.02,vPos.z), low=uSeat.x+.003-vPos.y; if(low>0.&&low<.12&&in1>0.){ vPos.y+=low*in1; vNor=normalize(mix(vNor,vec3(vNor.x*.4,-1.,vNor.z*.4),.6*in1)); } }
  // Skin that lies against skin at rest is open to the light once the bones that hold it turn apart, as in a lifted arm's pit.
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=aRest; vLocal=aPos; vExtra=vec4(mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)*aExtra.y),aExtra.yzw); vShadow=uSVP*vec4(vPos+vNor*.011,1.); gl_Position=uVP*vec4(vPos,1.);
  // Trousers are worn under the top. Where a lifted thigh presses into it they count as a little farther away, so the hem lies over the lap.
  if(aExtra.z<.5&&aRest.y<HEM&&aRest.y>.6){ vec4 far=uVP*vec4(vPos+normalize(vPos-uEye)*.055*smoothstep(.68,.8,aRest.y),1.); gl_Position.z=far.z/far.w*gl_Position.w; }
}`.replaceAll('HEM', TOP_HEM.toFixed(4)).replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes and face stay put as it moves.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest, vLocal; in vec4 vExtra, vShadow;
uniform vec3 uSkin, uWarm, uHair, uBrow, uIris, uTop, uTrousers, uShoe, uSole; uniform float uAge; uniform vec2 uCut; uniform sampler2D uSM; out vec4 col;
${dressGLSL}
${LIT}
${LIGHT}
float into(float d){ float w=fwidth(d)*.8+.0002; return 1.-smoothstep(-w,w,d); }
float hash(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); float arm=vExtra.z, head=vExtra.w, ao=vExtra.x;
  float hem=topAt(p,arm,uCut.x), leg=arm<.5&&p.y<.4?SHOE_LINE-p.y:9.; if(head>.5) hem=max(hem,.01); float top=into(hem), shoe=into(p.y-SHOE_LINE)*step(arm,.5), trousers=(1.-top)*(1.-shoe)*step(arm,.5)*step(p.y,1.05), hair=0.;
  vec3 skin=lin(uSkin), warm=lin(uWarm), base=skin; float gloss=.045; vec3 wet=vec3(0.);
  vec3 bleed=skin*vec3(.5,.12,.06);
FACE
  float cloth=max(top,trousers); base=mix(base,lin(uTrousers),trousers);
  base=mix(base,lin(uTop),top);
  base=mix(base,mix(lin(uShoe),lin(uSole),into(vLocal.y-.017)),shoe);
  // The inside of the cloth, just past its edge, and the shadow it throws on what comes out of it.
  float ring; { float a=hem<=0.?9.:hem, b=leg<=0.?9.:leg, past=min(a,b); ring=smoothstep(.0009,.0006,past); base=mix(base,(a<b?lin(uTop):lin(uTrousers))*(arm>.5?.46:p.y>1.3?.45:.24),ring); ao=mix(ao*mix(.4,1.,smoothstep(0.,.02,past)),.55,ring); N=normalize(mix(N,V,ring*.85)); }
  if(cloth>.5){ float weave=noise(vLocal*vec3(900.,900.,900.))*.5+noise(vLocal*260.)*.5; base*=.965+.07*weave; bleed=base*.12; gloss=.0; }
  if(shoe>.5){ bleed=base*.1; gloss=.03; }
  // Cloth that has folded over shows its other face.
  if(cloth>.5&&!gl_FrontFacing) N=-N;
  float sh=mix(shade(vShadow,.0014),.5,ring);
  vec3 c=lamp(base,N,V,sh,smoothstep(-.1,.95,ao),mix(.28,.4,cloth),bleed);
  vec3 H=normalize(uL+V); c+=gloss*pow(max(dot(N,H),0.),18.)*sh; c+=wet;
  if(cloth>.5) c+=base*pow(1.-max(dot(N,V),.1),2.5)*.14;
  col=vec4(shown(c),1.);
}`;
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aMat; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos, vRest; out vec2 vMat; out vec4 vShadow, vClip;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; vRest=aPos; vMat=aMat; mat3 m=mat3(uM); vNor=normalize(m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vShadow=uSVP*vec4(vPos+vNor*.005,1.); vClip=uVP*p; gl_Position=vClip; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos, vRest; in vec2 vMat; in vec4 vShadow, vClip; uniform float uFade; uniform vec2 uRun; uniform vec3 uColors[10]; uniform sampler2D uSM; out vec4 col;
${LIT}
${LIGHT}
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){ vec3 N=normalize(vNor), V=normalize(uEye-vPos); int k=int(vMat.x+.5); vec3 base=lin(uColors[k]);
  if(k==0){ float g=noise(vec2(vRest.x*90.+vRest.z*90.,vRest.y*7.))*.6+noise(vec2(vRest.x*260.+vRest.z*260.,vRest.y*16.))*.4; base*=.9+.18*g; }
  if(k==1||k==7||k==9) base*=.95+.09*noise(vRest.xz*700.+vRest.y*500.);
  if(k==2) base*=.965+.05*noise(vRest.xz*60.)+.02*noise(vRest.zx*400.);
  float sh=mix(1.,shade(vShadow,.0016),k==3||k==2?.42:k==6?.34:.75); vec3 c=lamp(base,N,V,sh,vMat.y,.3,base*.12); vec3 H=normalize(uL+V);
  c+=(k==2?.1:k==0?.05:k==4||k==5?.12:k==6?.04:k==8?.05:.0)*pow(max(dot(N,H),0.),k==8?14.:k>=4?30.:50.)*sh; if(k==6) c=mix(c,base*(.4+.6*sh)*(.4+.6*vMat.y),.74); float a=uFade>0.?smoothstep(0.,.16,1.-abs(vClip.x/vClip.w)):1.; if(k==6) a*=smoothstep(1.09,.35,abs(vRest.x))*smoothstep(2.02,1.35,vRest.y)*step(vRest.z,.402); a*=smoothstep(uRun.y,uRun.x,vRest.z); col=vec4(shown(c)*a,a); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow, vClip; void main(){ vec3 p=vec3(aPos.x*3.5+uC.x,0.,aPos.z*3.5+uC.z); vP=p.xz; vShadow=uSVP*vec4(p,1.); vClip=uVP*vec4(p,1.); gl_Position=vClip; }`;
/** What is left on the floor of a person: a soft shadow, and a closer, darker one where something touches it. */
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow, vClip; uniform sampler2D uSM; uniform vec3 uInk, uC; uniform float uShade; uniform vec4 uSpots[8], uReach; out vec4 col;${LIT}
void main(){ vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int k=0;k<28;k++){ float a=float(k)*2.39996, r=sqrt((float(k)+.5)/28.)*.026; s+=open1(q.xy+vec2(cos(a),sin(a))*r,q.z-.0009); }
  float a=(1.-s/28.)*uShade*(1.-smoothstep(uReach.x,uReach.y,length((vP-uC.xz)*uReach.zw)));
  for(int i=0;i<8;i++){ vec2 d=vP-uSpots[i].xy; float c=exp(-dot(d,d)*uSpots[i].w)*uSpots[i].z; a+=c*uShade*.9*(1.-a); }
  vec2 rim=1.-abs(vClip.xy/vClip.w); a*=smoothstep(0.,.22,rim.x)*smoothstep(0.,.05,rim.y);
  col=vec4(uInk*a,a); }`;
const FACE_FS = FS_BODY.replace('FACE', () => faceGLSL).replaceAll('SHOE_LINE', LEG_HEM.toFixed(4));

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };
type Dressed = { vao: WebGLVertexArrayObject; count: number; bind: number[][] };

export class PersonRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private programs = new Map<string, Prog>();
  private forms = new Map<string, Dressed>(); private solids = new Map<string, Mesh>();
  private quad!: Mesh; private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private readonly palette: Float32Array; private readonly fore = new Float32Array(12); private readonly swell = new Float32Array(6);
  private lost = false; private seat: Seat | null = null; onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, private readonly figure: Figure, private readonly body: Body) {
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
    this.gl = gl; this.programs.clear(); this.forms.clear(); this.solids.clear();
    this.quad = this.mesh({ v: [-1, 0, -1, 0, 1, 0, 0, 1, 1, 0, -1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, -1, 0, 1, 0, 1, 0, 0, 1], i: [0, 1, 2, 0, 2, 3] });
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }
  /** Dresses an adult ahead of time, so the first picture of them does not wait. */
  prepare(adult: Adult): void { if (!this.lost) this.form(adult); }
  /** Every adult shares the skeleton; the surface over it is their own. */
  private form(adult: Adult): Dressed {
    const id = JSON.stringify(adult.build), hit = this.forms.get(id); if (hit) return hit;
    const gl = this.gl, f = buildSurface(this.figure, this.body.names, adult.build), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const put = (at: number, n: number, b: WebGLBuffer) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); };
    for (const [at, n, data] of [[0, 3, f.pos], [3, 3, f.nor], [4, 3, f.rest], [5, 4, f.extra]] as const) { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); put(at, n, b); }
    const bytes = (at: number, data: Uint8Array) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); };
    bytes(1, f.bones); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0); bytes(2, f.weights); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null);
    const made = { vao, count: f.indices.length, bind: narrowed(this.figure.bind, this.body.names, adult.build.narrow) }; this.forms.set(id, made); return made;
  }
  private mesh(m: Solid): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    for (const [at, n, from] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 32, from); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, count: m.i.length };
  }
  private solid(id: SolidId): Mesh { let m = this.solids.get(id); if (!m) { m = this.mesh(FURNITURE[id]()); this.solids.set(id, m); } return m; }
  private program(id: string, vs: string, fs: string): Prog {
    const hit = this.programs.get(id); if (hit) return hit;
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(sh)}`); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(p)}`);
    const cache = new Map<string, WebGLUniformLocation | null>();
    const out: Prog = { p, u: (n) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    this.programs.set(id, out); return out;
  }

  private writePose(row: Float32Array, bind: number[][]): void {
    // The body was sculpted with its arms a little out and its palms turned in. The engine counts from its own rest pose;
    // `bind` is the step between the two.
    const { names } = this.body, P = this.palette;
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

  camera(b: Bounds, v: View): { vp: M4; eye: number[] } {
    const aspect = v.w / v.h, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
    const c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], half = [(b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, (b.z1 - b.z0) / 2];
    // The furniture is taller than wide from most sides, so turning the figure must not change its size: the widest side counts.
    const wide = Math.abs(cz) * half[0] + Math.abs(cy) * half[2], tall = half[1] * cp + Math.abs(sp) * Math.max(half[0], half[2]), back = Math.abs(cz) * half[2] + Math.abs(cy) * half[0];
    const dist = (Math.max(tall, wide / aspect) / Math.tan(FOV / 2) + back * 0.6) * 1.01 / v.zoom;
    if (v.focusY !== undefined) c[1] = v.focusY;
    const eye = [c[0] + cy * cp * dist, c[1] + sp * dist, c[2] + cz * cp * dist];
    const lens = perspective(FOV, aspect, Math.max(0.1, dist - 4), dist + 6); lens[8] -= 2 * (v.shift ?? 0);
    return { vp: mulM(lens, lookAt(eye, c)), eye };
  }

  /** Draws into the lower left corner of the canvas, `v.w` by `v.h` real pixels. */
  render(s: Scene, v: View, fixed?: { yaw: number }): void {
    const gl = this.gl; if (this.lost || v.w < 2 || v.h < 2) return;
    if (this.canvas.width < v.w || this.canvas.height < v.h) { this.canvas.width = Math.max(this.canvas.width, v.w); this.canvas.height = Math.max(this.canvas.height, v.h); }
    const dressed = this.form(s.adult), { look, build } = s.adult; this.seat = s.seated ? seatOf(s.furniture) : null; this.writePose(s.row, dressed.bind);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
    // The lamp stands to the left of the camera and goes round with it, as in a studio with the figure on a turntable.
    const yaw = fixed?.yaw ?? v.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw), L = norm3([-0.42 * cy + 0.5 * sy, 1.05, 0.42 * sy + 0.5 * cy]), side = norm3([0.9 * cy + 0.35 * sy, 0.1, -0.9 * sy + 0.35 * cy]), back = norm3([0.55 * cy - 0.6 * sy, 0.75, -0.55 * sy - 0.6 * cy]);
    const svp = this.shadow(s, dressed, L), { vp, eye } = this.camera(s.bounds, v);
    gl.viewport(0, 0, v.w, v.h); gl.scissor(0, 0, v.w, v.h); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (v.pitch > -0.02) this.floor(s, vp, svp);
    const lit = (p: Prog) => { gl.uniform3fv(p.u('uEye'), eye); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uSide'), side); gl.uniform3fv(p.u('uBack'), back); gl.uniform3fv(p.u('uSky'), rgb(s.room.sky)); gl.uniform3fv(p.u('uGround'), rgb(s.room.ground)); gl.uniform1f(p.u('uRim'), s.room.rim); gl.uniform1f(p.u('uKey'), s.room.key); gl.uniform1i(p.u('uSM'), 1); };
    const surf = this.program('body', VS, FACE_FS); gl.useProgram(surf.p); lit(surf);
    for (const [n, c] of [['uSkin', look.skin], ['uWarm', look.warm], ['uHair', look.hair], ['uBrow', look.brow], ['uIris', look.iris], ['uTop', look.top], ['uTrousers', look.trousers], ['uShoe', look.shoe], ['uSole', look.sole]]) gl.uniform3fv(surf.u(n), rgb(c));
    gl.uniform1f(surf.u('uAge'), look.age); gl.uniform2f(surf.u('uCut'), ARM.upper + build.sleeve, build.low); gl.uniform1f(surf.u('uBreath'), s.breath);
    this.draw(surf, dressed, vp, svp);
    if (s.furniture || s.bells.length) {
      const p = this.program('prop', VS_PROP, FS_PROP); gl.useProgram(p.p); lit(p); gl.uniform1f(p.u('uFade'), s.furniture && (!seatOf(s.furniture) || s.furniture === 'bed') ? 1 : 0); gl.uniform2fv(p.u('uRun'), s.furniture === 'bed' ? [-0.4, -1.08] : [-8, -9]); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform3fv(p.u('uColors'), [WOOD, s.room.linen, s.room.stone, s.room.front, IRON, GRIP, s.room.wall, s.room.cushion, PAD, s.room.cover].flatMap(rgb));
      // Where a counter runs out softly only its nearest side may show, so depth goes first.
      gl.colorMask(false, false, false, false); this.props(p, s, vp, svp); gl.colorMask(true, true, true, true); this.props(p, s, vp, svp); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }
  private props(p: Prog, s: Scene, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp);
    const put = (m: Mesh, at: M4) => { gl.uniformMatrix4fv(p.u('uM'), false, at); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    if (s.furniture) { const turned = BESIDE[s.furniture]; if (turned) put(this.solid(turned.of), new Float32Array([0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, turned.x, 0, turned.z, 1])); else put(this.solid(s.furniture as SolidId), new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); }
    for (const b of s.bells) put(this.solid('bell'), placeAlong([...b.at], [...b.dir], [1, 1, 1]));
  }
  /** Draws the shadow map for the lamp, fitted round everything that can cast a shadow. */
  private shadow(s: Scene, body: Dressed, L: number[]): M4 {
    const gl = this.gl, b = s.bounds, c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [b.x0, b.x1]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.scissor(0, 0, SHADOW, SHADOW); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS, FS_FLAT); gl.useProgram(cast.p); gl.uniform1f(cast.u('uBreath'), 0); gl.uniform3f(cast.u('uEye'), c[0] + L[0] * 40, c[1] + L[1] * 40, c[2] + L[2] * 40); this.draw(cast, body, svp, svp);
    // A wall takes shade but gives none: only a part of it is shown, and the edge of its shade would tell.
    const solid = s.furniture?.startsWith('wall') ? { ...s, furniture: null } : s; if (solid.furniture || s.bells.length) { const p = this.program('prop-depth', VS_PROP, FS_FLAT); gl.useProgram(p.p); this.props(p, solid, svp, svp); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private draw(p: Prog, body: Dressed, vp: M4, svp: M4): void {
    const gl = this.gl, at = (name: string) => body.bind[this.body.names.indexOf(name)].slice(0, 3);
    gl.uniform1i(p.u('uBones'), 0); gl.uniform4f(p.u('uSeat'), this.seat?.level ?? 0, this.seat?.front ?? 0, this.seat?.back ?? 0, 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), at('ulnaL')); gl.uniform3fv(p.u('uWrist'), at('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(body.vao); gl.drawElements(gl.TRIANGLES, body.count, gl.UNSIGNED_INT, 0);
  }
  private floor(s: Scene, vp: M4, svp: M4): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), b = s.bounds, { row } = s, seat = seatOf(s.furniture); gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); const [cx, cz, near, far, sx, sz] = s.furniture === 'bed' ? [0, -0.3, 0.3, 0.85, 1, 0.8] : seat ? [0, -0.17, 0.22, 0.72, 1, 0.8] : s.furniture ? [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 0.3, 0.95, 1, 1] : [0, (row[this.body.names.indexOf('footL') * STRIDE + 6] + row[this.body.names.indexOf('footR') * STRIDE + 6]) / 2 + 0.05, 0.12, 0.6, 0.9, 0.9]; gl.uniform3f(p.u('uC'), cx, 0, cz); gl.uniform4f(p.u('uReach'), near, far, sx, sz); gl.uniform3fv(p.u('uInk'), rgb(s.room.shadow)); gl.uniform1f(p.u('uShade'), s.room.shade);
    const spots = new Float32Array(32);
    ['footL', 'footR'].forEach((n, i) => { const o = this.body.names.indexOf(n) * STRIDE + 4, t = this.body.names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4, high = Math.max(0, row[t + 1] - 0.018), heel = Math.max(0, row[o + 1] - 0.09); spots.set([row[t], row[t + 2], Math.exp(-high * 22), 260], i * 8); spots.set([row[o], row[o + 2], Math.exp(-(high + heel) * 16), 260], i * 8 + 4); });
    (seat?.feet ?? []).forEach(([x, z], i) => spots.set([x, z, 0.8, 900], 16 + i * 4));
    gl.uniform4fv(p.u('uSpots'), spots); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
}
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
