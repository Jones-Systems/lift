// The shaders. Light is worked out in linear light and shown in sRGB, so skin and cloth fall off evenly into shade.
import { SWELL } from './skin';
import { SOCK_TOP } from './wardrobe';

export const SHADOW = 2048;
const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;

/**
 * How much lamplight reaches a point of the shadow map. The depths are compared here rather than by the graphics chip, because
 * Safari on some iPhone chips answers "in shadow" for everything when the chip is asked.
 */
const LIT = `
float open1(vec2 u, float z){ return step(z,texture(uSM,u).r); }
float lit(vec3 q){ vec2 p=q.xy*SIDE-.5, f=fract(p), a=(floor(p)+.5)/SIDE; float e=1./SIDE; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }
float soft(vec3 q){ float s=lit(q)*1.5; for(int k=0;k<5;k++){ float a=float(k)*2.399+.6; s+=lit(q+vec3(vec2(cos(a),sin(a))*sqrt((float(k)+.7)/5.)*.0036,0.)); } return s/6.5; }`.replaceAll('SIDE', SHADOW.toFixed(1));
const TONE = `
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 show(vec3 c){ c=c*(1.+c*.12)/(1.+c*.3); return pow(clamp(c,0.,1.),vec3(1./2.2)); }`;

export const VS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform vec4 uMid[2]; uniform float uBreath;
out vec3 vPos, vNor, vRest; out float vAo, vArm, vHead; flat out float vKind; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w; vec3 at=aPos;
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // The same averaging would pull a sleeve tight at the shoulder and leave it a funnel round a lifted arm. A shirt averages whole
  // movements instead, turn and shift together, which keeps its width. On the ribs that alone would puff the cloth out, so there
  // the two are mixed. uMid is the half way turn of each shoulder, so every
  // point of a sleeve goes round the same way.
  if(aExtra.w>.5&&aExtra.w<1.5){
    vec4 q=vec4(0.), d=vec4(0.), mid=uMid[aPos.x>0.?0:1];
    for(int k=0;k<4;k++){ if(aJw[k]<=0.) continue; mat3x4 b=bone(aJi[k]); vec4 r=turn(aJi[k]); r*=dot(r,mid)<0.?-1.:1.; vec3 t=vec3(b[0].w,b[1].w,b[2].w); q+=r*aJw[k]; d+=.5*vec4(r.w*t+cross(t,r.xyz),-dot(t,r.xyz))*aJw[k]; }
    float l=length(q), k=mix(.35,.85,smoothstep(.13,.215,abs(aPos.x))); q/=l; d/=l; vPos=mix(vPos,rot(q,at)+2.*(q.w*d.xyz-d.w*q.xyz+cross(q.xyz,d.xyz)),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); }
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // A breath lifts the ribs a little, most at the front of the chest.
  if(uBreath>0.&&aExtra.y<.5){ vec3 c=(at-vec3(0.,1.25,.07))/vec3(.19,.17,.15); vPos+=(vNor+vec3(0.,.5,0.))*uBreath*exp(-dot(c,c)); }
  // Averaging matrices flattens a twisted limb like a sweet wrapper. The forearm turns its palm by up to 160 degrees,
  // so there the rotations are averaged instead. Its core stays on the straight line from elbow to wrist (uFore): the two
  // forearm bones turn about different centres, and averaging where they put it would bow the arm outward.
  if(aExtra.y>.5){
    vec3 side=vec3(aPos.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aPos.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Skin that lies against skin at rest is open to the light once the bones that hold it turn apart, as in a lifted arm's pit.
  // Averaging turns that disagree shrinks the matrix, so its size tells how far apart they are.
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=aPos; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)); vArm=aExtra.y; vHead=aExtra.z; vKind=aExtra.w; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));

// vRest is the body standing still, so the face stays put as it moves.
export const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vArm, vHead; flat in float vKind; in vec4 vShadow;
uniform vec3 uEye, uL, uSkin, uFlush, uHair, uBrow, uIris, uShirt, uTrousers, uSock, uShoe, uSole, uSky, uGround, uLamp, uRim; uniform float uPlain; uniform sampler2D uSM; out vec4 col;
${LIT}${TONE}
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
/** Fine detail fades out before it gets smaller than a pixel, so nothing shimmers as the figure moves. */
float fine(vec2 p){ vec2 w=fwidth(p); return mix(noise(p),.5,smoothstep(.35,1.1,max(w.x,w.y))); }
void face(vec3 p, inout vec3 base, inout float ao, inout float gloss){
  float ax=abs(p.x); vec3 flush=lin(uFlush);
  // The eyeball. The sculpt's eyes are wide open, so relaxed lids are painted over its edges: the upper one rests on the iris.
  vec3 e=p-vec3(sign(p.x)*EYE_AT.x,EYE_AT.yz); float ball=length(e), out1=e.x*sign(p.x), top=.0043-14.*(out1+.001)*(out1+.001), low=-.0052+16.*(out1-.001)*(out1-.001); vec3 lash=lin(uBrow)*.22;
  if(ball<EYE_R+.0007&&e.z>0.){
    float r=length(e.xy-vec2(0.,-.0003)), openT=1.-edge(top,e.y), openL=edge(low,e.y); vec3 lid=base*.86, white=vec3(.5,.44,.395), ir=lin(uIris)*(.7+.6*smoothstep(.0015,.005,r));
    vec3 eye=mix(white,ir,1.-edge(.0057,r)); eye*=mix(1.,.45,smoothstep(.0046,.0057,r)*(1.-edge(.0057,r))); eye=mix(eye,vec3(.01),1.-edge(.0023,r)); eye*=mix(.42,1.,smoothstep(0.,.0036,top-e.y));
    eye+=vec3(.5)*(1.-smoothstep(.0004,.0011,length(e.xy-vec2(-.0021,.0019))));
    base=mix(lid,eye,openT*openL); base=mix(base,lash,(1.-smoothstep(.0002,.0015,abs(e.y-top-.0004)))*.85); base=mix(base,mix(uFlush*uFlush,lid,.5),(1.-smoothstep(.0002,.0012,abs(e.y-low+.0004)))*.35); ao=max(ao,.72); gloss=mix(1.,1.6,openT*openL); }
  else if(e.z>0.){ float rim=1.-smoothstep(.0006,.003,ball-EYE_R); base*=1.-rim*.18; }
  // Brows: a soft band of short hairs, thinner at the outer end.
  { vec2 q=vec2(ax-.0335,p.y-(1.5995-6.5*(ax-.027)*(ax-.027))); float half1=mix(.0042,.0022,smoothstep(-.014,.02,q.x)), w=.0022; float b=(1.-smoothstep(half1-w,half1+w,abs(q.y)))*smoothstep(-.0235,-.0155,q.x)*(1.-smoothstep(.0145,.0245,q.x)); b*=.55+.6*fine(vec2(p.x*900.+p.y*500.,p.y*260.)); if(p.z>.09) base=mix(base,lin(uBrow),clamp(b,0.,1.)*.78); }
  // Lips, a little fuller below, and the quiet line between them.
  { float line=1.5066+.0024*smoothstep(.006,.026,ax), up=p.y-line, tall=up>0.?.0078*(1.-pow(ax/.0275,2.)*.75)+.0012*exp(-pow((ax-.006)/.004,2.)):.0094*(1.-pow(ax/.0265,2.)*.85); float lip=(1.-smoothstep(.55,1.15,abs(up)/max(tall,.0005)))*(1.-smoothstep(.0225,.0285,ax))*step(.11,p.z); base=mix(base,flush,lip*.5); float seam=(1.-smoothstep(.0002,.0014,abs(up)))*(1.-smoothstep(.021,.0275,ax))*step(.11,p.z); base*=1.-seam*.5; gloss+=lip*.4; }
  // Colour of a face that has seen some weather: warmth in cheeks and nose, soft lines beside the mouth and under the eyes.
  float cheek=exp(-pow(length((vec2(ax,p.y)-vec2(.046,1.552))/vec2(.024,.02)),2.))+.7*exp(-pow(length((vec2(ax,p.y)-vec2(0.,1.545))/vec2(.012,.012)),2.)); base=mix(base,mix(base,flush,.5),cheek*.42*step(.07,p.z));
  { float t=clamp((1.543-p.y)/.036,0.,1.), at=.0185+.0165*t-.004*t*t; float fold=(1.-smoothstep(.0,.0062,abs(ax-at)))*smoothstep(0.,.25,t)*(1.-smoothstep(.75,1.,t))*step(.09,p.z); base*=1.-fold*.12; }
  { vec2 q=vec2(ax-.0335,p.y-1.5605); float bag=(1.-smoothstep(.0008,.0036,abs(q.y-26.*q.x*q.x+.0008)))*(1.-smoothstep(.009,.0175,abs(q.x)))*step(.09,p.z); base*=1.-bag*.13; }
  { float brow=0.; for(int i=0;i<3;i++){ float y=1.6215+float(i)*.0092; brow+=1.-smoothstep(.0003,.002,abs(p.y-y-.0012*sin(p.x*70.+float(i)*2.))); } base*=1.-brow*(1.-smoothstep(.02,.04,ax))*step(.09,p.z)*.055; }
}
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); bool inside=!gl_FrontFacing&&vKind<2.5||!gl_FrontFacing&&vKind>3.5; if(inside) N=-N;
  vec3 base; float skin=0., gloss=0., ao=smoothstep(-.1,.8,vAo), sheen=1.; int kind=int(vKind+.5);
  if(kind==0){
    base=lin(uSkin); gloss=1.; skin=1.; float sock=(1.-edge(SOCK_AT,p.y))*step(vArm,.5); if(vHead>.5&&p.z>.05) face(p,base,ao,gloss);
    base*=.95+.1*fine(p.xy*vec2(260.,240.)+p.z*150.); base=mix(base,lin(uSock),sock); skin*=1.-sock; gloss*=1.-sock;
  } else if(kind==3){
    // Short grey hair: darker at the roots and towards the nape, strands running out from the crown.
    vec3 q=p-vec3(0.,1.60,.02); vec2 s=vec2(atan(q.x,q.z+.055)*95.,length(q.xz)*150.+q.y*110.); float strand=fine(s*vec2(1.,.3)), more=fine(s*vec2(.52,.2)+7.), clump=noise(s*vec2(.16,.1)+3.), old=noise(p.xz*36.+p.y*26.);
    base=lin(uHair)*(.74+.34*strand+.22*more); base=mix(base,lin(uBrow)*.8,.38*old+.34*smoothstep(1.625,1.54,p.y)+.2*(1.-more)); N=normalize(N+cross(N,vec3(0,1,0))*((strand-.5)*.34+(more-.5)*.3)+vec3(0,1,0)*(clump-.5)*.2);
    // At the hairline the skin shows through the first few millimetres.
    float thin=1.-smoothstep(.001,.0125,vArm+(fine(s*vec2(2.1,.34)+5.)-.5)*.011+(clump-.5)*.005); if(thin>.96) discard; base=mix(base,lin(uSkin)*.96,thin); skin=thin; gloss=mix(.3,1.,thin);
  } else if(kind==1) {
    // Seen from the front, the far side of the collar would peep over the shoulder as a dark speck.
    if(inside&&p.y>1.3&&abs(p.x)<.14&&vArm<.045) discard;
    base=lin(uShirt); if(p.y>1.3&&abs(p.x)<.14) { base*=1.-.1*(1.-edge(.017,vArm)); base*=1.-.16*(1.-smoothstep(.0,.0022,abs(vArm-.0175))); } else base*=1.-.1*(1.-smoothstep(.0,.0018,abs(vArm-.019))); } else if(kind==2) base=lin(uTrousers); else if(kind==4) { base=lin(uShoe); gloss=.25; sheen=.4; } else { base=lin(uSole); sheen=.3; }
  if(uPlain>.5) base=vec3(.5);
  float ndl=dot(N,uL), sh=mix(1.,soft(vec3(vShadow.xy*.5+.5,vShadow.z*.5+.5-.0016)),smoothstep(0.,.25,dot(normalize(vNor)*(inside?-1.:1.),uL)));
  float wrap=mix(.2,.34,skin), d=clamp((ndl+wrap)/(1.+wrap),0.,1.); d*=mix(1.,d,.35);
  vec3 light=mix(uGround,uSky,N.y*.5+.5)*mix(.35,1.,ao)+uLamp*d*sh*mix(.6,1.,ao);
  // Light that enters skin comes out a little redder where the lamp just stops reaching.
  light+=skin*vec3(.085,.018,.004)*exp(-pow((ndl-.02)/.32,2.))*mix(.4,1.,sh);
  vec3 c=base*light; float f=pow(1.-max(dot(N,V),0.),3.); vec3 H=normalize(uL+V); float nh=max(dot(N,H),0.);
  c+=uRim*f*(.35+.65*clamp(N.y*.5+.6,0.,1.))*ao*mix(sheen,.5,skin)*(base+.12);
  c+=uLamp*gloss*sh*ao*(pow(nh,18.)*.03+pow(nh,60.)*.02);
  if(inside) c*=.62;
  col=vec4(show(c),1.);
}`.replaceAll('SOCK_AT', SOCK_TOP.toFixed(4)).replaceAll('EYE_AT.x', '.0329').replaceAll('EYE_AT.yz', '1.5780,.1218').replaceAll('EYE_R', '.0144');
export const FS_DEPTH = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;

export const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vShadow=uSVP*p; gl_Position=uVP*p; }`;
export const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye, uSky, uGround, uLamp, uRim; uniform float uGloss; uniform sampler2D uSM; out vec4 col;${LIT}${TONE}
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos), base=lin(uColor); vec3 q=vShadow.xyz*.5+.5; float ndl=dot(n,uL), s=mix(1.,soft(vec3(q.xy,q.z-.002)),smoothstep(0.,.2,ndl)), d=clamp((ndl+.15)/1.15,0.,1.);
  vec3 c=base*(mix(uGround,uSky,n.y*.5+.5)+uLamp*d*s)+uLamp*pow(max(dot(n,normalize(uL+V)),0.),30.)*uGloss*s+uRim*pow(1.-max(dot(n,V),0.),3.)*(base+.12)*.5; col=vec4(show(c),1.); }`;

export const TOUCHES = 16;
/** How far the middle of a stool's leg stands in from the edge of its board, in metres. */
export const LEG_IN = 0.034;
export const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec3 uC; out vec2 vP; void main(){ vec3 p=vec3(aPos.x*4.,0.,aPos.z*4.)+vec3(uC.x,0.,uC.z); vP=p.xz; gl_Position=uVP*vec4(p,1.); }`;
/** The floor is never drawn, only the soft dark the body leaves on it: close and clear where it touches, wide and faint below what is higher up. */
export const FS_FLOOR = `#version 300 es
precision highp float; in vec2 vP; uniform vec3 uInk; uniform vec2 uSize; uniform float uShade; uniform vec4 uTouch[TOUCHES], uSeat; out vec4 col;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ float open=1.; for(int i=0;i<TOUCHES;i++){ vec2 d=vP-uTouch[i].xy; open*=1.-exp(-dot(d,d)*uTouch[i].w)*uTouch[i].z; }
 if(uSeat.y>0.){ vec2 d=abs(vec2(vP.x,vP.y-uSeat.x))-uSeat.yz, e=max(d,0.); open*=1.-.42*exp(-dot(e,e)*90.); d+=LEG; open*=1.-.6*exp(-dot(d,d)*700.); }
 vec2 s=gl_FragCoord.xy/uSize; float a=max(0.,1.-open-.03)*1.03*uShade*smoothstep(.02,.24,min(s.x,1.-s.x))*smoothstep(.008,.085,s.y)+(hash(gl_FragCoord.xy)-.5)/255.*step(.001,1.-open); a=clamp(a,0.,1.); col=vec4(uInk*a,a); }`.replaceAll('TOUCHES', String(TOUCHES)).replaceAll('LEG', LEG_IN.toFixed(4));
