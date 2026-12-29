// Draws one pose into any number of views on one canvas. The pose is uploaded once per frame, then each view is a
// camera, a lamp and a rectangle over that same data.
// Two views can therefore never show different moments of a rep: there is only one moment on the GPU.
import type { Body } from '../../../features/shared/figure3d/body';
import type { Exercise } from '../../../features/shared/figure3d/exercise';
import { PLATE, STRIDE, type Track } from '../../../features/shared/figure3d/track';
import type { PlayerFrame } from '../../../features/shared/figure3d/player';
import type { Figure } from './asset';
import { buildSurface, CUFF, EYE, EYE_R, HEM, normals, SHIRT, SHOE, SWELL, swell, swellAt, WAIST } from './surface';
import { HARDEST, MIDDLE, PLAIN, PUSH, PUSHING, QUIET, scaleOf, type Look, type Show } from './looks';
import type { Shape, Surface } from './surface';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './mat';

export type View = { /** Device-independent pixels inside the canvas, from the top left. */ x: number; y: number; w: number; h: number; yaw: number; pitch: number; zoom: number; /** Moves the picture up by this share of the view's height, to leave room for words below. */ rise?: number; /** Look here instead of at the middle of the movement. */ focus?: number[]; /** Camera distance, when several views must show the body at one size. See `fit`. */ distance?: number; /** Draw this view in another look or build than the rest. */ look?: Look; shape?: Shape; show?: Show; /** Draw only this part of the height, counted from the top, so two finishes can share one picture. */ part?: [number, number] };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;
const SHADOW = 2048;
/** How high the ankle and the ball of a foot sit when it stands flat, in metres. */
const ANKLE = 0.1, BALL = 0.04;
/** How strongly the fibres of a working muscle show. More than a tenth reads as stripes, not as muscle. */
const FIBRE = 0.09;
/** How far muscles that show timing are taken out of the light and shade: 0 not at all, 1 completely. */
const EVEN = 0.62;
/** How far the middle of a pushing muscle rises, in metres. */
const FLEX = 0.018;

/** Room for every named muscle of the figure, left and right apart. */
const MUSCLE_SLOTS = 96;

const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra; layout(location=6) in vec2 aTint; layout(location=4) in float aFibre; layout(location=7) in float aMuscle;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform float uLevel[MUSCLES], uFlex;
out vec3 vPos, vNor, vRest; out float vAo, vEdge, vArm, vHead, vFibre; out vec2 vTint; out float vLevel; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  float level=uLevel[int(aMuscle+.5)]; vTint=level<0.?vec2(0):aTint; vLevel=max(level,0.); float push=smoothstep(PUSH,PUSHED,level); vec3 at=aPos+aNor*uFlex*push*smoothstep(.02,.6,aExtra.y)*max(vTint.x,vTint.y); vFibre=aFibre;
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
  vRest=aPos; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)); vEdge=aExtra.y; vArm=aExtra.z; vHead=aExtra.w; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replace('MUSCLES', String(MUSCLE_SLOTS)).replaceAll('PUSHED', PUSHING.toFixed(3)).replaceAll('PUSH', PUSH.toFixed(3)).replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes and face stay put as it moves.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vPos, vNor, vRest; in float vAo, vEdge, vArm, vHead, vFibre; in vec2 vTint; in float vLevel; in vec4 vShadow;
uniform vec3 uEye, uL, uMain[3], uHelp[3], uBody, uShorts, uVeil, uTop, uLegs, uShoe, uHair, uSole; uniform float uDress; uniform float uSeam, uContrast, uShine, uEven, uSolid, uFlex, uBeat; uniform sampler2DShadow uSM; out vec4 col;
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float shorts(){ return edge(HEM,vRest.y)*(1.-edge(WAIST,vRest.y))*step(vArm,.5); }
float ss(float a, float b, float x){ return smoothstep(a,b,x); }
float bump(float x, float w){ return exp(-x*x/(w*w)); }
float grain(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float n=0.; for(int k=0;k<8;k++){ vec3 o=vec3(float(k&1),float((k>>1)&1),float((k>>2)&1)), w=mix(1.-f,f,o); n+=w.x*w.y*w.z*fract(sin(dot(i+o,vec3(127.1,311.7,74.7)))*43758.5453); } return n; }
/** Plain training clothes for the everyday finish, drawn along the lines surface.ts shapes them: a T-shirt, joggers, socks, trainers and cropped hair.
 * Returns the colour and how much of it covers the skin. hem is the soft shade where one thing lies over another. */
vec4 dress(out float hem, out float matte){ vec3 r=vRest; float x=abs(r.x); hem=1.; matte=1.;
  if(vHead>.5){ float line=1.500+.092*ss(-.045,0.,r.z)-.022*ss(.03,.044,r.z)+.074*ss(.05,.1,r.z)-.006*ss(.02,.05,x)*ss(.1,.12,r.z), over=r.y-line;
    float strand=grain(vec3(r.x*260.,r.y*60.,r.z*110.)), ear=ss(.0755,.0785,x)*(1.-ss(1.598,1.604,r.y))*ss(-.032,-.024,r.z)*(1.-ss(.040,.046,r.z));
    float a=ss(-.002,.007,over+(strand-.5)*.009)*(1.-ear); matte=.35; return vec4(uHair*(.78+.44*strand)*(1.+.16*grain(r*46.)),a); }
  if(vArm<.5&&r.y<SHOE){ // Rubber sole, a line where it meets the upper, the upper, and laces over the instep.
    float u=(x-.176)*sin(.2)+(r.z+.108)*cos(.2), v=(x-.176)*cos(.2)-(r.z+.108)*sin(.2)-.013*bump((u-.165),.055); vec3 c=uShoe;
    float sole=1.-edge(.021,r.y), lace=ss(.112,.116,u)*(1.-ss(.168,.172,u))*(1.-ss(.017,.020,abs(v)))*edge(.045,r.y), tie=ss(.35,.5,abs(fract((u-.112)/.0125)-.5));
    c=mix(c,uShoe*.62,ss(.185,.189,u-.010*(1.-v*v/.002))*(1.-sole)*.35); c=mix(c,uShoe*.6,lace*.55); c=mix(c,uSole,lace*tie); c=mix(c,uSole,sole); hem=mix(1.,.72,bump((r.y-.0225),.0022))*mix(1.,.8,1.-ss(.0,.009,r.y))*mix(1.,.7,bump((r.y-SHOE),.004)); matte=.6; return vec4(c,1.); }
  float up=r.y-(1.185-.32*(x-.2));
  if(vArm>.5){ if(up<.02&&up>-.02) hem=mix(1.,.6,exp(-max(0.,-up-.0005)/.006)*step(up,0.))*mix(1.,.86,bump((up-.011),.0012)); return vec4(uTop,edge(0.,up)); }
  float neck=1.424+.042*ss(.02,.095,x)-.03*ss(0.,.07,r.z)-r.y;
  if(r.y>SHIRT){ hem=neck>0.?mix(1.,.84,bump((neck-.016),.0016)):mix(1.,.62,exp(neck/.006)); hem*=mix(1.,.86,bump((r.y-SHIRT-.018),.0014)); return vec4(uTop,edge(0.,neck)); }
  float leg=edge(CUFF-.018,r.y); hem=mix(1.,.58,exp(-(SHIRT-r.y)/.010))*mix(1.,.8,bump((r.y-CUFF-.022),.002))*mix(1.,.6,step(r.y,CUFF-.018)*exp(-max(0.,CUFF-.018-r.y)/.004)); return vec4(mix(uSole*.96,uLegs,leg),1.); }
/** 1 inside an eyeball, whose centre and size are measured from the figure. */
float eye(){ return vHead<.5||vRest.z<.12?0.:step(length(vec3(abs(vRest.x),vRest.yz)-vec3(EYE)),EYE_R); }
float iris(){ vec2 p=vec2(abs(vRest.x),vRest.y)-vec2(EYE).xy; float r=length(p+vec2(.0004,.0022)), w=fwidth(r)+.0004; return 1.-smoothstep(.0067-w,.0067+w,r); }
/** The upper lid rests over the top of the iris, which is what makes a gaze calm. Returns skin above it and a soft lash line. */
vec2 lid(){ vec2 p=vec2(abs(vRest.x),vRest.y)-vec2(EYE).xy; float d=p.y-.0022+14.*p.x*p.x, w=fwidth(d)+.0003; return vec2(smoothstep(-w,w,d),1.-smoothstep(.0004,.0011+w,abs(d))); }
/** Soft brows. Without them the face has a statue's blank stare. */
float features(){ if(vHead<.5||vRest.z<.12) return 0.; vec2 p=vec2(abs(vRest.x),vRest.y)-vec2(EYE).xy; float w=.0016, brow=max(abs(p.y-.0185+9.*p.x*p.x-.10*p.x)-.0020,abs(p.x-.001)-.0165); return (1.-smoothstep(-w,w,brow))*.42; }
/** The colour of one muscle now. The scale turns where looks.ts says, so the strips on the page can use the very same colours. */
vec3 tone(vec3 r[3]){ return mix(mix(r[0],r[1],clamp((vLevel-QUIET)/(MIDDLE-QUIET),0.,1.)),r[2],clamp((vLevel-MIDDLE)/(HARDEST-MIDDLE),0.,1.)); }
/** A colour that is not solid lets the body show through it, never the shorts, so it stays light everywhere. */
vec3 sheer(vec3 r[3]){ return mix(uVeil,tone(r),mix(uSolid,1.,pow(clamp((vLevel-QUIET)/(PUSH-QUIET),0.,1.),1.6))); }
/** Working muscles in one colour, helping muscles in the other. Where both meet, the working one wins. */
vec3 paint(vec3 base, float k, float soft){ float w=fwidth(vTint.x)+fwidth(vTint.y)+soft; base=mix(base,sheer(uHelp),smoothstep(.5-w,.5+w,vTint.y)*k); return mix(base,sheer(uMain),smoothstep(.5-w,.5+w,vTint.x)*k); }
float shade(){ vec3 q=vShadow.xyz*.5+.5; float s=0.; q.z-=.0012; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(uSM,vec3(q.xy+vec2(x,y)*.0011,q.z)); return s/9.; }
float hash(float x){ return fract(sin(x*127.1)*43758.5453); }
/** Uneven bundles, like real fibres. A bundle too thin for the screen fades out instead of flickering. */
float bundles(float x, float per){ float u=x/per, i=floor(u), f=fract(u), w=fwidth(u); float a=mix(hash(i),hash(i+1.),smoothstep(.0,1.,f)); return (a-.5)*(1.-smoothstep(.3,.8,w)); }
void main(){
  vec3 V=normalize(uEye-vPos), N=normalize(vNor), H=normalize(uL+V); float sh=mix(1.,shade(),smoothstep(.0,.3,dot(N,uL))), cloth=shorts(); float hem=1., matte=1.; vec4 worn=uDress>.5?dress(hem,matte):vec4(0.); if(uDress>.5) cloth=0.;
  float work=uDress>.5?0.:clamp(vTint.x+.75*vTint.y,0.,1.), flex=uFlex>0.?smoothstep(PUSH,PUSHED,vLevel)*work:0.;
  vec3 base=uDress>.5?uBody:paint(uBody,.95,.04); base=mix(base,paint(uShorts,mix(.95,.8,uSolid),.2),cloth); base=mix(base,uShorts*.8,features()); if(eye()>.5){ vec2 l=lid(); base=mix(mix(mix(uBody,vec3(1.),.10),uShorts*.8,iris()*.8),uBody,l.x); base=mix(base,uShorts*.8,l.y*.55); }
  if(uDress>.5){ base=mix(base,worn.rgb,worn.a)*hem; cloth=worn.a*matte; }
  float d=clamp((dot(N,uL)+.40)/1.40,0.,1.)*mix(.62,1.,sh), f=1.-max(dot(N,V),0.), ao=mix(1.,smoothstep(.05,.9,vAo),uContrast);
  vec3 light=d*vec3(.74,.72,.69)*mix(.7,1.,ao)+(.41+.13*N.y)*ao*vec3(.97,.98,1.);
  // Darker means working harder, so a shadow must not pass for effort: muscles that show timing are lit more evenly than the rest.
  vec3 c=base*mix(light,vec3(.98),uEven*work*(1.-cloth*.5));
  // The line between two muscles: a soft shadow on both sides of the groove.
  float line=1.-smoothstep(.02,.13+fwidth(vEdge),vEdge); c*=1.-mix(uSeam,min(1.,uSeam*3.2),work)*line*(1.-cloth*.9)*(1.-smoothstep(.3,.6,vHead))*.62;
  // A working muscle is a smooth, full shape: a little lighter over its belly, darker where it dives under the next. Its fibres are only hinted at.
  c*=1.+(1.-cloth*.7)*(work*(.16*smoothstep(.0,.75,vEdge)-.08)+flex*(.85*smoothstep(.0,.75,vEdge)-.38));
  c*=1.+work*(1.-cloth)*smoothstep(.04,.3,vEdge)*FIBRE*bundles(vFibre,.012);
  c*=1.-.34*uContrast*f*f; c+=uShine*pow(max(dot(N,H),0.),20.)*sh*(1.-cloth*.7)+flex*(1.-cloth*.5)*(.42*pow(max(dot(N,H),0.),30.)*sh+.14*pow(max(dot(N,H),0.),5.));
  // A logged set answers at once: the muscles that did it light up. Under clothes it is the cloth that brightens, never a colour that could pass for skin.
  { float m=smoothstep(.2,.8,max(vTint.x,.7*vTint.y))*uBeat; vec3 hot=vTint.x>=vTint.y?uMain[1]:uHelp[1]; c=uDress>.5?c*(1.+.8*m)+vec3(.09)*m:mix(c,hot*(.95+.5*d)+.05,m*.85); }
  col=vec4(c,1.);
}`.replace('FIBRE', FIBRE.toFixed(3)).replaceAll('PUSHED', PUSHING.toFixed(3)).replaceAll('PUSH', PUSH.toFixed(3)).replaceAll('QUIET', QUIET.toFixed(3)).replaceAll('MIDDLE', MIDDLE.toFixed(3)).replaceAll('HARDEST', HARDEST.toFixed(3)).replaceAll('SHIRT', SHIRT.toFixed(4)).replaceAll('CUFF', CUFF.toFixed(4)).replaceAll('SHOE', SHOE.toFixed(4)).replace('HEM', HEM.toFixed(4)).replace('WAIST', WAIST.toFixed(4)).replaceAll('vec3(EYE)', `vec3(${EYE.map((x) => x.toFixed(4))})`).replaceAll('vec2(EYE).xy', `vec2(${EYE.slice(0, 2).map((x) => x.toFixed(4))})`).replace('EYE_R', EYE_R.toFixed(4));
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
void main(){ vec4 at=texture(uFrom,vP); vec2 h=texture(uTex,vP).rg; float s=h.r+h.g, a=smoothstep(0.,.08,min(min(vP.x,1.-vP.x),min(vP.y,1.-vP.y)))*(1.-exp(-s*3.2))*mix(uHalo.x,uHalo.y,at.b)*mix(.15,1.,at.a)*(1.-smoothstep(.0,.6,at.r+at.g)); col=vec4((uMain*h.r+uHelp*h.g)/max(s,1e-4),a); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye; uniform float uFlat, uAlpha, uShadow; uniform sampler2DShadow uSM; out vec4 col;
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=vShadow.xyz*.5+.5; float s=uShadow>0.?mix(1.,texture(uSM,vec3(q.xy,q.z-.002)),uShadow):1.; float d=clamp(dot(n,uL)*.6+.4,0.,1.)*mix(.6,1.,s); vec3 c=uColor*mix(.45+.85*d,1.,uFlat)+(1.-uFlat)*.35*pow(max(dot(n,normalize(uL+V)),0.),40.)*s; float rim=pow(1.-abs(dot(n,V)),3.); col=vec4(c,mix(min(1.,uAlpha+rim*.35),1.,step(.99,uAlpha))); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec2 vP; in vec4 vShadow; uniform sampler2DShadow uSM; uniform vec3 uInk, uPool; uniform float uShade; uniform vec4 uFeet[2], uBox; uniform vec2 uFoot, uSole[2], uBar; out vec4 col;
void main(){ float r=length(vP); float a=0.;
 // Plates hang high above the floor, so what they throw is wide and faint. The body stands on it, so what it throws is firm.
 // The samples stand askew, so a straight edge fades evenly and not in steps.
 mat2 turn=mat2(.89,.456,-.456,.89); float far=uBar.y*smoothstep(.5,.6,abs(vP.x+uBar.x)), fade=1.-smoothstep(1.1,2.6,r);
 { vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) s+=texture(uSM,vec3(q.xy+turn*vec2(x,y)*.0026,q.z-.0008)); a=(1.-s/25.)*uShade*fade*(1.-far);
  if(far>0.){ s=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++) s+=texture(uSM,vec3(q.xy+turn*vec2(x,y)*.0155,q.z-.0008)); a+=(1.-s/25.)*uShade*fade*far*.5; } }
 // Dark right along each sole and gone a hand's width out. A heel or a toe that leaves the floor takes its part away.
 for(int i=0;i<2;i++){ vec2 u=uFeet[i].zw-uFeet[i].xy, d=vP-uFeet[i].xy; float t=clamp(dot(d,u)/max(dot(u,u),1e-5),0.,1.), g=length(d-u*t), on=mix(uSole[i].x,uSole[i].y,t); a+=on*min(1.,uShade*(1.5*(1.-smoothstep(.03,.085,g))+.7*exp(-g*g*90.)))*(1.-a); }
 // The shadow thins out with distance from the body and is gone before the side of the picture, so no box shows.
 { vec2 q=(gl_FragCoord.xy-uBox.xy)/uBox.zw-uFoot; float side=q.x>0.?1.-uFoot.x:uFoot.x; q.x/=side*.98; q.y=max(0.,q.y)*uBox.w/uBox.z/(side*.62); a*=pow(1.-smoothstep(.12,1.,length(q)),1.15)*smoothstep(0.,.03,(gl_FragCoord.y-uBox.y)/uBox.w); }
 // The pool of light is added, and the shadow takes it away again, so a shadow is always darker than its floor.
 float pool=1.-smoothstep(.2,2.4,r); col=vec4(uInk*a+uPool*pool*(1.-a),a); }`;
const VS_BG = `#version 300 es
precision highp float; out float vY; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vY=p.y; gl_Position=vec4(p*2.-1.,.99999,1.); }`;
const FS_BG = `#version 300 es
precision highp float; in float vY; uniform vec3 uTop, uBot; uniform float uCover; out vec4 col; float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } void main(){ col=vec4(mix(uBot,uTop,smoothstep(0.,1.,vY))+(n(gl_FragCoord.xy)-.5)/255.,uCover); }`;

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

/** Surfaces and muscle maps take a moment to work out and never change, so every figure of a visit shares them. */
const surfaces = new WeakMap<Figure, Map<string, Surface>>(), maps = new WeakMap<Figure, Map<string, { tint: Float32Array; muscle: Float32Array }>>();
const kept = <V,>(all: WeakMap<Figure, Map<string, V>>, f: Figure, id: string, make: () => V): V => { let own = all.get(f); if (!own) all.set(f, own = new Map()); let v = own.get(id); if (!v) own.set(id, v = make()); return v; };
const surfaceOf = (f: Figure, bones: readonly string[], shape: Shape) => kept(surfaces, f, JSON.stringify(shape), () => buildSurface(f, bones, shape));

export class FormRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private readonly figure: Figure;
  private readonly body: Body;
  private programs = new Map<string, Prog>();
  private forms = new Map<string, WebGLVertexArrayObject>(); private tintBuf!: WebGLBuffer; private muscleBuf!: WebGLBuffer; private fibreBuf!: WebGLBuffer; private boneBuf!: WebGLBuffer; private weightBuf!: WebGLBuffer; private indexBuf!: WebGLBuffer;
  private cyl!: Mesh; private box!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private palette: Float32Array;
  /** Per vertex: share of a working muscle, share of a helping one. */
  private tint: Float32Array;
  /** Per vertex: the working muscle it takes its strength from. Skin just outside a working muscle follows that muscle, so its edge does not fade. */
  private muscle: Float32Array;
  /** Per muscle: how hard it works, 0 to 1, or below 0 to leave it unmarked. Set before `render`. */
  readonly level = new Float32Array(MUSCLE_SLOTS).fill(1);
  show: Show = PLAIN;
  private cloud = new Float32Array(0);
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 };
  private lost = false;
  look: Look; shape: Shape; scale = 1;
  /** Paints the look's own stage behind the figure. Without it the canvas is clear but for the figure and its shadow. */ stage = false;
  /** 0 to 1: a short light over the working muscles, as an answer to a logged set. */ beat = 0;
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
    canvas.addEventListener('webglcontextrestored', () => { this.shown = null; this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }
  /** Gives the drawing context back to the browser, which only has a handful. */
  dispose(): void { this.lost = true; this.onLost = this.onRestored = undefined; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.forms.clear(); this.lamp = null;
    const { figure } = this, buffer = (data: BufferSource, use: number = gl.STATIC_DRAW) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
    this.boneBuf = buffer(figure.bones as BufferSource); this.weightBuf = buffer(figure.weights as BufferSource); this.tintBuf = buffer(this.tint as BufferSource, gl.DYNAMIC_DRAW); this.muscleBuf = buffer(this.muscle as BufferSource, gl.DYNAMIC_DRAW);
    this.fibreBuf = buffer(figure.fibre as BufferSource);
    this.indexBuf = gl.createBuffer()!; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices as BufferSource, gl.STATIC_DRAW);
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.quad = this.mesh(plane());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }
  /** Makes a build ahead of time. */
  prepare(shape: Shape): void { if (!this.lost) this.form(shape); }
  /** All builds share the skeleton, weights and triangles. */
  private form(shape: Shape): WebGLVertexArrayObject {
    const id = JSON.stringify(shape), hit = this.forms.get(id); if (hit) return hit;
    const gl = this.gl, f = surfaceOf(this.figure, this.body.names, shape), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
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
    const { figure } = this; this.shown = track;
    const map = kept(maps, figure, track.id, () => {
      const e: Exercise = track.exercise, T = this.tint = new Float32Array(figure.count * 2), M = this.muscle = new Float32Array(figure.count);
      const has = (list: readonly string[], l: Figure['labels'][number]) => list.includes(l.group) || (!!l.over && list.includes(l.over));
      const role = figure.labels.map((l) => has(e.muscles.primary, l) ? 1 : has(e.muscles.secondary, l) ? 2 : 0);
      for (let v = 0; v < figure.count; v += 1) for (let r = 0; r < 2; r += 1) T[v * 2 + r] = ((role[figure.label[v]] === r + 1 ? 1 : 0) + (role[figure.other[v]] === r + 1 ? 1 : 0)) / 2;
      this.follows(role); this.soften(T); return { tint: T, muscle: M };
    });
    this.tint = map.tint; this.muscle = map.muscle;
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.muscleBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, map.muscle as BufferSource); gl.bindBuffer(gl.ARRAY_BUFFER, this.tintBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, map.tint as BufferSource);
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.2; b.z0 -= 0.14; b.z1 += 0.16; b.r += 0.14;
    if (track.hasBar) { let top = 0; for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; top = Math.max(top, track.data[o + 1]); b.z0 = Math.min(b.z0, track.data[o + 2] - 0.24); b.z1 = Math.max(b.z1, track.data[o + 2] + 0.24); } b.y1 = Math.max(b.y1, top + 0.24); b.r = Math.max(b.r, 0.46); }
    this.bounds = b;
    // Everything that must stay in the picture through the whole rep, as balls: joints with their flesh, and the equipment.
    const cloud: number[] = [], { names } = this.body, skull = names.indexOf('head'), ball = (o: number, r: number) => cloud.push(track.data[o], track.data[o + 1], track.data[o + 2], r);
    const flesh = names.map((n) => n === 'head' ? 0.13 : /^(foot|toe)/.test(n) ? 0.06 : /^(hand|th|[imrl]\d)/.test(n) ? 0.035 : /^(hum|ulna|rad|elb|tib|knee|pat)/.test(n) ? 0.065 : 0.12);
    for (let s = 0; s < track.samples; s += Math.max(1, Math.round(track.samples / 20))) {
      const at = s * track.row, x = at + track.bones * STRIDE;
      for (let n = 0; n < track.bones; n += 1) ball(at + n * STRIDE + 4, flesh[n]);
      // The skull goes on past its joint, in line with the neck, whichever way the body lies.
      { const o = at + skull * STRIDE + 4, d = norm3([0, 1, 2].map((k) => track.data[o + k] - track.data[o - STRIDE + k])); cloud.push(track.data[o] + d[0] * 0.08, track.data[o + 1] + d[1] * 0.08, track.data[o + 2] + d[2] * 0.08, 0.125); }
      if (track.hasBar) for (const k of [-1, 1]) { cloud.push(k * 1.05, track.data[x + 1], track.data[x + 2], 0.02, k * 0.74, track.data[x + 1], track.data[x + 2], PLATE); }
      if (track.hasFixedBar) for (const k of [-1, 1]) cloud.push(k * 0.75, track.data[x + 16], track.data[x + 17], 0.02);
      for (let i = 0; i < track.bells; i += 1) ball(x + 3 + i * 3, 0.13);
    }
    if (track.bench) for (const z of [track.bench.from - 0.09, track.bench.to + 0.09]) for (const y of [0, track.bench.height]) cloud.push(0, y, z, 0.03);
    this.cloud = Float32Array.from(cloud);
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

  /** The nearest camera that keeps the whole rep in this view, and the point it looks at. Each ball touches one side of the picture at most, so this is exact. */
  private aim(v: View): { dist: number; at: number[]; dir: number[] } {
    const b = this.bounds, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), t = Math.tan(FOV / 2) * 0.915, hx = t * v.w / v.h, hy = t;
    const m = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], E = [cy * cp, sp, cz * cp], R = [cz, 0, -cy], U = [-cy * sp, cp, -cz * sp], c = this.cloud; let [r, l, u, d] = [-9, -9, -9, -9];
    for (let i = 0; i < c.length; i += 4) { const [x, y, z, k] = [c[i] - m[0], c[i + 1] - m[1], c[i + 2] - m[2], c[i + 3]], a = R[0] * x + R[2] * z, h = U[0] * x + U[1] * y + U[2] * z, e = E[0] * x + E[1] * y + E[2] * z; r = Math.max(r, a + k + hx * e); l = Math.max(l, k - a + hx * e); u = Math.max(u, h + k + hy * e); d = Math.max(d, k - h + hy * e); }
    // Room left over goes above the head, so the feet stay near the foot of the picture.
    const dist = Math.max((r + l) / 2 / hx, (u + d) / 2 / hy), ox = (r - l) / 2, oy = (u - d) / 2 + (hy * dist - (u + d) / 2) * 0.3;
    return { dist, at: m.map((x, k) => x + R[k] * ox + U[k] * oy), dir: E };
  }
  fit(v: View): number { return this.aim(v).dist; }
  camera(v: View): { vp: M4; eye: number[] } {
    const { dist: near, at, dir } = this.aim(v), dist = (v.distance ?? near) / v.zoom, c = v.focus ?? at, eye = c.map((x, k) => x + dir[k] * dist);
    const lens = perspective(FOV, v.w / v.h, Math.max(0.1, dist - 5), dist + 9); lens[9] -= 2 * (v.rise ?? 0);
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
  /** The nearest point of the body under a canvas position, or -1. A larger step looks at fewer points. */
  pick(x: number, y: number, view: View, step = 1): number {
    const { vp } = this.camera(view), p = [0, 0, 0], reach = 9 * Math.sqrt(step); let best = -1, near = Infinity;
    for (let v = 0; v < this.figure.count; v += step) {
      this.posed(v, p); const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      const dx = view.x + ((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * 0.5 + 0.5) * view.w - x, dy = view.y + (0.5 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * 0.5) * view.h - y, d = Math.hypot(dx, dy);
      if (d < reach && w + d * 0.006 < near) { near = w + d * 0.006; best = v; }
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
      const show = v.show ?? this.show, look = v.look ?? this.look, body = this.form(v.shape ?? this.shape), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm3([-0.46 * cy + 0.52 * sy, 1.12, 0.46 * sy + 0.52 * cy]);
      const svp = this.shadow(track, frame.row, body, L);
      const [from, to] = v.part ?? [0, 1], low = Math.round((1 - to) * h), cut = [x, y + low, w, Math.round((1 - from) * h) - low] as const;
      gl.viewport(x, y, w, h); gl.scissor(...cut); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      const { vp, eye } = this.camera(v);
      if (this.stage) { const bg = this.program('bg', VS_BG, FS_BG); gl.useProgram(bg.p); gl.uniform3fv(bg.u('uTop'), rgb(look.bg[0])); gl.uniform3fv(bg.u('uBot'), rgb(look.bg[1])); gl.uniform1f(bg.u('uCover'), 1); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); }
      if (v.pitch > -0.02) this.floor(track, frame.row, vp, svp, L, look, [x, y, w, h]);
      const surf = this.program('body', VS, FS_BODY); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L); gl.uniform1i(surf.u('uSM'), 1);
      gl.uniform1f(surf.u('uDress'), look.dress ? 1 : 0);
      for (const [n, c] of [['uBody', look.body], ['uShorts', look.shorts], ['uVeil', look.veil], ['uTop', look.dress?.shirt ?? look.body], ['uLegs', look.dress?.legs ?? look.body], ['uShoe', look.dress?.shoe ?? look.body], ['uHair', look.dress?.hair ?? look.body], ['uSole', look.dress?.sole ?? look.body]]) gl.uniform3fv(surf.u(n), rgb(c));
      const { main, help } = scaleOf(look, show); gl.uniform3fv(surf.u('uMain'), main.flatMap(rgb)); gl.uniform3fv(surf.u('uHelp'), help.flatMap(rgb));
      for (const [n, x] of [['uSeam', look.seam], ['uContrast', look.contrast], ['uShine', look.shine], ['uEven', show.flat ? 0 : EVEN], ['uSolid', show.solid], ['uBeat', this.beat]] as const) gl.uniform1f(surf.u(n), x);
      this.draw(surf, body, vp, svp);
      this.props(track, frame.row, vp, svp, L, eye, look);
      if (show.glow || this.beat > 0.02) this.halo(track, frame.row, body, vp, eye, L, look, [x, y, w, h], cut, show.glow ? 1 : this.beat);
      this.drawn[vi] = frame.version;
    });
    this.drawn.length = views.length;
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }
  private lamp: { w: number; h: number; tex: WebGLTexture[]; fbo: WebGLFramebuffer[]; depth: WebGLRenderbuffer } | null = null;
  /** The light round every pushing muscle. Worked out at a third of the size, which is enough for something this soft. */
  private halo(track: Track, row: Float32Array, body: WebGLVertexArrayObject, vp: M4, eye: number[], L: number[], look: Look, box: readonly [number, number, number, number], cut: readonly [number, number, number, number], strength: number): void {
    const [x, y, W, H] = box, gl = this.gl, w = Math.max(2, Math.round(W / 3)), h = Math.max(2, Math.round(H / 3));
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
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(x, y, W, H); gl.scissor(...cut);
    const over = this.program('halo', VS_FULL, FS_HALO); gl.useProgram(over.p); gl.uniform1i(over.u('uTex'), 0); gl.uniform1i(over.u('uFrom'), 2); gl.uniform3fv(over.u('uMain'), rgb(look.lit.halo[0])); gl.uniform3fv(over.u('uHelp'), rgb(look.lit.halo[1])); gl.uniform2f(over.u('uHalo'), (look.dark ? 0.85 : 0.75) * strength, 0.42 * strength);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[2]);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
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
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell); gl.uniform1fv(p.u('uLevel'), this.level); gl.uniform1f(p.u('uFlex'), this.show.flex ? FLEX : 0);
    gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, this.figure.indices.length, gl.UNSIGNED_INT, 0);
  }
  private floor(track: Track, row: Float32Array, vp: M4, svp: M4, L: number[], look: Look, box: readonly number[]): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), c = (this.bounds.z0 + this.bounds.z1) / 2; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), rgb(look.shadow)); gl.uniform3fv(p.u('uPool'), this.stage ? rgb(look.pool) : [0, 0, 0]); gl.uniform4fv(p.u('uBox'), box); { const w = vp[11] * c + vp[15]; gl.uniform2f(p.u('uFoot'), (vp[8] * c + vp[12]) / w * 0.5 + 0.5, (vp[9] * c + vp[13]) / w * 0.5 + 0.5); } gl.uniform1f(p.u('uShade'), look.shade);
    const feet: number[] = [], sole: number[] = [], joint = (n: string) => { const o = this.body.names.indexOf(n) * STRIDE + 4; return [row[o], row[o + 1], row[o + 2] - c]; };
    for (const s of ['L', 'R']) { const a = joint(`foot${s}`), b = joint(`toe${s}`), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, u = [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; feet.push(a[0] - u[0] * 0.03, a[2] - u[1] * 0.03, b[0] + u[0] * 0.035, b[2] + u[1] * 0.035); sole.push(1 - smooth(ANKLE, ANKLE + 0.09, a[1]), 1 - smooth(BALL, BALL + 0.09, b[1])); }
    const y = track.hasBar ? row[track.bones * STRIDE + 1] : 0; gl.uniform2fv(p.u('uSole'), sole); gl.uniform2f(p.u('uBar'), L[0] / L[1] * y, track.hasBar ? smooth(0.23, 0.36, y) : 0);
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  private props(track: Track, row: Float32Array, vp: M4, svp: M4, L: number[], eye: number[], look: Look | null): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, depth = !look, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP), x = track.bones * STRIDE; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), depth ? 0 : 1); gl.uniform1f(p.u('uFlat'), look ? look.prop.flat : 0);
    const base = rgb(look ? look.prop.steel : '#000000'), put = (m: Mesh, mat: M4, k = 1, alpha = 1) => { gl.uniform3f(p.u('uColor'), base[0] * k, base[1] * k, base[2] * k); gl.uniform1f(p.u('uAlpha'), alpha); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    const X = [1, 0, 0], late: (() => void)[] = [];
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
        put(this.cyl, placeAlong(on(0.86), N, [0.2, 0.025, 0.025]), 1.5); put(this.cyl, placeAlong(on(0.665), N, [0.012, 0.04, 0.04]), 1.5);
        late.push(() => { put(this.cyl, placeAlong(on(0.70), N, [0.024, PLATE, PLATE]), 1, a); put(this.cyl, placeAlong(on(0.75), N, [0.02, 0.17, 0.17]), 0.8, a); });
      }
    }
    if (track.hasFixedBar) put(this.cyl, placeAlong([0, row[x + 16], row[x + 17]], X, [0.75, 0.014, 0.014]), 1.3);
    for (let i = 0; i < track.bells; i += 1) { const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]]; put(this.cyl, placeAlong(at, d, [0.075, 0.014, 0.014]), 1.5); for (const s of [-1, 1]) put(this.cyl, placeAlong([at[0] + d[0] * s * 0.1, at[1] + d[1] * s * 0.1, at[2] + d[2] * s * 0.1], d, [0.034, 0.055, 0.055])); }
    if (track.bench) { const { height: h, from, to } = track.bench, c = (from + to) / 2, l = (to - from) / 2; put(this.box, placeAlong([0, h - 0.035, c], X, [0.14, 0.035, l + 0.09])); for (const z of [from + 0.12, to - 0.05]) put(this.box, placeAlong([0, (h - 0.07) / 2, z], X, [0.03, (h - 0.07) / 2, 0.03]), 1.3); }
    if (late.length) { if (!depth) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } for (const f of late) f(); gl.disable(gl.BLEND); }
  }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
