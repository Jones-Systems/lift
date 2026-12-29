// The shaders. Light is worked out in linear light and shown in sRGB, so skin and cloth fall off evenly into shade.
import { SOCK_TOP } from './wardrobe';

export const SHADOW = 2048;
/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share of the rise, and from what rise on. In metres. */
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.26, from: 0.015 };
const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;

/**
 * How much lamplight reaches a point of the shadow map. The depths are compared here rather than by the graphics chip, because
 * Safari on some iPhone chips answers "in shadow" for everything when the chip is asked.
 */
const LIT = `
float open1(vec2 u, float z){ return step(z,texture(uSM,u).r); }
float lit(vec3 q){ vec2 p=q.xy*SIDE-.5, f=fract(p), a=(floor(p)+.5)/SIDE; float e=1./SIDE; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }
float soft(vec3 q){ float s=lit(q); for(int k=0;k<8;k++){ float a=float(k)*2.399; s+=lit(q+vec3(vec2(cos(a),sin(a))*sqrt((float(k)+.5)/8.)*.0042,0.)); } return s/9.; }`.replaceAll('SIDE', SHADOW.toFixed(1));
const TONE = `
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 show(vec3 c){ c=c*(1.+c*.12)/(1.+c*.3); return pow(clamp(c,0.,1.),vec3(1./2.2)); }`;

export const VS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform float uBreath;
out vec3 vPos, vNor, vRest; out float vAo, vArm, vHead; flat out float vKind; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w; vec3 at=aPos;
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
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
  // The eyeball: white, iris and pupil, shaded by the lid above it.
  vec3 e=p-vec3(sign(p.x)*EYE_AT.x,EYE_AT.yz); float ball=length(e);
  if(ball<EYE_R+.0007&&e.z>0.){ float r=length(e.xy-vec2(0.,-.0004)); vec3 white=vec3(.66,.61,.56), ir=lin(uIris)*(.75+.5*smoothstep(.0015,.0052,r)); base=mix(white,ir,1.-edge(.0058,r)); base*=mix(1.,.35,smoothstep(.0045,.0058,r)*(1.-edge(.0058,r))); base=mix(base,vec3(.012),1.-edge(.0024,r)); base*=mix(1.,.5,smoothstep(-.001,.0065,e.y)); ao=max(ao,.75); gloss=2.; }
  else if(e.z>0.){ float rim=1.-smoothstep(.0006,.0026,ball-EYE_R); base=mix(base,lin(uBrow)*.32,rim*smoothstep(-.001,.0035,e.y)*.8); base=mix(base,flush*.8,rim*(1.-smoothstep(-.001,.002,e.y))*.3); }
  // Brows: a soft band of short hairs, thinner at the outer end.
  { vec2 q=vec2(ax-.0335,p.y-(1.5995-6.5*(ax-.027)*(ax-.027))); float half1=mix(.0042,.0022,smoothstep(-.014,.02,q.x)), w=.0022; float b=(1.-smoothstep(half1-w,half1+w,abs(q.y)))*smoothstep(-.0235,-.0155,q.x)*(1.-smoothstep(.0145,.0245,q.x)); b*=.55+.6*fine(vec2(p.x*900.+p.y*500.,p.y*260.)); if(p.z>.09) base=mix(base,lin(uBrow),clamp(b,0.,1.)*.78); }
  // Lips, a little fuller below, and the quiet line between them.
  { float line=1.5066+.0016*smoothstep(.008,.026,ax), up=p.y-line, tall=up>0.?.0078*(1.-pow(ax/.0275,2.)*.75)+.0012*exp(-pow((ax-.006)/.004,2.)):.0094*(1.-pow(ax/.0265,2.)*.85); float lip=(1.-smoothstep(.55,1.15,abs(up)/max(tall,.0005)))*(1.-smoothstep(.0225,.0285,ax))*step(.11,p.z); base=mix(base,flush,lip*.62); float seam=(1.-smoothstep(.0004,.0017,abs(up)))*(1.-smoothstep(.021,.0275,ax))*step(.11,p.z); base*=1.-seam*.62; gloss+=lip*.4; }
  // Colour of a face that has seen some weather: warmth in cheeks and nose, soft lines beside the mouth and under the eyes.
  float cheek=exp(-pow(length((vec2(ax,p.y)-vec2(.046,1.552))/vec2(.024,.02)),2.))+.7*exp(-pow(length((vec2(ax,p.y)-vec2(0.,1.545))/vec2(.012,.012)),2.)); base=mix(base,mix(base,flush,.5),cheek*.42*step(.07,p.z));
  { float t=clamp((1.543-p.y)/.036,0.,1.), at=.0185+.0165*t-.004*t*t; float fold=(1.-smoothstep(.0008,.0048,abs(ax-at)))*smoothstep(0.,.25,t)*(1.-smoothstep(.75,1.,t))*step(.09,p.z); base*=1.-fold*.2; }
  { vec2 q=vec2(ax-.0335,p.y-1.5605); float bag=(1.-smoothstep(.0008,.0036,abs(q.y-26.*q.x*q.x+.0008)))*(1.-smoothstep(.009,.0175,abs(q.x)))*step(.09,p.z); base*=1.-bag*.13; }
  { float brow=0.; for(int i=0;i<3;i++){ float y=1.6215+float(i)*.0092; brow+=1.-smoothstep(.0003,.002,abs(p.y-y-.0012*sin(p.x*70.+float(i)*2.))); } base*=1.-brow*(1.-smoothstep(.02,.04,ax))*step(.09,p.z)*.055; }
}
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); bool inside=!gl_FrontFacing; if(inside) N=-N;
  vec3 base; float skin=0., gloss=0., ao=smoothstep(-.1,.8,vAo), sheen=1.; int kind=int(vKind+.5);
  if(kind==0){
    base=lin(uSkin); gloss=1.; skin=1.; float sock=(1.-edge(SOCK_AT,p.y))*step(vArm,.5); if(vHead>.5&&p.z>.05) face(p,base,ao,gloss);
    base*=.95+.1*fine(p.xy*vec2(260.,240.)+p.z*150.); base=mix(base,lin(uSock),sock); skin*=1.-sock; gloss*=1.-sock;
  } else if(kind==3){
    // Short grey hair: darker at the roots and towards the nape, strands running out from the crown.
    vec3 q=p-vec3(0.,1.60,.02); vec2 s=vec2(atan(q.x,q.z+.055)*46.,length(q.xz)*70.+q.y*40.); float strand=fine(s*vec2(1.,.22)), clump=noise(s*vec2(.34,.12)+3.), old=noise(p.xz*42.+p.y*30.);
    base=lin(uHair)*mix(.62,1.22,strand*.55+clump*.45); base=mix(base,lin(uBrow)*.9,.34*old+.3*smoothstep(1.6,1.52,p.y)); N=normalize(N+cross(N,vec3(0,1,0))*(strand-.5)*.5+vec3(0,1,0)*(clump-.5)*.22);
    // At the hairline the skin shows through the first few millimetres.
    float thin=1.-smoothstep(.001,.011,vArm+(strand-.5)*.007+(clump-.5)*.005); base=mix(base,lin(uSkin)*.8,thin*.85); skin=thin*.7; gloss=.35;
  } else if(kind==1) base=lin(uShirt); else if(kind==2) base=lin(uTrousers); else if(kind==4) { base=lin(uShoe); gloss=.25; sheen=.4; } else { base=lin(uSole); sheen=.3; }
  if(uPlain>.5) base=vec3(.5);
  float ndl=dot(N,uL), sh=mix(1.,soft(vec3(vShadow.xy*.5+.5,vShadow.z*.5+.5-.0016)),smoothstep(0.,.25,dot(normalize(vNor)*(inside?-1.:1.),uL)));
  float wrap=mix(.2,.34,skin), d=clamp((ndl+wrap)/(1.+wrap),0.,1.); d*=mix(1.,d,.35);
  vec3 light=mix(uGround,uSky,N.y*.5+.5)*mix(.35,1.,ao)+uLamp*d*sh*mix(.6,1.,ao);
  // Light that enters skin comes out a little redder where the lamp just stops reaching.
  light+=skin*vec3(.085,.018,.004)*exp(-pow((ndl-.02)/.32,2.))*mix(.4,1.,sh);
  vec3 c=base*light; float f=pow(1.-max(dot(N,V),0.),3.); vec3 H=normalize(uL+V); float nh=max(dot(N,H),0.);
  c+=uRim*f*(.35+.65*clamp(N.y*.5+.6,0.,1.))*ao*mix(sheen,.5,skin)*(base+.12);
  c+=uLamp*gloss*sh*ao*(pow(nh,18.)*.03+pow(nh,60.)*.02);
  if(inside) c*=.45;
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
export const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec3 uC; out vec2 vP; void main(){ vec3 p=vec3(aPos.x*4.,0.,aPos.z*4.)+vec3(uC.x,0.,uC.z); vP=p.xz; gl_Position=uVP*vec4(p,1.); }`;
/** The floor is never drawn, only the soft dark the body leaves on it: close and clear where it touches, wide and faint below what is higher up. */
export const FS_FLOOR = `#version 300 es
precision highp float; in vec2 vP; uniform vec3 uInk; uniform float uShade; uniform vec4 uTouch[TOUCHES], uSeat; out vec4 col;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ float open=1.; for(int i=0;i<TOUCHES;i++){ vec2 d=vP-uTouch[i].xy; open*=1.-exp(-dot(d,d)*uTouch[i].w)*uTouch[i].z; }
 if(uSeat.y>0.){ vec2 d=abs(vec2(vP.x,vP.y-uSeat.x))-uSeat.yz; float past=length(max(d,0.))+min(max(d.x,d.y),0.); open*=1.-.8*exp(-max(past,0.)*max(past,0.)*260.)-.0; }
 float a=(1.-open)*uShade+(hash(gl_FragCoord.xy)-.5)/255.; a=clamp(a,0.,1.); col=vec4(uInk*a,a); }`.replaceAll('TOUCHES', String(TOUCHES));
