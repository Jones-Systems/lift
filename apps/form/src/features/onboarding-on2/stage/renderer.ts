// Draws the host, what it holds and the warm room round it on one full-screen canvas. Adapted from the figure study's
// WebGL2 renderer (same mesh, bones, lamp and shadow map), with four changes for this design: the host is dressed, the
// room is part of the picture, the figure can fade over it, and hands leave a ribbon of light along their path.
import { sunAt } from './frame';
import type { Body } from '../../shared/figure3d/body';
import { PLATE, STRIDE, type Track } from '../../shared/figure3d/track';
import type { Figure } from './asset';
import type { Light, Outfit } from './looks';
import { lookAt, mulM, ortho, placeAlong, type M4 } from './mat';
import { buildSurface, EYE, EYE_R, HEM, SHIRT, SWELL, swell, WAIST, type Shape } from './surface';

/** A long lens: body proportions stay true and the near side does not loom. */
export const FOV = 0.27;
const SHADOW = 1024;
export const MAX_SPOTS = 14;
export const TRAIL = 40;
/** Softer than the study's athlete: a host people recognise themselves in. */
const SHAPE: Shape = { definition: 0.5, mass: 0 };

export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
export type Shot = {
  row: Float32Array; track: Track; /** 0 hides the host, 1 shows it. */ opacity: number; /** 0 to 1: weights arrive once the hands are there. */ gear: number;
  /** Pixels, y down: where the feet stand, the middle of the host, and how many pixels a metre is. */
  floorY: number; midX: number; /** Metres: the depth it turns about. */ midZ: number; perMetre: number; yaw: number; pitch: number;
  light: Light; outfit: Outfit; time: number; /** 0 to 1. */ muscles: number; ring: number; easy: number; blink: number; /** 0 to 1: how far the sun behind the host has opened out. */ glow: number; /** 0 to 1: how glad the face is. */ glad: number;
  spots: { at: readonly number[]; size: number; on: number }[];
  trails: { points: Float32Array; count: number }[]; trailOn: number;
  seat: { at: readonly number[]; height: number } | null; band: boolean; /** A leather exercise ball held between the palms. */ ball: boolean;
};

const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra; layout(location=6) in vec2 aTint;
uniform float uGlad; uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform float uGrow;
out vec3 vPos, vNor, vRest; out float vAo, vEdge, vArm, vHead; out vec2 vTint; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w; vTint=aTint; vec3 at=aPos+aNor*uGrow;
  // Gladness lifts the corners of the mouth and the cheeks.
  if(uGlad>.001&&aExtra.w>.5&&aPos.z>.06){ vec2 q=vec2(abs(aPos.x),aPos.y); float corner=exp(-dot((q-vec2(.027,1.510))/vec2(.011,.011),(q-vec2(.027,1.510))/vec2(.011,.011))), cheek=exp(-dot((q-vec2(.041,1.536))/vec2(.016,.016),(q-vec2(.041,1.536))/vec2(.016,.016))); at+=uGlad*vec3(sign(aPos.x)*(.0030*corner+.0010*cheek),.0052*corner+.0028*cheek,-.0014*corner+.0034*cheek); }
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  if(aExtra.z>.5){
    vec3 side=vec3(aPos.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aPos.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=aPos; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)); vEdge=aExtra.y; vArm=aExtra.z; vHead=aExtra.w; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes, hair and face stay put as it moves.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vPos, vNor, vRest; in float vAo, vEdge, vArm, vHead; in vec2 vTint; in vec4 vShadow;
uniform vec3 uEye, uL, uSkin, uHair, uShirt, uShorts, uWork, uCare, uRim, uInk; uniform float uAlpha, uMuscles, uEasy, uBlink, uGlad, uTime, uFlat; uniform vec4 uSpots[SPOTS]; uniform int uSpotCount; uniform float uSpotOn[SPOTS]; uniform sampler2DShadow uSM; out vec4 col;
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float along(){ vec3 s=vec3(.176,1.338,-.005), a=vec3(.292,1.094,-.003)-s; return dot(vec3(abs(vRest.x),vRest.yz)-s,a)/dot(a,a); }
float hairAt(){ float k=clamp((.120-vRest.z)/.17,0.,1.), side=min(1.,abs(vRest.x)/.075); return 1.640-.014*side*side-.110*k*k*(3.-2.*k)+.020*side*side*max(0.,1.-abs(vRest.z-.045)/.05)+.0022*sin(vRest.x*260.+vRest.z*90.); }
float shade(){ vec3 q=vShadow.xyz*.5+.5; float s=0.; q.z-=.0016; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(uSM,vec3(q.xy+vec2(x,y)*.0018,q.z)); return s/9.; }
void main(){
  vec3 V=normalize(uEye-vPos), N=normalize(vNor), H=normalize(uL+V); float sh=mix(1.,shade(),smoothstep(.0,.3,dot(N,uL)));
  float shorts=edge(HEM,vRest.y)*(1.-edge(WAIST,vRest.y))*step(vArm,.5);
  float neck=length(vRest-SHIRT_NECK), shirt=step(vHead,.5)*edge(SHIRT_ROUND,neck)*(vArm<.5?edge(SHIRT_HEM,vRest.y):1.-edge(SHIRT_SLEEVE,along()));
  float over=vRest.y-hairAt(), top=smoothstep(1.60,1.65,vRest.y), hair=step(.6,vHead)*mix(smoothstep(-.002,.024,over)*.86+.14*step(0.,over),smoothstep(-.0015,.005,over),top);
  vec3 skin=uSkin; vec2 f=vec2(abs(vRest.x),vRest.y)-EYE2; float front=step(.5,vHead)*step(.1,vRest.z);
  // A little warmth in the cheeks, ears and nose, and a softly darker mouth.
  skin=mix(skin,skin*vec3(1.04,.88,.84),front*(.30*exp(-dot(f-vec2(.012,-.036),f-vec2(.012,-.036))/.00028)+.22*exp(-(vRest.x*vRest.x+pow(vRest.y-1.545,2.))/.00012)));
  float mx=abs(vRest.x), my=vRest.y-1.5088-mix(.5,1.5,uGlad)*mx*mx, lip=front*exp(-pow(my/.0060,2.))*(1.-smoothstep(.016,.027,mx)); skin=mix(skin,skin*vec3(.90,.70,.67),lip*.6); float smile=front*exp(-pow((my-.0004)/.0011,2.))*(1.-smoothstep(.014,.025,mx)); skin=mix(skin,skin*vec3(.55,.38,.35),smile*.62);
  vec3 base=mix(skin,uShorts,shorts); base=mix(base,uShirt,shirt); // The hair greys towards the temples.
  vec3 locks=mix(uHair,max(uHair,vec3(.60,.57,.54)),.7*smoothstep(.052,.074,abs(vRest.x))*(1.-smoothstep(1.66,1.70,vRest.y))); base=mix(base,locks,hair);
  float cloth=max(shorts,shirt);
  { float rib=1.-smoothstep(.0,.006,abs(neck-SHIRT_ROUND-.010)); base*=1.-.10*rib*shirt; float hem=vArm<.5?abs(vRest.y-SHIRT_HEM-.012):abs(along()-SHIRT_SLEEVE+.05)*.27; base*=1.-.09*shirt*(1.-smoothstep(.001,.0028,hem)); base*=1.-.10*shorts*(1.-smoothstep(.001,.003,abs(vRest.y-HEM-.012))); }
  // Brows and eyes, calm and awake. The lid comes down over the iris and closes for a blink.
  if(front>.5){
    float w=.0016, brow=max(abs(f.y-.0215+13.*f.x*f.x-.05*f.x)-.0027*(1.-smoothstep(-.004,.016,f.x)*.55),abs(f.x-.001)-.0155); base=mix(base,mix(uHair,uSkin*.5,.25),(1.-smoothstep(-w,w,brow))*.72);
    if(length(vec3(abs(vRest.x),vRest.yz)-EYE3)<EYE_R*1.02){ float r=length(f+vec2(.0004,.0018)), wi=fwidth(r)+.0004, d=f.y-mix(.0036-.0004*uGlad,-.008,uBlink)+15.*f.x*f.x, wl=fwidth(d)+.0003;
      vec3 e=mix(vec3(.86,.81,.76)*(1.-.18*smoothstep(-.004,.004,f.y)),uHair*.5,1.-smoothstep(.0074-wi,.0074+wi,r)); e=mix(e,vec3(.95),.8*(1.-smoothstep(.0006,.0015,length(f-vec2(-.0020,.0008))))); base=mix(e,skin,smoothstep(-wl,wl,d)); base=mix(base,uHair*.45,(1.-smoothstep(.0006,.0016+wl,abs(d)))*.85);
      // The lower lid comes up a little when the face is glad.
      float u=-f.y-mix(.0066,.0052,uGlad)+9.*f.x*f.x, wu=fwidth(u)+.0004; base=mix(base,skin*.94,smoothstep(-wu,wu,u)); } }
  // Working muscles warm up from inside; through cloth they glow more softly.
  float work=clamp(vTint.x+.55*vTint.y,0.,1.)*uMuscles; base=mix(base,uWork,.84*mix(work,smoothstep(.12,.62,work)*.9,cloth));
  float care=0.; for(int i=0;i<uSpotCount;i++){ float d=length((vec3(abs(vRest.x),vRest.yz)-uSpots[i].xyz)); care=max(care,uSpotOn[i]*(1.-smoothstep(uSpots[i].w*.35,uSpots[i].w,d))); }
  base=mix(base,uCare,care*.78);
  float d=clamp((dot(N,uL)+.45)/1.45,0.,1.)*mix(.60,1.,sh), fr=1.-max(dot(N,V),0.), ao=mix(1.,smoothstep(.05,.9,vAo),.7);
  // Skin lets a little red through where the light turns away.
  vec3 turnRed=vec3(1.,.62,.48)*(.13*smoothstep(.0,.35,d)*(1.-smoothstep(.35,.75,d)))*(1.-cloth)*(1.-hair);
  vec3 light=d*vec3(.80,.735,.66)*mix(.7,1.,ao)+(.40+.12*N.y)*ao*vec3(1.,.93,.88)+turnRed;
  vec3 c=base*mix(light,vec3(.96),max(work*.35,care*.35));
  c*=1.-.08*(1.-smoothstep(.02,.13+fwidth(vEdge),vEdge))*(1.-cloth)*(1.-smoothstep(.3,.6,vHead));
  if(hair>.3){ float u=(vRest.x*.9+vRest.z*.45)*210.+sin(vRest.z*70.)*1.4, fine=sin(u*5.3+sin(vRest.y*300.))*.5+.5; c*=mix(1.,(.84+.20*(sin(u)*.5+.5))*(1.+.10*(fine-.5)*(1.-smoothstep(.4,1.4,fwidth(u*5.3)))),hair); }
  c*=1.-.24*fr*fr; c+=uRim*pow(fr,3.)*.42*clamp(.4+dot(N,normalize(vec3(-uL.x,.35,-uL.z)))*.8,0.,1.)*(1.-uEasy);
  c+=(.10+.10*hair)*pow(max(dot(N,H),0.),mix(18.,34.,hair))*sh*(1.-cloth*.85)*vec3(1.,.93,.82);
  c=mix(c,uInk,uFlat); col=vec4(c,uAlpha);
}`.replaceAll('SPOTS', String(MAX_SPOTS)).replaceAll('SHIRT_HEM', SHIRT.hem.toFixed(4)).replaceAll('SHIRT_SLEEVE', SHIRT.sleeve.toFixed(4)).replaceAll('SHIRT_NECK', vec3(SHIRT.neck)).replaceAll('SHIRT_ROUND', SHIRT.round.toFixed(4)).replaceAll('HEM', HEM.toFixed(4)).replaceAll('WAIST', WAIST.toFixed(4)).replaceAll('EYE2', `vec2(${EYE.slice(0, 2).map((x) => x.toFixed(4))})`).replaceAll('EYE3', vec3(EYE)).replaceAll('EYE_R', EYE_R.toFixed(4));
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; uniform float uGrow; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); p.xyz+=vNor*uGrow; vPos=p.xyz; vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye, uInk; uniform float uAlpha, uShadow, uFlat; uniform sampler2DShadow uSM; out vec4 col;
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos), q=vShadow.xyz*.5+.5; float s=uShadow>0.?texture(uSM,vec3(q.xy,q.z-.006)):1.; float d=clamp(dot(n,uL)*.6+.4,0.,1.)*mix(.6,1.,s); vec3 c=uColor*(.52+.72*d)*vec3(1.,.97,.93)+.28*pow(max(dot(n,normalize(uL+V)),0.),30.)*s; col=vec4(mix(c,uInk,uFlat),uAlpha); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x,0.,aPos.z)*5.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
// The floor adds only shadow and the turntable ring; its colour is part of the room behind.
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec2 vP; in vec4 vShadow; uniform sampler2DShadow uSM; uniform vec3 uInk, uRingInk; uniform float uShade, uRing, uRadius; uniform vec4 uFeet[2]; out vec4 col;
void main(){ float r=length(vP), a=0.; { vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) s+=texture(uSM,vec3(q.xy+vec2(x,y)*.0042,q.z-.0012)); a=(1.-s/25.)*uShade*(1.-smoothstep(1.1,2.6,r)); }
 for(int i=0;i<2;i++){ vec2 d=vP-uFeet[i].xy; a+=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z*uShade*(1.-a); }
 float w=fwidth(r)*1.2, line=1.-smoothstep(.004,.004+w,abs(r-uRadius)), ang=atan(vP.x,vP.y)/6.28318*24., t=abs(fract(ang)-.5), tick=smoothstep(.5-.035-fwidth(ang),.5-.035,t)*smoothstep(uRadius+.012,uRadius+.02,r)*(1.-smoothstep(uRadius+.055,uRadius+.063,r));
 float big=mod(floor(ang+.5),6.)<.5?1.:.55, on=uRing*max(line*.85,tick*big); col=vec4(mix(uInk*a,uRingInk,on),max(a,on)); }`;
const VS_FULL = `#version 300 es
precision highp float; out vec2 vP; void main(){ vP=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(vP*2.-1.,.99999,1.); }`;
// The room: one seamless wall that curves into the floor, a low sun behind the host, and window light with a branch moving in it.
const FS_ROOM = `#version 300 es
precision highp float; in vec2 vP; uniform vec2 uSize; uniform vec3 uWall[2], uFloor[2], uSun, uShadeInk; uniform vec4 uDisc; uniform float uHorizon, uWindow, uTime, uGlow; out vec4 col;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float leaf(vec2 p, vec2 at, float a, float l){ p-=at; float c=cos(a), s=sin(a); p=vec2(c*p.x+s*p.y,-s*p.x+c*p.y)/l; p.x=p.x*2.-1.; float w=.30*sqrt(max(0.,1.-p.x*p.x))*(1.-.32*p.x); return 1.-smoothstep(-.09,.11,abs(p.y)*1.-w+max(0.,abs(p.x)-.9)*2.); }
/** A bough: a curved stem that ends in a leaf, with pairs of leaves along it, each moving a little by itself. */
float bough(vec2 p, vec2 at, float a, float size, float bendy, float t){ float o=0.; vec2 last=at; for(int i=0;i<9;i++){ float k=float(i)/8., dir=a+bendy*k+.05*sin(t*.6+k*1.7)*k; vec2 j=last+size/8.*vec2(cos(dir),sin(dir)); vec2 e=j-last, q=p-last; float h=clamp(dot(q,e)/dot(e,e),0.,1.); o=max(o,1.-smoothstep(.002,.012,length(q-e*h)-.004*(1.-k))); float s=mod(float(i),2.)<.5?1.:-1., l=size*.30*(1.-.35*k)*(i==0?.7:1.); o=max(o,leaf(p,j,dir+s*(.85-.25*k)+.09*sin(t*.8+float(i)*1.9),l)); if(i>1) o=max(o,leaf(p,j,dir-s*(1.0-.3*k)+.08*sin(t*.7+float(i)),l*.72)); last=j; } return o; }
void main(){
  vec2 px=vP*uSize; float y=px.y, unit=uSize.x/390.; float up=clamp((y-uHorizon)/(uSize.y-uHorizon),0.,1.), down=clamp((uHorizon-y)/max(uHorizon,1.),0.,1.);
  vec3 wall=mix(uWall[1],uWall[0],smoothstep(0.,1.,up)), ground=mix(uFloor[0],uFloor[1],smoothstep(0.,.8,down)); float bend=smoothstep(26.*unit,-20.*unit,y-uHorizon); vec3 c=mix(wall,ground,bend);
  // The sun: light with no edge, densest behind the host. When something is finished it widens, and one soft ring runs out from it.
  float r=length(px-uDisc.xy)/uDisc.z, wide=1.+.22*uGlow, disc=1.-smoothstep(.55*wide,1.25*wide,r); c=mix(c,uSun,uDisc.w*(disc*(.78+.2*uGlow)+.30*exp(-max(r-.55,0.)*1.6)*(1.-disc))*(1.-bend));
  if(uGlow>.001){ float ring=exp(-pow((r-1.-1.1*uGlow)/.085,2.))*(1.-uGlow); c=mix(c,vec3(1.,.985,.94),ring*.6*(1.-bend)); }
  // Window light: four panes, leaning, with a branch swaying in front of them.
  if(uWindow>0.){ vec2 q=(px-vec2(uSize.x*.50,uHorizon))/unit/390.; q.x+=q.y*.42; vec2 g=(q-vec2(-.02,.62))/vec2(.40,.44); vec2 cell=abs(fract(g*vec2(1.,1.)+.5)-.5); float inside=(1.-smoothstep(.96,1.02,abs(g.x)))*(1.-smoothstep(.96,1.02,abs(g.y))); float bars=smoothstep(.025,.055,abs(g.x))*smoothstep(.022,.05,abs(abs(g.y)-.33));
    float leaves=max(bough(q,vec2(-.66,1.12),-.55,.66,.35,uTime),bough(q,vec2(.62,1.02),-2.75,.50,-.5,uTime+2.));
    float beam=inside*bars*(1.-leaves*.86); c=mix(c,vec3(1.,.975,.905),beam*uWindow*.74*(1.-bend)*(1.-disc*.5)); c*=1.-.045*leaves*(1.-inside)*uWindow*(1.-bend);
    // The same light lies along the floor, longer and softer.
    vec2 fq=vec2((px.x-uSize.x*.62)/unit/390.,(uHorizon-y)/unit/390.); fq.x+=fq.y*1.25; float lay=smoothstep(.42,.30,abs(fq.x))*smoothstep(.0,.05,fq.y)*(1.-smoothstep(.22,.62,fq.y))*smoothstep(.02,.05,abs(fq.x)); c+=vec3(.10,.085,.05)*lay*uWindow*bend; }
  c+=(hash(gl_FragCoord.xy)-.5)/160.; col=vec4(c,1.); }`;
const VS_TRAIL = `#version 300 es
precision highp float; layout(location=0) in vec4 aAt; layout(location=1) in vec4 aNext; uniform mat4 uVP; uniform vec2 uPx; out float vAge; out float vSide;
void main(){ vec4 a=uVP*vec4(aAt.xyz,1.), b=uVP*vec4(aNext.xyz,1.); vec2 d=(b.xy/b.w-a.xy/a.w)*uPx; float l=length(d); vec2 n=l>1e-5?vec2(-d.y,d.x)/l:vec2(0.); vAge=abs(aAt.w)-1.; vSide=sign(aAt.w); float w=mix(9.,1.,vAge)*smoothstep(0.,2.5,l+vAge*2.5); a.xy+=n*w*vSide/uPx*a.w; gl_Position=a; }`;
const FS_TRAIL = `#version 300 es
precision highp float; in float vAge, vSide; uniform vec3 uColor; uniform float uAlpha; out vec4 col; void main(){ float f=1.-vAge; col=vec4(mix(uColor,vec3(1.,.95,.82),.35*f),uAlpha*f*f*.5*(1.-pow(abs(vSide),6.)*.6)); }`;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

export class StageRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext; private readonly figure: Figure; private readonly body: Body;
  private programs = new Map<string, Prog>(); private form!: WebGLVertexArrayObject; private tintBuf!: WebGLBuffer;
  private cyl!: Mesh; private box!: Mesh; private quad!: Mesh; private round!: Mesh; private ball!: Mesh; private trail!: { vao: WebGLVertexArrayObject; buf: WebGLBuffer; data: Float32Array };
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private palette: Float32Array; private tint: Float32Array; private near?: Float32Array; private surface: ReturnType<typeof buildSurface>;
  private painted: Track | null = null; private readonly fore = new Float32Array(12); private readonly swell = new Float32Array(6);
  private lost = false; private vp: M4 = new Float32Array(16); private readonly tints = new Map<Track, Float32Array>(); private readonly boxes = new Map<Track, Bounds>();
  width = 1; height = 1;

  constructor(canvas: HTMLCanvasElement, figure: Figure, body: Body) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.figure = figure; this.body = body; this.palette = new Float32Array(body.names.length * 16); this.tint = new Float32Array(figure.count * 2);
    this.surface = buildSurface(figure, body.names, SHAPE);
    canvas.addEventListener('webglcontextlost', this.onLost); canvas.addEventListener('webglcontextrestored', this.onBack);
    this.build();
  }
  private onLost = (e: Event): void => { e.preventDefault(); this.lost = true; };
  private onBack = (): void => { this.painted = null; this.build(); this.lost = false; };
  dispose(): void { this.canvas.removeEventListener('webglcontextlost', this.onLost); this.canvas.removeEventListener('webglcontextrestored', this.onBack); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); const { figure, surface } = this;
    const vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const put = (at: number, n: number, data: Float32Array, use: number = gl.STATIC_DRAW) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, use); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); return b; };
    put(0, 3, surface.pos); put(3, 3, surface.nor); put(5, 4, surface.extra); this.tintBuf = put(6, 2, this.tint, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, figure.bones as BufferSource, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, figure.weights as BufferSource, gl.STATIC_DRAW); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null); this.form = vao;
    this.cyl = this.mesh(cylinder(32)); this.box = this.mesh(cube()); this.quad = this.mesh(plane()); this.round = this.mesh(cushion(36, 7)); this.ball = this.mesh(ball(24, 16));
    const tv = gl.createVertexArray()!, tb = gl.createBuffer()!, data = new Float32Array(TRAIL * 2 * 8); gl.bindVertexArray(tv); gl.bindBuffer(gl.ARRAY_BUFFER, tb); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } gl.bindVertexArray(null); this.trail = { vao: tv, buf: tb, data };
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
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
    const hit = this.programs.get(id); if (hit) return hit; const gl = this.gl, p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(sh)}`); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(p)}`);
    const cache = new Map<string, WebGLUniformLocation | null>(), out: Prog = { p, u: (n) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    this.programs.set(id, out); return out;
  }

  /** Room the whole rep needs, so the camera never has to chase it. */
  boundsOf(track: Track): Bounds {
    const hit = this.boxes.get(track); if (hit) return hit;
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    b.y1 += 0.2; b.z0 -= 0.14; b.z1 += 0.16; b.r += 0.12;
    if (track.hasBar) { for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; b.y1 = Math.max(b.y1, track.data[o + 1] + 0.24); b.z0 = Math.min(b.z0, track.data[o + 2] - 0.24); b.z1 = Math.max(b.z1, track.data[o + 2] + 0.24); } b.r = Math.max(b.r, 0.8); }
    this.boxes.set(track, b); return b;
  }
  /** Which muscles warm up. Worked out once per exercise. */
  private paint(track: Track): void {
    if (this.painted === track) return; this.painted = track; let t = this.tints.get(track);
    if (!t) {
      const e = track.exercise, { figure } = this; t = new Float32Array(figure.count * 2);
      const has = (list: readonly string[], l: Figure['labels'][number]) => list.includes(l.group) || (!!l.over && list.includes(l.over)), role = figure.labels.map((l) => has(e.muscles.primary, l) ? 1 : has(e.muscles.secondary, l) ? 2 : 0);
      for (let v = 0; v < figure.count; v += 1) for (let r = 0; r < 2; r += 1) t[v * 2 + r] = ((role[figure.label[v]] === r + 1 ? 1 : 0) + (role[figure.other[v]] === r + 1 ? 1 : 0)) / 2;
      this.soften(t); this.tints.set(track, t);
    }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.tintBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, t as BufferSource);
  }
  private soften(t: Float32Array): void {
    const f = this.figure.indices, next = new Float32Array(t.length); let n = this.near;
    if (!n) { n = new Float32Array(this.figure.count); for (let i = 0; i < f.length; i += 1) n[f[i]] += 2; this.near = n; }
    for (let pass = 0; pass < 12; pass += 1) {
      next.fill(0);
      for (let i = 0; i < f.length; i += 3) for (let r = 0; r < 2; r += 1) { const a = f[i] * 2 + r, b = f[i + 1] * 2 + r, c = f[i + 2] * 2 + r; next[a] += t[b] + t[c]; next[b] += t[a] + t[c]; next[c] += t[a] + t[b]; }
      for (let v = 0; v < t.length; v += 1) t[v] = 0.4 * t[v] + 0.6 * next[v] / (n[v >> 1] || 1);
    }
  }
  private writePose(row: Float32Array): void {
    const { names } = this.body, { bind } = this.figure, P = this.palette;
    for (let n = 0; n < names.length; n += 1) {
      const o = n * STRIDE, ax = row[o], ay = row[o + 1], az = row[o + 2], aw = row[o + 3], c = bind[n], bx = -c[3], by = -c[4], bz = -c[5], bw = c[6], q = n * 16;
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      P[q] = 1 - 2 * (y * y + z * z); P[q + 1] = 2 * (x * y - w * z); P[q + 2] = 2 * (x * z + w * y); P[q + 4] = 2 * (x * y + w * z); P[q + 5] = 1 - 2 * (x * x + z * z); P[q + 6] = 2 * (y * z - w * x); P[q + 8] = 2 * (x * z - w * y); P[q + 9] = 2 * (y * z + w * x); P[q + 10] = 1 - 2 * (x * x + y * y);
      P[q + 12] = x; P[q + 13] = y; P[q + 14] = z; P[q + 15] = w;
      for (let r = 0; r < 3; r += 1) P[q + r * 4 + 3] = row[o + 4 + r] - (P[q + r * 4] * c[0] + P[q + r * 4 + 1] * c[1] + P[q + r * 4 + 2] * c[2]);
    }
    ['ulnaL', 'handL', 'ulnaR', 'handR'].forEach((n, i) => { const o = names.indexOf(n) * STRIDE + 4; this.fore[i * 3] = row[o]; this.fore[i * 3 + 1] = row[o + 1]; this.fore[i * 3 + 2] = row[o + 2]; });
    ['L', 'R'].forEach((S, i) => this.swell.set(swell(row, bind, names, S), i * 3));
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }
  /** Any point of the resting body (metres), carried along by one bone, in page pixels. `facing` is above 0 when that side is toward us. */
  project(bone: string, rest: readonly number[]): { x: number; y: number; depth: number } {
    const n = Math.max(0, this.body.names.indexOf(bone)) * 16, P = this.palette, p = [0, 1, 2].map((r) => P[n + r * 4] * rest[0] + P[n + r * 4 + 1] * rest[1] + P[n + r * 4 + 2] * rest[2] + P[n + r * 4 + 3]);
    return this.point(p);
  }
  point(p: readonly number[]): { x: number; y: number; depth: number } {
    const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return { x: ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * this.width, y: (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * 0.5) * this.height, depth: w };
  }

  render(shot: Shot, scale: number): void {
    const gl = this.gl, { track, row, light } = shot; if (this.lost) return;
    const W = Math.round(this.width * scale), H = Math.round(this.height * scale); if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.paint(track); this.writePose(row);
    const cz = shot.midZ, cy = Math.cos(shot.yaw), sy = Math.sin(shot.yaw), cp = Math.cos(shot.pitch), dist = this.height / 2 / (Math.tan(FOV / 2) * shot.perMetre), mid = 0.9, c = [0, mid, cz];
    const eye = [c[0] + sy * cp * dist, c[1] + Math.sin(shot.pitch) * dist, c[2] + cy * cp * dist], t = 1 / Math.tan(FOV / 2), near = Math.max(0.5, dist - 6), far = dist + 10;
    const lens = new Float32Array([t * this.height / this.width, 0, 0, 0, 0, t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    // The lens shifts instead of the camera turning, so the host stands where the page leaves room and stays upright.
    lens[8] = -(shot.midX / this.width * 2 - 1); lens[9] = -(1 - (shot.floorY - mid * cp * shot.perMetre) / this.height * 2);
    const vp = this.vp = mulM(lens, lookAt(eye, c));
    // The lamp goes round with the camera, as in a studio with the host on a turntable, so the side we see is always lit.
    const L = norm3([-0.52 * cy + 0.56 * sy, 0.86, 0.52 * sy + 0.56 * cy]), svp = this.shadow(shot, L);
    gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    this.room(shot, W, H, scale); this.floor(shot, vp, svp, cz);
    const fading = shot.opacity < 0.999;
    if (shot.opacity > 0.002) {
      if (shot.easy > 0.01) this.outline(shot, vp, svp, L, eye);
      // While the host fades, its nearest surface is found first, so no far arm shows through the chest.
      if (fading) { gl.colorMask(false, false, false, false); this.host(shot, vp, svp, L, eye, 0); this.props(shot, vp, svp, L, eye, 0); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
      this.host(shot, vp, svp, L, eye, 0); gl.disable(gl.BLEND); this.props(shot, vp, svp, L, eye, 0); gl.disable(gl.BLEND);
      if (shot.trailOn > 0.01) this.ribbons(shot, vp);
    }
    gl.bindVertexArray(null);
  }
  private room(shot: Shot, W: number, H: number, scale: number): void {
    const gl = this.gl, p = this.program('room', VS_FULL, FS_ROOM), l = shot.light, wallAt = shot.floorY - shot.perMetre * 1.5 * Math.sin(shot.pitch), sun = sunAt(l, this.width, shot.perMetre, shot.floorY);
    gl.useProgram(p.p); gl.uniform2f(p.u('uSize'), W, H); gl.uniform3fv(p.u('uWall'), [...rgb(l.wall[0]), ...rgb(l.wall[1])]); gl.uniform3fv(p.u('uFloor'), [...rgb(l.floor[0]), ...rgb(l.floor[1])]); gl.uniform3fv(p.u('uSun'), rgb(l.sun));
    gl.uniform4f(p.u('uDisc'), sun.x * scale, H - sun.y * scale, sun.r * scale, 1); gl.uniform1f(p.u('uHorizon'), H - wallAt * scale); gl.uniform1f(p.u('uWindow'), l.window); gl.uniform1f(p.u('uTime'), shot.time); gl.uniform1f(p.u('uGlow'), shot.glow);
    gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
  }
  private shadow(shot: Shot, L: number[]): M4 {
    const gl = this.gl, box = this.boundsOf(shot.track), b = { ...box, y1: Math.max(box.y1, 2.1) }, wide = Math.max(b.r, shot.track.hasBar ? 1.1 : 0, 0.9), c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-wide, wide]) for (const y of [b.y0, b.y1 + 0.1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS, FS_FLAT); gl.useProgram(cast.p); this.drawBody(cast, svp, svp, 0); this.props(shot, svp, svp, L, [0, 0, 0], 0, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private drawBody(p: Prog, vp: M4, svp: M4, grow: number): void {
    const gl = this.gl, { bind } = this.figure, { names } = this.body; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), bind[names.indexOf('ulnaL')].slice(0, 3)); gl.uniform3fv(p.u('uWrist'), bind[names.indexOf('handL')].slice(0, 3)); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell); gl.uniform1f(p.u('uGrow'), grow);
    gl.bindVertexArray(this.form); gl.drawElements(gl.TRIANGLES, this.figure.indices.length, gl.UNSIGNED_INT, 0);
  }
  private host(shot: Shot, vp: M4, svp: M4, L: number[], eye: number[], flat: number, grow = 0): void {
    const gl = this.gl, p = this.program('body', VS, FS_BODY), { outfit: o, light: l } = shot; gl.useProgram(p.p); gl.uniform1i(p.u('uSM'), 1); gl.uniform3fv(p.u('uEye'), eye); gl.uniform3fv(p.u('uL'), L);
    for (const [n, c] of [['uSkin', o.skin], ['uHair', o.hair], ['uShirt', o.shirt], ['uShorts', o.shorts], ['uWork', l.work], ['uCare', l.care], ['uRim', l.sun], ['uInk', l.shade]] as const) gl.uniform3fv(p.u(n), rgb(c));
    for (const [n, x] of [['uAlpha', shot.opacity], ['uMuscles', shot.muscles], ['uEasy', shot.easy], ['uBlink', shot.blink], ['uGlad', shot.glad], ['uTime', shot.time], ['uFlat', flat]] as const) gl.uniform1f(p.u(n), x);
    const n = Math.min(MAX_SPOTS, shot.spots.length); gl.uniform1i(p.u('uSpotCount'), n);
    if (n) { gl.uniform4fv(p.u('uSpots'), shot.spots.slice(0, n).flatMap((s) => [...s.at, s.size])); gl.uniform1fv(p.u('uSpotOn'), shot.spots.slice(0, n).map((s) => s.on)); }
    this.drawBody(p, vp, svp, grow);
  }
  /** Easier to see: one firm dark line round the host and what it holds. */
  private outline(shot: Shot, vp: M4, svp: M4, L: number[], eye: number[]): void {
    const gl = this.gl; gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); this.host(shot, vp, svp, L, eye, 1, 0.007 * shot.easy); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  }
  private floor(shot: Shot, vp: M4, svp: M4, cz: number): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), { row, light } = shot; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, cz); gl.uniform3fv(p.u('uInk'), rgb(light.shade)); gl.uniform3fv(p.u('uRingInk'), rgb('#fffaf0')); gl.uniform1f(p.u('uShade'), light.dim * shot.opacity); gl.uniform1f(p.u('uRing'), shot.ring); gl.uniform1f(p.u('uRadius'), 0.56);
    const feet = new Float32Array(8), { names } = this.body; ['footL', 'footR'].forEach((n, i) => { const o = names.indexOf(n) * STRIDE + 4, t = names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2 - cz, Math.max(0, 1 - row[t + 1] * 6), 160], i * 4); });
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  private props(shot: Shot, vp: M4, svp: M4, L: number[], eye: number[], flat: number, depth = false): void {
    const gl = this.gl, { track, row, outfit, gear } = shot, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP), x = track.bones * STRIDE; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), depth ? 0 : 1); gl.uniform1f(p.u('uFlat'), flat); gl.uniform1f(p.u('uGrow'), 0); gl.uniform3fv(p.u('uInk'), rgb(shot.light.shade));
    const blend = (a: number) => { if (depth) return; gl.uniform1f(p.u('uAlpha'), a); if (a < 0.999) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); };
    const put = (m: Mesh, mat: M4, color: string) => { gl.uniform3fv(p.u('uColor'), rgb(color)); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    const X = [1, 0, 0], steel = '#6d5a55', dark = '#4a2a33', accent = outfit.shorts, grown = 0.6 + 0.4 * gear;
    blend(shot.opacity);
    if (shot.seat) {
      // A plain kitchen chair: a padded seat, four legs, two posts and a rail to lean on.
      const { at, height: h } = shot.seat, wood = '#a8693f', leg = (x: number, z: number, top: number) => put(this.box, placeAlong([at[0] + x, top / 2, at[1] + z], X, [0.017, top / 2, 0.017]), wood);
      put(this.box, placeAlong([at[0], h - 0.022, at[1]], X, [0.215, 0.022, 0.2]), accent); put(this.box, placeAlong([at[0], h - 0.058, at[1]], X, [0.2, 0.014, 0.185]), wood);
      for (const x of [-0.185, 0.185]) { leg(x, 0.17, h - 0.05); leg(x, -0.185, h + 0.4); put(this.box, placeAlong([at[0] + x, h * 0.42, at[1]], X, [0.011, 0.014, 0.17]), wood); }
      for (const y of [0.2, 0.36]) put(this.box, placeAlong([at[0], h + y, at[1] - 0.185], X, [0.2, 0.04, 0.012]), wood);
    }
    if (track.bench) { const { height: h, from, to } = track.bench, c = (from + to) / 2, l = (to - from) / 2; put(this.box, placeAlong([0, h - 0.035, c], X, [0.14, 0.035, l + 0.09]), accent); for (const z of [from + 0.12, to - 0.05]) put(this.box, placeAlong([0, (h - 0.07) / 2, z], X, [0.03, (h - 0.07) / 2, 0.03]), dark); }
    if (track.hasFixedBar) { put(this.cyl, placeAlong([0, row[x + 16], row[x + 17]], X, [0.75, 0.016, 0.016]), dark); }
    if (outfit.bun) { const i = this.body.names.indexOf('head') * 16, P = this.palette, place = (q: number[]) => [0, 1, 2].map((r) => P[i + r * 4] * q[0] + P[i + r * 4 + 1] * q[1] + P[i + r * 4 + 2] * q[2] + P[i + r * 4 + 3]), at = place([0, 1.713, -0.012]), up = place([0, 1.813, -0.054]); put(this.ball, placeAlong(at, [up[0] - at[0], up[1] - at[1], up[2] - at[2]], [0.033, 0.041, 0.041]), outfit.hair); }
    if (gear < 0.02) { gl.disable(gl.BLEND); return; }
    blend(shot.opacity * gear);
    if (shot.band) { const { names } = this.body, hand = (S: string) => { const o = names.indexOf('m1' + S) * STRIDE + 4; return [row[o], row[o + 1], row[o + 2]]; }, a = hand('L'), b = hand('R'), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]), sag = Math.max(0, 0.5 - l) * 0.28;
      for (let i = 0; i < 10; i += 1) { const at = (k: number) => [a[0] + d[0] * k, a[1] + d[1] * k - sag * 4 * k * (1 - k), a[2] + d[2] * k], s = at(i / 10), e = at((i + 1) / 10), v = [e[0] - s[0], e[1] - s[1], e[2] - s[2]], half = Math.hypot(v[0], v[1], v[2]) / 2; put(this.cyl, placeAlong([(s[0] + e[0]) / 2, (s[1] + e[1]) / 2, (s[2] + e[2]) / 2], v, [half * 1.04, 0.013 - 0.004 * Math.min(1, l), 0.009]), '#a9604a'); } }
    if (shot.ball) { const { names } = this.body, hand = (S: string) => { const o = names.indexOf('m1' + S) * STRIDE + 4; return [row[o], row[o + 1], row[o + 2]]; }, a = hand('L'), b = hand('R'), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r = Math.min(0.19, Math.max(0.1, Math.hypot(d[0], d[1], d[2]) / 2 - 0.035)) * grown, at = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; put(this.ball, placeAlong(at, X, [r, r, r]), '#7d5138'); put(this.ball, placeAlong(at, [0.5, 0.8, 0.2], [r * 0.045, r * 1.008, r * 1.008]), '#6e3c26'); }
    if (track.hasBar) {
      const y = row[x + 1], z = row[x + 2], bend = row[x + 23], drop = (at: number) => { const k = Math.max(0, Math.abs(at) - 0.18) / 0.52; return bend * k * k * (1.5 - 0.5 * Math.min(k, 1)); };
      const cuts = [-1.0, -0.66, -0.5, -0.34, -0.18, 0.18, 0.34, 0.5, 0.66, 1.0];
      for (let i = 0; i + 1 < cuts.length; i += 1) { const [a, b] = [cuts[i], cuts[i + 1]], h = (q: number) => Math.abs(q) > 0.9 ? y - drop(0.7) - (drop(0.7) - drop(0.64)) * 5 : y - drop(q), ya = h(a), yb = h(b), l = Math.hypot(b - a, yb - ya); put(this.cyl, placeAlong([(a + b) / 2, (ya + yb) / 2, z], [(b - a) / l, (yb - ya) / l, 0], [l / 2 + 0.001, 0.014, 0.014]), steel); }
      const side = Math.abs(eye[0]) / (Math.hypot(eye[0], eye[1] - y, eye[2] - z) || 1), a = depth ? 1 : (1 - 0.72 * smooth(0.72, 0.96, side)) * gear * shot.opacity;
      blend(a);
      for (const s of [-1, 1]) { const tilt = (drop(0.7) - drop(0.64)) / 0.06, N = norm3([s, -tilt, 0]), on = (at: number) => [s * at, y - drop(0.7) - tilt * (at - 0.7), z]; put(this.cyl, placeAlong(on(0.665), N, [0.012, 0.04, 0.04]), steel); put(this.cyl, placeAlong(on(0.70), N, [0.024, PLATE, PLATE]), accent); put(this.cyl, placeAlong(on(0.75), N, [0.02, 0.15, 0.15]), '#ffcf7a'); }
    }
    for (let i = 0; i < track.bells; i += 1) { const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]]; put(this.cyl, placeAlong(at, d, [0.075, 0.014, 0.014]), steel); for (const s of [-1, 1]) { const e = [at[0] + d[0] * s * 0.1, at[1] + d[1] * s * 0.1, at[2] + d[2] * s * 0.1]; put(this.round, placeAlong(e, d, [0.036, 0.057 * grown, 0.057 * grown]), accent); } }
    gl.disable(gl.BLEND);
  }
  private ribbons(shot: Shot, vp: M4): void {
    const gl = this.gl, p = this.program('trail', VS_TRAIL, FS_TRAIL), { vao, buf, data } = this.trail; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniform2f(p.u('uPx'), this.width / 2, this.height / 2); gl.uniform3fv(p.u('uColor'), rgb(shot.light.trail)); gl.uniform1f(p.u('uAlpha'), shot.trailOn * shot.opacity);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (const { points: q, count } of shot.trails) { if (count < 3) continue;
      for (let i = 0; i < count; i += 1) { const j = i + 1 < count ? i + 1 : i - 1, flip = i + 1 < count ? 1 : -1, age = 1 + i / (count - 1); for (let s = 0; s < 2; s += 1) { const o = (i * 2 + s) * 8, k = s ? 1 : -1; for (let r = 0; r < 3; r += 1) { data[o + r] = q[i * 3 + r]; data[o + 4 + r] = q[j * 3 + r]; } data[o + 3] = age * k * flip; data[o + 7] = 0; } }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data as Float32Array<ArrayBuffer>, 0, count * 16); gl.drawArrays(gl.TRIANGLE_STRIP, 0, count * 2); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
}
/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
/** The same with rounded rims, for cushions and dumbbell heads. */
function cushion(n: number, m: number) { const v: number[] = [], i: number[] = [], ring: number[][] = []; for (let k = 0; k <= m; k += 1) { const a = (k / m) * Math.PI / 2; ring.push([-1 + 0.6 * (1 - Math.cos(a)), 0.72 + 0.28 * Math.sin(a)]); } const prof: { x: number; r: number; nx: number; nr: number }[] = []; prof.push({ x: -1, r: 0, nx: -1, nr: 0 }); ring.forEach(([x, r], k) => { const a = (k / m) * Math.PI / 2; prof.push({ x, r, nx: -Math.cos(a), nr: Math.sin(a) }); }); [...prof].reverse().forEach((p) => prof.push({ x: -p.x, r: p.r, nx: -p.nx, nr: p.nr })); prof.forEach((p) => { for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(p.x, p.r * Math.cos(a), p.r * Math.sin(a), p.nx, p.nr * Math.cos(a), p.nr * Math.sin(a)); } }); const w = n + 1; for (let r = 0; r + 1 < prof.length; r += 1) for (let k = 0; k < n; k += 1) { const o = r * w + k; i.push(o, o + 1, o + w, o + 1, o + w + 1, o + w); } return { v, i }; }
function ball(n: number, m: number) { const v: number[] = [], i: number[] = []; for (let r = 0; r <= m; r += 1) for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, b = r / m * Math.PI, p = [Math.cos(b), Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a)]; v.push(...p, ...p); if (r < m && k < n) { const o = r * (n + 1) + k; i.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
