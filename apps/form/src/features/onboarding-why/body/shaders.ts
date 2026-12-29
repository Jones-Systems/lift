// The light and materials of the 3D person: skin, cloth, hair, shoes and plain equipment under one soft lamp.
import { dressGLSL, SWELL } from './surface';

export const SHADOW = 1536;
const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
/**
 * How much lamplight reaches a point of the shadow map. The depths are compared here rather than by the graphics chip, because
 * Safari on some iPhone chips answers "in shadow" for everything when the chip is asked.
 */
const LIT = `
float open1(vec2 u, float z){ return step(z,texture(uSM,u).r); }
float lit(vec3 q){ vec2 p=q.xy*SIDE-.5, f=fract(p), a=(floor(p)+.5)/SIDE; float e=1./SIDE; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }
float soft(vec3 q, float r){ float s=lit(q)*2.; for(int k=0;k<12;k++){ float a=float(k)*2.4+.4, m=sqrt((float(k)+.8)/12.); s+=lit(q+vec3(vec2(cos(a),sin(a))*r*m,0)); } return s/14.; }`.replaceAll('SIDE', SHADOW.toFixed(1));

export const VS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=4) in vec3 aRest; layout(location=5) in vec4 aExtra; layout(location=6) in float aTint;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2];
out vec3 vPos, vNor, vRest, vWorn; out float vAo, vArm, vHead, vTint; flat out float vPart; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  vec4 w=aJw/dot(aJw,vec4(1)); mat3x4 m=bone(aJi.x)*w.x+bone(aJi.y)*w.y+bone(aJi.z)*w.z+bone(aJi.w)*w.w; vec3 at=aPos;
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // Averaging matrices flattens a twisted limb. The forearm turns its palm by up to 160 degrees, so there the rotations are
  // averaged instead, and its core stays on the straight line from elbow to wrist (uFore).
  if(aExtra.y>.5&&aExtra.w<.5){
    vec3 side=vec3(aRest.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*w.x, b; b=turn(aJi.y); q+=b*w.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*w.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*w.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aRest.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Skin that is folded shut at rest is open to the light once the bones that hold it turn apart.
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=aRest; vWorn=aPos; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)*.8); vArm=aExtra.y; vHead=aExtra.z; vPart=aExtra.w; vTint=aTint; vShadow=uSVP*vec4(vPos+vNor*.008,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));

/** Light is added up as light, not as screen values, so shade stays warm and soft. */
const LIGHT = `
vec3 lin(vec3 c){ return c*(c*(c*.305306+.682171)+.012523); }
vec3 dev(vec3 c){ c=max(c,0.); return max(1.055*pow(c,vec3(.41667))-.055,0.); }`;
/** Eyes, brows and lips, drawn small and plain on the sculpted face. */
const FACE = `if(p.z>.08){ vec2 e=vec2(ax-.0332,p.y-1.5768); float open=.0033*(1.-pow(abs(e.x)/.0132,2.)), eye=into(max(e.y-open,-e.y-open*.75));
      base=mix(base,uWarm*.7,.42*exp(-pow((e.y-open-.0022)/.0034,2.))*smoothstep(.018,.012,abs(e.x))); base=mix(base,uWhite,eye); base=mix(base,uIris,eye*into(length(vec2(e.x,e.y-.0006))-.0048)); base=mix(base,uBrow*.62,into(abs(e.y-open-.0003)-.0009)*into(abs(e.x)-.0136)*.9);
      float arch=e.y-.0192+.0055*smoothstep(.002,.018,e.x)+.0012*smoothstep(-.004,-.015,e.x), brow=smoothstep(.0052,.0014,abs(arch)+.0024*smoothstep(.004,.02,e.x))*smoothstep(.0225,.013,abs(e.x-.0015)); base=mix(base,mix(uBrow,uGrey,.25),brow*(.5+.42*noise(p*vec3(800.,260.,300.))));
      float lips=smoothstep(.0076,.003,abs(p.y-1.5028))*smoothstep(.025,.012,ax)*step(.12,p.z); base=mix(base,uLip,lips*.6);
      vec2 fold=vec2(ax-mix(.0305,.0185,clamp((p.y-1.503)/.036,0.,1.)),p.y-1.522); base=mix(base,uWarm*.74,.16*exp(-fold.x*fold.x*70000.)*smoothstep(.02,.004,abs(fold.y)));
      float bag=exp(-pow((e.y+.0098+.16*e.x*e.x*60.)/.0016,2.))*smoothstep(.013,.004,abs(e.x)); base=mix(base,uWarm*.78,.24*bag); float line=smoothstep(.45,1.,cos((p.y-1.622)*560.+ax*ax*600.))*smoothstep(1.608,1.618,p.y)*smoothstep(1.642,1.632,p.y)*smoothstep(.04,.02,ax); base=mix(base,uWarm*.85,.13*line); }`;
export const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest, vWorn; in float vAo, vArm, vHead, vTint; flat in float vPart; in vec4 vShadow;
uniform vec3 uEye, uL, uSkin, uWarm, uLip, uHair, uGrey, uBrow, uIris, uWhite, uShirt, uTrousers, uShoe, uSole, uLace, uFocusTone; uniform float uFocus; uniform sampler2D uSM; out vec4 col;
${dressGLSL}
${LIT}
${LIGHT}
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
/** Leans a surface by the slope of a height, in metres, so folds and seams catch the light. */
vec3 bump(vec3 N, float h){ vec3 dx=dFdx(vPos), dy=dFdy(vPos), a=cross(dy,N), b=cross(N,dx); float det=dot(dx,a); vec3 g=sign(det)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(det)*N-g); }
float into(float d){ float w=fwidth(d)*.8+.0002; return 1.-smoothstep(-w,w,d); }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); float dS=shirtAt(p), dT=trousersAt(p); bool front=gl_FrontFacing;
  if(vPart>2.5){} else if(vPart>1.5){ if(dT>0.) discard; } else if(vPart>.5){ if(dS>0.) discard; } else if(dS<-.03&&vHead<.3||dT<-.03&&vArm<.5||p.y<.066) discard;
  if(!front) N=-N; N=normalize(N+V*max(0.,.02-dot(N,V)));
  vec3 base; float rough, gloss, wrap, hair=0., cloth=0., inner=front?1.:.86, body=1.;
  if(vPart>2.5){
    // Plain shoes: a pale sole, a seam above it, and laces.
    body=0.; float y=vWorn.y, u=dot(vec2(abs(p.x)-.17646,p.z+.088),vec2(.33806,.94112)), s=dot(vec2(abs(p.x)-.17646,p.z+.088),vec2(.94112,-.33806)); base=mix(uShoe,uSole,into(y-.0215)); base*=1.-.3*smoothstep(.0016,.0004,abs(y-.0225));
    float lace=step(.078,u)*step(u,.136)*step(abs(s+.002),.021)*step(.03,y); N=bump(N,.0012*lace*smoothstep(.2,.5,abs(fract(u*85.)-.5))); base=mix(base,uLace*(.82+.3*smoothstep(.1,.4,abs(fract(u*85.)-.5))),lace*.9);
  } else if(vPart>1.5){
    // Trousers: a little cloth gathers at the ankle and behind the knee.
    cloth=1.; float side=sign(p.x), low=smoothstep(.34,.07,p.y), knee=exp(-pow((p.y-.45)/.07,2.))*smoothstep(.02,-.05,p.z);
    float h=.0022*low*sin(p.y*92.+3.*sin(p.x*30.*side+p.z*34.))+.0016*knee*sin(p.y*120.+p.x*40.)+.0014*(noise(vec3(p.x*26.,p.y*11.,p.z*26.))-.5);
    N=bump(N,h); base=uTrousers;
    base*=1.-.22*smoothstep(.0022,.0008,abs(dT+.02)); base*=.97+.05*noise(p*700.);
  } else if(vPart>.5){
    // T-shirt: soft folds that run from the armpit and settle toward the hem.
    cloth=1.; float ax=abs(p.x), down=smoothstep(1.25,.95,p.y), pit=exp(-dot(vec2(ax-.15,p.y-1.2),vec2(ax-.15,p.y-1.2))*90.);
    float h=.0026*down*(noise(vec3(p.x*17.,p.y*5.+2.,p.z*17.))-.5)+.0022*pit*sin((ax*1.1+p.y)*70.+p.z*18.)+.0012*(noise(vec3(p.x*30.,p.y*22.,p.z*30.))-.5);
    N=bump(N,h); base=uShirt; float edge=-dS, collar=step(1.35,p.y)*step(ax,.115); base*=1.-mix(.17,.1,collar)*smoothstep(.0022,.0008,abs(edge-mix(.018,.021,collar))); base*=mix(1.,.965,collar*step(edge,.018)); base*=.98+.035*noise(p*800.);
  } else {
    // Skin, hair and shoes are one surface.
    base=uSkin; float ax=abs(p.x);
    base=mix(base,uWarm,.28*smoothstep(.35,.75,noise(p*42.))*.5); 
    if(vHead>.5){ float cheek=exp(-dot(vec2(ax-.044,p.y-1.548),vec2(ax-.044,p.y-1.548))*1500.)*step(.06,p.z), nose=exp(-dot(vec3(ax,p.y-1.552,p.z-.152),vec3(ax,p.y-1.552,p.z-.152))*2600.), ear=smoothstep(.066,.076,ax)*smoothstep(.06,.02,p.z); base=mix(base,uWarm,clamp(.34*cheek+.3*nose+.35*ear,0.,1.)); ${FACE} }
    else if(vArm>.5) base=mix(base,uWarm,.3*smoothstep(.93,.8,p.y));
    float dH=vHead>.5?hairAt(p):1.; dH+=(noise(vec3(p.x*520.,p.y*190.,p.z*520.))-.5)*.011+(noise(vec3(p.x*90.,p.y*60.,p.z*90.))-.5)*.008; hair=vHead>.5?smoothstep(.006,-.007,dH):0.;
    if(hair>0.){ float strand=noise(vec3(p.x*420.,p.y*60.,p.z*300.)), lock=noise(vec3(p.x*60.,p.y*22.,p.z*52.)), side=smoothstep(1.64,1.55,p.y), grey=clamp(.46+.42*side+.5*(lock-.5)+.4*(strand-.5),0.,1.); base=mix(base,mix(uHair,uGrey,grey)*(.86+.24*strand),hair); N=normalize(mix(N,bump(N,.0016*strand+.003*lock),hair)); }
    if(p.y<.12){ base=uTrousers; body=0.; }
  }
  if(uFocus>0.&&hair<.5) base=mix(base,uFocusTone,smoothstep(.12,.88,vTint)*uFocus*(cloth>0.?.62:.5));
  float nl=dot(N,uL); vec3 H=normalize(uL+V); vec3 q=vShadow.xyz*.5+.5; q.z-=.0028; float sh=mix(1.,soft(q,.0085),smoothstep(-.02,.35,nl));
  float skin=(1.-cloth)*(1.-hair)*body, ao=mix(1.,smoothstep(-.2,.9,vAo),.85)*inner;
  // One broad lamp up on the right, a warm room round it, light thrown back by the floor. Skin lets a little light through.
  float w=mix(.18,.34,skin), key=clamp((nl+w)/(1.+w),0.,1.); key*=mix(.14+.08*skin,1.,sh); vec3 lamp=vec3(1.,.968,.92)*key*1.28; lamp.r+=skin*.08*smoothstep(-.35,.1,nl)*smoothstep(.5,.05,nl)*sh;
  vec3 room=mix(vec3(.40,.37,.335),vec3(.60,.62,.63),N.y*.5+.5)*mix(.5,1.,ao); float fill=clamp(dot(N,normalize(vec3(-uL.x,.25,uL.z*.2)+V*.9)),0.,1.); room+=vec3(.21,.2,.185)*fill*ao;
  vec3 c=lin(base)*(lamp*mix(.6,1.,ao)+room);
  float f=pow(1.-max(dot(N,V),0.),4.), spec=pow(max(dot(N,H),0.),mix(18.,34.,skin))*sh*ao;
  c+=vec3(1.,.97,.93)*spec*(skin*.045+hair*.035+(1.-body)*.03); c+=lin(base)*f*(cloth*.35+skin*.12)*ao; 
  c=c/(1.+c*.12); col=vec4(dev(c),1.);
}`;
export const FS_FLAT = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vRest; in float vHead; flat in float vPart; out vec4 col;
${dressGLSL}
void main(){ if(vPart>1.5&&vPart<2.5&&trousersAt(vRest)>0.||vPart>.5&&vPart<1.5&&shirtAt(vRest)>0.) discard; col=vec4(0.); }`;
export const FS_NONE = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
export const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; centroid out vec3 vNor, vPos; centroid out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vShadow=uSVP*vec4(p.xyz+vNor*.004,1.); gl_Position=uVP*p; }`;
/** Equipment and furniture: matt, with one broad soft shine. `centroid` keeps the light steady on edges thinner than a pixel. */
export const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; centroid in vec3 vNor, vPos; centroid in vec4 vShadow; uniform vec3 uColor, uL, uEye; uniform float uAlpha, uShine; uniform sampler2D uSM; out vec4 col;
${LIT}
${LIGHT}
void main(){ vec3 N=normalize(vNor), V=normalize(uEye-vPos); if(dot(N,V)<0.) N=-N; float nl=dot(N,uL); vec3 q=vShadow.xyz*.5+.5; q.z-=.0046; float s=mix(1.,soft(q,.007),smoothstep(-.02,.3,nl));
  float key=clamp((nl+.12)/1.12,0.,1.)*s; vec3 room=mix(vec3(.38,.35,.32),vec3(.60,.62,.63),N.y*.5+.5); vec3 c=lin(uColor)*(vec3(1.,.968,.92)*key*1.28+room); c+=vec3(1.,.97,.93)*pow(max(dot(N,normalize(uL+V)),0.),22.)*s*uShine; c=c/(1.+c*.12); col=vec4(dev(c)*uAlpha,uAlpha); }`;
export const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
/** Only the shadow is drawn, so the page itself is the floor. */
export const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk; uniform float uShade, uWide; uniform vec4 uFeet[4]; out vec4 col;
${LIT}
void main(){ float r=length(vP), a=0.; if(r>1.7) discard; vec3 q=vShadow.xyz*.5+.5;
  if(r<1.4){ float s=0., n=0.; for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++){ float w=exp(-float(x*x+y*y)/7.); s+=w*open1(q.xy+vec2(x,y)*.0052+vec2(y,-x)*.0017,q.z-.0008); n+=w; } a=(1.-s/n)*uShade*.8*exp(-r*r*2.2)*smoothstep(1.4,1.1,r); }
  for(int i=0;i<4;i++){ vec2 d=vP-uFeet[i].xy; float c=exp(-dot(d,d)*uFeet[i].w)*uFeet[i].z; a+=c*uShade*1.15*(1.-a); }
  // The shadow is gone before it reaches the side of the picture, so no edge ever cuts it.
  float x=gl_FragCoord.x/uWide; a*=smoothstep(0.,.16,x)*smoothstep(1.,.92,x); col=vec4(uInk*a,a); }`;
