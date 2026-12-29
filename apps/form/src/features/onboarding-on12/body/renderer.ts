// Draws one pose of the 3D person on one transparent canvas, so they stand straight on the page's own colour. WebGL2, web only.
// Adapted from Form's figure engine study: skinning, shadow and equipment follow it; the clothes, face, hair and light are this design's.
import { PLATE, STRIDE } from '../../shared/figure3d/track';
import type { Clip } from './clip';
import { dressGLSL, EYE, hairGLSL, SWELL, swell } from './dress';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './matrix';
import type { Support } from '../moves3d';
import { POINT, type Person } from './person';
import { gear, lights, people, type Age, type Ground } from './tokens';

/** One pose of one movement. */
export type Pose = { clip: Clip; row: Float32Array; support: Support | undefined };
export type View = { w: number; h: number; yaw: number; pitch: number; zoom: number };
type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;
const SHADOW = 2048;
/** Half the length of the bar and where its small plates sit, in metres. A short bar and small plates leave the person in view. */
const BAR_END = 0.8, PLATES_AT = 0.68, SMALL_PLATE = 0.125;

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
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec4 aNor4; layout(location=5) in vec2 aCloth; layout(location=6) in vec2 aPart; layout(location=4) in vec3 aBare;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2], uLo, uSpan;
out vec3 vPos, vNor, vRest, vWorn; out float vAo, vIn, vArm, vHead; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vec3 at=uLo+aPos*uSpan, aNor=aNor4.xyz;
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // Averaging matrices flattens a twisted limb like a sweet wrapper. The forearm turns its palm by up to 160 degrees,
  // so there the rotations are averaged instead. Its core stays on the straight line from elbow to wrist (uFore): the two
  // forearm bones turn about different centres, and averaging where they put it would bow the arm outward.
  if(aPart.x>.5){
    vec3 side=vec3(at.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=at.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Skin that lies against skin at rest is open to the light once the bones that hold it turn apart, as in a lifted arm's pit.
  // Averaging turns that disagree shrinks the matrix, so its size tells how far apart they are.
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=uLo+aBare*uSpan; vWorn=at; vAo=mix(aCloth.x,1.,smoothstep(.0,.35,1.-whole)); vIn=aCloth.y; vArm=aPart.x; vHead=aPart.y; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the bare body standing still, so clothes, hair and face stay put as it moves; vWorn is the same body dressed. 
const FS_BODY = (age: Age) => `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest, vWorn; in float vAo, vIn, vArm, vHead; in vec4 vShadow;
uniform vec3 uEye, uL, uSkin, uLip, uBrow, uHair, uGrey, uShirt, uTrousers, uShoe, uSole, uWhite, uIris, uDark, uFlesh, uRim; uniform float uGreyShare, uLines, uRimShare; uniform sampler2D uSM; out vec4 col;
${dressGLSL}${hairGLSL(age)}
float into(float d){ float w=fwidth(d)*.8+.0003; return 1.-smoothstep(-w,w,d); }
/** Metres of the body one pixel covers. Worked out once, before any branch. */
float pixel;
float soft(float d, float w){ w+=pixel; return 1.-smoothstep(-w,w,d); }
float grain(vec3 p){ return fract(sin(dot(floor(p),vec3(12.99,78.23,37.72)))*43758.5453); }
float noise(vec3 p){ vec3 f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1); return mix(mix(mix(grain(p),grain(p+e.yxx),f.x),mix(grain(p+e.xyx),grain(p+e.yyx),f.x),f.y),mix(mix(grain(p+e.xxy),grain(p+e.yxy),f.x),mix(grain(p+e.xyy),grain(p+e.yyy),f.x),f.y),f.z); }
${LIT}
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0016; float s=lit(q); for(int k=0;k<6;k++){ float a=float(k)*1.0472+.3; s+=lit(q+vec3(vec2(cos(a),sin(a))*(k%2==0?.0016:.0034),0)); } return s/7.; }
/** The face: quiet eyes, brows and lips on the sculpted features. Nothing is outlined. */
vec3 face(vec3 p, vec3 base){
  float side=p.x>0.?1.:-1.; vec2 q=vec2(abs(p.x),p.y)-vec2(${EYE[0].toFixed(4)},${EYE[1].toFixed(4)});
  float cheek=length((q-vec2(.014,-.036))/vec2(.022,.017)); base=mix(base,uLip,(1.-smoothstep(.2,1.,cheek))*.16);
  float lip=max(abs(p.y-1.5035)-(p.y>1.5035?.0075-.10*abs(p.x):.0082-.13*abs(p.x)),abs(p.x)-.0225); base=mix(base,uLip,soft(lip,.002)*.6); base*=1.-.16*(1.-smoothstep(0.,.006,length(vec2(abs(p.x)-.0255,p.y-1.5035)))); base*=1.-.38*soft(abs(p.y-1.5035)-.0006,.0009)*soft(abs(p.x)-.023,.003);
  // The lids: a dark line under the upper one, a soft one below, and shade in the hollow above.
  float ex=q.x/.0135, open=1.-ex*ex, up=.0042*open-.0003, low=-.0042*open, dEye=max(max(q.y-up,low-q.y),abs(q.x)-.0132);
  base*=1.-.16*(1.-smoothstep(.2,1.,length((q-vec2(-.002,.0085))/vec2(.018,.0075)))); base*=1.-.10*(1.-smoothstep(.3,1.,length((q-vec2(0.,-.0105))/vec2(.015,.006))));
  float ball=soft(dEye,.0004); vec3 white=uWhite*(.80+.12*smoothstep(up,low,q.y)); float iris=length(vec2(p.x*side-${EYE[0].toFixed(4)},q.y-.0006));
  white=mix(white,uIris,soft(iris-.0053,.0004)); white=mix(white,uIris*.25,soft(iris-.0024,.0004)); white=mix(white,vec3(.95),soft(length(vec2(p.x-side*${EYE[0].toFixed(4)}+.0017,q.y-.0026))-.0008,.0004)*.8); base=mix(base,white,ball);
  base=mix(base,uBrow*.45,soft(abs(q.y-up)-.0007,.0006)*soft(abs(q.x)-.0125,.001)*.8); base=mix(base,uSkin*.72,soft(abs(q.y-low)-.0004,.0006)*soft(abs(q.x)-.011,.002)*.5);
  float bx=(q.x+.0015)/.0165, arch=.0203+.0012*bx-.004*bx*bx, brow=abs(q.y-arch)-(.0034-.0012*bx)*sqrt(max(0.,1.-bx*bx*.9)); base=mix(base,uBrow,soft(brow,.0014)*(1.-smoothstep(.72,1.05,abs(bx)))*(.62+.25*noise(p*vec3(900.,420.,300.))));
  // Lines a face gets with the years: from the nose to the mouth, and faint ones across the forehead.
  vec2 a=vec2(.0185,1.528), b=vec2(.0315,1.5), m=vec2(abs(p.x),p.y)-a, ab=b-a; float t=clamp(dot(m,ab)/dot(ab,ab),0.,1.), fold=length(m-ab*t-vec2(.003,0.)*t*(1.-t)*4.); base*=1.-uLines*.10*(1.-smoothstep(0.,.0055,fold))*(1.-.7*t);
  base*=1.-uLines*.05*(1.-smoothstep(.0,.002,abs(abs(p.y-1.614-1.2*p.x*p.x)-.0055)))*(1.-smoothstep(.006,.034,abs(p.x)));
  return base;
}
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); bool head=vHead>.5, loose=head&&vIn>.5; float within=head?0.:vIn; pixel=length(fwidth(p))*.7;
  float dShirt=shirtAt(p,vArm), shirt=into(dShirt-.0004), trousers=into(trousersAt(p,vArm)-.0004), shoe=into(shoeAt(p)), hair=0.;
  if(loose){ shirt=0.; trousers=0.; shoe=0.; }
  vec3 base=uSkin; if(head&&p.z>.06) base=mix(uSkin,face(p,uSkin),smoothstep(.06,.08,p.z));
  if(head){ float d=hairAt(p), fine=clamp(1.2-pixel*330.,0.,1.), strand=mix(.5,noise(vec3(p.x*620.,p.y*240.,p.z*90.)),fine); hair=loose?1.:1.-smoothstep(-.007,.003,d+(strand-.5)*.008); float tone=noise(vec3(p.x*260.,p.y*110.,p.z*42.)), old=clamp(uGreyShare+.35*smoothstep(1.62,1.55,p.y)+(tone-.5)*mix(.25,.7,fine),0.,1.); base=mix(base,mix(uHair,uGrey,old)*(.86+.2*strand),hair); }
  base=mix(base,uTrousers,trousers); base=mix(base,uShoe,shoe); base=mix(base,uSole,shoe*soft(vWorn.y-.017,.0012)); base=mix(base,uShirt,shirt);
  // Inside a sleeve or a cuff it is dark; at the neck the cloth lies close.
  float close=smoothstep(1.3,1.34,p.y); base*=1.-.5*within*(1.-close*.6); base=mix(base,(p.y>.5?uShirt:uTrousers)*mix(.5,.86,close),smoothstep(mix(.35,.8,close),1.,within));
  // The collar is a narrow band of the same cloth.
  base*=1.-.06*shirt*soft(-.014-neckAt(p),.0012);
  float skin=(1.-max(max(shirt,trousers),shoe))*(1.-hair), sh=mix(1.,shade(),smoothstep(0.,.35,dot(N,uL)));
  // Even light: one large soft lamp, the room above, and a little light back from the floor. Skin keeps its warmth in the shade.
  float key=smoothstep(-.6,1.,dot(N,uL))*mix(.6,1.,sh), ao=mix(.55,1.,smoothstep(-.1,.8,vAo)), lum=clamp((.30+.62*key+.12*(.5+.5*N.y))*ao,0.,1.);
  vec3 c=base*mix(mix(uDark,uFlesh,skin),vec3(1.),lum)*mix(.74,1.07,lum);
  c+=skin*.045*pow(max(dot(N,normalize(uL+V)),0.),9.)*sh+uRim*uRimShare*pow(1.-max(dot(N,V),0.),3.)*(.5+.5*N.y);
  col=vec4(c,1.);
}`;
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye, uRim; uniform float uShadow, uRimShare; uniform sampler2D uSM; out vec4 col;${LIT}
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=vShadow.xyz*.5+.5; float s=mix(1.,lit(vec3(q.xy,q.z-.002)),uShadow); float d=clamp(dot(n,uL)*.5+.5,0.,1.)*mix(.65,1.,s); col=vec4(uColor*(.5+.7*d)+.05*pow(max(dot(n,normalize(uL+V)),0.),18.)*s+uRim*uRimShare*.5*pow(1.-abs(dot(n,V)),3.),1.); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*3.,0.,aPos.z*3.)+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
/** Only a soft shadow: darkest where the body or the weights meet the floor, gone well before the edge of the picture. */
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk; uniform vec2 uReach; uniform float uShade; uniform vec4 uTouch[4]; out vec4 col;${LIT}
void main(){ float a=0.; vec3 q=vShadow.xyz*.5+.5;
 { float s=0., n=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ float w=exp(-float(x*x+y*y)*.3); s+=w*open1(q.xy+vec2(x,y)*.0058,q.z-.0008); n+=w; } a=(1.-s/n)*uShade*.8*(1.-smoothstep(.55,1.,length(vP/uReach))); }
 for(int i=0;i<4;i++){ vec2 d=vP-uTouch[i].xy; float c=exp(-dot(d,d)*uTouch[i].w)*uTouch[i].z; a+=c*uShade*(1.-a); }
 col=vec4(uInk*a,a); }`;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; parts: WebGLShader[]; checked: boolean; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number; kind: number };
/** Every shader, by name, so that they can all be made ready before the first picture. */
const SHADERS = { older: [VS, FS_BODY('older')], younger: [VS, FS_BODY('younger')], depth: [VS, FS_FLAT], floor: [VS_FLOOR, FS_FLOOR], prop: [VS_PROP, FS_PROP], 'prop-depth': [VS_PROP, FS_FLAT] } as const;
type Shader = keyof typeof SHADERS;

const rest = (ms: number) => new Promise((go) => { setTimeout(go, ms); });

export class FormRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private readonly names: readonly string[]; private readonly bind: readonly number[][];
  private programs = new Map<Shader, Prog>();
  private readonly persons = new Map<Age, Person>(); private forms = new Map<Age, Mesh>();
  private cyl!: Mesh; private box!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private palette: Float32Array;
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 }; private plate = SMALL_PLATE;
  private lost = false; private age: Age = 'older'; private ground: Ground = 'light';
  /** Pixels of the canvas for every pixel of the page. */ scale = 1;
  private shown: Clip | null = null;
  onRestored?: () => void;

  /** `names` and `bind`: the joints of the figure and where each sits in the pose it was sculpted in. */
  constructor(canvas: HTMLCanvasElement, names: readonly string[], bind: readonly number[][]) {
    this.canvas = canvas; this.names = names; this.bind = bind; this.palette = new Float32Array(names.length * 16);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }
  has(age: Age): boolean { return this.persons.has(age); }
  add(age: Age, person: Person): void { this.persons.set(age, person); this.form(age); }
  /** Who is shown, and on which kind of page. */
  dress(age: Age, ground: Ground): void { this.age = age; this.ground = ground; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.forms.clear();
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.quad = this.mesh(plane());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }
  /** One person's body and clothes, copied to the graphics chip as they came. */
  private form(age: Age): Mesh {
    const hit = this.forms.get(age), who = this.persons.get(age); if (hit) return hit; if (!who) throw new Error('Nobody to draw yet');
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, who.vertices, gl.STATIC_DRAW);
    for (const [at, n, type, from] of [[0, 3, gl.UNSIGNED_SHORT, 0], [5, 2, gl.UNSIGNED_BYTE, 6], [4, 3, gl.UNSIGNED_SHORT, 8], [6, 2, gl.UNSIGNED_BYTE, 14], [3, 4, gl.INT_2_10_10_10_REV, 16], [2, 4, gl.UNSIGNED_BYTE, 24]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, type, true, POINT, from); }
    gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, POINT, 20);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, who.indices, gl.STATIC_DRAW); gl.bindVertexArray(null);
    const form = { vao, count: who.corners, kind: who.indices.BYTES_PER_ELEMENT === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT }; this.forms.set(age, form); return form;
  }
  private mesh(m: { v: number[]; i: number[] }): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW);
    return { vao, count: m.i.length, kind: gl.UNSIGNED_SHORT };
  }
  /** Hands a shader to the graphics chip without waiting for it. */
  private compile(id: Shader): Prog {
    const hit = this.programs.get(id); if (hit) return hit;
    const gl = this.gl, p = gl.createProgram()!, parts = SHADERS[id].map((s, i) => { const sh = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!; gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); return sh; });
    gl.linkProgram(p); const cache = new Map<string, WebGLUniformLocation | null>();
    const out: Prog = { p, parts, checked: false, u: (n) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    this.programs.set(id, out); return out;
  }
  private program(id: Shader): Prog {
    const out = this.compile(id), gl = this.gl; if (out.checked) return out; out.checked = true;
    if (!gl.getProgramParameter(out.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(out.p)} ${out.parts.map((s) => gl.getShaderInfoLog(s)).join(' ')}`);
    return out;
  }
  /** Gets every shader ready while the page stays free: asking for one before it is done would make the page wait for it. */
  async prepare(age: Age): Promise<void> {
    const gl = this.gl, done = gl.getExtension('KHR_parallel_shader_compile'), ids: Shader[] = [age, 'depth', 'floor', 'prop', 'prop-depth'];
    for (const id of ids) { this.compile(id); await rest(0); }
    for (const id of ids) { while (done && !this.lost && !gl.getProgramParameter(this.compile(id).p, done.COMPLETION_STATUS_KHR)) await rest(8); this.program(id); await rest(0); }
  }

  /** How the camera frames the whole repetition. Runs when the pose on screen changes exercise, never before. */
  private setClip(track: Clip, s: Support | undefined): void {
    this.shown = track;
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.2; b.z0 -= 0.14; b.z1 += 0.16; b.r += 0.14;
    if (track.hasBar) {
      let top = 0, low = 9; const z = [9, -9];
      for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; top = Math.max(top, track.data[o + 1]); low = Math.min(low, track.data[o + 1]); z[0] = Math.min(z[0], track.data[o + 2]); z[1] = Math.max(z[1], track.data[o + 2]); }
      // Only a bar lifted from the floor needs full-size plates to stand on.
      this.plate = low < PLATE + 0.03 ? PLATE : SMALL_PLATE; const room = this.plate + 0.02; b.y1 = Math.max(b.y1, top + room); b.z0 = Math.min(b.z0, z[0] - room); b.z1 = Math.max(b.z1, z[1] + room); b.r = Math.max(b.r, BAR_END);
    }
    if (track.hasFixedBar) b.r = Math.max(b.r, 0.6);
    if (s) { b.z0 = Math.min(b.z0, s.from - 0.04); b.z1 = Math.max(b.z1, s.to + 0.04); b.r = Math.max(b.r, s.across / 2); b.y0 = s.kind === 'edge' ? -0.09 : -0.04; }
    this.bounds = b;
  }

  /** Elbow and wrist centres of both arms in the frame being drawn. */
  private readonly fore = new Float32Array(12);
  /** How far the trapezius swells on each side in the frame being drawn. */
  private readonly swell = new Float32Array(6);
  /** The pose for this person: narrower shoulders carry the whole arm, and the weight in the hand, closer to the middle. */
  private own = new Float32Array(0);
  private fitted({ clip, row }: Pose): Float32Array {
    const d = this.persons.get(this.age)?.narrow ?? 0; if (!d) return row; if (this.own.length !== row.length) this.own = new Float32Array(row.length); const out = this.own; out.set(row);
    const t = this.names.indexOf('thorax') * STRIDE, [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]], across = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)];
    const move = (at: number, by: number) => { for (let k = 0; k < 3; k += 1) out[at + k] += across[k] * by; };
    this.names.forEach((n, i) => { if (/^(scap|hum|ulna|rad|hand|th[ABC]|[imrl]\d|sho|elb)/.test(n)) move(i * STRIDE + 4, n.endsWith('L') ? -d : d); });
    for (let i = 0; i < clip.bells; i += 1) { const at = clip.bones * STRIDE + 3 + i * 3; move(at, row[at] > 0 ? -d : d); }
    return out;
  }
  private writePose(row: Float32Array): void {
    // The body was sculpted with its arms a little out and its palms turned in, the middle of what joints do, so skin
    // stretches least. The engine counts from its own rest pose; `bind` is the step between the two.
    const { names, bind, palette: P } = this;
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

  /** Distance at which the whole repetition fits this view, so the person never grows or shrinks while moving. */
  private fit(v: View): number {
    const b = this.bounds, aspect = v.w / v.h, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw);
    const depth = (b.z1 - b.z0) / 2, wide = Math.abs(cz) * b.r + Math.abs(cy) * depth, tall = (b.y1 - b.y0) / 2 * Math.cos(v.pitch) + Math.abs(Math.sin(v.pitch)) * Math.max(depth, b.r);
    const back = Math.abs(cz) * depth + Math.abs(cy) * b.r;
    return (Math.max(tall, wide / aspect) / Math.tan(FOV / 2) + back * 0.6) * 1.03;
  }
  private camera(v: View): { vp: M4; eye: number[] } {
    const b = this.bounds, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw), dist = this.fit(v) / v.zoom, c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], cp = Math.cos(v.pitch);
    const eye = [c[0] + cy * cp * dist, c[1] + Math.sin(v.pitch) * dist, c[2] + cz * cp * dist];
    return { vp: mulM(perspective(FOV, v.w / v.h, Math.max(0.1, dist - 5), dist + 9), lookAt(eye, c)), eye };
  }

  /** Draws once where nobody looks. A graphics chip finishes its work on a shader at the first picture, and that wait must not fall on the page. */
  async warm(age: Age, pose: Pose): Promise<void> {
    const gl = this.gl, was = this.age, size = 64, out = gl.createFramebuffer(), parts = [[gl.COLOR_ATTACHMENT0, gl.RGBA8], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]].map(([at, format]) => ({ at, format, made: gl.createRenderbuffer() }));
    gl.bindFramebuffer(gl.FRAMEBUFFER, out); for (const { at, format, made } of parts) { gl.bindRenderbuffer(gl.RENDERBUFFER, made); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, size, size); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, made); }
    this.age = age; this.render(pose, { w: size, h: size, yaw: 0.9, pitch: 0.1, zoom: 1 }, out); this.age = was;
    gl.deleteFramebuffer(out); for (const { made } of parts) gl.deleteRenderbuffer(made);
    const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!done) return;
    for (let tries = 0; tries < 250 && !this.lost && gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED; tries += 1) await rest(8);
    gl.deleteSync(done);
  }

  render(pose: Pose, v: View, out: WebGLFramebuffer | null = null): void {
    const gl = this.gl, track = pose.clip; if (this.lost || !this.has(this.age)) return;
    const scale = out ? 1 : this.scale, w = Math.round(v.w * scale), h = Math.round(v.h * scale); if (w < 2 || h < 2) return;
    if (!out && (this.canvas.width !== w || this.canvas.height !== h)) { this.canvas.width = w; this.canvas.height = h; }
    if (track !== this.shown) this.setClip(track, pose.support);
    const row = this.fitted(pose); this.writePose(row);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
    // The lamp stands to the left of the camera and goes round with it, as in a studio with the person on a turntable.
    // One lamp lights the body and casts the shadow, so the two always agree and the side you look at is always lit.
    const who = people[this.age], light = lights[this.ground], body = this.form(this.age), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm3([-0.42 * cy + 0.5 * sy, 0.92, 0.42 * sy + 0.5 * cy]);
    const svp = this.shadow({ ...pose, row }, body, L), { vp, eye } = this.camera(v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (v.pitch > -0.02) this.floor(row, vp, svp);
    const surf = this.program(this.age); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L); gl.uniform1i(surf.u('uSM'), 1);
    for (const [n, c] of [['uSkin', who.skin], ['uLip', who.lip], ['uBrow', who.brow], ['uHair', who.hair], ['uGrey', who.grey], ['uShirt', who.shirt], ['uTrousers', who.trousers], ['uShoe', who.shoe], ['uSole', who.sole], ['uWhite', gear.eye], ['uIris', gear.iris], ['uDark', light.dark], ['uFlesh', light.flesh], ['uRim', light.rim]]) gl.uniform3fv(surf.u(n), rgb(c));
    gl.uniform1f(surf.u('uGreyShare'), who.greyShare); gl.uniform1f(surf.u('uLines'), who.lines); gl.uniform1f(surf.u('uRimShare'), light.rimShare);
    this.draw(surf, body, vp, svp);
    this.props({ ...pose, row }, vp, svp, L, eye, true);
    gl.bindVertexArray(null); if (out) gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Draws the shadow map for one lamp, fitted round everything that can cast a shadow, the whole bar included. */
  private shadow(pose: Pose, body: Mesh, L: number[]): M4 {
    const gl = this.gl, b = this.bounds, wide = Math.max(b.r, pose.clip.hasBar ? BAR_END + 0.06 : 0, pose.clip.hasFixedBar ? 0.78 : 0), c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-wide, wide]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth'); gl.useProgram(cast.p); this.draw(cast, body, svp, svp); this.props(pose, svp, svp, L, [0, 0, 0], false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private jointAt(name: string): number[] { return this.bind[this.names.indexOf(name)].slice(0, 3); }
  private draw(p: Prog, body: Mesh, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    const who = this.persons.get(this.age); if (who) { gl.uniform3fv(p.u('uLo'), who.lo); gl.uniform3fv(p.u('uSpan'), who.span); }
    gl.bindVertexArray(body.vao); gl.drawElements(gl.TRIANGLES, body.count, body.kind, 0);
  }
  private floor(row: Float32Array, vp: M4, svp: M4): void {
    const gl = this.gl, p = this.program('floor'), b = this.bounds, c = (b.z0 + b.z1) / 2, light = lights[this.ground]; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), rgb(light.shadow)); gl.uniform1f(p.u('uShade'), light.shade);
    gl.uniform2f(p.u('uReach'), Math.max(0.75, b.r + 0.25), (b.z1 - b.z0) / 2 + 0.35);
    // Where feet and hands touch the floor the shadow is a little darker, so nobody seems to float.
    const touch = new Float32Array(16), at = (n: string) => this.names.indexOf(n) * STRIDE + 4;
    ['foot', 'hand'].forEach((n, i) => ['L', 'R'].forEach((S, k) => { const o = at(n + S), t = at((n === 'foot' ? 'toe' : 'm1') + S); touch.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2 - c, Math.max(0, 1 - Math.min(row[o + 1], row[t + 1]) * (n === 'foot' ? 7 : 12)) * 0.75, 130], (i * 2 + k) * 4); }));
    gl.uniform4fv(p.u('uTouch'), touch); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** Weights and bench: dark, matte and plain. */
  private props({ clip: track, row, support: s }: Pose, vp: M4, svp: M4, L: number[], eye: number[], seen: boolean): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, p = this.program(seen ? 'prop' : 'prop-depth'), x = track.bones * STRIDE; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), 1); const light = lights[this.ground]; gl.uniform3fv(p.u('uRim'), rgb(light.rim)); gl.uniform1f(p.u('uRimShare'), light.rimShare);
    const put = (m: Mesh, mat: M4, color: string) => { gl.uniform3fv(p.u('uColor'), rgb(color)); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    if (track.hasBar) {
      const y = row[x + 1], z = row[x + 2], P = this.plate, side = (s: number, a: number, r: number, half: number, color: string) => put(this.cyl, placeAlong([s * a, y, z], [1, 0, 0], [half, r, r]), color);
      side(0, 0, 0.0145, BAR_END, gear.handle);
      for (const s of [-1, 1]) { side(s, PLATES_AT, P, 0.02, gear.plate); side(s, PLATES_AT, P * 0.42, 0.026, gear.iron); side(s, PLATES_AT + 0.04, 0.03, 0.016, gear.iron); side(s, PLATES_AT - 0.032, 0.026, 0.012, gear.iron); side(s, (PLATES_AT + BAR_END) / 2, 0.021, (BAR_END - PLATES_AT) / 2, gear.handle); }
    }
    if (track.hasFixedBar) put(this.cyl, placeAlong([0, row[x + 16], row[x + 17]], [1, 0, 0], [0.62, 0.016, 0.016]), gear.handle);
    for (let i = 0; i < track.bells; i += 1) {
      const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]], part = (a: number, half: number, r: number, color: string) => put(this.cyl, placeAlong([0, 1, 2].map((k) => at[k] + d[k] * a), d, [half, r, r]), color);
      part(0, 0.07, 0.0145, gear.handle);
      for (const s of [-1, 1]) { part(s * 0.092, 0.024, 0.046, gear.iron); part(s * 0.092, 0.03, 0.038, gear.plate); }
    }
    if (s) {
      // A plain wooden chair or table: a top, four legs, and for the chair a back.
      const block = (px: number, py: number, pz: number, w: number, h: number, l: number, color: string) => put(this.box, new Float32Array([w / 2, 0, 0, 0, 0, h / 2, 0, 0, 0, 0, l / 2, 0, px, py, pz, 1]), color), half = s.across / 2 - 0.03, tall = s.high - s.thick;
      block(0, s.high - s.thick / 2, (s.from + s.to) / 2, s.across, s.thick, s.to - s.from, gear.wood);
      for (const k of [-1, 1]) { for (const pz of [s.from + 0.03, s.to - 0.03]) block(k * half, tall / 2, pz, 0.035, tall, 0.035, gear.woodDark); if (s.kind === 'seat') block(k * half, s.high + 0.2, s.from + 0.03, 0.035, 0.4, 0.03, gear.woodDark); }
      if (s.kind === 'seat') block(0, s.high + 0.33, s.from + 0.03, s.across - 0.02, 0.12, 0.022, gear.wood); else for (const pz of [s.from + 0.03, s.to - 0.03]) block(0, tall - 0.035, pz, s.across - 0.08, 0.07, 0.02, gear.woodDark);
    }
    if (track.bench) { const { height: h, from, to } = track.bench, c = (from + to) / 2, l = (to - from) / 2; put(this.box, placeAlong([0, h - 0.035, c], [1, 0, 0], [0.14, 0.035, l + 0.09]), gear.bench); for (const z of [from + 0.12, to - 0.05]) { put(this.box, placeAlong([0, (h - 0.07) / 2, z], [1, 0, 0], [0.03, (h - 0.07) / 2, 0.03]), gear.iron); put(this.box, placeAlong([0, 0.015, z], [1, 0, 0], [0.2, 0.015, 0.03]), gear.iron); } }
  }
}
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
