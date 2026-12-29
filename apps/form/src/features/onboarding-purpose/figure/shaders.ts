// The shaders. Light is worked out in linear light and shown in sRGB, so skin and cloth fall off evenly into shade.
import { SHOE_TOP, SOCK_TOP } from './wardrobe';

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

// vRest is the body standing still, so the face and the shoes stay put as it moves.
export const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vArm, vHead; flat in float vKind; in vec4 vShadow;
uniform vec3 uEye, uL, uSkin, uFlush, uHair, uBrow, uIris, uShirt, uTrousers, uSock, uShoe, uSole, uSky, uGround, uLamp, uRim; uniform float uPlain; uniform sampler2D uSM; out vec4 col;
${LIT}${TONE}
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); bool inside=!gl_FrontFacing; if(inside) N=-N;
  float ndl=dot(N,uL), sh=mix(1.,soft(vec3(vShadow.xy*.5+.5,vShadow.z*.5+.5-.0016)),smoothstep(0.,.25,ndl)), ao=smoothstep(-.1,.8,vAo);
  vec3 base=lin(uSkin); float skin=1., gloss=1.;
  if(vKind<.5){
    float shoe=1.-edge(SHOE_AT,p.y), sock=(1.-edge(SOCK_AT,p.y))*(1.-shoe)*step(vArm,.5);
    base=mix(base,lin(uSock),sock); base=mix(base,lin(uShoe),shoe); base=mix(base,lin(uSole),shoe*(1.-edge(.02,p.y))); skin=1.-max(sock,shoe);
  } else if(vKind<1.5){ base=lin(uShirt); skin=0.; } else { base=lin(uTrousers); skin=0.; }
  if(uPlain>.5) base=vec3(.5);
  float wrap=mix(.22,.34,skin), d=clamp((ndl+wrap)/(1.+wrap),0.,1.); d*=mix(1.,d,.35);
  vec3 light=mix(uGround,uSky,N.y*.5+.5)*mix(.35,1.,ao)+uLamp*d*sh*mix(.6,1.,ao);
  // Light that enters skin comes out a little redder where the lamp just stops reaching.
  light+=skin*vec3(.085,.018,.004)*exp(-pow((ndl-.02)/.32,2.))*mix(.4,1.,sh);
  vec3 c=base*light; float f=pow(1.-max(dot(N,V),0.),3.); vec3 H=normalize(uL+V); float nh=max(dot(N,H),0.);
  c+=uRim*f*(.35+.65*clamp(N.y*.5+.6,0.,1.))*ao*mix(.35,.5,skin)*(base+.12);
  c+=uLamp*skin*sh*ao*(pow(nh,18.)*.03+pow(nh,60.)*.02);
  if(inside) c*=.45;
  col=vec4(show(c),1.);
}`.replaceAll('SHOE_AT', SHOE_TOP.toFixed(4)).replaceAll('SOCK_AT', SOCK_TOP.toFixed(4));
export const FS_DEPTH = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;

export const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vShadow=uSVP*p; gl_Position=uVP*p; }`;
export const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye, uSky, uGround, uLamp, uRim; uniform float uGloss; uniform sampler2D uSM; out vec4 col;${LIT}${TONE}
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos), base=lin(uColor); vec3 q=vShadow.xyz*.5+.5; float ndl=dot(n,uL), s=mix(1.,soft(vec3(q.xy,q.z-.002)),smoothstep(0.,.2,ndl)), d=clamp((ndl+.15)/1.15,0.,1.);
  vec3 c=base*(mix(uGround,uSky,n.y*.5+.5)+uLamp*d*s)+uLamp*pow(max(dot(n,normalize(uL+V)),0.),30.)*uGloss*s+uRim*pow(1.-max(dot(n,V),0.),3.)*(base+.12)*.5; col=vec4(show(c),1.); }`;

export const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*4.,0.,aPos.z*4.)+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
/** The floor is never drawn, only the shadow that lies on it: a soft one from the lamp, and a closer one under each foot. */
export const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk; uniform float uShade; uniform vec4 uTouch[4]; out vec4 col;${LIT}
void main(){ float r=length(vP), a=0.; vec3 q=vShadow.xyz*.5+.5;
 { float s=0., n=0.; for(int k=0;k<36;k++){ float w=sqrt((float(k)+.5)/36.), t=float(k)*2.399963; s+=open1(q.xy+vec2(cos(t),sin(t))*w*.017,q.z-.0008); n+=1.; } a=(1.-s/n)*uShade*(1.-smoothstep(.9,2.,r)); }
 for(int i=0;i<4;i++){ vec2 d=vP-uTouch[i].xy; float c=exp(-dot(d,d)*uTouch[i].w)*uTouch[i].z; a+=c*uShade*(1.-a); }
 col=vec4(uInk*a,a); }`;
