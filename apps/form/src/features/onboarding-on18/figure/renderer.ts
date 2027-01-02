// Draws the body on one canvas: a cast of pale stone in plain clothes, lit from the upper left in a quiet room. WebGL2, so web only.
// Adapted from Form's figure study: skinning, equipment, the shadow and the light round a muscle come from there. Light, stone,
// wall, clothes and the way muscles are lit are made for this onboarding.
import type { Body } from '../../shared/figure3d/body';
import { PLATE, STRIDE, type Track } from '../../shared/figure3d/track';
import type { Figure } from './asset';
import { GROUPS, JOINT_SLOTS } from './groups';
import type { Look } from './looks';
import type { Fitted } from './gear';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './mat';
import type { Moment } from './mover';
import { ARM_TOP, buildSurface, dressGLSL, EYE, EYE_R, groupShares, HEM, SWELL, swell, swellAt, WAIST, type Shape, type Surface } from './surface';

/** One camera on the whole canvas. */
export type View = {
  w: number; h: number; yaw: number; pitch: number; /** The point it looks at and how far away it stands, in metres. */ focus: readonly number[]; distance: number;
  /** Height of the picture at one metre, in metres: the opening of the lens. */ lens: number;
  /** Moves the picture up, and right, by this share of the canvas. */ rise: number; shift: number;
};
/** What is lit and how strongly, one number per group in the order of `GROUPS`. */
export type Lights = { main: Float32Array; help: Float32Array; /** Marked joints: place in the room, radius and strength of each. */ joints: Float32Array; jointOn: Float32Array; /** 0 to 1: how much of the light round lit muscles shows. */ halo: number };
/** Everything about the room that is not the body. In points. */
export type Room = { from: Look; to: Look; mix: number; /** The wall far from the body and right behind it, as numbers from 0 to 1. */ edge: readonly number[]; core: readonly number[]; /** The middle of the light on the wall, and how far it reaches. */ pool: readonly [number, number, number]; /** Where the picture gives way to words: top, bottom, left, right. */ veil: readonly [number, number, number, number]; /** Metres the chest is lifted by a breath. */ breath: number; /** 0 to 1: how much of the seat behind the body shows. */ seat: number };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
export type Outline = { cell: number; rows: number; cols: number; reach: Float32Array; near: Float32Array; /** Squares in which furniture or a weight stands. */ busy: Uint8Array };
const SHADOW = 2048;
/** A plain chair: how high its seat is, how far behind the heels the middle stands, half the size of the seat, and how high the back reaches, in metres. */
export const SEAT = { rise: 0.43, back: -0.285, half: [0.215, 0.2], tall: 0.84 };

const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
/** The light that reaches a point. Depths are compared here and not by the graphics chip: some phones answer "in shadow" for everything. */
const LIT = `
float open1(vec2 u, float z){ return step(z,texture(uSM,u).r); }
float lit(vec3 q){ vec2 p=q.xy*SIDE-.5, f=fract(p), a=(floor(p)+.5)/SIDE; float e=1./SIDE; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }`.replaceAll('SIDE', SHADOW.toFixed(1));
/** The wall: a soft pool of light behind the body and a quieter edge. Every part that hides something behind the wall draws this same wall. */
const WALL = `
uniform vec3 uEdge, uCore; uniform vec3 uPool; uniform vec2 uSize;
float grain(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec3 wall(vec2 px){ vec2 d=(px-uPool.xy)/uPool.z; d.y*=.82; float r=length(d), k=exp(-r*r*1.35); return mix(uEdge,uCore,k)+(grain(px)-.5)/200.; }`;
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=4) in float aFibre; layout(location=5) in vec4 aExtra;
layout(location=6) in vec4 aG0; layout(location=7) in vec4 aG1; layout(location=8) in vec4 aG2; layout(location=9) in vec4 aG3; layout(location=10) in vec4 aG4; layout(location=11) in vec4 aG5;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform vec4 uMainOn[6], uHelpOn[6]; uniform float uBreath;
out vec3 vPos, vNor, vRest; out float vAo, vEdge, vArm, vHead, vFibre; out vec2 vLit; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float share(vec4 on[6]){ return dot(aG0,on[0])+dot(aG1,on[1])+dot(aG2,on[2])+dot(aG3,on[3])+dot(aG4,on[4])+dot(aG5,on[5]); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vec3 at=aPos; vFibre=aFibre; vLit=vec2(share(uMainOn),share(uHelpOn));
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
  vRest=aPos; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)); vEdge=aExtra.y; vArm=aExtra.z; vHead=aExtra.w; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes and face stay put as it moves.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vEdge, vArm, vHead, vFibre; in vec2 vLit; in vec4 vShadow;
uniform vec3 uEye, uL, uR, uStone, uCloth, uShorts, uHair, uDark, uBright, uCool, uMain[2], uHelp[2], uJoint; uniform float uCoolness; uniform vec4 uJoints[JOINTS]; uniform float uJointOn[JOINTS]; uniform sampler2D uSM; out vec4 col;
DRESS
LIGHT
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float into(float d){ float w=fwidth(d)*.8+.0004; return 1.-smoothstep(-w,w,d); }
/** A lamp of some size: the edge of a shadow is a passage, not a cut. */
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0022; float s=0., a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); for(int i=0;i<18;i++){ float t=float(i)*2.39996+a; s+=open1(q.xy+vec2(cos(t),sin(t))*sqrt((float(i)+.5)/18.)*.0066,q.z); } return s/18.; }
float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
/** The eyes of a cast: a lid line, a quiet iris cut a little deeper than the eyeball, and brows that are only a shadow. */
float face(){
  if(vHead<.5||vRest.z<.1) return 0.; vec2 p=vec2(abs(vRest.x),vRest.y)-vec2(EYE).xy; float w=fwidth(p.x)+.0004, open=step(length(vec3(abs(vRest.x),vRest.yz)-vec3(EYE)),EYE_R);
  float lid=p.y-.0022+14.*p.x*p.x, lash=(1.-smoothstep(.0004,.0012+w,abs(lid)))*open, r=length(p+vec2(.0004,.0022)), iris=(1.-smoothstep(.0062-w,.0066+w,r))*(1.-smoothstep(-w,w,lid))*open;
  float brow=max(abs(p.y-.0185+9.*p.x*p.x-.10*p.x)-.0014,abs(p.x-.001)-.0155); return max(max(lash*.34,iris*.42),(1.-smoothstep(-.0026,.0026,brow))*.17);
}
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor), H=normalize(uL+V); if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02); float join=vArm<.5?gusset(p):0.; N=normalize(mix(N,normalize(V+vec3(0.,.12,0.)),join*.82)); float nl=dot(N,uL), sh=mix(1.,shade(),smoothstep(0.,.3,nl)*(1.-join*.8));
  float trunk=vArm<.5?1.:smoothstep(ARM_TOP,ARM_TOP+.012,p.y); float shorts=edge(HEM,p.y)*(1.-edge(WAIST,p.y))*step(vArm,.5), dTop=topAt(p), top=into(dTop)*trunk, cloth=max(shorts,top), hair=vHead>.5?smoothstep(.004,-.02,hairAt(p)):0.;
  float mottle=noise(p*21.)*.6+noise(p*57.)*.4-.5; vec3 base=mix(uStone*(1.+mottle*.055),mix(uCloth,uShorts,shorts)*(1.+mottle*.03),cloth); base=mix(base,uHair*(1.+.16*(noise(p*vec3(170.,110.,140.))-.5)),hair); base*=1.-face();
  // The hem and the neckline cast a thread of shadow, so cloth reads as lying on the body.
  base*=1.-.22*(exp(-abs(p.y-HEM)*340.)*step(vArm,.5)+exp(-abs(dTop)*340.)*step(.97,p.y)*(vArm<.5?1.:smoothstep(1.3,1.32,p.y))+.5*exp(-abs(p.y-.962)*420.)*step(vArm,.5));
  float ao=smoothstep(-.12,.82,vAo), f=1.-max(dot(N,V),0.), d=smoothstep(-.42,.96,nl)*mix(.34,1.,sh);
  float line=(1.-smoothstep(.0,.15+fwidth(vEdge),vEdge))*(1.-cloth*.72)*(1.-smoothstep(.3,.6,vHead));
  float light=d*mix(.5,1.,ao); vec3 tone=mix(uDark*(.62+.38*ao),uBright,light);
  // Light sinks into stone and comes out warm where the lit side turns into shade.
  tone+=vec3(.075,.028,-.012)*(1.-cloth*.85)*exp(-pow((light-.38)/.2,2.));
  vec3 c=base*tone*(1.-line*.03);
  float across=max(dot(N,uR),0.), away=pow(f,2.4); c+=uCool*base*uCoolness*(across*across*.9+away*1.1*smoothstep(-.2,.6,dot(N,uR)))*mix(.5,1.,ao);
  float nh=max(dot(N,H),0.); c+=uBright*sh*(1.-cloth*.8)*(pow(nh,14.)*.055+pow(nh,70.)*.06)*(1.-hair*.7);
  // A lit muscle glows from inside: brightest where it faces you and over its middle, deep where it dives under the next. Light and
  // shade still pass over it, so its shape stays.
  float m=smoothstep(.12,.88,vLit.x), h=smoothstep(.12,.88,vLit.y)*(1.-m); m*=1.-hair; h*=1.-hair;
  // The inner thigh lights up along the thigh and not where the legs of the shorts meet.
  { vec2 q=(p.xy-vec2(0.,.79))/vec2(.1,.125); q*=q; q*=q; float high=vArm<.5?exp(-q.x-q.y)*smoothstep(.0,.05,p.z):0.; h*=1.-high; m*=1.-high; }
  float full=smoothstep(.05,1.,dot(N,V))*(.62+.38*smoothstep(.0,.7,vEdge)), body=.50+.62*light;
  c=mix(c,mix(uHelp[0],uHelp[1],full)*body,h*mix(.94,.80,cloth)); c=mix(c,mix(uMain[0],uMain[1],full)*body,m*mix(.97,.86,cloth));
  c+=(uMain[1]*m+uHelp[1]*h*.4)*(.10*full*full+.10*pow(nh,24.)*sh)*(1.-cloth*.4); c*=1.-.16*max(m,h)*line;
  // A marked joint stands in its own small spotlight.
  for(int i=0;i<JOINTS;i++){ if(uJointOn[i]<=0.) break; vec3 q=vPos-uJoints[i].xyz; float R=uJoints[i].w, along=dot(q,V), at=length(q-V*along)/R, near=(1.-smoothstep(1.5,2.1,length(q)/R))*smoothstep(-.6,-.1,along/R);
    c=mix(c,uJoint*(.72+.34*light),near*uJointOn[i]*(.55*(1.-smoothstep(.1,1.05,at)))); }
  col=vec4(c,1.);
}`.replace('DRESS', () => dressGLSL).replace('LIGHT', () => LIT).replaceAll('JOINTS', String(JOINT_SLOTS)).replaceAll('ARM_TOP', ARM_TOP.toFixed(4)).replaceAll('HEM', HEM.toFixed(4)).replace('WAIST', WAIST.toFixed(4)).replaceAll('vec3(EYE)', `vec3(${EYE.map((x) => x.toFixed(4))})`).replaceAll('vec2(EYE).xy', `vec2(${EYE.slice(0, 2).map((x) => x.toFixed(4))})`).replace('EYE_R', EYE_R.toFixed(4));
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
// The light round a lit muscle: where it comes from, spread twice, then laid only outside the muscle, so its edge stays clear.
const FS_LAMP = `#version 300 es
precision highp float; in vec2 vLit; out vec4 col; void main(){ float m=smoothstep(.3,.9,vLit.x); col=vec4(m,smoothstep(.3,.9,vLit.y)*(1.-m)*.6,1.,1.); }`;
const VS_FULL = `#version 300 es
precision highp float; out vec2 vP; void main(){ vP=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(vP*2.-1.,0.,1.); }`;
const FS_BLUR = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uTex; uniform vec2 uStep; out vec4 col; void main(){ vec4 c=vec4(0.); float n=0.; for(int i=-10;i<=10;i++){ float w=exp(-float(i*i)/40.); c+=texture(uTex,vP+uStep*float(i))*w; n+=w; } col=c/n; }`;
const FS_HALO = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uTex, uFrom; uniform vec3 uMain, uHelp; uniform vec2 uHalo; out vec4 col;
void main(){ vec4 at=vec4(0.); vec2 e=1./vec2(textureSize(uFrom,0)); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) at+=texture(uFrom,vP+e*vec2(x,y)*.75)/9.; vec2 h=texture(uTex,vP).rg; float s=h.r+h.g, a=(1.-exp(-s*2.4))*mix(uHalo.x,uHalo.y,at.b)*(1.-smoothstep(.0,.7,at.r+at.g)); col=vec4((uMain*h.r+uHelp*h.g)/max(s,1e-4),a); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye, uDark, uBright; uniform float uAlpha, uShadow, uShine; uniform sampler2D uSM; out vec4 col;LIGHT
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos), q=vShadow.xyz*.5+.5; float s=1.; if(uShadow>0.){ s=0.; float a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); for(int k=0;k<18;k++){ float t=float(k)*2.39996+a; s+=open1(q.xy+vec2(cos(t),sin(t))*sqrt((float(k)+.5)/18.)*.009,q.z-.003); } s/=18.; }
 float d=smoothstep(-.4,.95,dot(n,uL))*mix(.55,1.,s); vec3 c=uColor*mix(uDark,uBright,d)+uShine*pow(max(dot(n,normalize(uL+V)),0.),40.)*s; float rim=pow(1.-abs(dot(n,V)),3.); col=vec4(c,mix(min(1.,uAlpha+rim*.35),1.,step(.99,uAlpha))); }`.replace('LIGHT', () => LIT);
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk, uPoolC; uniform float uShade; uniform vec4 uFeet[2]; out vec4 col;LIGHT
void main(){ float r=length(vP); float a=0.;
 // A lamp of some size throws a shadow that is sharp at the feet and soft further off.
 if(r<1.5){ vec3 q=vShadow.xyz*.5+.5; float s=0., wide=mix(.004,.034,smoothstep(.0,1.,r)), o=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); for(int i=0;i<28;i++){ float t=float(i)*2.39996+o, k=sqrt((float(i)+.5)/28.); s+=open1(q.xy+vec2(cos(t),sin(t))*k*wide,q.z-.0009); } a=(1.-s/28.)*uShade*(1.-smoothstep(.25,1.5,r)); }
 for(int i=0;i<2;i++){ vec2 d=vP-uFeet[i].xy; float c=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z; a+=c*uShade*.8*(1.-a); }
 // The pool of light is added, and the shadow takes it away again, so a shadow is always darker than its floor.
 float pool=1.-smoothstep(.0,2.1,r); col=vec4(uInk*a+uPoolC*pool*pool*(1.-a),a); }`.replace('LIGHT', () => LIT);
const VS_BG = `#version 300 es
precision highp float; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(p*2.-1.,.99999,1.); }`;
const FS_BG = `#version 300 es
precision highp float; uniform float uCover; uniform vec4 uVeil; uniform float uSoft; out vec4 col;WALL
void main(){ vec2 px=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y); float a=uCover; if(uSoft>0.){ vec4 d=vec4(uVeil.x-px.y,px.y-uSize.y+uVeil.y,uVeil.z-px.x,px.x-uSize.x+uVeil.w)/uSoft; vec4 v=smoothstep(vec4(-.15),vec4(1.),d)*vec4(1.,1.,0.,0.); a=max(a,max(max(v.x,v.y),max(v.z,v.w))); } col=vec4(wall(px),a); }`.replace('WALL', () => WALL);

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
/** The lamp as a multiplier: a colour, brighter than white by `k`. */
const lampOf = (l: Look): number[] => rgb(l.bright).map((x) => x * l.lamp);
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

/** What every canvas can share: the skin at one build, and each point's share of every muscle group. */
export type Cast = { surface: Surface; shares: Uint8Array[] };
export const makeCast = (figure: Figure, body: Body, shape: Shape): Cast => ({ surface: buildSurface(figure, body.names, shape), shares: groupShares(figure, GROUPS) });

export class FormRenderer {
  private gl!: WebGL2RenderingContext;
  private programs = new Map<string, Prog>(); private form!: WebGLVertexArrayObject; private indexCount = 0;
  private cyl!: Mesh; private box!: Mesh; private block!: Mesh; private rail!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private readonly palette: Float32Array; private lost = false; /** Places of ulna, radius and hand among the bones. */ private readonly armL: number[]; private readonly armR: number[];
  /** Pixels for each point of the canvas. */
  scale = 1;
  onLost?: () => void; onRestored?: () => void;

  constructor(readonly canvas: HTMLCanvasElement, private readonly figure: Figure, private readonly body: Body, private readonly cast: Cast) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.palette = new Float32Array(body.names.length * 16); [this.armL, this.armR] = ['L', 'R'].map((S) => ['ulna', 'rad', 'hand'].map((n) => body.names.indexOf(n + S)));
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }
  /** Gives the graphics memory back. */
  dispose(): void { this.onLost = this.onRestored = undefined; this.lost = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.lamp = null;
    const { figure, cast } = this, vao = gl.createVertexArray()!; gl.bindVertexArray(vao); this.form = vao; this.indexCount = figure.indices.length;
    const buffer = (data: BufferSource) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); };
    const floats = (at: number, n: number, data: Float32Array) => { buffer(data as BufferSource); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); };
    const bytes = (at: number, data: Uint8Array) => { buffer(data as BufferSource); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.UNSIGNED_BYTE, true, 0, 0); };
    floats(0, 3, cast.surface.pos); floats(3, 3, cast.surface.nor); floats(5, 4, cast.surface.extra); floats(4, 1, figure.fibre); bytes(2, figure.weights); cast.shares.forEach((data, i) => bytes(6 + i, data));
    buffer(figure.bones as BufferSource); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.block = this.mesh(rounded(SEAT.half[0], 0.02, SEAT.half[1], 0.014)); this.rail = this.mesh(rounded(SEAT.half[0] - 0.012, 0.055, 0.011, 0.01)); this.quad = this.mesh(plane());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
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

  private matrices(v: View): { vp: M4; eye: number[] } {
    const { focus: c, distance: far, yaw, pitch } = v, cp = Math.cos(pitch), eye = [c[0] + Math.sin(yaw) * cp * far, c[1] + Math.sin(pitch) * far, c[2] + Math.cos(yaw) * cp * far];
    const lens = perspective(2 * Math.atan(v.lens / 2), v.w / v.h, Math.max(0.1, far - 5), far + 9); lens[9] -= 2 * v.rise; lens[8] -= 2 * v.shift;
    return { vp: mulM(lens, lookAt(eye, [...c])), eye };
  }

  /** Where a point of the body is now, before the camera. Uses the bones of the last frame drawn. */
  private posed(v: number, out: number[]): void {
    const { bones, weights } = this.figure, base = this.cast.surface.pos, P = this.palette, x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2]; out[0] = out[1] = out[2] = 0;
    for (let k = 0; k < 4; k += 1) { const w = weights[v * 4 + k] / 255, q = bones[v * 4 + k] * 16; if (w) for (let r = 0; r < 3; r += 1) out[r] += w * (P[q + r * 4] * x + P[q + r * 4 + 1] * y + P[q + r * 4 + 2] * z + P[q + r * 4 + 3]); }
    if (y > 1.2 && y < 1.6) { const g = swellAt(x, y, z); for (let r = 0; r < 3; r += 1) out[r] += g * this.swell[(x > 0 ? 0 : 3) + r]; }
    // The forearm's core is held on the line from elbow to wrist, as in the shader.
    const [ulna, rad, hand] = x > 0 ? this.armL : this.armR; let own = 0;
    for (let k = 0; k < 4; k += 1) if (bones[v * 4 + k] === ulna || bones[v * 4 + k] === rad) own += weights[v * 4 + k] / 255;
    if (own < 0.5) return;
    const E = this.figure.bind[ulna], H = this.figure.bind[hand], A = [H[0] - E[0], H[1] - E[1], H[2] - E[2]], t = Math.min(1, Math.max(0, ((x - E[0]) * A[0] + (y - E[1]) * A[1] + (z - E[2]) * A[2]) / (A[0] ** 2 + A[1] ** 2 + A[2] ** 2)));
    const f = this.fore, s = x > 0 ? 0 : 6, c = [E[0] + A[0] * t, E[1] + A[1] * t, E[2] + A[2] * t], full = smooth(0, 0.16, t);
    for (let r = 0; r < 3; r += 1) { let was = 0; for (let k = 0; k < 4; k += 1) { const q = bones[v * 4 + k] * 16; was += weights[v * 4 + k] / 255 * (P[q + r * 4] * c[0] + P[q + r * 4 + 1] * c[1] + P[q + r * 4 + 2] * c[2] + P[q + r * 4 + 3]); } out[r] += full * (f[s + r] + (f[s + 3 + r] - f[s + r]) * t - was); }
  }
  /** A place in the room in points on the canvas, and how far from the camera it is. */
  place(p: readonly number[], view: View): { x: number; y: number; depth: number } {
    const { vp } = this.matrices(view), c = [0, 1, 3].map((r) => vp[r] * p[0] + vp[r + 4] * p[1] + vp[r + 8] * p[2] + vp[r + 12]);
    return { x: (c[0] / c[2] * 0.5 + 0.5) * view.w, y: (0.5 - c[1] / c[2] * 0.5) * view.h, depth: c[2] };
  }
  /** A point of the body on the canvas, and how squarely it faces the camera: 1 is straight on, below 0 is hidden. */
  project(v: number, view: View): { x: number; y: number; facing: number; depth: number } {
    const { eye } = this.matrices(view), p = [0, 0, 0], n = [0, 0, 0], P = this.palette, { bones, weights } = this.figure, flat = this.cast.surface.nor; this.posed(v, p);
    for (let k = 0; k < 4; k += 1) { const w = weights[v * 4 + k] / 255, q = bones[v * 4 + k] * 16; for (let r = 0; r < 3; r += 1) n[r] += w * (P[q + r * 4] * flat[v * 3] + P[q + r * 4 + 1] * flat[v * 3 + 1] + P[q + r * 4 + 2] * flat[v * 3 + 2]); }
    const to = norm3([eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]]), m = norm3(n); return { ...this.place(p, view), facing: m[0] * to[0] + m[1] * to[1] + m[2] * to[2] };
  }
  /** Where a point of the body is in the room now. */
  where(v: number): number[] { const p = [0, 0, 0]; this.posed(v, p); return p; }
  /** The nearest point of the body under a canvas position, or -1. A larger step looks at fewer points. */
  pick(x: number, y: number, view: View, step = 1): number {
    const { vp } = this.matrices(view), p = [0, 0, 0], reach = 9 * Math.sqrt(step); let best = -1, near = Infinity;
    for (let v = 0; v < this.figure.count; v += step) {
      this.posed(v, p); const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      const dx = ((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * 0.5 + 0.5) * view.w - x, dy = (0.5 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * 0.5) * view.h - y, d = Math.hypot(dx, dy);
      if (d < reach && w + d * 0.006 < near) { near = w + d * 0.006; best = v; }
    }
    return best;
  }
  /**
   * The body as names see it: how far it reaches to the left and right at each height of the canvas, and how near its nearest
   * point is in each small square. Keeps names off the body, and lines from ending on a muscle that something else hides.
   */
  outline(view: View, cell: number, things: readonly (readonly number[])[] = []): Outline {
    const { vp } = this.matrices(view), rows = Math.ceil(view.h / cell), cols = Math.ceil(view.w / cell), reach = new Float32Array(rows * 2), near = new Float32Array(rows * cols).fill(Infinity), p = [0, 0, 0];
    for (let r = 0; r < rows; r += 1) { reach[r * 2] = Infinity; reach[r * 2 + 1] = -Infinity; }
    for (let v = 0; v < this.figure.count; v += 11) {
      this.posed(v, p); const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15], x = ((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * 0.5 + 0.5) * view.w, r = Math.floor((0.5 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * 0.5) * view.h / cell), c = Math.floor(x / cell);
      if (r < 0 || r >= rows) continue; reach[r * 2] = Math.min(reach[r * 2], x); reach[r * 2 + 1] = Math.max(reach[r * 2 + 1], x); if (c >= 0 && c < cols) near[r * cols + c] = Math.min(near[r * cols + c], w);
    }
    const busy = new Uint8Array(rows * cols); for (const t of things) { const at = this.place(t, view), r = Math.floor(at.y / cell), c = Math.floor(at.x / cell); if (r >= 0 && r < rows) { if (c >= 0 && c < cols) busy[r * cols + c] = 1; reach[r * 2] = Math.min(reach[r * 2], at.x); reach[r * 2 + 1] = Math.max(reach[r * 2 + 1], at.x); } }
    return { cell, rows, cols, reach, near, busy };
  }

  render(now: Moment, view: View, lights: Lights, room: Room, box: Bounds): void {
    const gl = this.gl, track = now.track; if (this.lost || !track) return;
    const k = this.scale, W = Math.round(view.w * k), H = Math.round(view.h * k); if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.writePose(now.row); const mixed = (f: (l: Look) => number[]): number[] => { const a = f(room.from), b = f(room.to); return a.map((x, i) => x + (b[i] - x) * room.mix); }, colour = (f: (l: Look) => string) => mixed((l) => rgb(f(l)));
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    // The lamp stands up and to the left of the camera and goes round with it, as with a figure on a turntable in a studio.
    // One lamp lights the body and casts the shadow, so the two always agree and the side you look at is always lit.
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), L = norm3([-0.55 * cy + 0.55 * sy, 1.12, 0.55 * sy + 0.55 * cy]), R = norm3([0.86 * cy - 0.28 * sy, 0.1, -0.86 * sy - 0.28 * cy]);
    const svp = this.shadow(track, now.row, L, box, room.seat); gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const { vp, eye } = this.matrices(view), bg = this.program('bg', VS_BG, FS_BG), dark = colour((l) => l.dark), bright = mixed(lampOf);
    const wall = (cover: number, veil: boolean) => {
      gl.useProgram(bg.p); gl.uniform3fv(bg.u('uEdge'), room.edge); gl.uniform3fv(bg.u('uCore'), room.core); gl.uniform3f(bg.u('uPool'), room.pool[0] * k, room.pool[1] * k, room.pool[2] * k); gl.uniform2f(bg.u('uSize'), W, H);
      gl.uniform1f(bg.u('uCover'), cover); gl.uniform4f(bg.u('uVeil'), room.veil[0] * k, room.veil[1] * k, room.veil[2] * k, room.veil[3] * k); gl.uniform1f(bg.u('uSoft'), veil ? 56 * k : 0); gl.bindVertexArray(this.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    gl.depthMask(false); wall(1, false); gl.depthMask(true);
    this.floor(now.row, vp, svp, (box.z0 + box.z1) / 2, colour((l) => l.shadow), room.core.map((x) => x * mixed((l) => [l.pool])[0]), mixed((l) => [l.shade])[0]);
    const surf = this.program('body', VS, FS_BODY), v3 = (n: string, x: number[]) => gl.uniform3fv(surf.u(n), x); gl.useProgram(surf.p); v3('uEye', eye); v3('uL', L); v3('uR', R); gl.uniform1i(surf.u('uSM'), 1);
    v3('uStone', colour((l) => l.stone)); v3('uCloth', colour((l) => l.cloth)); v3('uShorts', colour((l) => l.shorts)); v3('uHair', colour((l) => l.hair)); v3('uDark', dark); v3('uBright', bright); v3('uCool', colour((l) => l.cool)); gl.uniform1f(surf.u('uCoolness'), mixed((l) => [l.coolness])[0]);
    v3('uMain', mixed((l) => l.main.flatMap(rgb))); v3('uHelp', mixed((l) => l.help.flatMap(rgb))); v3('uJoint', colour((l) => l.joint)); gl.uniform4fv(surf.u('uJoints'), lights.joints); gl.uniform1fv(surf.u('uJointOn'), lights.jointOn);
    this.draw(surf, vp, svp, lights, room.breath);
    this.props(track, now.row, vp, svp, L, eye, { colour: colour((l) => l.prop), seat: colour((l) => l.seat), dark, bright }, room.seat);
    if (lights.halo > 0.01) this.halo(track, now.row, vp, eye, L, lights, room, colour((l) => l.main[1]), colour((l) => l.help[1]), mixed((l) => [l.halo])[0] * lights.halo, W, H);
    // The wall comes back over the picture where words stand, and over all of it while one pose gives way to another. The wall itself never changes.
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); wall(1 - now.opacity, true); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  }
  private lamp: { w: number; h: number; tex: WebGLTexture[]; fbo: WebGLFramebuffer[]; depth: WebGLRenderbuffer } | null = null;
  /** The light round every lit muscle. Worked out at a third of the size, which is enough for something this soft. */
  private halo(track: Fitted, row: Float32Array, vp: M4, eye: number[], L: number[], lights: Lights, room: Room, main: number[], help: number[], strength: number, W: number, H: number): void {
    const gl = this.gl, w = Math.max(2, Math.round(W / 3)), h = Math.max(2, Math.round(H / 3));
    if (this.lamp?.w !== w || this.lamp.h !== h) {
      this.lamp?.tex.forEach((t) => gl.deleteTexture(t)); this.lamp?.fbo.forEach((f) => gl.deleteFramebuffer(f)); if (this.lamp) gl.deleteRenderbuffer(this.lamp.depth);
      const depth = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      const made = [0, 1, 2].map((i) => { const tex = gl.createTexture()!, fbo = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (!i) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); return { tex, fbo }; });
      this.lamp = { w, h, tex: made.map((m) => m.tex), fbo: made.map((m) => m.fbo), depth };
    }
    const { tex, fbo } = this.lamp, full = (from: WebGLTexture, to: number) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[to]); gl.bindTexture(gl.TEXTURE_2D, from); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[0]); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    const from = this.program('lamp', VS, FS_LAMP); gl.useProgram(from.p); this.draw(from, vp, vp, lights, room.breath); this.props(track, row, vp, vp, L, eye, null, room.seat);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.quad.vao);
    const blur = this.program('blur', VS_FULL, FS_BLUR), reach = h / 210; gl.useProgram(blur.p); gl.uniform1i(blur.u('uTex'), 0);
    gl.uniform2f(blur.u('uStep'), reach / w, 0); full(tex[0], 1); gl.uniform2f(blur.u('uStep'), 0, reach / h); full(tex[1], 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    const over = this.program('halo', VS_FULL, FS_HALO); gl.useProgram(over.p); gl.uniform1i(over.u('uTex'), 0); gl.uniform1i(over.u('uFrom'), 2); gl.uniform3fv(over.u('uMain'), main); gl.uniform3fv(over.u('uHelp'), help); gl.uniform2f(over.u('uHalo'), strength, strength * 0.55);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[2]);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
  }
  /** Draws the shadow map, fitted round everything that can cast a shadow, the whole bar included. */
  private shadow(track: Fitted, row: Float32Array, L: number[], b: Bounds, seat: number): M4 {
    const gl = this.gl, wide = Math.max(b.r, track.hasBar ? 1.34 : 0, track.hasFixedBar ? 0.78 : 0), z0 = seat > 0 ? Math.min(b.z0, SEAT.back - SEAT.half[1] - 0.05) : b.z0, c = [0, (b.y0 + b.y1) / 2, (z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-wide, wide]) for (const y of [b.y0, b.y1]) for (const z of [z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS, FS_FLAT); gl.useProgram(cast.p); this.draw(cast, svp, svp, null, 0); this.props(track, row, svp, svp, L, [0, 0, 0], null, seat);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private jointAt(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }
  private draw(p: Prog, vp: M4, svp: M4, lights: Lights | null, breath: number): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell); gl.uniform1f(p.u('uBreath'), breath);
    if (lights) { gl.uniform4fv(p.u('uMainOn'), lights.main); gl.uniform4fv(p.u('uHelpOn'), lights.help); }
    gl.bindVertexArray(this.form); gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
  }
  private floor(row: Float32Array, vp: M4, svp: M4, c: number, ink: number[], pool: number[], shade: number): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR); gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), ink); gl.uniform3fv(p.u('uPoolC'), pool); gl.uniform1f(p.u('uShade'), shade);
    const feet = new Float32Array(8); ['footL', 'footR'].forEach((n, i) => { const o = this.body.names.indexOf(n) * STRIDE + 4, t = this.body.names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2 - c, Math.max(0, 1 - row[t + 1] * 6), 130], i * 4); });
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** A seat on four legs with a low back. */
  private chair(put: (m: Mesh, mat: M4) => void): void {
    const { rise, back, half: [w, d], tall } = SEAT, move = (y: number, z: number) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, y, z, 1]), post = (a: number[], b: number[]) => { const v = b.map((x, i) => x - a[i]), l = Math.hypot(...v); put(this.cyl, placeAlong(a.map((x, i) => x + v[i] / 2), v.map((x) => x / l), [l / 2, 0.0145, 0.0145])); };
    put(this.block, move(rise - 0.02, back)); put(this.rail, move(tall - 0.055, back - d - 0.035));
    for (const s of [-1, 1]) { post([s * (w - 0.025), rise - 0.03, back + d - 0.03], [s * (w - 0.01), 0, back + d - 0.012]); post([s * (w - 0.025), rise - 0.03, back - d + 0.02], [s * (w - 0.01), 0, back - d - 0.02]); post([s * (w - 0.03), rise - 0.02, back - d + 0.02], [s * (w - 0.03), tall - 0.04, back - d - 0.028]); }
  }
  private props(track: Fitted, row: Float32Array, vp: M4, svp: M4, L: number[], eye: number[], look: { colour: number[]; seat: number[]; dark: number[]; bright: number[] } | null, seat: number): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, depth = !look, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP), x = track.bones * STRIDE; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), depth ? 0 : 1); gl.uniform1f(p.u('uShine'), 0.25); if (look) { gl.uniform3fv(p.u('uDark'), look.dark); gl.uniform3fv(p.u('uBright'), look.bright); }
    const put = (m: Mesh, mat: M4, k = 1, alpha = 1, base = look ? look.colour : [0, 0, 0]) => { gl.uniform3f(p.u('uColor'), base[0] * k, base[1] * k, base[2] * k); gl.uniform1f(p.u('uAlpha'), alpha); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    // The seat stands where it is and only comes up out of the dark, so nothing slides in behind a person who is about to sit.
    if (seat > (depth ? 0.5 : 0.004)) { if (!depth && seat < 1) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); } gl.uniform1f(p.u('uShine'), 0.03); this.chair((m, mat) => put(m, mat, 1, seat, look?.seat)); gl.uniform1f(p.u('uShine'), 0.25); gl.disable(gl.BLEND); }
    const X = [1, 0, 0], late: (() => void)[] = [];
    if (track.blocks) { gl.uniform1f(p.u('uShine'), 0.03); track.blocks.forEach((b, i) => put(this.box, placeAlong(b.mid, X, b.half), i ? 0.9 : 1, 1, look?.seat)); gl.uniform1f(p.u('uShine'), 0.25); }
    if (track.hasBar) {
      const [, y, z] = [0, row[x + 1], row[x + 2]];
      // The bar curves from the hands out; sleeves and plates tilt with it.
      const bend = row[x + 23], drop = (at: number) => { const k = Math.max(0, Math.abs(at) - 0.18) / 0.52; return bend * k * k * (1.5 - 0.5 * Math.min(k, 1)); };
      const cuts = [-1.05, -0.66, -0.5, -0.34, -0.18, 0.18, 0.34, 0.5, 0.66, 1.05];
      for (let i = 0; i + 1 < cuts.length; i += 1) { const [a, b] = [cuts[i], cuts[i + 1]], ya = Math.abs(a) > 1 ? y - drop(0.7) - (drop(0.7) - drop(0.64)) * 5.8 : y - drop(a), yb = Math.abs(b) > 1 ? y - drop(0.7) - (drop(0.7) - drop(0.64)) * 5.8 : y - drop(b), l = Math.hypot(b - a, yb - ya); put(this.cyl, placeAlong([(a + b) / 2, (ya + yb) / 2, z], [(b - a) / l, (yb - ya) / l, 0], [l / 2 + 0.001, 0.014, 0.014]), 1.5); }
      // From the side a plate would hide the lift, so it thins to a rim exactly as the camera comes round.
      const side = Math.abs(eye[0]) / (Math.hypot(eye[0], eye[1] - y, eye[2] - z) || 1), a = depth ? 1 : 1 - 0.78 * smooth(0.72, 0.96, side);
      for (const s of [-1, 1]) {
        const tilt = (drop(0.7) - drop(0.64)) / 0.06, N = norm3([s, -tilt, 0]), on = (at: number) => [s * at, y - drop(0.7) - tilt * (at - 0.7), z];
        put(this.cyl, placeAlong(on(0.86), N, [0.2, 0.025, 0.025]), 1.5, a); put(this.cyl, placeAlong(on(0.665), N, [0.012, 0.04, 0.04]), 1.5, a);
        late.push(() => { put(this.cyl, placeAlong(on(0.70), N, [0.024, PLATE, PLATE]), 1, a); put(this.cyl, placeAlong(on(0.75), N, [0.02, 0.17, 0.17]), 0.8, a); });
      }
    }
    if (track.strap) for (const n of ['m1L', 'm1R']) { const o = this.body.names.indexOf(n) * STRIDE + 4, a = [row[o], row[o + 1], row[o + 2]], v = track.strap.map((t, i) => t - a[i]), l = Math.hypot(...v); put(this.cyl, placeAlong(a.map((c, i) => c + v[i] * 0.485), v.map((c) => c / l), [l * 0.515, 0.0085, 0.0085]), 1, 1, look?.seat); }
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
/** A block with softly rounded edges, half as large as given on each side of its middle. */
function rounded(hx: number, hy: number, hz: number, r: number) {
  const v: number[] = [], i: number[] = [], h = [hx, hy, hz], n = 6, step: number[] = [];
  // Points crowd into the rounded edges and leave the flat middle alone.
  for (let k = 0; k <= n; k += 1) step.push(-1 - 1 + k / n); for (let k = 0; k <= n; k += 1) step.push(1 + k / n);
  for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) {
    const o = v.length / 6, b = (a + 1) % 3, c = (a + 2) % 3, m = step.length;
    for (const p of step) for (const q of step) {
      const inner = [0, 0, 0], d = [0, 0, 0]; inner[a] = s * (h[a] - r); d[a] = s;
      for (const [axis, u] of [[b, p], [c, q]] as const) { const side = Math.sign(u), t = Math.abs(u) - 1; inner[axis] = side * (h[axis] - r); d[axis] = side * Math.tan(Math.max(0, t) * Math.PI / 4); }
      const l = Math.hypot(d[0], d[1], d[2]); for (let k = 0; k < 3; k += 1) d[k] /= l; v.push(inner[0] + d[0] * r, inner[1] + d[1] * r, inner[2] + d[2] * r, d[0], d[1], d[2]);
    }
    for (let y = 0; y + 1 < m; y += 1) for (let x = 0; x + 1 < m; x += 1) { const k = o + y * m + x; i.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); }
  }
  return { v, i };
}
