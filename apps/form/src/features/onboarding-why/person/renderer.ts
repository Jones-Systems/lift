// Draws one pose of one dressed person on a see-through canvas. WebGL2, so web only.
// The skinning is that of the study renderer; clothes, skin, light and equipment are this folder's own.
import type { Body } from '../../shared/figure3d/body';
import { PLATE, STRIDE } from '../../shared/figure3d/track';
import type { Figure } from './asset';
import { dress, HAIR_GLSL, type Dressed, type Skin } from './dress';
import { CUTS, paintOf, ROOMS, type FigureLook, type FigureTone, type Room } from './looks';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './matrix';
import type { Move } from './moves';
import { ballMesh, bellMesh, boxMesh, rodMesh, type Shape } from './shapes';

export type Camera = { yaw: number; pitch: number };
export type Picture = { move: Move; row: Float32Array; look: FigureLook; tone: FigureTone; camera: Camera; /** Size on the canvas, in canvas pixels. */ w: number; h: number };

/** A long lens: proportions stay true and the near side does not loom. */
const FOV = 0.25;
const SHADOW = 1024, UNDER = 512;
/** Half the width of a shadow's soft edge, as a share of the shadow picture. */
const WIDE = 0.02;
/** How far round the figure, and how high above the floor, the soft shadow under it looks, in metres. */
const REACH = 1.7, HIGH = 0.9;
/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share, and from what rise on. */
const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.2, from: 0.015 };

const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
/** A smooth step that may also run downhill, which the built-in one does not promise. */
const RAMP = `float ramp(float a, float b, float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
`;
const SKIN = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=4) in vec4 aExtra; layout(location=5) in vec3 aBase;
${RAMP}uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2];
out vec3 vPos, vNor, vRest; out vec4 vExtra, vShadow; out float vBent;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w; vec3 at=aPos;
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // Averaging matrices flattens a twisted limb like a sweet wrapper. In the forearm the rotations are averaged instead, and
  // its core stays on the straight line from elbow to wrist (uFore).
  if(aExtra.y>.5){
    vec3 side=vec3(aBase.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=ramp(.0,.16,t)*(1.-ramp(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aBase.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Averaging turns that disagree shrinks the matrix, so its size tells how sharply the body bends here.
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vBent=1.-whole; vRest=aBase; vExtra=aExtra; vShadow=uSVP*vec4(vPos+vNor*.014,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
const PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vPos, vNor; out vec4 vShadow; out vec3 vRest;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vRest=aPos*vec3(length(m[0]),length(m[1]),length(m[2])); vShadow=uSVP*vec4(vPos+vNor*.006,1.); gl_Position=uVP*p; }`;
/** Soft daylight from one large window, the room's light from above, and what the floor throws back. */
const LIGHT = `
${RAMP}uniform vec3 uEye, uL, uSky, uGround; uniform highp sampler2DShadow uSM;
/** A large window throws no hard edge: the shadow is read over a disc, wider the further the light is from square on. */
float shade(vec4 at){ vec3 q=at.xyz*.5+.5; q.z-=.0034; float s=0., spin=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); for(int k=0;k<20;k++){ float a=spin+float(k)*2.39996, d=sqrt((float(k)+.5)/20.)*WIDE; s+=texture(uSM,q+vec3(cos(a)*d,sin(a)*d,-d*.35)); } return s/20.; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 film(vec3 c){ c=max(c,0.); c=c/(1.+c*.16)*1.06; return pow(c,vec3(1./2.2)); }
const vec3 DAY=vec3(.98,.945,.89); const float AIR=.46;
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
`.replaceAll('WIDE', WIDE.toFixed(4));
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in vec4 vExtra, vShadow; in float vBent; out vec4 col;
uniform vec3 uSkin, uWarm, uLips, uHair, uFleck, uBrow, uIris, uSock; uniform float uFlecks, uAge, uLine;
${LIGHT}${HAIR_GLSL}
float into(float d){ float w=fwidth(d)*.8+.0002; return 1.-ramp(-w,w,d); }
/** A soft crease along a line from a to b, bent outward by \`bow\`. */
float crease(vec2 p, vec2 a, vec2 b, float bow, float wide){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); vec2 n=vec2(d.y,-d.x)/length(d); return exp(-pow(length(p-a-d*t-n*bow*4.*t*(1.-t))/wide,2.))*ramp(0.,.25,t)*ramp(1.,.6,t); }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); if(!gl_FrontFacing) N=-N;
  float grain=noise(p*vec3(520.,190.,430.)), depth=hairAt(p), hair=vExtra.z>.5?ramp(.005,-.009,depth+(grain-.5)*.011):0.;
  vec3 skin=lin(uSkin), warm=lin(uWarm);
  // Blood shows at the ears, nose, cheeks, knuckles and elbows; the rest is quieter.
  float face=step(.5,vExtra.z), ear=face*ramp(.062,.075,abs(p.x))*ramp(1.62,1.58,p.y), nose=face*exp(-dot((p-vec3(0.,1.548,.16))*vec3(60.,55.,30.),(p-vec3(0.,1.548,.16))*vec3(60.,55.,30.)));
  vec2 q=vec2(abs(p.x),p.y)-vec2(.0329,1.578), f=vec2(abs(p.x),p.y); float cheek=face*step(.05,p.z)*exp(-dot((q-vec2(.012,-.034))/vec2(.022,.017),(q-vec2(.012,-.034))/vec2(.022,.017)));
  skin=mix(skin,warm,clamp(.3*ear+.22*nose+.18*cheek+.12*(noise(p*46.)-.35)*uAge,0.,.6)); skin*=1.-.10*uAge*(noise(p*vec3(120.,150.,120.))-.5);
  float spec=.28, rough=22.; vec3 base=skin;
  if(face>.5&&p.z>.06){
    // Years: folds beside the nose and mouth, under the eyes, at their corners, and across the forehead.
    float lines=.55*crease(f,vec2(.0185,1.546),vec2(.0315,1.5165),.0035,.0032)+.55*crease(q,vec2(-.012,-.0125),vec2(.012,-.0118),-.004,.0018)+.4*(crease(q,vec2(.016,.001),vec2(.027,.006),0.,.0009)+crease(q,vec2(.0165,-.002),vec2(.028,-.003),0.,.0009));
    for(int i=0;i<3;i++){ float y=1.612+float(i)*.0105+.0025*sin(p.x*70.+float(i)*2.); lines+=.38*exp(-pow((p.y-y)/.0011,2.))*ramp(.045,.02,abs(p.x)); }
    base*=1.-.34*uAge*min(lines,1.)*vec3(.85,1.,1.)*ramp(.088,.102,p.z);
    // An eye in the shade of its lid: off-white, iris, pupil, and the dark of the lashes above.
    float open=.0047-.0007*uAge, up=q.y-open*(1.-pow(clamp(abs(q.x+.0012)/.0148,0.,1.),2.2)), low=-q.y-.0036*(1.-pow(clamp(abs(q.x-.0008)/.0146,0.,1.),2.4)); float lid=into(max(max(up,low),abs(q.x)-.0142));
    float gaze=length((q-vec2(-.0004,.0006))); vec3 eye=mix(lin(vec3(.70,.665,.63)),lin(uIris)*mix(.7,1.25,ramp(.002,.0055,gaze)),into(gaze-.0061)); eye=mix(eye,vec3(.004),into(gaze-.0026)); eye*=mix(.35,1.,ramp(.0052,.0005,q.y)); eye+=.35*into(length(q-vec2(sign(p.x)*-.0018,.0022))-.0007);
    base=mix(base,eye,lid); base*=1.-.78*exp(-pow((up-.0004)/.0011,2.))*step(abs(q.x),.0155); base*=1.-.3*exp(-pow((low-.0006)/.0009,2.))*step(abs(q.x),.0145); base*=1.-.22*exp(-pow((q.y-.0095+14.*q.x*q.x)/.0013,2.))*step(abs(q.x),.015);
    float arch=q.y-.0205+7.*(q.x-.004)*(q.x-.004), brow=ramp(.0044,.0008,abs(arch)*(1.+18.*max(q.x,0.)))*ramp(-.0195,-.009,q.x)*ramp(.0215,.010,q.x); base=mix(base,lin(uBrow),brow*mix(.35,.8,noise(p*vec3(1100.,380.,300.))));
    float mouth=length(vec2(p.x/.0235,(p.y-1.5052)/.0085)); base=mix(base,lin(uLips),ramp(1.1,.4,mouth)*.62); float part=abs(p.y-1.5050-2.*p.x*p.x); base*=1.-.26*ramp(.0017,.0002,part)*ramp(.0225,.009,abs(p.x));
  }
  if(hair>0.){ float strand=noise(p*vec3(430.,80.,190.)); vec3 h=mix(lin(uHair),lin(uFleck),ramp(.25,.85,noise(p*vec3(260.,50.,130.)+3.)*.6+uFlecks*.55+.22*ramp(.05,.075,abs(p.x))-.12)); h*=.62+.62*strand; base=mix(base,h,hair*.96);
    vec3 lean=vec3(noise(p*vec3(360.,60.,170.)),noise(p*vec3(340.,60.,180.)+7.),noise(p*vec3(350.,70.,160.)+13.))-.5; N=normalize(mix(N,normalize(N+lean*.8),hair)); spec=mix(spec,.10,hair); rough=mix(rough,12.,hair); }
  float sock=(1.-ramp(.165,.1655,p.y))*step(vExtra.y,.5); base=mix(base,lin(uSock)*(.92+.12*noise(p*vec3(700.,90.,700.))),sock); spec*=1.-sock;
  float ao=mix(vExtra.x,1.,ramp(.0,.35,vBent)), isSkin=1.-max(sock,hair), nl=dot(N,uL), sh=mix(1.,shade(vShadow),1.-.45*face), wrap=mix(.15,.34,isSkin);
  float key=max((nl+wrap)/(1.+wrap),0.)*mix(1.,sh,ramp(-.1,.25,nl)); ao=mix(.32,1.,ao);
  if(face>.5) ao=mix(ao,1.,.9*ramp(.0115,.003,abs(p.y-1.5052))*ramp(.04,.03,abs(p.x))*step(.08,p.z));
  // Light that enters skin comes out a little redder at the edge of a shadow.
  vec3 glow=mix(vec3(key),pow(vec3(key),vec3(.84,1.02,1.08)),isSkin), sky=mix(lin(uGround)*.6,lin(uSky),N.y*.5+.5);
  vec3 c=base*(glow*DAY*mix(.55,1.,ao)+sky*ao*AIR); vec3 H=normalize(uL+V); float rim=pow(1.-max(dot(N,V),0.),4.);
  c+=(spec*pow(max(dot(N,H),0.),rough)*.26*sh+rim*.07*ao*mix(.4,1.,N.y*.5+.5))*lin(uSky);
  col=vec4(film(c),1.);
}`;
const FS_CLOTH = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in vec4 vExtra, vShadow; in float vBent; out vec4 col;
uniform vec3 uCloth, uSole; uniform float uKind;
${LIGHT}
void main(){
  // uKind: 0 trousers, 1 shirt, 2 shoes.
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); float inside=gl_FrontFacing?0.:1., shoe=step(1.5,uKind); if(inside>.5) N=-N;
  // Soft creases where the cloth is folded by a bend, and a few it always has.
  float bent=clamp(vBent*3.2,0.,1.)*(1.-shoe); vec3 at=p*vec3(23.,40.,23.)+vec3(0.,14.*p.z,9.*p.x), e=vec3(.12,0.,0.); float n0=noise(at), m0=noise(at*2.3+5.);
  vec3 g=vec3(noise(at+e.xyy),noise(at+e.yxy),noise(at+e.yyx))-n0+.4*(vec3(noise(at*2.3+5.+e.xyy),noise(at*2.3+5.+e.yxy),noise(at*2.3+5.+e.yyx))-m0);
  N=normalize(N-g*mix(.75,2.2,bent)*(1.-shoe));
  vec3 base=lin(uCloth); base*=.95+.1*noise(p*vec3(1100.,800.,1100.)); float away=vExtra.z, seam=0., shine=0.;
  if(uKind>.5&&uKind<1.5){ float collar=step(1.33,p.y)*step(vExtra.y,.5); seam=collar>.5?ramp(.0016,.0003,abs(away-.019))+.16*step(away,.019):ramp(.0014,.0003,abs(away-.02)); }
  else if(uKind<.5) seam=ramp(.0014,.0003,abs(away-.028))*step(p.y,.3);
  if(shoe>.5){ float along=vExtra.z, across=abs(vExtra.w), sole=1.-ramp(.0215,.0232,p.y); base=mix(base,lin(uSole),sole); base*=1.-.45*ramp(.0016,.0,abs(p.y-.0236));
    float bars=ramp(.3,.36,abs(fract(along*92.)-.5)), tongue=ramp(.0225,.0205,across+max(0.,along-.07)*.1)*ramp(.044,.047,along)*ramp(.104,.101,along)*step(.05,p.y); base*=1.-.16*tongue; base=mix(base,mix(lin(uCloth),lin(uSole),.45),tongue*bars*step(across,.0185));
    base*=1.-.22*(1.-sole)*ramp(.0013,.0002,abs(along-.128-across*.35)); shine=.07*(1.-sole); seam=0.; }
  base*=1.-.22*min(seam,1.);
  float ao=mix(vExtra.x,1.,mix(.35,.0,shoe)), nl=dot(N,uL), sh=shade(vShadow), key=max((nl+.2)/1.2,0.)*mix(1.,sh,ramp(-.1,.25,nl)); ao=mix(.42,1.,ao);
  vec3 sky=mix(lin(uGround)*.6,lin(uSky),N.y*.5+.5), c=base*(key*DAY*mix(.6,1.,ao)+sky*ao*AIR);
  c+=base*pow(1.-max(dot(N,V),0.),3.)*.22*ao*(.5+.5*N.y)+shine*pow(max(dot(N,normalize(uL+V)),0.),18.)*sh; c*=1.-.4*inside;
  col=vec4(film(c),1.);
}`;
/** Longer hair. vRest holds how far round the head and how far down the strand a point is, in metres. */
const FS_LOCKS = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in vec4 vExtra, vShadow; in float vBent; out vec4 col;
uniform vec3 uHair, uFleck; uniform float uFlecks, uSoft;
${LIGHT}
void main(){
  float along=vRest.y, across=vRest.x+.35*along*(1.-vExtra.w), tip=vExtra.z, wave=.0035*sin(along*34.+across*50.), fine=noise(vec3((across+wave)*1500.,along*22.,1.)), band=noise(vec3((across+wave)*330.,along*9.,4.)), wide=noise(vec3((across+wave)*110.,along*7.,8.));
  // The ends thin out over a centimetre, a little uneven, so the edge lies softly on the skin.
  float a=ramp(0.,mix(.011,.007,vExtra.w),tip-.003*noise(vec3((across+wave)*420.,2.,3.))-.0015*fine); if(a<mix(.6,.02,uSoft)) discard; a=mix(1.,a,uSoft);
  vec3 N=normalize(vNor), V=normalize(uEye-vPos); if(!gl_FrontFacing) N=-N; vec3 T=normalize(vec3(0.,-1.,0.)-N*dot(vec3(0.,-1.,0.),N)), B=cross(N,T); N=normalize(N+B*((fine-.5)*.55+(band-.5)*.7));
  vec3 h=mix(lin(uHair),lin(uFleck),ramp(.2,1.,band*.35+wide*.4+uFlecks*.4-.05)); h*=.7+.36*fine+.2*band;
  float nl=dot(N,uL), sh=shade(vShadow), key=max((nl+.25)/1.25,0.)*mix(1.,sh,ramp(-.1,.25,nl)), ao=vExtra.x*mix(.55,1.,ramp(0.,.03,along+.012)); vec3 sky=mix(lin(uGround)*.6,lin(uSky),N.y*.5+.5), H=normalize(uL+V);
  float th=dot(T,H), gleam=pow(max(0.,sqrt(max(0.,1.-th*th))),46.)*max(nl,0.)*sh; vec3 c=h*(key*DAY+sky*ao*AIR)+lin(uSky)*gleam*.055*(.5+fine); if(!gl_FrontFacing) c*=.8;
  col=vec4(film(c)*a,a);
}`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in vec4 vShadow; out vec4 col; uniform vec3 uColor; uniform float uGloss, uWood;
${LIGHT}
void main(){ vec3 N=normalize(vNor), V=normalize(uEye-vPos), base=lin(uColor); if(dot(N,V)<0.) N=-N;
  if(uWood>.5){ float ring=noise(vec3(vRest.x*7.,vRest.y*60.,vRest.z*60.)); base*=.93+.13*ring; }
  float nl=dot(N,uL), sh=shade(vShadow), key=max((nl+.1)/1.1,0.)*mix(1.,sh,ramp(-.1,.2,nl)); vec3 sky=mix(lin(uGround)*.6,lin(uSky),N.y*.5+.5);
  vec3 c=base*(key*DAY+sky*AIR)+lin(uSky)*uGloss*(.5*pow(max(dot(N,normalize(uL+V)),0.),36.)*sh+.22*pow(1.-max(dot(N,V),0.),4.));
  col=vec4(film(c),1.); }`;
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec3 uC; out vec2 vP; void main(){ vec3 p=vec3(aPos.x*REACH+uC.x,-.001,aPos.z*REACH+uC.z); vP=aPos.xz; gl_Position=uVP*vec4(p,1.); }`.replaceAll('REACH', REACH.toFixed(3));
/** The nearer something is to the floor, the darker and the sharper the shade it leaves there. No lamp, no hard edge. */
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; uniform vec2 uSize; uniform sampler2D uUnder; uniform vec3 uInk; uniform float uShade; out vec4 col;
${RAMP}float high(vec2 p){ return texture(uUnder,p*.5+.5).r*HIGH; }
void main(){ float near=0., wide=0., nn=0., nw=0., spin=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*.45;
  for(int i=0;i<40;i++){ float t=(float(i)+.5)/40., a=float(i)*2.39996+spin; vec2 d=vec2(cos(a),sin(a))*sqrt(t); float w=1.-t*.75, h=high(vP+d*.028); near+=w*exp(-h*26.)*step(h,.88*HIGH); nn+=w; h=high(vP+d*.13); wide+=w*exp(-h*3.4)*step(h,.98*HIGH); nw+=w; }
  float a=1.-(1.-near/nn*.95)*(1.-wide/nw*.62), r=length(vP); vec2 e=min(gl_FragCoord.xy,uSize-gl_FragCoord.xy)/uSize.y; a*=uShade*(1.-ramp(.75,1.,r))*ramp(0.,.05,e.x)*ramp(0.,.05,e.y); col=vec4(uInk*a,a); }`.replaceAll('HIGH', HIGH.toFixed(3));

export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number; type: number };
type Wardrobe = { body: Mesh; shirt: Mesh; trousers: Mesh; shoes: Mesh; locks: Mesh | null };

export class PersonRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private readonly figure: Figure; private readonly body: Body;
  private programs = new Map<string, Prog>(); private people = new Map<FigureLook, Wardrobe>(); private readonly cloth = new Map<FigureLook, Dressed>(); private readonly sewing = new Map<FigureLook, Promise<void>>();
  private shapes!: Record<'rod' | 'bell' | 'box' | 'ball' | 'floor', Mesh>;
  private boneTex!: WebGLTexture; private shadow!: { tex: WebGLTexture; fbo: WebGLFramebuffer }; private under!: { tex: WebGLTexture; fbo: WebGLFramebuffer };
  private readonly palette: Float32Array; private readonly fore = new Float32Array(12); private readonly swell = new Float32Array(6);
  private lost = false; onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, figure: Figure, body: Body) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.figure = figure; this.body = body; this.palette = new Float32Array(body.names.length * 16);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.people.clear();
    this.shapes = { rod: this.solid(rodMesh()), bell: this.solid(bellMesh()), box: this.solid(boxMesh()), ball: this.solid(ballMesh()), floor: this.solid({ v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }) };
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadow = this.depthMap(SHADOW, true); this.under = this.depthMap(UNDER); gl.bindVertexArray(null);
  }
  private depthMap(size: number, compared = false): { tex: WebGLTexture; fbo: WebGLFramebuffer } {
    const gl = this.gl, tex = gl.createTexture()!, fbo = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (compared) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { tex, fbo };
  }
  private solid(m: Shape): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, count: m.i.length, type: gl.UNSIGNED_SHORT };
  }
  private skin(s: Skin): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const put = (at: number, data: ArrayBufferView, use: () => void) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); use(); };
    ([[0, s.pos, 3], [3, s.nor, 3], [4, s.extra, 4], [5, s.base, 3]] as const).forEach(([at, data, n]) => put(at, data, () => gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0)));
    put(1, s.bones, () => gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0)); put(2, s.weights, () => gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, count: s.indices.length, type: gl.UNSIGNED_INT };
  }
  /** Dresses a person ahead of drawing. It takes a moment, so it is done in pieces. */
  async prepare(look: FigureLook): Promise<void> { let making = this.sewing.get(look); if (!making) { making = dress(this.figure, CUTS[look]).then((d) => { this.cloth.set(look, d); }); this.sewing.set(look, making); } return making; }
  private person(look: FigureLook): Wardrobe | null {
    let on = this.people.get(look); if (on) return on;
    const d = this.cloth.get(look); if (!d) return null;
    on = { body: this.skin(d.body), shirt: this.skin(d.shirt), trousers: this.skin(d.trousers), shoes: this.skin(d.shoes), locks: d.locks && this.skin(d.locks) }; this.people.set(look, on); return on;
  }
  private program(id: string, vs: string, fs: string): Prog {
    const hit = this.programs.get(id); if (hit) return hit;
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(sh)}`); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(p)}`);
    const cache = new Map<string, WebGLUniformLocation | null>(), out: Prog = { p, u: (n) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    this.programs.set(id, out); return out;
  }

  private writePose(row: Float32Array): void {
    // The body was sculpted with its arms a little out; `bind` is the step between that and the engine's own rest pose.
    const { names } = this.body, { bind } = this.figure, P = this.palette;
    for (let n = 0; n < names.length; n += 1) {
      const o = n * STRIDE, [ax, ay, az, aw] = [row[o], row[o + 1], row[o + 2], row[o + 3]], c = bind[n], [bx, by, bz, bw] = [-c[3], -c[4], -c[5], c[6]], q = n * 16;
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
      P.set([x, y, z, w], q + 12);
      for (let r = 0; r < 3; r += 1) { P[q + r * 4] = m[r * 3]; P[q + r * 4 + 1] = m[r * 3 + 1]; P[q + r * 4 + 2] = m[r * 3 + 2]; P[q + r * 4 + 3] = row[o + 4 + r] - (m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]); }
    }
    ['ulnaL', 'handL', 'ulnaR', 'handR'].forEach((n, i) => { const o = names.indexOf(n) * STRIDE + 4; this.fore.set([row[o], row[o + 1], row[o + 2]], i * 3); });
    ['L', 'R'].forEach((S, i) => {
      const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + S), s = names.indexOf('scap' + S), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
      const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
      this.swell.set(up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from)), i * 3);
    });
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }
  private jointAt(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }

  /** Distance at which the whole movement fits. It hardly depends on the way the person is turned, so turning never zooms. */
  private view(p: Picture): { vp: M4; eye: number[]; middle: number[] } {
    const b = p.move.bounds, aspect = p.w / p.h, { yaw, pitch } = p.camera, cy = Math.sin(yaw), cz = Math.cos(yaw), deep = (b.z1 - b.z0) / 2, wide = Math.abs(cz) * b.r + Math.abs(cy) * deep, tall = (b.y1 - b.y0) / 2 * Math.cos(pitch) + Math.abs(Math.sin(pitch)) * Math.max(deep, b.r) * 0.6;
    const back = Math.abs(cz) * deep + Math.abs(cy) * b.r, c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], cp = Math.cos(pitch), sp = Math.sin(pitch), half = Math.tan(FOV / 2);
    let dist = Math.max(tall, wide / aspect) / half * 1.045 + back * 0.5;
    // A table leg may stand nearer to the camera than the person does, so every corner of the furniture has to fit as well.
    for (const f of p.move.furniture) for (const [i, j, k] of CORNERS) { const x = f.at[0] + i * f.half[0], y = f.at[1] - c[1] + j * f.half[1], z = f.at[2] - c[2] + k * f.half[2], ahead = cy * x + cz * z; dist = Math.max(dist, ahead * cp + y * sp + 1.05 * Math.max(Math.abs(cz * x - cy * z) / aspect, Math.abs(y * cp - ahead * sp)) / half); }
    const eye = [c[0] + cy * cp * dist, c[1] + Math.sin(pitch) * dist, c[2] + cz * cp * dist];
    return { vp: mulM(perspective(FOV, aspect, Math.max(0.1, dist - 4), dist + 6), lookAt(eye, c)), eye, middle: c };
  }

  /** Where points of the room land in the picture, as shares of its width and height from the top left. */
  project(p: Picture, points: readonly (readonly number[])[]): [number, number][] {
    const { vp } = this.view(p);
    return points.map(([x, y, z]) => { const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w + 1) / 2, (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w) / 2]; });
  }

  /** Draws into the lower left corner of the canvas, which must be at least that large. False while the person is not dressed yet. */
  render(p: Picture): boolean {
    const gl = this.gl; if (this.lost || p.w < 2 || p.h < 2) return false;
    const on = p.move.alone ? null : this.person(p.look); if (!on && !p.move.alone) return false;
    const room = ROOMS[p.tone], b = p.move.bounds, { yaw } = p.camera, cy = Math.cos(yaw), sy = Math.sin(yaw);
    // The window stands to the left of the camera and goes round with it, so the side you look at is always lit.
    const L = norm([-0.5 * cy + 0.62 * sy, 0.92, 0.5 * sy + 0.62 * cy]), { vp, eye, middle } = this.view(p);
    if (on) this.writePose(p.row); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    const seen = lookAt([middle[0] + L[0] * 4, middle[1] + L[1] * 4, middle[2] + L[2] * 4], middle); let X = 0, Y = 0;
    for (const x of [-b.r, b.r]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(seen[0] * x + seen[4] * y + seen[8] * z + seen[12])); Y = Math.max(Y, Math.abs(seen[1] * x + seen[5] * y + seen[9] * z + seen[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 7.5), seen), floorC = [0, 0, middle[2]];
    // Seen from under the floor, straight up.
    const up = mulM(ortho(REACH, REACH, 0, HIGH), lookAt([0, 0, floorC[2]], [0, 1, floorC[2]], [0, 0, 1]));
    for (const [map, size, at] of [[this.shadow, SHADOW, svp], [this.under, UNDER, up]] as const) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, map.fbo); gl.viewport(0, 0, size, size); gl.clear(gl.DEPTH_BUFFER_BIT);
      const cast = this.program('depth', SKIN, FS_FLAT); gl.useProgram(cast.p); if (on) for (const m of [on.body, on.shirt, on.trousers, on.shoes, on.locks]) if (m) this.draw(cast, m, at, at); this.props(p, at, at, L, eye, null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, p.w, p.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, p.w, p.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadow.tex); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.under.tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    const floor = this.program('floor', FLOOR, FS_FLOOR); gl.useProgram(floor.p); gl.uniformMatrix4fv(floor.u('uVP'), false, vp); gl.uniform3fv(floor.u('uC'), floorC); gl.uniform1i(floor.u('uUnder'), 2); gl.uniform2f(floor.u('uSize'), p.w, p.h); gl.uniform3fv(floor.u('uInk'), rgb(room.shadow)); gl.uniform1f(floor.u('uShade'), room.shade);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.shapes.floor.vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
    if (on) this.dressed(p, on, vp, svp, eye, L, room);
    this.props(p, vp, svp, L, eye, room); gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST); return true;
  }
  private dressed(p: Picture, on: Wardrobe, vp: M4, svp: M4, eye: number[], L: number[], room: Room): void {
    const gl = this.gl, paint = paintOf(p.look, p.tone);
    const skin = this.program('body', SKIN, FS_BODY); gl.useProgram(skin.p); this.lights(skin, eye, L, room);
    for (const [n, c] of [['uSkin', paint.skin], ['uWarm', paint.warm], ['uLips', paint.lips], ['uHair', paint.hair], ['uFleck', paint.fleck], ['uBrow', paint.brow], ['uIris', paint.iris], ['uSock', paint.sock]]) gl.uniform3fv(skin.u(n), rgb(c));
    gl.uniform1f(skin.u('uFlecks'), paint.flecks); gl.uniform1f(skin.u('uAge'), paint.age); gl.uniform1f(skin.u('uLine'), CUTS[p.look].hair.line); this.draw(skin, on.body, vp, svp);
    const cloth = this.program('cloth', SKIN, FS_CLOTH); gl.useProgram(cloth.p); this.lights(cloth, eye, L, room); gl.uniform3fv(cloth.u('uSole'), rgb(paint.sole));
    for (const [m, c, kind] of [[on.trousers, paint.trousers, 0], [on.shirt, paint.shirt, 1], [on.shoes, paint.shoe, 2]] as const) { gl.uniform3fv(cloth.u('uCloth'), rgb(c)); gl.uniform1f(cloth.u('uKind'), kind); this.draw(cloth, m, vp, svp); }
    if (on.locks) { const locks = this.program('locks', SKIN, FS_LOCKS); gl.useProgram(locks.p); this.lights(locks, eye, L, room); gl.uniform3fv(locks.u('uHair'), rgb(paint.hair)); gl.uniform3fv(locks.u('uFleck'), rgb(paint.fleck)); gl.uniform1f(locks.u('uFlecks'), paint.flecks); 
      // First the body of the hair, then its thin ends over whatever is behind them.
      gl.uniform1f(locks.u('uSoft'), 0); this.draw(locks, on.locks, vp, svp); gl.enable(gl.BLEND); gl.depthMask(false); gl.uniform1f(locks.u('uSoft'), 1); this.draw(locks, on.locks, vp, svp); gl.depthMask(true); gl.disable(gl.BLEND);
    }
  }
  private lights(p: Prog, eye: number[], L: number[], room: Room): void { const gl = this.gl; gl.uniform3fv(p.u('uEye'), eye); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uSky'), rgb(room.sky)); gl.uniform3fv(p.u('uGround'), rgb(room.ground)); gl.uniform1i(p.u('uSM'), 1); }
  private draw(p: Prog, m: Mesh, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, m.type, 0);
  }
  /** Dumbbells in the hands, and a chair or a counter where the movement needs one. */
  private props(p: Picture, vp: M4, svp: M4, L: number[], eye: number[], room: Room | null): void {
    const { move, row } = p; if (!move.bells && !move.bar && !move.furniture.length) return;
    const gl = this.gl, s = room ? this.program('prop', PROP, FS_PROP) : this.program('prop-depth', PROP, FS_FLAT), x = this.body.names.length * STRIDE; gl.useProgram(s.p); gl.uniformMatrix4fv(s.u('uVP'), false, vp); gl.uniformMatrix4fv(s.u('uSVP'), false, svp); if (room) this.lights(s, eye, L, room);
    const put = (m: Mesh, at: M4, paint: 'metal' | 'rubber' | 'wood' | 'pad' | 'band', gloss: number) => { if (room) { gl.uniform3fv(s.u('uColor'), rgb(room[paint])); gl.uniform1f(s.u('uGloss'), gloss); gl.uniform1f(s.u('uWood'), paint === 'wood' ? 1 : 0); } gl.uniformMatrix4fv(s.u('uM'), false, at); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, m.type, 0); };
    for (let i = 0; i < move.bells; i += 1) {
      const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]];
      if (move.band) {
        // A handle, the two straps that hold it, and the band itself, which grows thinner as it is pulled out.
        const to = [0, 1, 2].map((r) => move.band![r] - at[r]), far = Math.hypot(to[0], to[1], to[2]), ring = at.map((v, r) => v + to[r] / far * 0.13), thick = 0.0066 * Math.sqrt(0.8 / Math.max(0.3, far));
        const line = (a: number[], b: number[], r: number, paint: 'metal' | 'rubber' | 'band') => { const v = [0, 1, 2].map((n) => b[n] - a[n]); put(this.shapes.rod, placeAlong([0, 1, 2].map((n) => (a[n] + b[n]) / 2), v, [Math.hypot(v[0], v[1], v[2]) / 2, r, r]), paint, 0.15); };
        const ends = [-1, 1].map((k) => at.map((v, r) => v + d[r] * k * 0.066)); line(ends[0], ends[1], 0.0145, 'rubber'); for (const end of ends) line(end, ring, 0.0045, 'band'); line(ring, [...move.band], thick, 'band'); continue;
      }
      put(this.shapes.rod, placeAlong(at, d, [0.075, 0.0145, 0.0145]), 'metal', 0.8); for (const k of [-1, 1]) put(this.shapes.bell, placeAlong([0, 1, 2].map((r) => at[r] + d[r] * k * 0.1), d.map((q) => q * k), [0.036, 0.055, 0.055]), 'rubber', 0.3);
    }
    if (move.bar) {
      // A 2.2 metre bar with one 10 kg plate a side: a modest, believable load.
      const at = [row[x], row[x + 1], row[x + 2]], side: number[] = [1, 0, 0];
      put(this.shapes.rod, placeAlong(at, side, [1.1, 0.0142, 0.0142]), 'metal', 0.8);
      for (const k of [-1, 1]) { put(this.shapes.rod, placeAlong([at[0] + k * 0.89, at[1], at[2]], side, [0.2, 0.025, 0.025]), 'metal', 0.8); put(this.shapes.rod, placeAlong([at[0] + k * 0.725, at[1], at[2]], side, [0.018, PLATE, PLATE]), 'rubber', 0.3); }
    }
    for (const f of move.furniture) put(this.shapes[f.shape ?? 'box'], placeAlong(f.at, f.along, f.half), f.paint, f.paint === 'metal' ? 0.4 : 0.12);
  }
}
const CORNERS = [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => [i, j, k])));
const norm = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
