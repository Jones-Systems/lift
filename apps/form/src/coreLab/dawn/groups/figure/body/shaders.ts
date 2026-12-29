// The shaders of the body, its weights and the shadow under it. Everything is written ready for a see-through canvas.
import { dressGLSL, EYE, EYE_R, SWELL } from './surface';

export const SHADOW_SIZE = 2048;
const v3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
const TOP = `#version 300 es
precision highp float; precision highp sampler2D;`;
/**
 * How much lamplight reaches a point of the shadow map. The depths are compared here rather than by the graphics chip, because
 * Safari on some iPhone chips answers "in shadow" for everything when the chip is asked.
 */
const LIT = `
uniform sampler2D uSM;
float open1(vec2 u, float z){ return step(z,texture(uSM,u).r); }
float lit(vec3 q){ vec2 p=q.xy*SIDE-.5, f=fract(p), a=(floor(p)+.5)/SIDE; float e=1./SIDE; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }`.replaceAll('SIDE', SHADOW_SIZE.toFixed(1));

export const VS_BODY = `${TOP}
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=4) in vec3 aRest; layout(location=5) in vec3 aExtra;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2];
out vec3 vPos, vNor, vRest; out float vAo, vArm, vHead, vStand; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w; vec3 at=aPos;
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // Averaging matrices flattens a twisted limb like a sweet wrapper. The forearm turns its palm by up to 160 degrees,
  // so there the rotations are averaged instead. Its core stays on the straight line from elbow to wrist (uFore): the two
  // forearm bones turn about different centres, and averaging where they put it would bow the arm outward.
  if(aExtra.y>.5){
    vec3 side=vec3(at.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=at.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Skin that lies against skin at rest is open to the light once the bones that hold it turn apart, as in a lifted arm's pit.
  // Averaging turns that disagree shrinks the matrix, so its size tells how far apart they are.
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=aRest; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)); vArm=aExtra.y; vHead=aExtra.z; vStand=aPos.y; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', v3(SWELL.at)).replaceAll('SWELL_SIZE', v3(SWELL.size));

// vRest is the body standing still, so clothes and face stay put as it moves.
export const FS_BODY = `${TOP}
in vec3 vPos, vNor, vRest; in float vAo, vArm, vHead, vStand; in vec4 vShadow; out vec4 col;
uniform vec3 uEye, uL, uFill, uSkin, uFlush, uHair, uGrey, uIris, uShirt, uShorts, uSock, uShoe, uSole, uShade, uRim;
${dressGLSL}${LIT}
const vec3 EYE=EYE_AT;
const float EYE_R=EYE_SIZE;
float into(float d){ float w=fwidth(d)*.8+.0004; return 1.-smoothstep(-w,w,d); }
float spot(vec2 p, vec2 c, vec2 r){ vec2 d=(p-c)/r; return exp(-dot(d,d)); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f*=f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0016; float s=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=lit(q+vec3(vec2(x,y)*.0042,0)); return s/9.; }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); float dShirt=shirtAt(p,vArm), dShorts=shortsAt(p,vArm), shirt=into(dShirt-.0014), shorts=into(dShorts-.0014);
  vec2 comb=vec2(atan(p.x,p.z-.045)*46.,p.y*46.+p.z*30.); float strand=vHead>.5?mix(noise(comb),.5,smoothstep(.35,1.4,length(vec2(fwidth(p.x)+fwidth(p.z),fwidth(p.y))*vec2(520.,46.)))):0., hair=vHead>.5?smoothstep(.003,-.009,hairAt(p)+(strand-.5)*.008):0., shoe=into(p.y-SHOE), sock=into(p.y-SOCK)*(1.-shoe);
  vec3 base=uSkin;
  if(vHead>.5&&p.z>.05){ // The sculpt gives the face its shape. This adds only what light alone cannot: brows, eyes, lips, a little warmth.
    vec3 h=vec3(abs(p.x),p.yz); vec2 q=h.xy, e=q-EYE.xy;
    base=mix(base,uFlush,.28*spot(q,vec2(.043,1.545),vec2(.02,.016))+.2*spot(q,vec2(0.,1.543),vec2(.012,.012))+.5*spot(q,vec2(0.,1.5063),vec2(.021,.0075)));
    base=mix(base,uShade,.55*spot(q,vec2(0.,1.5063),vec2(.023,.0011)));
    base=mix(base,uHair,.8*spot(q,vec2(.034,1.603-6.*(q.x-.03)*(q.x-.03)),vec2(.0155,.0034)));
    // Fifty years leave a fold beside the mouth and a shade under the eye.
    base=mix(base,uShade,.26*spot(vec2(q.x-(.0225+.42*(1.532-q.y)),q.y),vec2(0.,1.522),vec2(.0026,.014))+.22*spot(q,vec2(.034,1.5655),vec2(.013,.003)));
    float ball=1.-smoothstep(EYE_R+.0003,EYE_R+.0012,distance(h,EYE)); base=mix(base,uShade,.45*(1.-ball)*spot(e,vec2(0.),vec2(.0165,.0095)));
    vec3 white=mix(base,vec3(.80,.75,.70),.55); base=mix(base,mix(mix(white,uIris,into(length(e-vec2(-.0004,.0002))-.0057)),uShade*.7,.75*smoothstep(.0,.0062,e.y)),ball);
  }
  base=mix(base,uShorts,shorts); base=mix(base,uShirt,shirt);
  // A sewn hem: one slightly deeper line a finger's breadth from each edge.
  base*=1.-.10*max(shirt*exp(-pow((dShirt+.016)/.0016,2.)),shorts*(1.-shirt)*exp(-pow((dShorts+.018)/.0016,2.)));
  base=mix(base,uSock,sock); base=mix(base,uShoe,shoe); base=mix(base,uSole,shoe*into(vStand-.017));
  base=mix(base,mix(uHair,uGrey,clamp(.12+smoothstep(1.665,1.59,p.y)*.75+(strand-.5)*.9,0.,1.)),hair);
  float cloth=max(max(shirt,shorts),max(shoe,sock)), bare=1.-max(cloth,hair), sh=shade(), ao=mix(smoothstep(-.15,.8,vAo),1.,.65*max(shirt,shorts)), key=dot(N,uL);
  // Soft light from above with a wide, dimmer window at the camera's side. Skin lets a little warm light round the edge of a shadow.
  float lamp=smoothstep(-.35,.95,key)*mix(.30,1.,mix(1.,sh,smoothstep(-.05,.3,key))), window=.5+.5*dot(N,uFill), sky=.5+.5*N.y, l=(.50*lamp+.36*window+.14*sky)*mix(.62,1.,ao);
  vec3 c=base*mix(uShade,vec3(1.13,1.11,1.08),smoothstep(.02,.98,l));
  c+=bare*uFlush*.10*smoothstep(.0,.5,l)*(1.-smoothstep(.5,.95,l));
  float edge=pow(1.-max(dot(N,V),0.),3.); c+=uRim*edge*(.35+.4*N.y+.25*window)*ao; c+=bare*.055*pow(max(dot(N,normalize(uL+V)),0.),18.)*sh;
  col=vec4(c,1.);
}`.replace('EYE_AT', v3(EYE)).replace('EYE_SIZE', EYE_R.toFixed(4));
export const FS_DEPTH = `${TOP}
out vec4 col; void main(){ col=vec4(0.); }`;

export const VS_PROP = `${TOP}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vShadow=uSVP*vec4(p.xyz+vNor*.004,1.); gl_Position=uVP*p; }`;
export const FS_PROP = `${TOP}
in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uFill, uEye, uRim, uShade; uniform float uAlpha, uGloss; out vec4 col;${LIT}
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos), q=vShadow.xyz*.5+.5; float s=lit(vec3(q.xy,q.z-.0018)), key=smoothstep(-.3,1.,dot(n,uL))*mix(.35,1.,s), l=.52*key+.34*(.5+.5*dot(n,uFill))+.14*(.5+.5*n.y);
  vec3 c=uColor*mix(uShade,vec3(1.2),l)+uGloss*pow(max(dot(n,normalize(uFill+V)),0.),24.)*mix(.5,1.,s)+uRim*pow(1.-abs(dot(n,V)),3.)*(.4+.3*n.y); col=vec4(c*uAlpha,uAlpha); }`;

/** The floor is a pool of the page's own floor colour that fades to nothing, with the shadow lying in it. */
export const VS_FLOOR = `${TOP}
layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uPool; uniform float uMid; out vec2 vP; out vec4 vShadow;
void main(){ vec3 p=vec3(aPos.x*uPool.x,0.,aPos.z*uPool.y+uMid); vP=aPos.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
export const FS_FLOOR = `${TOP}
in vec2 vP; in vec4 vShadow; uniform vec3 uFloor, uInk, uPool; uniform float uDark, uMid; uniform vec4 uFeet[2]; out vec4 col;${LIT}
void main(){ float r=length(vP); if(r>1.) discard; vec3 q=vShadow.xyz*.5+.5; float s=0.;
  // What lies low over the floor shades it most; a bar overhead leaves hardly a trace, as under a wide soft lamp.
  for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++){ float up=(q.z-texture(uSM,q.xy+vec2(x,y)*.0055).r)*8.; if(up>.008) s+=exp(-up*1.05); }
  float dark=s/49.; vec2 at=vec2(vP.x*uPool.x,vP.y*uPool.y+uMid);
  for(int i=0;i<2;i++){ vec2 d=at-uFeet[i].xy; float c=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z*.55; dark+=c*(1.-dark); }
  float fade=1.-smoothstep(.45,1.,r), pool=uPool.z*(1.-smoothstep(.0,1.,r)), a=dark*uDark*fade, dust=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.; // A trace of grain, so the pool fades without rings.
  pool=clamp(pool+dust*step(.002,pool),0.,1.);
  col=vec4(uFloor*pool*(1.-a)+uInk*a,a+pool*(1.-a)); }`;
