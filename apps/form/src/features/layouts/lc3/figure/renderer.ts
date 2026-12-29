// Copied from variants/d/body/renderer.ts so this study can dress the body calmly and keep its head life-sized without
// changing shared code. Only the imports differ.
// Draws one pose on one canvas: a dressed, softly lit figure on an exercise mat. WebGL2, so web only.
// Adapted from design/form-figure-engine/view/renderer.ts (skinning, muscle colours, halo, shadow and equipment are the
// same); the clothes, hair, light, mat and backdrop are this variant's.
import type { Body } from '../../../shared/figure3d/body';
import type { Exercise } from '../../../shared/figure3d/exercise';
import { PLATE, STRIDE, type Track } from '../../../shared/figure3d/track';
import type { PlayerFrame } from '../../../shared/figure3d/player';
import type { Figure } from '../../../../variants/d/body/asset';
import { buildSurface, dressGLSL, EYE, HEM, normals, SHOE_TOP, SOCK_TOP, SWELL, swell, swellAt, WAIST } from '../../../../variants/d/body/surface';
import { HARDEST, HEAD_SCALE, MIDDLE, PUSH, PUSHING, QUIET, scaleOf, SHOWS, type Look, type Show } from './looks';
import type { Shape } from '../../../../variants/d/body/surface';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from '../../../../variants/d/body/mat';

export type View = { /** Device-independent pixels inside the canvas, from the top left. */ x: number; y: number; w: number; h: number; yaw: number; pitch: number; zoom: number; /** Moves the picture up by this share of the view's height, to leave room for words below. */ rise?: number; /** Look here instead of at the middle of the movement. */ focus?: number[]; /** Camera distance, when several views must show the body at one size. See `fit`. */ distance?: number; /** Moves the picture right by this share of the view's width. */ shift?: number };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;
const SHADOW = 2048;
/** How far muscles that show timing are taken out of the light and shade: 0 not at all, 1 completely. */
const EVEN = 0.4;
/** The head grows about the top of the neck. */
const NECK = [0, 1.485, 0.02];

/** Room for every named muscle of the figure, left and right apart. */
const MUSCLE_SLOTS = 96;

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
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra; layout(location=6) in vec2 aTint; layout(location=4) in float aFibre; layout(location=7) in float aMuscle;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform float uLevel[MUSCLES], uBreath;
out vec3 vPos, vNor, vRest; out float vAo, vEdge, vArm, vHead, vFibre; out vec2 vTint; out float vLevel; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  float level=uLevel[int(aMuscle+.5)]; vTint=level<0.?vec2(0):aTint; vLevel=max(level,0.); vec3 at=mix(aPos,NECK+(aPos-NECK)*HEAD,aExtra.w); vFibre=aFibre;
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
}`.replace('MUSCLES', String(MUSCLE_SLOTS)).replaceAll('NECK', vec3(NECK)).replaceAll('HEAD', HEAD_SCALE.toFixed(3)).replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes and face stay put as it moves.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vEdge, vArm, vHead, vFibre; in vec2 vTint; in float vLevel; in vec4 vShadow;
uniform vec3 uEye, uL, uMain[3], uHelp[3], uSkin, uBlush, uHair, uFace, uTop, uTrim, uShorts, uSock, uShoe, uSole, uShade, uRim; uniform float uEven, uSolid; uniform sampler2D uSM; out vec4 col;
DRESS
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float into(float d){ float w=fwidth(d)*.8+.0004; return 1.-smoothstep(-w,w,d); }
float band(float d, float a, float b){ return into(a-d)*into(d-b); }
/** The colour of one muscle now. */
vec3 tone(vec3 r[3]){ return mix(mix(r[0],r[1],clamp((vLevel-QUIET)/(MIDDLE-QUIET),0.,1.)),r[2],clamp((vLevel-MIDDLE)/(HARDEST-MIDDLE),0.,1.)); }
/** A quiet muscle lets the skin or the clothes show through its colour. */
vec3 sheer(vec3 base, vec3 r[3]){ return mix(base,tone(r),mix(uSolid,1.,pow(clamp((vLevel-QUIET)/(PUSH-QUIET),0.,1.),1.4))); }
/** Working muscles in one colour, helping muscles in the other. Where both meet, the working one wins. */
vec3 paint(vec3 base, float k){ float w=fwidth(vTint.x)+fwidth(vTint.y)+.08; vec3 was=base; base=mix(base,sheer(was,uHelp),smoothstep(.5-w,.5+w,vTint.y)*k); return mix(base,sheer(was,uMain),smoothstep(.5-w,.5+w,vTint.x)*k); }
${LIT}
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0014; float s=lit(q); for(int k=0;k<4;k++) s+=lit(q+vec3(vec2(k%2==0?-1.:1.,k<2?-1.:1.)*.0015,0)); return s/5.; }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor), H=normalize(uL+V); float sh=mix(1.,shade(),smoothstep(0.,.3,dot(N,uL)));
  bool trunk=vArm<.5||p.y>1.2; float shorts=edge(HEM,p.y)*(1.-edge(WAIST,p.y))*step(vArm,.5), dTop=trunk?tankAt(p):1., top=into(dTop), hair=vHead>.5?into(hairAt(p)):0., shoe=1.-edge(SHOE,p.y), sock=(1.-edge(SOCK,p.y))*(1.-shoe);
  vec3 base=uSkin;
  // The face is painted like a wooden toy's: two dots, two brows, a little colour in the cheeks. The sculpt gives the nose and mouth.
  if(vHead>.5&&p.z>.06){ vec2 q=vec2(abs(p.x),p.y)-vec2(EYE).xy; float cheek=length((q-vec2(.013,-.034))/vec2(.017,.012)); base=mix(base,uBlush,(1.-smoothstep(.3,1.,cheek))*.55);
    float dotE=length(q/vec2(.0078,.0115))-1.; base=mix(base,uFace,into(dotE*.01)); base=mix(base,vec3(1.),into((length((vec2(p.x-sign(p.x)*EYEX,q.y)-vec2(-.0022,.004))/.0027)-1.)*.003));
    float brow=max(abs(q.y-.0265+16.*(q.x-.002)*(q.x-.002))-.0024,abs(q.x-.001)-.0115); base=mix(base,uHair,into(brow)); float smile=max(abs(p.y-1.5035-9.*p.x*p.x)-.0014,abs(p.x)-.0215); base=mix(base,mix(uBlush,uFace,.45),into(smile)); }
  base=mix(base,uShorts,shorts); base=mix(base,uTrim,shorts*into(p.y-HEM-.011)); base=mix(base,uTop,top); base=mix(base,uTrim,top*band(dTop,-.0095,0.)*step(TANK+.02,p.y));
  base=mix(base,uSock,sock); base=mix(base,uShoe,shoe); base=mix(base,uSole,shoe*(1.-edge(.02,p.y))); base=mix(base,uSole,shoe*edge(.052,p.y)*into(-p.z-.012)*into(p.z-.052)*step(.5,fract(p.z*46.+.2))); base=mix(base,uHair,hair);
  float worn=max(max(shoe,sock),hair), work=clamp(vTint.x+.8*vTint.y,0.,1.)*(1.-worn), cloth=max(shorts,top);
  base=paint(base,(1.-worn)*mix(.97,.86,cloth));
  // Light and shade are two tints of the same colour, so nothing on the figure ever turns grey.
  float d=smoothstep(-.55,.8,dot(N,uL))*mix(.42,1.,sh), ao=smoothstep(-.25,.75,vAo), f=1.-max(dot(N,V),0.);
  float lit=mix(d*mix(.55,1.,ao),1.,uEven*work); vec3 c=base*mix(uShade,vec3(1.05,1.035,1.01),lit);
  // A soft crease round a working muscle, so two that touch still read as two.
  c*=1.-smoothstep(.5,.75,max(vTint.x,vTint.y))*(1.-worn)*(1.-smoothstep(.0,.12+fwidth(vEdge),vEdge))*.16;
  c+=uRim*pow(f,3.)*(.32+.3*N.y)*(1.-work*.6); c+=pow(max(dot(N,H),0.),14.)*sh*mix(.13,.03,max(cloth,hair));
  col=vec4(c,1.);
}`.replace('DRESS', () => dressGLSL).replaceAll('PUSH', PUSH.toFixed(3)).replaceAll('QUIET', QUIET.toFixed(3)).replaceAll('MIDDLE', MIDDLE.toFixed(3)).replaceAll('HARDEST', HARDEST.toFixed(3)).replaceAll('HEM', HEM.toFixed(4)).replace('WAIST', WAIST.toFixed(4)).replace('SHOE', SHOE_TOP.toFixed(4)).replace('SOCK', SOCK_TOP.toFixed(4)).replace('TANK', '0.95').replace('EYEX', EYE[0].toFixed(4)).replace('vec2(EYE).xy', `vec2(${EYE.slice(0, 2).map((x) => x.toFixed(4))})`);
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
// The light round a pushing muscle: where it comes from, spread twice, then laid only outside the muscle, so its edge stays crisp.
const FS_LAMP = `#version 300 es
precision highp float; in vec2 vTint; in float vLevel; out vec4 col; void main(){ float p=smoothstep(PUSH,PUSHED,vLevel), m=step(.5,vTint.x); col=vec4(m*p,step(.5,vTint.y)*(1.-m)*p,1.,1.); }`.replace('PUSHED', PUSHING.toFixed(3)).replace('PUSH', PUSH.toFixed(3));
const VS_FULL = `#version 300 es
precision highp float; out vec2 vP; void main(){ vP=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(vP*2.-1.,0.,1.); }`;
const FS_BLUR = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uTex; uniform vec2 uStep; out vec4 col; void main(){ vec4 c=vec4(0.); float n=0.; for(int i=-12;i<=12;i++){ float w=exp(-float(i*i)/50.); c+=texture(uTex,vP+uStep*float(i))*w; n+=w; } col=c/n; }`;
const FS_HALO = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uTex, uFrom; uniform vec3 uMain, uHelp; uniform vec2 uHalo; out vec4 col;
void main(){ vec4 at=texture(uFrom,vP); vec2 h=texture(uTex,vP).rg; float s=h.r+h.g, a=(1.-exp(-s*3.2))*mix(uHalo.x,uHalo.y,at.b)*mix(.15,1.,at.a)*(1.-smoothstep(.0,.6,at.r+at.g)); col=vec4((uMain*h.r+uHelp*h.g)/max(s,1e-4),a); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye; uniform float uFlat, uAlpha, uShadow; uniform sampler2D uSM; out vec4 col;${LIT}
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=vShadow.xyz*.5+.5; float s=uShadow>0.?mix(1.,lit(vec3(q.xy,q.z-.002)),uShadow):1.; float d=clamp(dot(n,uL)*.6+.4,0.,1.)*mix(.6,1.,s); vec3 c=uColor*mix(.45+.85*d,1.,uFlat)+(1.-uFlat)*.35*pow(max(dot(n,normalize(uL+V)),0.),40.)*s; float rim=pow(1.-abs(dot(n,V)),3.); col=vec4(c,mix(min(1.,uAlpha+rim*.35),1.,step(.99,uAlpha))); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk; uniform float uShade; uniform vec4 uFeet[2]; uniform vec2 uMat; out vec4 col;${LIT}
void main(){ float r=length(vP); vec2 m=abs(vP)-uMat+.07; float past=length(max(m,0.))+min(max(m.x,m.y),0.)-.07, a=(1.-smoothstep(0.,.16,past))*step(0.,past)*.5*uShade;
 { vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) s+=open1(q.xy+vec2(x,y)*.0026,q.z-.0008); a=max(a,(1.-s/25.)*uShade*(1.-smoothstep(1.1,2.6,r))); }
 for(int i=0;i<2;i++){ vec2 d=vP-uFeet[i].xy; float c=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z; a+=c*uShade*(1.-a); }
 col=vec4(uInk*a,a); }`;
const VS_BG = `#version 300 es
precision highp float; out vec2 vP; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vP=p; gl_Position=vec4(p*2.-1.,.99999,1.); }`;
/** A plain sky with one big disc behind the figure. uDisc: middle and radius in shares of the view's width, from its top left. */
const FS_BG = `#version 300 es
precision highp float; in vec2 vP; uniform vec3 uTop, uBot, uSun, uDisc, uHill; uniform float uCover, uTall, uScene, uTurn, uGround; out vec4 col;
float ball(vec2 p, vec2 c, float r){ return length(p-c)-r; }
float into(float d){ float w=fwidth(d); return 1.-smoothstep(-w,w,d); }
float cloud(vec2 p){ float d=min(min(ball(p,vec2(-.05,.008),.034),ball(p,vec2(0.,-.012),.046)),ball(p,vec2(.055,.006),.036)); return into(max(d,p.y-.028)); }
float tree(vec2 p, float s){ p/=s; return max(into(min(min(ball(p,vec2(-.028,-.09),.042),ball(p,vec2(.03,-.085),.04)),ball(p,vec2(0.,-.13),.044))),into(max(abs(p.x)-.007,max(p.y,-.1-p.y)))); }
void main(){
  vec2 q=vec2(vP.x,(1.-vP.y)*uTall), p=q-uDisc.xy; vec3 c=mix(mix(uBot,uTop,smoothstep(0.,1.,vP.y)),uSun,into(length(p)-uDisc.z));
  if(uScene>0.){
    // Clouds, hills and trees far behind the mat. They pass by as you turn the body, the near ones faster.
    float low=(1.-uScene)*.22, y=q.y-uGround-low, t=uTurn; vec3 sky=mix(uTop,vec3(1),.35), was=c;
    c=mix(c,mix(sky,vec3(1),.6),.9*max(cloud(vec2(mod(q.x-t*.05+.62,1.5)-.75,q.y-uGround+.36)),cloud(vec2(mod(q.x-t*.05-.2,1.5)-.75,q.y-uGround+.27)*1.35)));
    float a=y+.115+.035*sin(q.x*5.+t+1.)+.014*sin(q.x*11.+t*2.), b=y+.052+.026*sin(q.x*6.5-t*2.+3.8), d=y-.012+.02*sin(q.x*4.+t*3.+2.4);
    vec3 far=mix(sky,uHill,.3), mid=mix(sky,uHill,.5), near=mix(sky,uHill,.72); c=mix(c,far,into(-a));
    float x1=mod(.13-t*.16,1.5), x2=mod(.9-t*.16,1.5), x3=mod(.79-t*.16,1.5); vec3 leaf=mix(uHill,vec3(.09,.24,.22),.12);
    c=mix(c,mid,into(-b)); c=mix(c,leaf,max(max(tree(vec2(q.x-x1,y+.03),1.25),tree(vec2(q.x-x2,y+.02),1.1)),tree(vec2(q.x-x3,y+.028),.72))); c=mix(c,near,into(-d)); c=mix(was,c,smoothstep(0.,.5,uScene));
  }
  col=vec4(c,uCover); }`;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

export class FormRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private readonly figure: Figure;
  private readonly body: Body;
  private programs = new Map<string, Prog>();
  private forms = new Map<string, WebGLVertexArrayObject>(); private tintBuf!: WebGLBuffer; private muscleBuf!: WebGLBuffer; private fibreBuf!: WebGLBuffer; private boneBuf!: WebGLBuffer; private weightBuf!: WebGLBuffer; private indexBuf!: WebGLBuffer;
  private cyl!: Mesh; private box!: Mesh; private mat!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private palette: Float32Array;
  /** Per vertex: share of a working muscle, share of a helping one. */
  private tint: Float32Array;
  /** Per vertex: the working muscle it takes its strength from. Skin just outside a working muscle follows that muscle, so its edge does not fade. */
  private muscle: Float32Array;
  /** Per muscle: how hard it works, 0 to 1, or below 0 to leave it unmarked. Set before `render`. */
  readonly level = new Float32Array(MUSCLE_SLOTS).fill(1);
  show: Show = SHOWS[0];
  /** The disc behind the figure: middle and radius, in shares of the view's width from its top left. */
  disc: [number, number, number] = [0.5, 0.42, 0.36];
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 };
  private lost = false;
  look: Look; shape: Shape; scale = 1;
  /** How far the chest is lifted by a breath, in metres. */ breath = 0;
  /** How much of the landscape stands behind the figure, 0 to 1, and how far down it starts, in shares of the view's width. */ scene = 0; ground = 0;
  /** The pose version each view last drew. They are always equal; tests assert it. */
  drawn: number[] = [];
  private shown: Track | null = null;
  private flat?: Float32Array; private near?: Float32Array;
  onLost?: () => void; onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, figure: Figure, body: Body, look: Look, shape: Shape) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.figure = figure; this.body = body; this.look = look; this.shape = shape;
    this.palette = new Float32Array(body.names.length * 16);
    this.tint = new Float32Array(figure.count * 2); this.muscle = new Float32Array(figure.count);
    if (figure.labels.length > MUSCLE_SLOTS) throw new Error('The figure has more muscles than the shader has room for');
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.forms.clear(); this.lamp = null;
    const { figure } = this, buffer = (data: BufferSource, use: number = gl.STATIC_DRAW) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
    this.boneBuf = buffer(figure.bones as BufferSource); this.weightBuf = buffer(figure.weights as BufferSource); this.tintBuf = buffer(this.tint as BufferSource, gl.DYNAMIC_DRAW); this.muscleBuf = buffer(this.muscle as BufferSource, gl.DYNAMIC_DRAW);
    this.fibreBuf = buffer(figure.fibre as BufferSource);
    this.indexBuf = gl.createBuffer()!; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices as BufferSource, gl.STATIC_DRAW);
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.mat = this.mesh(slab()); this.quad = this.mesh(plane());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }
  /** Makes a build ahead of time. */
  prepare(shape: Shape): void { if (!this.lost) this.form(shape); }
  /** All builds share the skeleton, weights and triangles. */
  private form(shape: Shape): WebGLVertexArrayObject {
    const id = JSON.stringify(shape), hit = this.forms.get(id); if (hit) return hit;
    const gl = this.gl, f = buildSurface(this.figure, this.body.names, shape), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const put = (at: number, n: number, b: WebGLBuffer) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); };
    [f.pos, f.nor, f.extra].forEach((data, i) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); put([0, 3, 5][i], i === 2 ? 4 : 3, b); });
    put(6, 2, this.tintBuf); put(4, 1, this.fibreBuf); put(7, 1, this.muscleBuf);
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

  /** Which muscles light up, and how the camera frames the whole rep. Runs when the pose on screen changes exercise, never before. */
  private setTrack(track: Track): void {
    const e: Exercise = track.exercise, { figure } = this, T = this.tint; this.shown = track;
    const has = (list: readonly string[], l: Figure['labels'][number]) => list.includes(l.group) || (!!l.over && list.includes(l.over));
    const role = figure.labels.map((l) => has(e.muscles.primary, l) ? 1 : has(e.muscles.secondary, l) ? 2 : 0);
    for (let v = 0; v < figure.count; v += 1) for (let r = 0; r < 2; r += 1) T[v * 2 + r] = ((role[figure.label[v]] === r + 1 ? 1 : 0) + (role[figure.other[v]] === r + 1 ? 1 : 0)) / 2;
    this.follows(role);
    this.soften(T); const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.muscleBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.muscle as BufferSource); gl.bindBuffer(gl.ARRAY_BUFFER, this.tintBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, T as BufferSource);
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.2; b.z0 -= 0.14; b.z1 += 0.16; b.r += 0.14;
    if (track.hasBar) { let top = 0; for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; top = Math.max(top, track.data[o + 1]); b.z0 = Math.min(b.z0, track.data[o + 2] - 0.24); b.z1 = Math.max(b.z1, track.data[o + 2] + 0.24); } b.y1 = Math.max(b.y1, top + 0.24); b.r = Math.max(b.r, 0.46); }
    this.bounds = b;
  }
  /** Gives each point the working muscle it belongs to, or the nearest one within a few triangles. */
  private follows(role: readonly number[]): void {
    const { indices: f, label, other, count } = this.figure, M = this.muscle, near = new Uint8Array(count);
    for (let v = 0; v < count; v += 1) { const own = role[label[v]] ? label[v] : role[other[v]] ? other[v] : 0; M[v] = own; near[v] = own ? 1 : 0; }
    for (let ring = 2; ring < 16; ring += 1) for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) {
      const a = f[i + k], b = f[i + (k + 1) % 3];
      if (near[a] && near[a] < ring && !near[b]) { near[b] = ring; M[b] = M[a]; } else if (near[b] && near[b] < ring && !near[a]) { near[a] = ring; M[a] = M[b]; }
    }
  }
  /** Evens the colour out over neighbouring points, so an edge drawn half way is a smooth line and not a row of triangle corners. */
  private soften(t: Float32Array): void {
    const f = this.figure.indices, next = new Float32Array(t.length), n = this.near ??= f.reduce((sum, v) => { sum[v] += 2; return sum; }, new Float32Array(this.figure.count));
    for (let pass = 0; pass < 14; pass += 1) {
      next.fill(0);
      for (let i = 0; i < f.length; i += 3) for (let r = 0; r < 2; r += 1) { const a = f[i] * 2 + r, b = f[i + 1] * 2 + r, c = f[i + 2] * 2 + r; next[a] += t[b] + t[c]; next[b] += t[a] + t[c]; next[c] += t[a] + t[b]; }
      for (let v = 0; v < t.length; v += 1) t[v] = 0.4 * t[v] + 0.6 * next[v] / (n[v >> 1] || 1);
    }
  }
  /** Brings colours and framing in line with a frame. `render` does this too; call it first when cameras depend on `fit`. */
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

  /** Where a point of the body is now, before the camera. Uses the bones of the last frame drawn. */
  private posed(v: number, out: number[]): void {
    const { base, bones, weights } = this.figure, P = this.palette, x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2]; out[0] = out[1] = out[2] = 0;
    for (let k = 0; k < 4; k += 1) { const w = weights[v * 4 + k] / 255, q = bones[v * 4 + k] * 16; if (w) for (let r = 0; r < 3; r += 1) out[r] += w * (P[q + r * 4] * x + P[q + r * 4 + 1] * y + P[q + r * 4 + 2] * z + P[q + r * 4 + 3]); }
    const g = swellAt(x, y, z); for (let r = 0; r < 3; r += 1) out[r] += g * this.swell[(x > 0 ? 0 : 3) + r];
    // The forearm's core is held on the line from elbow to wrist, as in the shader.
    const { names } = this.body, side = x > 0 ? 'L' : 'R', ulna = names.indexOf('ulna' + side), rad = names.indexOf('rad' + side); let own = 0;
    for (let k = 0; k < 4; k += 1) if (bones[v * 4 + k] === ulna || bones[v * 4 + k] === rad) own += weights[v * 4 + k] / 255;
    if (own < 0.5) return;
    const E = this.figure.bind[ulna], H = this.figure.bind[names.indexOf('hand' + side)], A = [H[0] - E[0], H[1] - E[1], H[2] - E[2]], t = Math.min(1, Math.max(0, ((x - E[0]) * A[0] + (y - E[1]) * A[1] + (z - E[2]) * A[2]) / (A[0] ** 2 + A[1] ** 2 + A[2] ** 2)));
    const f = this.fore, s = x > 0 ? 0 : 6, c = [E[0] + A[0] * t, E[1] + A[1] * t, E[2] + A[2] * t], full = smooth(0, 0.16, t);
    for (let r = 0; r < 3; r += 1) { let was = 0; for (let k = 0; k < 4; k += 1) { const q = bones[v * 4 + k] * 16; was += weights[v * 4 + k] / 255 * (P[q + r * 4] * c[0] + P[q + r * 4 + 1] * c[1] + P[q + r * 4 + 2] * c[2] + P[q + r * 4 + 3]); } out[r] += full * (f[s + r] + (f[s + 3 + r] - f[s + r]) * t - was); }
  }
  /** A point of the body in canvas pixels, and how squarely it faces the camera: 1 is straight on, below 0 is hidden. */
  project(v: number, view: View): { x: number; y: number; facing: number; depth: number } {
    this.flat ??= normals(this.figure.base, this.figure.indices);
    const { vp, eye } = this.camera(view), p = [0, 0, 0], n = [0, 0, 0], P = this.palette, { bones, weights } = this.figure; this.posed(v, p);
    for (let k = 0; k < 4; k += 1) { const w = weights[v * 4 + k] / 255, q = bones[v * 4 + k] * 16; for (let r = 0; r < 3; r += 1) n[r] += w * (P[q + r * 4] * this.flat[v * 3] + P[q + r * 4 + 1] * this.flat[v * 3 + 1] + P[q + r * 4 + 2] * this.flat[v * 3 + 2]); }
    const c = [0, 1, 3].map((r) => vp[r] * p[0] + vp[r + 4] * p[1] + vp[r + 8] * p[2] + vp[r + 12]), to = norm3([eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]]), m = norm3(n);
    return { x: view.x + (c[0] / c[2] * 0.5 + 0.5) * view.w, y: view.y + (0.5 - c[1] / c[2] * 0.5) * view.h, facing: m[0] * to[0] + m[1] * to[1] + m[2] * to[2], depth: c[2] };
  }
  /** The nearest point of the body under a canvas position, or -1. A larger step looks at fewer points. `within` is in metres on the body, so a small body is not searched too widely. */
  pick(x: number, y: number, view: View, step = 1, within?: number): number {
    const { vp } = this.camera(view), p = [0, 0, 0], metre = Math.hypot(vp[1], vp[5], vp[9]) * view.h / 2; let best = -1, near = Infinity;
    for (let v = 0; v < this.figure.count; v += step) {
      this.posed(v, p); const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      const dx = view.x + ((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * 0.5 + 0.5) * view.w - x, dy = view.y + (0.5 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * 0.5) * view.h - y, d = Math.hypot(dx, dy);
      if (d < (within === undefined ? 9 * Math.sqrt(step) : within * metre / w) && w + d * 0.006 < near) { near = w + d * 0.006; best = v; }
    }
    return best;
  }

  render(frame: PlayerFrame, views: readonly View[]): void {
    const gl = this.gl, track = frame.track; if (this.lost || !track) return;
    const W = Math.round(this.canvas.clientWidth * this.scale), H = Math.round(this.canvas.clientHeight * this.scale);
    if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.follow(frame); this.writePose(frame.row);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
    views.forEach((v, vi) => {
      const x = Math.round(v.x * this.scale), w = Math.round(v.w * this.scale), h = Math.round(v.h * this.scale), y = H - Math.round(v.y * this.scale) - h;
      if (w < 2 || h < 2) return;
      // The lamp stands to the left of the camera and goes round with it, as in a studio with the figure on a turntable.
      // One lamp lights the body and casts the shadow, so the two always agree and the side you look at is always lit.
      const look = this.look, body = this.form(this.shape), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm3([-0.46 * cy + 0.52 * sy, 0.84, 0.46 * sy + 0.52 * cy]);
      const svp = this.shadow(track, frame.row, body, L);
      gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      const { vp, eye } = this.camera(v);
      const bg = this.program('bg', VS_BG, FS_BG); gl.useProgram(bg.p); gl.uniform3fv(bg.u('uTop'), rgb(look.sky[0])); gl.uniform3fv(bg.u('uBot'), rgb(look.sky[1])); gl.uniform3fv(bg.u('uSun'), rgb(look.disc)); gl.uniform3fv(bg.u('uDisc'), this.disc); gl.uniform1f(bg.u('uTall'), h / w); gl.uniform1f(bg.u('uCover'), 1); gl.uniform3fv(bg.u('uHill'), rgb(look.mat)); gl.uniform1f(bg.u('uScene'), this.scene); gl.uniform1f(bg.u('uGround'), this.ground); gl.uniform1f(bg.u('uTurn'), v.yaw); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
      this.matAt(vp, svp, L, eye, look); if (v.pitch > -0.02) this.floor(track, frame.row, vp, svp, look);
      const surf = this.program('body', VS, FS_BODY); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L); gl.uniform1i(surf.u('uSM'), 1);
      for (const [n, c] of [['uSkin', look.skin], ['uBlush', look.blush], ['uHair', look.hair], ['uFace', look.face], ['uTop', look.top], ['uTrim', look.trim], ['uShorts', look.shorts], ['uSock', look.sock], ['uShoe', look.shoe], ['uSole', look.sole], ['uShade', look.shadeTint], ['uRim', look.disc]]) gl.uniform3fv(surf.u(n), rgb(c));
      const { main, help } = scaleOf(look, this.show); gl.uniform3fv(surf.u('uMain'), main.flatMap(rgb)); gl.uniform3fv(surf.u('uHelp'), help.flatMap(rgb));
      for (const [n, x] of [['uEven', this.show.flat ? 0 : EVEN], ['uSolid', this.show.solid]] as const) gl.uniform1f(surf.u(n), x);
      gl.uniform1f(surf.u('uBreath'), this.breath);
      this.draw(surf, body, vp, svp);
      this.props(track, frame.row, vp, svp, L, eye, look);
      if (this.show.glow) this.halo(track, frame.row, body, vp, eye, L, look, x, y, w, h);
      // Between exercises the whole picture, body, equipment and shadow together, goes back into the background.
      if (frame.opacity < 1) { gl.useProgram(bg.p); gl.uniform3fv(bg.u('uTop'), rgb(look.sky[0])); gl.uniform3fv(bg.u('uBot'), rgb(look.sky[1])); gl.uniform1f(bg.u('uCover'), 1 - frame.opacity); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
      this.drawn[vi] = frame.version;
    });
    this.drawn.length = views.length;
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }
  private lamp: { w: number; h: number; tex: WebGLTexture[]; fbo: WebGLFramebuffer[]; depth: WebGLRenderbuffer } | null = null;
  /** The light round every pushing muscle. Worked out at a third of the size, which is enough for something this soft. */
  private halo(track: Track, row: Float32Array, body: WebGLVertexArrayObject, vp: M4, eye: number[], L: number[], look: Look, x: number, y: number, W: number, H: number): void {
    const gl = this.gl, w = Math.max(2, Math.round(W / 3)), h = Math.max(2, Math.round(H / 3));
    if (this.lamp?.w !== w || this.lamp.h !== h) {
      this.lamp?.tex.forEach((t) => gl.deleteTexture(t)); this.lamp?.fbo.forEach((f) => gl.deleteFramebuffer(f)); if (this.lamp) gl.deleteRenderbuffer(this.lamp.depth);
      const depth = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      const made = [0, 1, 2].map((i) => { const tex = gl.createTexture()!, fbo = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (!i) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); return { tex, fbo }; });
      this.lamp = { w, h, tex: made.map((m) => m.tex), fbo: made.map((m) => m.fbo), depth };
    }
    const { tex, fbo } = this.lamp, full = (p: Prog, from: WebGLTexture, to: number) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[to]); gl.bindTexture(gl.TEXTURE_2D, from); gl.drawArrays(gl.TRIANGLES, 0, 3); return p; };
    gl.viewport(0, 0, w, h); gl.scissor(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[0]); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    const from = this.program('lamp', VS, FS_LAMP); gl.useProgram(from.p); this.draw(from, body, vp, vp); this.props(track, row, vp, vp, L, eye, null);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.quad.vao);
    const blur = this.program('blur', VS_FULL, FS_BLUR), reach = h / 190; gl.useProgram(blur.p); gl.uniform1i(blur.u('uTex'), 0);
    gl.uniform2f(blur.u('uStep'), reach / w, 0); full(blur, tex[0], 1); gl.uniform2f(blur.u('uStep'), 0, reach / h); full(blur, tex[1], 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(x, y, W, H); gl.scissor(x, y, W, H);
    const over = this.program('halo', VS_FULL, FS_HALO); gl.useProgram(over.p); gl.uniform1i(over.u('uTex'), 0); gl.uniform1i(over.u('uFrom'), 2); gl.uniform3fv(over.u('uMain'), rgb(look.halo[0])); gl.uniform3fv(over.u('uHelp'), rgb(look.halo[1])); gl.uniform2f(over.u('uHalo'), 0.7, 0.4);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[2]);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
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
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell); gl.uniform1fv(p.u('uLevel'), this.level);
    gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, this.figure.indices.length, gl.UNSIGNED_INT, 0);
  }
  private floor(track: Track, row: Float32Array, vp: M4, svp: M4, look: Look): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), c = (this.bounds.z0 + this.bounds.z1) / 2; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), rgb(look.shadow)); gl.uniform2fv(p.u('uMat'), this.matSize()); gl.uniform1f(p.u('uShade'), look.shade);
    const feet = new Float32Array(8); ['footL', 'footR'].forEach((n, i) => { const o = this.body.names.indexOf(n) * STRIDE + 4, t = this.body.names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2 - c, Math.max(0, 1 - row[t + 1] * 6), 160], i * 4); });
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  /** Half the mat's width and length: long enough for this exercise, and always there under standing feet. */
  private matSize(): [number, number] { const b = this.bounds; return [0.42, Math.max(0.78, (b.z1 - b.z0) / 2 + 0.06)]; }
  /** The mat lies just under the floor line, so feet and shadows rest on top of it. One end is still a little rolled up. */
  private matAt(vp: M4, svp: M4, L: number[], eye: number[], look: Look): void {
    const gl = this.gl, p = this.program('prop', VS_PROP, FS_PROP), c = (this.bounds.z0 + this.bounds.z1) / 2, [w, l] = this.matSize(); gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), 0); gl.uniform1f(p.u('uAlpha'), 1); gl.uniform1f(p.u('uFlat'), 0.8);
    const put = (m: Mesh, color: string, at: M4) => { gl.uniform3fv(p.u('uColor'), rgb(color)); gl.uniformMatrix4fv(p.u('uM'), false, at); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    const flat = (y: number, grow: number, high: number) => new Float32Array([(w + grow) / 0.42, 0, 0, 0, 0, high, 0, 0, 0, 0, (l + grow) / 0.78, 0, 0, y, c, 1]);
    put(this.mat, look.matEdge, flat(-0.024, 0, 1)); put(this.mat, look.mat, flat(-0.003, -0.022, 0.05));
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
/** A flat slab with round corners, from y 0 to 0.021. x and z at the mat's smallest size. */
function slab() {
  const v: number[] = [], i: number[] = [], ring: number[][] = [], R = 0.075, w = 0.42, l = 0.78;
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 8; k += 1) { const a = (a0 + k / 8) * Math.PI / 2; ring.push([sx * (w - R) + Math.cos(a) * R, sz * (l - R) + Math.sin(a) * R, Math.cos(a), Math.sin(a)]); }
  const n = ring.length; v.push(0, 0.021, 0, 0, 1, 0); for (const [x, z] of ring) v.push(x, 0.021, z, 0, 1, 0); for (const [x, z, a, b] of ring) v.push(x, 0.021, z, a, 0, b, x, 0, z, a, 0, b);
  for (let k = 0; k < n; k += 1) { const m = (k + 1) % n; i.push(0, 1 + m, 1 + k); const a = 1 + n + k * 2, b = 1 + n + m * 2; i.push(a, b, a + 1, b, b + 1, a + 1); }
  return { v, i };
}
