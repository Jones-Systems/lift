// Draws one dressed person into the lower-left corner of a WebGL2 canvas with a clear background. Skinning is adapted from
// the Open Mat 3D variation's renderer; the light, the clothes, the faces and the equipment are this design's.
import type { Body } from '../../../features/shared/figure3d/body';
import type { Clip } from '../athlete/contract';
import type { Figure } from './asset';
import { wardrobe, type Drawn, type Person } from './cast';
import { lookAt, mulM, ortho, type M4 } from './mat';
import { SCALE } from './pose';
import { dumbbell, furniture, type Shape } from './props';
import { dress, knot, measure, SOCK, type Tailor } from './surface';
import { blend, sample, STRIDE, type Track } from './track';
import { coarse } from './warmth';

const SHADOW = 1024;
/** From body axes to the clips' axes and size. */
const TO_CLIP = new Float32Array([0, 0, -SCALE, 0, 0, SCALE, 0, 0, SCALE, 0, 0, 0, 0, 0, 0, 1]);

const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aBone; layout(location=2) in vec4 aWeight; layout(location=3) in vec3 aNor; layout(location=4) in vec4 aWear; layout(location=5) in vec4 aExtra; layout(location=6) in float aHeat;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4]; uniform float uFloor;
out vec3 vPos, vNor, vRest; centroid out vec4 vWear, vExtra; out vec4 vShadow; out float vHeat;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aBone.x)*aWeight.x+bone(aBone.y)*aWeight.y+bone(aBone.z)*aWeight.z+bone(aBone.w)*aWeight.w;
  vPos=vec4(aPos,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // Averaging matrices flattens a twisted forearm, so there the turns are averaged and the core stays on the line from elbow to wrist.
  if(aExtra.y>.5){
    vec3 side=vec3(aPos.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(aPos-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aBone.x), q=a*aWeight.x, b; b=turn(aBone.y); q+=b*aWeight.y*(dot(a,b)<0.?-1.:1.); b=turn(aBone.z); q+=b*aWeight.z*(dot(a,b)<0.?-1.:1.); b=turn(aBone.w); q+=b*aWeight.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aPos.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,aPos-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Whatever lies on the floor is pressed flat against it.
  vPos.y=max(vPos.y,.0015);
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=aPos; vWear=aWear; vExtra=vec4(mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)),aExtra.yzw); vHeat=aHeat;
  vShadow=uSVP*vec4(vPos+vNor*.009,1.); gl_Position=uVP*vec4(vPos,1.);
}`;
/** Soft light worked out in linear colour: a warm lamp, a cool sky, light coming back off the floor and a thin rim. */
const LIGHT = `
uniform highp sampler2DShadow uSM; uniform vec3 uL, uR, uEye; uniform float uSoft, uLamp;
vec3 lin(vec3 c){ return c*c*(c*.305+.682)+c*.0125; }
/** 1 in the light, 0 in shadow; the graphics chip blends the four nearest points by itself. */
float lit(vec3 q){ return texture(uSM,q); }
float shade(vec4 at, float bias){ vec3 q=at.xyz*.5+.5; q.z-=bias; float s=lit(q); for(int k=0;k<4;k++) s+=lit(q+vec3(vec2(k%2==0?-1.:1.,k<2?-1.:1.)*uSoft,0)); return s/5.; }
vec3 relight(vec3 base, vec3 N, float sh, float ao, vec3 wrap, float gloss, float sheen){
  float d=dot(N,uL); vec3 key=smoothstep(vec3(0.),vec3(1.),(d+wrap)/(1.+wrap))*mix(vec3(.12),vec3(1.),sh);
  vec3 sky=mix(vec3(.30,.29,.28),vec3(.62,.66,.70),N.y*.5+.5)*ao; float back=max(dot(N,uR)*.6+.4,0.);
  float f=1.-max(dot(N,uEye),0.); vec3 H=normalize(uL+uEye);
  vec3 c=base*uLamp*(key*vec3(1.42,1.34,1.24)+sky*.72+back*back*vec3(.16,.17,.19)*ao);
  c+=gloss*pow(max(dot(N,H),0.),22.)*sh; c+=sheen*pow(f,2.6)*smoothstep(-.12,.06,dot(N,uEye))*(.45+.55*N.y)*vec3(.9,.95,1.)*ao;
  c+=pow(f,4.)*smoothstep(-.12,.06,dot(N,uEye))*smoothstep(-.3,.6,dot(N,uR))*vec3(.20,.215,.22);
  return c;
}
vec3 show(vec3 c){ c=c*(1.+c*.16)/(1.+c*.52); return pow(clamp(c,0.,1.),vec3(1./2.2)); }`;
const FS = `#version 300 es
precision highp float; precision highp int;
in vec3 vPos, vNor, vRest; centroid in vec4 vWear, vExtra; in vec4 vShadow; in float vHeat; out vec4 col;
uniform vec3 uSkin, uLip, uHair, uBrow, uTop, uLegs, uShoe, uSole, uSock, uHot, uIris; uniform float uGlow, uFine, uAge, uCrop, uGrey, uFull, uMouth; uniform vec3 uOwn;
${LIGHT}
/** 1 inside an edge, soft over one pixel. Distances grow no faster than the body does, so a jump between limbs is no edge. */
float into(float d){ float w=min(fwidth(d)*.75,length(fwidth(vRest))*1.1)+.0003; return 1.-smoothstep(-w,w,d); }
/** The same for a hem: all cloth in front of it, all skin behind it, so no point of the mesh shows through as a dot. */
float within(float d){ float w=min(min(fwidth(d)*.75,length(fwidth(vRest))*1.1)+.0003,.0055); return 1.-smoothstep(-2.*w,0.,d); }
float hash(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 bump(vec3 N, float h){ vec3 dx=dFdx(vPos), dy=dFdy(vPos), r1=cross(dy,N), r2=cross(N,dx); float k=dot(dx,r1); vec3 g=sign(k)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(mix(N,normalize(abs(k)*N-g),smoothstep(.12,.35,dot(N,uEye)))); }
void main(){
  vec3 p=vRest, N=normalize(vNor); if(!gl_FrontFacing) N=N;
  float head=smoothstep(.4,.6,vExtra.z), arm=vExtra.y;
  float top=within(vWear.x-.0116), legs=within(vWear.y-.0116)*(1.-top), shoe=into(vWear.w)*(1.-legs), root=noise(vec3(p.x*520.,p.y*90.,p.z*520.)), hair=smoothstep(-.0015-fwidth(vWear.z)*.6,.0085+fwidth(vWear.z)*.6,-vWear.z+(root-.5)*.013)*head, sock=(1.-smoothstep(SOCK-.002,SOCK+.002,p.y))*(1.-legs)*(1.-shoe)*step(arm,.5);
  float ao=smoothstep(-.35,.8,vExtra.x), cloth=max(top,legs);
  // Hair lies close at its edge, so no dark line gathers there.
  float brink=head*smoothstep(-.024,-.012,vWear.z)*smoothstep(.012,.004,vWear.z); ao=mix(ao,max(ao,.95),brink);
  vec3 base=lin(uSkin), wrap=vec3(.42,.24,.18); float gloss=.055, sheen=.02;
  // Skin is never one flat colour: a little warmer at cheeks, nose, knuckles and ears.
  if(head>.5){
    vec2 q=vec2(abs(p.x),p.y); float face=smoothstep(.02,.07,p.z);
    float cheek=exp(-dot((q-vec2(.046,1.545))/vec2(.022,.02),(q-vec2(.046,1.545))/vec2(.022,.02)))*face;
    base*=mix(vec3(1.),vec3(1.06,.86,.82),cheek*(.55-.25*uAge));
FACE
  }
  // Two soft rings round the neck.
  if(uAge>0.&&vExtra.z>.02&&p.y<1.475&&p.z>0.){ float ring=min(abs(p.y-1.452+.25*(p.z-.05)),abs(p.y-1.437+.25*(p.z-.05))); base*=1.-uAge*.16*exp(-ring*ring/.0000035)*(1.-smoothstep(.035,.055,abs(p.x))); }
  // Hair, combed in fine strands.
  if(hair>0.){ float turn=atan(p.x,p.z-.035), flat_=smoothstep(1.625,1.665,p.y), lean=turn+sign(p.x)*(1.6-p.y)*3.2, fw=length(fwidth(p.xz));
    float s=mix(noise(vec3(lean*46.,p.y*30.,1.)),noise(vec3((p.x*.8+p.z*.5)*420.,p.z*30.-p.x*30.,2.)),flat_), lock=mix(noise(vec3(lean*15.,p.y*11.,3.)),noise(vec3((p.x*.9+p.z*.35)*120.,p.z*14.,4.)),flat_);
    s=mix(s,.5,smoothstep(.25,.9,fw*420.)); lock=mix(lock,.5,smoothstep(.3,1.1,fw*120.));
    // Broad falls of hair, wide enough to read on a small tile.
    float fall=mix(noise(vec3(lean*6.5,p.y*7.,9.)),noise(vec3((p.x+p.z*.25)*42.,p.z*9.,11.)),flat_);
    // Lighter where it catches the day, deeper at the nape and between the locks.
    vec3 h=lin(uHair)*mix(.78,1.18,s)*mix(.68,1.24,lock)*mix(.74,1.20,smoothstep(.2,.8,fall))*mix(.72,1.04,smoothstep(1.49,1.63,p.y+(lock-.5)*.03));
    // Grey comes in strand by strand: most at the temples and round the sides, thinning out over several centimetres toward the crown.
    float reach=mix(.20,1.,smoothstep(1.700,1.565,p.y))*mix(.62,1.,smoothstep(-.07,.02,p.z)), pepper=clamp(reach*1.5*uGrey+(s-.5)*.55+(lock-.5)*mix(.75,.30,flat_)-.20,0.,1.)*min(1.,uGrey*2.);
    h=mix(h,vec3(.36,.345,.33)*mix(.8,1.12,s)*mix(.82,1.12,lock),pepper);
    base=mix(base,h,hair*mix(1.,.80,uCrop*s)); wrap=mix(wrap,vec3(.30),hair); gloss=mix(gloss,.05,hair); if(uFine>0.) N=normalize(mix(N,bump(N,s*.0004+lock*.0018),smoothstep(.75,1.,hair)*smoothstep(-.004,-.012,vWear.z))); }
  if(cloth>0.){
    vec3 c=mix(lin(uTop),lin(uLegs),legs); base=mix(base,c,cloth); wrap=mix(wrap,vec3(.30),cloth); gloss=mix(gloss,0.,cloth); sheen=mix(sheen,.10,cloth);
    // Seams and ribbed edges, a shade deeper than the cloth.
    float rib=step(fwidth(vWear.x),length(fwidth(p))*2.6)*max(into(-vWear.x-.016)*top*step(.5,p.y>1.3?1.:0.)*(1.-smoothstep(.0,.5,arm)),0.); base*=1.-.13*rib;
    base*=1.-(.12+.14*uFine)*cloth*smoothstep(1.,.3,vExtra.w); float span=length(fwidth(p))*2.6, seam=step(fwidth(top>.5?vWear.x:vWear.y),span); float hem=seam*into(abs(-(top>.5?vWear.x:vWear.y)-.014)-.0009)*cloth; base*=1.-.16*hem;
    if(uFine>0.) N=bump(N,(noise(p*vec3(34.,22.,34.))*.0028+noise(p*vec3(90.,52.,90.))*.0007)*cloth*smoothstep(.8,1.,vExtra.w));
  }
  base=mix(base,lin(uSock),sock); base=mix(base,lin(uShoe),shoe); float sole=shoe*(1.-smoothstep(.0205,.0225,p.y)); base=mix(base,lin(uSole),sole);
  float worn=max(shoe,sock); wrap=mix(wrap,vec3(.25),worn); gloss=mix(gloss,.03,worn);
  // Working muscles warm up through the clothes.
  float heat=smoothstep(.04,.92,vHeat)*uGlow*(1.-hair)*(1.-shoe); base=mix(base,lin(uHot)*.97,heat*.84);
  float sh=mix(1.,shade(vShadow,.003),smoothstep(-.05,.25,dot(N,uL)));
  vec3 c=relight(base,N,sh,mix(ao,1.,cloth*.35),wrap,gloss,sheen); c+=lin(uHot)*heat*.06;
  col=vec4(show(c),1.);
}`.replace('SOCK-', `${SOCK.toFixed(3)}-`).replace('SOCK+', `${SOCK.toFixed(3)}+`);
/** Quiet, true-sized features on the sculpted face: lids and lashes, eyes, brows and lips. */
const FACE = `
    float L=p.y-1.5045-.0019*pow(p.x/(.0265*uMouth),2.), bow=1.-pow(p.x/(.0265*uMouth),2.);
    float lips=smoothstep(-.0012,.0022,bow*(L>0.?.0082-.0018*exp(-pow(p.x/.0045,2.)):.0088)*uOwn.z*(1.-.24*uAge)-abs(L))*step(abs(p.x),.0265*uMouth)*face;
    base=mix(base,lin(uLip),lips*.62); base*=1.-.55*smoothstep(.0014,.0002,abs(L))*smoothstep(.0,.25,bow)*face;
    // Skin is uneven, more so with the years.
    float mottle=noise(p*vec3(60.,45.,60.))*.6+noise(p*vec3(150.,130.,150.))*.4; base*=mix(vec3(1.),mix(vec3(.94,.89,.88),vec3(1.05,1.05,1.04),mottle),.45+.55*uAge);
    base*=1.-uAge*.09*smoothstep(1.,.35,length(fwidth(p))*210.)*smoothstep(.66,.80,noise(p*vec3(210.,190.,210.)+7.))*smoothstep(1.52,1.60,p.y+abs(p.x)*.4);
    // Flesh settles: shade below the cheekbone, in front of the jowl and at the temple.
    vec2 k1=(q-vec2(.050,1.519))/vec2(.012,.019), k2=(q-vec2(.0345,1.4865))/vec2(.0055,.0085), k3=(q-vec2(.058,1.598))/vec2(.011,.016);
    base*=1.-face*uAge*((.15-.08*uFull)*exp(-dot(k1,k1))+(.08+.10*uFull)*exp(-dot(k2,k2))+.13*exp(-dot(k3,k3)));
    // Hollow of the eyes, a shade deeper.
    vec2 e=vec2(q.x-.0342,p.y-1.5735-(q.x-.0342)*.05); float eyes=step(.09,p.z);
    base*=1.-(.10+.14*uAge)*eyes*exp(-dot(e/vec2(.021,.013),e/vec2(.021,.013)));
    float lid=1.-pow(abs(e.x)/.0153,2.), up=(.0043*uOwn.y-.0011*uAge)*lid-e.y-uAge*.0008*smoothstep(.0,.0153,e.x), low=e.y+.0055*lid, open=min(up,low), w=fwidth(p.y)*.9+.0002;
    float seen=smoothstep(-w,w,open)*eyes*step(0.,lid);
    if(seen>0.){ float r=length(e-vec2(p.x>0.?-.0006:.0006,.0008)); vec3 white=vec3(.42,.385,.36)*mix(.62,1.,smoothstep(.0,.0045,up))*mix(.82,1.,lid);
      vec3 eye=mix(white,lin(uIris)*mix(.55,1.35,smoothstep(.0055,.002,r)),smoothstep(.0061+w,.0061-w,r)); eye=mix(eye,vec3(.008),smoothstep(.0026+w,.0026-w,r));
      eye+=vec3(.55)*smoothstep(.0012+w,.0012-w,length(e-vec2(-.0016,.0026))); base=mix(base,eye,seen); gloss=mix(gloss,.02,seen); }
    base*=1.-.20*eyes*smoothstep(-.3,.3,lid)*smoothstep(0.,.0012,-up)*smoothstep(.0135,.009,e.y);
    base=mix(base,lin(uBrow)*.45,eyes*step(0.,lid+.12)*smoothstep(.0014+w,.0002,abs(up))*.80*min(1.,.0022/(.0013+w))); base*=1.-.22*eyes*step(0.,lid)*smoothstep(.0011+w,.0,abs(low));
    // The years: soft folds beside nose and mouth, tired skin below the eyes, a few lines at the brow and the outer eye.
    if(uAge>0.){ vec2 m=q-vec2(.0205,1.533); float fold=abs(m.x-.30*(-m.y)-.0052*sin(clamp(-m.y/.032,0.,1.)*3.14)), run=smoothstep(.004,-.004,m.y)*smoothstep(-.036,-.022,m.y);
      vec2 b=(e-vec2(.001,-.0122))/vec2(.0145,.0042); float bag=exp(-dot(b,b)), rim=exp(-pow((length((e-vec2(0.,-.002))/vec2(1.3,1.))-.0135)/.0016,2.))*step(e.y,-.006);
      float corner=q.x-.0285*uMouth-.10*(1.4995-p.y), droop=exp(-corner*corner/.0000075)*smoothstep(1.5025,1.4975,p.y)*smoothstep(1.480,1.488,p.y);
      float brow=pow(max(sin((p.y+p.x*p.x*1.6)*690.+.6*sin(p.x*70.)),0.),5.)*smoothstep(1.606,1.614,p.y)*smoothstep(1.640,1.630,p.y)*smoothstep(.044,.02,q.x);
      float smile=pow(max(sin((e.y-(q.x-.052)*(e.y*70.))*1250.),0.),4.)*smoothstep(.0515,.055,q.x)*smoothstep(.066,.058,q.x)*smoothstep(.0085,.004,abs(e.y));
      base*=1.-uAge*face*(.20*exp(-fold*fold/.000008)*run+.20*exp(-fold*fold/.00007)*run+.26*bag+.20*rim+.13*droop+.22*brow+.26*smile);
      base*=mix(vec3(1.),vec3(.93,.90,.90),uAge*face*.5); }
    // Brows.
    float bx=(q.x-.0305)/.0185, by=p.y-(1.5928+.0034*(1.-bx*bx)-.0011*bx), hairy=noise(vec3(p.x*900.,p.y*260.,1.));
    base=mix(base,lin(uBrow),eyes*smoothstep(1.,.72,abs(bx))*smoothstep((.0043-.0013*bx)*uOwn.x,.0012,abs(by)+hairy*(.0015+.0006*uAge))*.68);
`;
const FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aPaint; uniform mat4 uVP, uSVP, uM; out vec3 vNor; out vec4 vShadow; flat out int vPaint;
void main(){ vec4 p=uM*vec4(aPos,1.); vNor=mat3(uM)*aNor; vPaint=int(aPaint+.5); vShadow=uSVP*vec4(p.xyz+normalize(vNor)*.004,1.); gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp int; in vec3 vNor; in vec4 vShadow; flat in int vPaint; uniform vec3 uPaint[6]; uniform float uPlain; out vec4 col;
${LIGHT}
void main(){ vec3 N=normalize(vNor); float sh=mix(1.,shade(vShadow,mix(.012,.002,clamp(dot(N,uL)*1.3,0.,1.))),smoothstep(0.,.25,dot(N,uL))*(vPaint==0?.35:1.)); float steel=vPaint==0?1.:0.; col=vec4(show(relight(lin(uPaint[vPaint]),N,sh,1.,vec3(.2),mix(.05,.30,steel),.03)),1.);
  // A wall keeps its own color, even on its far side.
  if(vPaint==5) col.rgb=mix(col.rgb,uPaint[5],uPlain); }`;
const VS_FLOOR = `#version 300 es
precision highp float; uniform mat4 uVP, uSVP; uniform vec4 uArea; out vec2 vP; out vec4 vShadow; void main(){ vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vec3 p=vec3(mix(uArea.x,uArea.z,c.x),0.,mix(uArea.y,uArea.w,c.y)); vP=p.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
/** Shadow and touch only, so the page's own colour is the floor. */
const FS_FLOOR = `#version 300 es
precision highp float; precision highp int; in vec2 vP; in vec4 vShadow; uniform vec4 uTouch[8]; uniform vec4 uArea, uNear, uMatAt; uniform vec3 uMat, uDark; out vec4 col;
${LIGHT}
float mat(vec2 p){ if(uMatAt.z<=0.) return 0.; vec2 q=abs(p-uMatAt.xy)-uMatAt.zw+.05; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.05, w=fwidth(d)+.0004; return 1.-smoothstep(-w,w,d); }
void main(){ float m=mat(vP); vec3 cloth=lin(uMat)*(1.-.10*mat(uMatAt.xy+(vP-uMatAt.xy)*(uMatAt.zw/(uMatAt.zw-.045)))); cloth=pow(cloth,vec3(1./2.2)); vec2 off=max(max(uNear.xy-vP,vP-uNear.zw),0.); if(dot(off,off)>.23){ col=vec4(cloth*m,m); return; } vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++) s+=lit(vec3(q.xy+vec2(x,y)*.0046,q.z-.001)); float a=(1.-s/49.)*.30*(1.-smoothstep(.0,.46,length(off)));
  for(int i=0;i<8;i++){ vec2 d=vP-uTouch[i].xy; a+=exp(-dot(d,d)*uTouch[i].w)*uTouch[i].z*(1.-a); }
  vec2 e=min(vP-uArea.xy,uArea.zw-vP); a*=smoothstep(0.,.18,min(e.x,e.y)); vec3 dark=mix(uDark,cloth*.30,m); col=vec4(dark*a+cloth*m*(1.-a),a+m*(1.-a)); }`;

type Prog = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };
export const colour = (n: number): [number, number, number] => [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
const norm = (a: number[]) => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };

/** What the stage needs to draw one movement. */
export type Scene = { id: string; person: Person; clip: Clip; track: Track; /** One warmth per point, or none. */ heat: Float32Array | null; props: readonly number[]; /** Stands on the mat, when this design has one. */ mat?: boolean };

export function createStage(gl: WebGL2RenderingContext, figure: Figure, body: Body) {
  const names = body.names, programs = new Map<string, Prog>(), people = new Map<string, { vao: WebGLVertexArrayObject; few: { index: WebGLBuffer | null; count: number } }>(), shells = new Map<string, Mesh>(), things = new Map<string, Mesh>();
  let tailor: Tailor | null = null;
  const buffer = (data: BufferSource, target: number = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  gl.bindVertexArray(null);
  let joints: { bones: WebGLBuffer | null; weights: WebGLBuffer | null } | null = null;
  const fine = { index: buffer(figure.indices as BufferSource, gl.ELEMENT_ARRAY_BUFFER), count: figure.indices.length };
  const palette = new Float32Array(names.length * 16), fore = new Float32Array(12), swelled = new Float32Array(6), room = new Float32Array(names.length * STRIDE + 24);
  let row = room;

  const boneMap = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, boneMap); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, names.length * 4, 1);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  const depthMap = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depthMap); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const depthTarget = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, depthTarget); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthMap, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const empty = gl.createVertexArray();

  function program(id: string, vs: string, fs: string): Prog {
    const known = programs.get(id); if (known) return known;
    const p = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const shader = gl.createShader(kind); if (!shader) throw new Error('No shader');
      gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(shader)}`);
      gl.attachShader(p, shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(p)}`);
    const cache = new Map<string, WebGLUniformLocation | null>();
    const made: Prog = { p, u: name => { if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name)); return cache.get(name)!; } };
    programs.set(id, made); return made;
  }
  /** The one person a design draws in its own way. */
  function own(drawn: Drawn) {
    const known = people.get('drawn'); if (known) return known;
    const { pos, nor, extra } = drawn.build(figure, names), light = coarse(figure, new Uint8Array(figure.count)), few = { index: buffer(light as BufferSource, gl.ELEMENT_ARRAY_BUFFER), count: light.length }, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    ([[0, 3, pos], [3, 3, nor], [5, 4, extra]] as const).forEach(([at, n, data]) => { buffer(data as BufferSource); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); });
    buffer(figure.bones as BufferSource); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    buffer(figure.weights as BufferSource); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindVertexArray(null); const made = { vao, few }; people.set('drawn', made); return made;
  }
  function person(who: Person) {
    if (wardrobe.drawn) return own(wardrobe.drawn);
    const known = people.get(who.name); if (known) return known;
    tailor ??= measure(figure, names);
    const { bones, weights } = joints ??= { bones: buffer(tailor.shoes.bones as BufferSource), weights: buffer(tailor.shoes.weights as BufferSource) };
    const { pos, nor, wear, extra, zone } = dress(figure, tailor, who.wear), light = coarse(figure, zone), few = { index: buffer(light as BufferSource, gl.ELEMENT_ARRAY_BUFFER), count: light.length }, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const put = (at: number, n: number, data: Float32Array) => { buffer(data as BufferSource); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); };
    put(0, 3, pos); put(3, 3, nor); put(4, 4, wear); put(5, 4, extra);
    gl.bindBuffer(gl.ARRAY_BUFFER, bones); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, weights); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    const shell = knot(who.wear);
    if (shell) {
      const n = shell.pos.length / 3, own = gl.createVertexArray()!; gl.bindVertexArray(own);
      put(0, 3, shell.pos); put(3, 3, shell.nor); put(4, 4, Float32Array.from({ length: n * 4 }, (_, i) => i % 4 === 2 ? -1 : 1)); put(5, 4, Float32Array.from({ length: n * 4 }, (_, i) => i % 4 === 1 || i % 4 === 3 ? 0 : 1));
      buffer(Uint8Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : names.indexOf('head'))); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
      buffer(Uint8Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : 255)); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
      gl.vertexAttrib1f(6, 0); buffer(shell.index as BufferSource, gl.ELEMENT_ARRAY_BUFFER); shells.set(who.name, { vao: own, count: shell.index.length });
    }
    const made = { vao, few }; gl.bindVertexArray(null); people.set(who.name, made); return made;
  }
  function thing(id: string, make: () => Shape): Mesh {
    const known = things.get(id); if (known) return known;
    const { v, i } = make(), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    buffer(new Float32Array(v)); [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([at, n, o]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 28, o); });
    buffer(new Uint16Array(i), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
    const made = { vao, count: i.length }; things.set(id, made); return made;
  }
  const heats = new WeakMap<Float32Array, WebGLBuffer>();

  function writePose() {
    const { bind } = figure;
    for (let n = 0; n < names.length; n += 1) {
      const o = n * STRIDE, ax = row[o], ay = row[o + 1], az = row[o + 2], aw = row[o + 3], c = bind[n], bx = -c[3], by = -c[4], bz = -c[5], bw = c[6], q = n * 16;
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
      palette[q + 12] = x; palette[q + 13] = y; palette[q + 14] = z; palette[q + 15] = w;
      for (let r = 0; r < 3; r += 1) { palette[q + r * 4] = m[r * 3]; palette[q + r * 4 + 1] = m[r * 3 + 1]; palette[q + r * 4 + 2] = m[r * 3 + 2]; palette[q + r * 4 + 3] = row[o + 4 + r] - (m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]); }
    }
    foreAt.forEach((n, i) => { for (let k = 0; k < 3; k += 1) fore[i * 3 + k] = row[n * STRIDE + 4 + k]; });
    if (wardrobe.drawn) ['L', 'R'].forEach((side, i) => swelled.set(wardrobe.drawn!.swell(row, bind, names, side), i * 3));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, boneMap); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, palette);
  }
  const at = (name: string) => names.indexOf(name), foreAt = ['ulnaL', 'handL', 'ulnaR', 'handR'].map(at), elbow = figure.bind[at('ulnaL')].slice(0, 3), wrist = figure.bind[at('handL')].slice(0, 3);

  function drawBody(p: Prog, vao: WebGLVertexArrayObject, shell: Mesh | undefined, vp: M4, svp: M4, mesh: { index: WebGLBuffer | null; count: number }) {
    gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp);
    gl.uniform3fv(p.u('uElbow'), elbow); gl.uniform3fv(p.u('uWrist'), wrist); gl.uniform3fv(p.u('uFore'), fore); if (wardrobe.drawn) gl.uniform3fv(p.u('uSwell'), swelled);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    if (shell) { gl.bindVertexArray(shell.vao); gl.drawElements(gl.TRIANGLES, shell.count, gl.UNSIGNED_INT, 0); }
  }
  // Where the body may touch the floor, and how high each of these joints is when it does.
  const touches = ['footL', 'footR', 'toeL', 'toeR', 'handL', 'handR', 'pelvis', 'thorax'].map(at), restHeight = [0.076, 0.076, 0.018, 0.018, 0.04, 0.04, 0.12, 0.12];
  const still = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  function drawProps(p: Prog, scene: Scene, vp: M4, svp: M4, from?: { row: Float32Array; scene: Scene; t: number }) {
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp);
    if (!from) { drawThings(p, scene, 1); return; }
    // What the last movement used goes down into the floor and out of the hands before the next things come.
    const out = 1 - Math.min(1, from.t / 0.4), come = Math.max(0, (from.t - 0.6) / 0.4);
    if (out > 0.01) drawThings(p, from.scene, out, true); if (come > 0.01) drawThings(p, scene, come);
  }
  let leaving: Float32Array = new Float32Array(0);
  function drawThings(p: Prog, scene: Scene, grown: number, old = false) {
    const { track, id } = scene, prior = old ? leaving : row;
    const draw = (mesh: Mesh, m: Float32Array) => { gl.uniformMatrix4fv(p.u('uM'), false, m); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0); };
    const g = grown, [px, , pz] = track.prop?.center ?? [0, 0, 0];
    if (track.prop) draw(thing(`prop/${id}/${track.prop.center}`, () => furniture(id, track.prop!)), g === 1 ? still : new Float32Array([g, 0, 0, 0, 0, g, 0, 0, 0, 0, g, 0, px * (1 - g), 0, pz * (1 - g), 1]));
    const big = id === 'goblet-squat' || id === 'overhead-triceps' || id === 'suitcase-carry';
    for (let b = 0; b < track.bells; b += 1) {
      const o = (old ? 0 : track.bones * STRIDE) + b * 6, x = norm([prior[o + 3], prior[o + 4], prior[o + 5]]), hint = Math.abs(x[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
      const z = norm([x[1] * hint[2] - x[2] * hint[1], x[2] * hint[0] - x[0] * hint[2], x[0] * hint[1] - x[1] * hint[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
      draw(thing(big ? 'bell/big' : 'bell', () => dumbbell(big)), new Float32Array([...x.map(v => v * g), 0, ...y.map(v => v * g), 0, ...z.map(v => v * g), 0, prior[o], prior[o + 1], prior[o + 2], 1]));
    }
  }

  return {
    /** Draw into the lower-left w by h pixels. `view` is the clip camera's matrix and `yaw`, `pitch` its angles. A small picture has no fine folds, a light one fewer triangles. */
    draw(scene: Scene, phase: number, view: Float32Array, yaw: number, pitch: number, w: number, h: number, warm: number, hot: readonly [number, number, number], small: boolean, light = small, from?: { row: Float32Array; scene: Scene; t: number }, work = 0.5) {
      const { track, person: who } = scene, { vao, few } = person(who), shell = shells.get(who.name), drawn = wardrobe.drawn, bodyVs = drawn?.vs ?? VS;
      row = room.subarray(0, track.row); sample(track, phase, row); if (from) leaving = blend(row, from.row, from.t, body, track.bells); writePose();
      const vp = mulM(view, TO_CLIP);
      // The camera's own directions, in body axes. The lamp goes round with it, so the side on show is always lit.
      const eye = [-Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)], right = [Math.sin(yaw), 0, Math.cos(yaw)];
      const [side, up, near] = drawn?.lamp ?? [-0.62, 1.2, 0.62], L = norm([0, 1, 2].map(k => side * right[k] + near * eye[k] + (k === 1 ? up : 0))), R = norm([0, 1, 2].map(k => 0.86 * right[k] - 0.42 * eye[k] + (k === 1 ? 0.42 : 0)));
      const between = (a: number[], b: number[]) => from ? a.map((v, k) => v + (b[k] - v) * from.t) : b, lo = between(from?.scene.track.lo ?? track.lo, track.lo), hi = between(from?.scene.track.hi ?? track.hi, track.hi), c = lo.map((v, k) => (v + hi[k]) / 2), r = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 0.03;
      const svp = mulM(ortho(r, r, 0.5, 2 * r + 1.5), lookAt([0, 1, 2].map(k => c[k] + L[k] * (r + 1)), c));

      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, depthTarget); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
      const cast = program('cast', bodyVs, FLAT); gl.useProgram(cast.p); drawBody(cast, vao, shell, svp, svp, few);
      const castProp = program('cast-prop', VS_PROP, FLAT); gl.useProgram(castProp.p); drawProps(castProp, scene, svp, svp, from);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, depthMap);

      gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
      const shared = (p: Prog) => { gl.useProgram(p.p); gl.uniform1i(p.u('uSM'), 1); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uR'), R); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1f(p.u('uSoft'), 0.0022); gl.uniform1f(p.u('uLamp'), wardrobe.lamp ?? 1); };

      if (pitch > 0) {
        const floor = program('floor', VS_FLOOR, FS_FLOOR); shared(floor);
        gl.uniformMatrix4fv(floor.u('uVP'), false, vp); gl.uniformMatrix4fv(floor.u('uSVP'), false, svp);
        const area = [lo[0] - 0.75, lo[2] - 0.75, hi[0] + 0.75, hi[2] + 0.75];
        if (scene.mat && wardrobe.mat !== undefined) {
          const matOf = ({ lo: l, hi: u }: Track) => { const long = u[2] - l[2] > 1.5; return [long ? 0.27 : Math.min(0.5, Math.max(0.34, (u[0] - l[0]) / 2 - 0.02)), Math.max(0.62, (u[2] - l[2]) / 2 - (long ? 0.05 : 0.02))]; };
          const half = between(matOf(from?.scene.track ?? track), matOf(track)), at = [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2];
          area[0] = Math.min(area[0], at[0] - half[0] - 0.02); area[1] = Math.min(area[1], at[1] - half[1] - 0.02); area[2] = Math.max(area[2], at[0] + half[0] + 0.02); area[3] = Math.max(area[3], at[1] + half[1] + 0.02);
          gl.uniform4fv(floor.u('uMatAt'), [...at, ...half]); gl.uniform3fv(floor.u('uMat'), colour(wardrobe.mat));
        } else gl.uniform4fv(floor.u('uMatAt'), [0, 0, 0, 0]);
        gl.uniform3fv(floor.u('uDark'), drawn ? [0.03, 0.34, 0.29] : [0.015, 0.05, 0.055]);
        gl.uniform4fv(floor.u('uArea'), area); gl.uniform4fv(floor.u('uNear'), [lo[0] + 0.16, lo[2] + 0.16, hi[0] - 0.17, hi[2] - 0.17]);
        const touch = new Float32Array(32);
        touches.forEach((n, i) => { const o = n * STRIDE + 4, high = row[o + 1] - restHeight[i]; touch.set([row[o], row[o + 2], Math.max(0, 1 - high * 9) * [0.34, 0.30, 0.2, 0.26][i >> 1], [240, 330, 260, 110][i >> 1]], i * 4); });
        gl.uniform4fv(floor.u('uTouch'), touch);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      const prop = program('prop', VS_PROP, FS_PROP); shared(prop); gl.uniform3fv(prop.u('uPaint'), scene.props.flatMap(colour)); gl.uniform1f(prop.u('uPlain'), drawn ? 0.72 : 0); drawProps(prop, scene, vp, svp, from);

      const skin = program('body', bodyVs, drawn?.fs ?? FS.replace('FACE', FACE)); shared(skin);
      const heat = from && from.t < 0.5 ? from.scene.heat : scene.heat;
      if (drawn) { for (const [name, value] of Object.entries(drawn.paint)) gl.uniform3fv(skin.u(name), value); gl.uniform3f(skin.u('uHot'), hot[0], hot[1], hot[2]); gl.uniform1f(skin.u('uGlow'), heat ? warm : 0); gl.uniform1f(skin.u('uWork'), work); } else {
      for (const [name, value] of Object.entries(who.paint)) gl.uniform3fv(skin.u('u' + name), colour(value));
      gl.uniform3f(skin.u('uHot'), hot[0], hot[1], hot[2]); gl.uniform1f(skin.u('uGlow'), scene.heat ? warm : 0); gl.uniform1f(skin.u('uFine'), small ? 0 : 1); gl.uniform1f(skin.u('uAge'), who.wear.years); gl.uniform1f(skin.u('uCrop'), who.wear.hair === 'cropped' ? 1 : who.wear.hair === 'thin' ? 0.8 : 0); gl.uniform1f(skin.u('uGrey'), who.grey); gl.uniform1f(skin.u('uFull'), who.wear.full); gl.uniform1f(skin.u('uMouth'), who.wear.face.mouth); gl.uniform3fv(skin.u('uOwn'), who.own); }
      gl.bindVertexArray(vao);
      if (heat && warm > 0) { let b = heats.get(heat); if (!b) { b = buffer(heat as BufferSource); heats.set(heat, b); } gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 1, gl.FLOAT, false, 0, 0); } else { gl.disableVertexAttribArray(6); gl.vertexAttrib1f(6, 0); }
      drawBody(skin, vao, shell, vp, svp, light ? few : fine);
      gl.bindVertexArray(null);
      return row;
    },
  };
}
