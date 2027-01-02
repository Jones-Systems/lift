// The person of Open Mat 3D: his build, curls, painted face, tank top and shorts, and the soft light he stands in. The sculpting is
// that design's own (variants/d/body); the drawing is its shader with this library's shadows, so he does every movement in the library.
import type { Drawn } from '../../../movements/figure/body/cast';
import { HEAD_SCALE } from '../../../variants/d/body/looks';
import { buildSurface, dressGLSL, EYE, FRIENDLY, HEM, SHOE_TOP, SOCK_TOP, SWELL, swell, WAIST } from '../../../variants/d/body/surface';
import { him, working } from '../tokens';

const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aBone; layout(location=2) in vec4 aWeight; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra; layout(location=6) in float aHeat;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2];
out vec3 vPos, vNor, vRest; out float vAo, vEdge, vArm, vHead, vHeat; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aBone.x)*aWeight.x+bone(aBone.y)*aWeight.y+bone(aBone.z)*aWeight.z+bone(aBone.w)*aWeight.w;
  vec3 at=mix(aPos,NECK+(aPos-NECK)*HEAD,aExtra.w); vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // Averaging matrices flattens a twisted forearm, so there the turns are averaged and the core stays on the line from elbow to wrist.
  if(aExtra.z>.5){
    vec3 side=vec3(aPos.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aBone.x), q=a*aWeight.x, b; b=turn(aBone.y); q+=b*aWeight.y*(dot(a,b)<0.?-1.:1.); b=turn(aBone.z); q+=b*aWeight.z*(dot(a,b)<0.?-1.:1.); b=turn(aBone.w); q+=b*aWeight.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aPos.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Whatever lies on the floor is pressed flat against it.
  vPos.y=max(vPos.y,.0015);
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=aPos; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)); vEdge=aExtra.y; vArm=aExtra.z; vHead=aExtra.w; vHeat=aHeat;
  vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('NECK', vec3([0, 1.485, 0.02])).replaceAll('HEAD', HEAD_SCALE.toFixed(3)).replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes and face stay put as it moves.
const FS = `#version 300 es
precision highp float; precision highp int;
in vec3 vPos, vNor, vRest; in float vAo, vEdge, vArm, vHead, vHeat; in vec4 vShadow; out vec4 col;
uniform highp sampler2DShadow uSM; uniform vec3 uEye, uL, uHot, uSkin, uBlush, uHair, uFace, uTop, uTrim, uShorts, uSock, uShoe, uSole, uShade, uRim, uMain[3], uHelp[3]; uniform float uGlow, uWork;
DRESS
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float into(float d){ float w=fwidth(d)*.8+.0004; return 1.-smoothstep(-w,w,d); }
float band(float d, float a, float b){ return into(a-d)*into(d-b); }
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0024; float s=texture(uSM,q); for(int k=0;k<4;k++) s+=texture(uSM,q+vec3(vec2(k%2==0?-1.:1.,k<2?-1.:1.)*.0022,0)); return s/5.; }
/** Light while a muscle rests, darker the harder it works. It never changes to another color. */
vec3 tone(vec3 c[3]){ return uWork<.5?mix(c[0],c[1],uWork*2.):mix(c[1],c[2],uWork*2.-1.); }
void main(){
  vec3 p=vRest, V=uEye, N=normalize(vNor), H=normalize(uL+V); float sh=mix(1.,shade(),smoothstep(0.,.3,dot(N,uL)));
  // The vest ends where the arm begins, however high the arm is lifted.
  float shorts=edge(HEM,p.y)*(1.-edge(WAIST,p.y))*step(vArm,.5), dTop=max(tankAt(p),(vArm-.5)*.12), top=into(dTop), hair=vHead>.5?into(hairAt(p)):0., shoe=1.-edge(SHOE,p.y), sock=(1.-edge(SOCK,p.y))*(1.-shoe);
  vec3 base=uSkin;
  // The face is painted: two eyes, two brows, a little colour in the cheeks. The sculpt gives the nose and mouth.
  if(vHead>.5&&p.z>.06){ vec2 q=vec2(abs(p.x),p.y)-vec2(EYE_AT).xy; float cheek=length((q-vec2(.013,-.034))/vec2(.017,.012)); base=mix(base,uBlush,(1.-smoothstep(.3,1.,cheek))*.55);
    float dotE=length(q/vec2(.0078,.0115))-1.; base=mix(base,uFace,into(dotE*.01)); base=mix(base,vec3(1.),into((length((vec2(p.x-sign(p.x)*EYEX,q.y)-vec2(-.0022,.004))/.0027)-1.)*.003));
    float brow=max(abs(q.y-.0265+16.*(q.x-.002)*(q.x-.002))-.0024,abs(q.x-.001)-.0115); base=mix(base,uHair,into(brow)); float smile=max(abs(p.y-1.5035-9.*p.x*p.x)-.0014,abs(p.x)-.0215); base=mix(base,mix(uBlush,uFace,.45),into(smile)); }
  base=mix(base,uShorts,shorts); base=mix(base,uTrim,shorts*into(p.y-HEM-.011)); base=mix(base,uTop,top); base=mix(base,uTrim,top*band(dTop,-.0095,0.)*step(TANK+.02,p.y));
  base=mix(base,uSock,sock); base=mix(base,uShoe,shoe); base=mix(base,uSole,shoe*(1.-edge(.02,p.y))); base=mix(base,uSole,shoe*edge(.052,p.y)*into(-p.z-.012)*into(p.z-.052)*step(.5,fract(p.z*46.+.2))); base=mix(base,uHair,hair);
  float worn=max(max(shoe,sock),hair), cloth=max(shorts,top), soft_=fwidth(vHeat)*1.2+.02, main_=smoothstep(.38-soft_,.38+soft_,vHeat), help_=smoothstep(.38-soft_,.38+soft_,-vHeat), heat=max(main_,help_)*uGlow*(1.-worn), work=heat;
  // Crisp at a muscle's own edge: red for the main ones, blue for those that help.
  base=mix(base,mix(tone(uMain),tone(uHelp),step(main_,help_)),heat*mix(.92,.88,cloth));
  // Light and shade are two tints of the same colour, so nothing on him ever turns grey.
  float d=smoothstep(-.55,.8,dot(N,uL))*mix(.42,1.,sh), ao=smoothstep(-.25,.75,vAo), f=1.-max(dot(N,V),0.);
  float lit=mix(d*mix(.55,1.,ao),1.,.4*work); vec3 c=base*mix(uShade,vec3(1.05,1.035,1.01),lit);
  c*=1.-smoothstep(.6,.85,heat)*(1.-smoothstep(.0,.12+fwidth(vEdge),vEdge))*.1;
  c+=uRim*pow(f,3.)*(.32+.3*N.y)*(1.-work*.6); c+=pow(max(dot(N,H),0.),14.)*sh*mix(.13,.03,max(cloth,hair));
  col=vec4(c,1.);
}`.replace('DRESS', () => dressGLSL).replaceAll('HEM', HEM.toFixed(4)).replace('WAIST', WAIST.toFixed(4)).replace('SHOE,', `${SHOE_TOP.toFixed(4)},`).replace('SOCK,', `${SOCK_TOP.toFixed(4)},`).replace('TANK', '0.95').replace('EYEX', EYE[0].toFixed(4)).replace('EYE_AT', `${EYE[0].toFixed(4)},${EYE[1].toFixed(4)}`);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const openMatPerson = (): Drawn => ({
  vs: VS, fs: FS, build: (figure, names) => buildSurface(figure, names, FRIENDLY), swell,
  paint: Object.fromEntries(Object.entries({ ...him, 'main[0]': working.main, 'help[0]': working.help }).map(([name, color]) => [`u${name[0].toUpperCase()}${name.slice(1)}`, [color].flat().flatMap(rgb)])),
  /** To the left of whoever looks, and above: one lamp, so the side on show is always lit. */ lamp: [-0.46, 0.84, 0.52],
});
