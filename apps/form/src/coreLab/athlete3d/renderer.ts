// Draws one person in soft, even studio light on a clear canvas, so the screen's own colour shows behind. WebGL2.
// Skinning is adapted from design/form-figure-engine/view/renderer.ts; the light, the clothes and the floor are this figure's.
import type { Body } from '../../features/shared/figure3d/body';
import { STRIDE } from '../../features/shared/figure3d/track';
import { dressing, EYE, EYE_R, hairGLSL, type Figure, type Surface } from './figure';
import type { Movement } from './moves';
import type { Person } from './people';
import { kit, studio } from './tokens';

/** `floor` is how far down the canvas the floor line lies, `metre` how many pixels a metre is there. */
export type View = { yaw: number; pitch: number; floor: number; metre: number; middle: number; /** Half the size of what the light must reach, in metres. */ reach: number };
type M4 = Float32Array;
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

/** The trace of a smile that everyone has while they move, 0 to 1. */
const EASE = 0.5;
/** The piece of wall that shows, in metres. */
const WALL = { half: 0.52, up: 1.84 };
/** How far away the camera stands, in metres. It never comes closer, so the near arm does not loom and a still matches the live person in any box. */
const DISTANCE = 7.2, SHADOW = 1024, FLOOR = 256, LIMBS = 15;

const vec3 = (v: readonly number[]) => `vec3(${v.map(x => x.toFixed(4))})`;
const SKIN = `
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=4) in vec4 aExtra; layout(location=5) in vec3 aRest;
uniform highp sampler2D uBones; uniform float uSmile; uniform vec3 uElbow, uWrist, uFore[4]; vec3 pos, nor;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void skin(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vec3 face=aPos;
  // A closed-mouth smile: the corners go up and back, the cheeks fill, the lower lids come up a little.
  if(uSmile>0.&&aExtra.w<.5&&aExtra.z>.5&&aRest.z>.08){ vec3 p=vec3(abs(aRest.x),aRest.yz); vec2 c=(p.xy-vec2(.028,1.506))/vec2(.0125,.013), k=(p.xy-vec2(.042,1.541))/vec2(.016,.015), e=(p.xy-vec2(.033,1.566))/vec2(.016,.0065); float side=aRest.x<0.?-1.:1.;
    face+=uSmile*(vec3(side*.0022,.0046,-.0018)*exp(-dot(c,c))+vec3(side*.0008,.002,.0028)*exp(-dot(k,k))+vec3(0,.0015,.0004)*exp(-dot(e,e))); }
  pos=vec4(face,1.)*m; nor=normalize(vec4(aNor,0.)*m);
  // Averaging matrices would wring a twisted forearm like a sweet wrapper, so there the turns are averaged instead.
  if(aExtra.y>.5&&aExtra.w<.5){
    vec3 side=vec3(aPos.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(aPos-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aPos.x>0.?0:2; pos=mix(pos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,aPos-c),k); nor=normalize(mix(nor,rot(q,aNor),k)); } }
  // Longer hair falls where down is, and lies against the head or the floor on its way.
  if(aExtra.w>3.5){
    vec4 q=turn(aJi.x); vec3 g=rot(vec4(-q.xyz,q.w),vec3(0,-1,0)); g.y=min(g.y,-.45); g=normalize(g); vec3 p=aPos+(g+vec3(0,1,0))*aExtra.y*aExtra.y/(aExtra.y+.035), c=vec3(0,1.585,.045), r=vec3(.095,.125,.112), d=(p-c)/r; float l=length(d), k=clamp(aExtra.y*30.,0.,1.);
    if(l<1.) p=mix(p,c+d/max(l,.01)*r,k); pos=vec4(p,1.)*m; pos.y=max(pos.y,.006);
  }
  // Loose cloth hangs down from a body that lies or leans.
  if(aExtra.w>.5&&aExtra.w<3.5) pos.y-=(.011+(aExtra.w<1.5?.01*smoothstep(1.02,.89,aRest.y)*step(0.,nor.y):0.))*nor.y*nor.y*smoothstep(1.3,1.18,aRest.y)*step(.03,pos.y);
  // Whatever rests on the floor spreads on it and does not sink in.
  if(aExtra.w<2.5) pos.y=max(pos.y,.0025);
}`;
const VS_BODY = `#version 300 es
precision highp float;${SKIN}
uniform mat4 uVP, uSVP; out vec3 vNor, vPos, vRest; out vec4 vExtra; out vec3 vShadow;
void main(){ skin(); vPos=pos; vNor=nor; vRest=aRest; vExtra=aExtra; vShadow=(uSVP*vec4(pos+nor*.014,1.)).xyz*.5+.5; gl_Position=uVP*vec4(pos,1.); }`;
const VS_CAST = `#version 300 es
precision highp float;${SKIN}
uniform mat4 uVP; void main(){ skin(); gl_Position=uVP*vec4(pos,1.); }`;
/** Lays a caster flat on the floor along the light, for the soft shadow there. */
const FLAT = 'uniform vec3 uL; uniform vec3 uSpot; vec4 laid(vec3 p){ return vec4((p.x-uL.x/uL.y*p.y-uSpot.x)/uSpot.z,(p.z-uL.z/uL.y*p.y-uSpot.y)/uSpot.z,0.,1.); }';
const VS_LAID = `#version 300 es
precision highp float;${SKIN}
${FLAT} void main(){ skin(); gl_Position=laid(pos); }`;
// Every limb is also a capsule that keeps some of the room's light from its neighbours and from the floor.
const LIGHT = `
uniform vec3 uEye, uL, uKey, uSky, uGround, uBack; uniform vec4 uFrom[LIMBS], uTo[LIMBS]; uniform highp sampler2DShadow uSM; uniform float uSoft;
float open(vec3 p, vec3 n){ float o=1.; for(int i=0;i<LIMBS;i++){ vec3 a=uFrom[i].xyz, b=uTo[i].xyz-a, d=a+b*clamp(dot(p-a,b)/max(dot(b,b),1e-6),0.,1.)-p; float l=length(d), r=uFrom[i].w; o*=1.-.88*max(dot(n,d)/max(l,1e-4),0.)*min(1.,r*r/(l*l)); } return o; }
// Sixteen soft looks round the point: a big lamp close by leaves no hard edge.
float lamp(vec3 q){ q.z-=.0034; float s=0., n=0.; for(int k=0;k<16;k++){ float r=sqrt((float(k)+.5)/16.), a=float(k)*2.39996, w=1.25-r; s+=texture(uSM,q+vec3(vec2(cos(a),sin(a))*r*uSoft,0))*w; n+=w; } return s/n; }
vec3 show(vec3 c){ c=mix(c,1.-exp(-(c-.62)/.38)*.38,step(.62,c)); return pow(max(c,0.),vec3(1./2.2)); }`.replaceAll('LIMBS', String(LIMBS));
// The sculpt gives the lids, nose and mouth. Tone only finishes them: soft brows, a lash line, quiet eyes and lips.
const FACE = `{
      vec3 eye=q-EYEAT; vec2 e=eye.xy; float front=smoothstep(.05,.09,p.z), far=length(eye), ball=1.-smoothstep(EYER+.0002,EYER+.0007,far), skinned=front*(1.-hair)*(1.-ball);
      float along=(e.x-.0035)/.0225, thick=mix(.0062,.003,smoothstep(-.5,1.,along))*uBrows, brow=smoothstep(1.,.25,abs(e.y-.0256+(along>0.?.0046:.0012)*along*along)/thick)*smoothstep(-1.,-.55,along)*smoothstep(1.,.6,along)*(.62+.38*n3(p*vec3(800.,240.,300.))); base=mix(base,uBrow,brow*.86*skinned);
      base=mix(base,uWarm*.85,.2*skinned*smoothstep(1.,.2,length(e/vec2(.021,.014))));
      float lash=(1.-smoothstep(.0006,.0032,far-EYER))*smoothstep(-.002,.004,e.y)*step(.0,eye.z); base=mix(base,uBrow*.3,lash*.75*skinned);
      // What years leave: a fold from nose to mouth, lines on the brow and beside the eyes, a softer hollow under them.
      vec2 m=vec2(q.x-.0185-.42*(1.531-p.y)-6.*(1.531-p.y)*(1.531-p.y),p.y); float fold=exp(-m.x*m.x/1.6e-5)*smoothstep(1.494,1.508,p.y)*smoothstep(1.541,1.53,p.y);
      float lines=(exp(-pow((p.y-1.6175-.9*q.x*q.x)/.0011,2.))+.8*exp(-pow((p.y-1.6265-1.2*q.x*q.x)/.0011,2.)))*smoothstep(.042,.02,q.x)*(.5+.5*n3(p*160.));
      float crow=exp(-pow((abs(e.y-.001)-.3*(e.x-.021))/.001,2.))*smoothstep(.02,.024,e.x)*smoothstep(.036,.029,e.x); float bag=exp(-pow((e.y+.0125-9.*e.x*e.x)/.0017,2.))*smoothstep(.02,.008,abs(e.x));
      // From further off than a line is wide, it would only flicker.
      float close=1.-smoothstep(.0008,.002,length(vec2(dFdx(p.y),dFdy(p.y))));
      base*=1.-uAge*skinned*((.07+.1*uCheer)*fold*close+close*(.08*lines+.08*crow+.05*bag));
      float lift=p.y-1.5055-3.2*p.x*p.x, lip=smoothstep(1.,.55,length(vec2(p.x/.0265,lift/(lift>0.?.0088:.0112)))); base=mix(base,uLips,lip*.8*skinned);
      if(ball>0.){ float r=length(e+vec2(.0004)), dark=1.-smoothstep(.0025,.0031,r), ring=smoothstep(.0048,.0063,r); vec3 iris=mix(mix(uIris*1.25,uIris*.5,ring),vec3(.008),dark);
        vec3 white=mix(uSkin,vec3(.5,.47,.43),.6)*(1.-.4*smoothstep(.006,.012,length(e))), seen=mix(white,iris,(1.-smoothstep(.0062,.0069,r))*step(0.,eye.z)); seen*=1.-.6*smoothstep(-.004,.005,e.y); base=mix(base,seen,ball); gloss=mix(gloss,.35,ball); flesh*=1.-ball; }
    }`;
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos, vRest, vShadow; in vec4 vExtra;
uniform vec3 uSkin, uWarm, uLips, uHair, uTemple, uBrow, uIris, uTee, uTrousers, uShoe, uSole; uniform float uRecede, uAge, uBrows, uCheer; out vec4 col;
${LIGHT}
${hairGLSL}
float h3(vec3 p){ p=fract(p*vec3(.1031,.1103,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 x){ vec3 p=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(p),h3(p+vec3(1,0,0)),f.x),mix(h3(p+vec3(0,1,0)),h3(p+vec3(1,1,0)),f.x),f.y),mix(mix(h3(p+vec3(0,0,1)),h3(p+vec3(1,0,1)),f.x),mix(h3(p+vec3(0,1,1)),h3(p+1.),f.x),f.y),f.z); }
float spot(vec3 p, vec3 c, vec3 r){ vec3 d=(p-c)/r; return exp(-dot(d,d)); }
void main(){
  vec3 p=vRest, q=vec3(abs(p.x),p.yz), V=normalize(uEye-vPos), N=normalize(vNor); bool inner=!gl_FrontFacing&&(dot(N,V)<-.12||(vExtra.w>.5&&vExtra.w<1.5&&vExtra.z<.07)||vExtra.w>3.5); if(inner) N=-N;
  float made=vExtra.w, head=made<.5?smoothstep(.4,.6,vExtra.z):0., arm=vExtra.y, flesh=0., cloth=1., gloss=0.; vec3 base;
  if(made>3.5){
    // Fine strands from the crown to the tips, in a few close shades.
    vec2 on=normalize(p.xz); float step1=length(fwidth(on)), fine=mix(.5,n3(vec3(on*95.,p.y*5.)),clamp(1.4-step1*70.,0.,1.)), wide=mix(.5,n3(vec3(on*17.,p.y*2.+5.)),clamp(1.35-step1*22.,.35,1.));
    base=mix(uHair,uTemple,smoothstep(.25,.8,wide*.7+fine*.3))*(.92+.12*fine)*(1.-.14*smoothstep(.75,1.,p.y)); cloth=.7; gloss=.05+.08*fine; }
  else if(made>2.5){
    // One closed shoe: a pale sole, a seam above it, a tongue with laces.
    float s=vExtra.y, c=abs(vExtra.z), w=fwidth(c)+.01, sole=1.-smoothstep(.0185,.0205,p.y), throat=smoothstep(.72,.7,s)*smoothstep(.28,.3,s)*(1.-smoothstep(.46-w,.46+w,c+.35*smoothstep(.5,.72,s)))*step(.03,p.y);
    base=uShoe*(1.-.22*throat); float lace=throat*smoothstep(.34,.36,s)*(1.-smoothstep(.36-w,.36+w,c))*smoothstep(.25,.35,abs(fract(s*17.)-.5)); base=mix(base,uSole*.85,lace*.8);
    base*=1.-.16*(1.-smoothstep(.0,.0016,abs(p.y-.0235))); base=mix(base,uSole,sole); cloth=.6; gloss=.05; }
  else if(made>1.5) base=uTrousers;
  else if(made>.5){ base=uTee; float h=vExtra.z; base*=1.-.1*(1.-smoothstep(.0008,.0022,abs(h-.017)))*(1.-smoothstep(1.36,1.38,p.y)); }
  else {
    flesh=1.; cloth=0.; base=uSkin*(.955+.09*n3(p*38.)); gloss=.1;
    float warm=.55*spot(q,vec3(.044,1.542,.115),vec3(.024,.02,.05))+.5*spot(q,vec3(.0,1.545,.16),vec3(.016,.014,.03))+.5*spot(q,vec3(.078,1.565,.02),vec3(.014,.04,.03))+.3*arm*n3(p*22.);
    base=mix(base,uWarm,warm*.55);
    if(head>.5){
      float under=hairAt(p,uRecede), side=smoothstep(.055,.07,q.x), hair=smoothstep(.006+.004*side,-.007-.013*side,under+.009*(n3(p*vec3(300.,110.,300.))-.5));
      vec3 lock=mix(uHair,uTemple,smoothstep(1.665,1.55,p.y+.022*n3(p*70.)))*(.8+.36*n3(p*vec3(420.,110.,420.)));
      base=mix(base,lock,hair*.96); flesh=1.-hair; gloss=mix(gloss,.05,hair); cloth=hair*.7;
      FACE
    }
  }
  float ndl=dot(N,uL), sh=mix(1.,lamp(vShadow),smoothstep(0.,.3,ndl)), ao=mix(.42,1.,smoothstep(.0,.9,vExtra.x+.3*head*(1.-smoothstep(.02,.034,length(q-EYEAT))))), near=open(vPos+N*.004,N); if(inner) ao=mix(ao,1.,.5)*.86;
  // A face takes light softly: no hard shade under the brow, the nose or the lip.
  float face=head*flesh*smoothstep(.05,.1,p.z); sh=mix(sh,1.,.6*face); ao=mix(ao,1.,.6*face); near=mix(near,1.,.5*face);
  // Light wraps round soft things. In skin the red part of it goes furthest.
  vec3 w=mix(vec3(.42),vec3(.62,.36,.28),flesh)+.34*face, key=pow(clamp((ndl+w)/(1.+w),0.,1.),vec3(1.25))*mix(.46,1.,sh); float v=max(dot(N,V),0.), rim=pow(1.-v,3.);
  vec3 room=mix(uGround,uSky,N.y*.5+.5)*ao*near;
  vec3 c=base*(uKey*key*mix(1.,ao*near,.45)+room);
  c+=base*uBack*rim*(.35+.65*smoothstep(-.2,.6,N.y))*mix(.75,1.1,cloth)*ao; c+=uKey*gloss*pow(max(dot(N,normalize(uL+V)),0.),22.)*sh*ao;
  if(inner) c+=base*.06;
  col=vec4(show(c),1.);
}`.replace('FACE', FACE).replaceAll('EYEAT', vec3(EYE)).replaceAll('EYER', EYE_R.toFixed(4));
const FS_NONE = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(1.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=3) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos, vShadow;
void main(){ mat3 m=mat3(uM); vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])); vNor=normalize(m*(aNor/max(s,1e-9))); vPos=(uM*vec4(aPos,1.)).xyz; vShadow=(uSVP*vec4(vPos+vNor*.012,1.)).xyz*.5+.5; gl_Position=uVP*vec4(vPos,1.); }`;
const VS_PROP_LAID = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uM; ${FLAT} void main(){ gl_Position=laid((uM*vec4(aPos,1.)).xyz); }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos, vShadow; uniform vec3 uColor; uniform float uAlpha, uGloss; out vec4 col;
${LIGHT}
void main(){ vec3 N=normalize(vNor), V=normalize(uEye-vPos); float ndl=dot(N,uL), sh=mix(1.,lamp(vShadow),smoothstep(0.,.3,ndl)), near=mix(1.,open(vPos,N),.8), rim=pow(1.-max(dot(N,V),0.),3.);
  vec3 c=uColor*(uKey*clamp((ndl+.4)/1.4,0.,1.)*mix(.4,1.,sh)+mix(uGround,uSky,N.y*.5+.5)*near+uBack*rim*.8)+uKey*uGloss*pow(max(dot(N,normalize(uL+V)),0.),40.)*sh; col=vec4(show(c),1.)*uAlpha; }`;
const VS_FULL = `#version 300 es
precision highp float; out vec2 vP; void main(){ vP=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(vP*2.-1.,0.,1.); }`;
const FS_BLUR = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uTex; uniform vec2 uStep; out vec4 col; void main(){ float c=0., n=0.; for(int i=-7;i<=7;i++){ float w=exp(-float(i*i)/18.); c+=texture(uTex,vP+uStep*float(i)).r*w; n+=w; } col=vec4(c/n); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec3 uSpot; out vec2 vP; out vec3 vPos; void main(){ vP=aPos.xz; vPos=vec3(aPos.x*uSpot.z+uSpot.x,0.,aPos.z*uSpot.z+uSpot.y); gl_Position=uVP*vec4(vPos,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec3 vPos; uniform sampler2D uTex; uniform vec3 uInk; uniform vec2 uSize; uniform float uShade; out vec4 col;
${LIGHT}
void main(){ vec2 in1=gl_FragCoord.xy/uSize, rim=min(in1,1.-in1); float away=(1.-smoothstep(.6,.96,length(vP)))*smoothstep(.0,.09,rim.x)*smoothstep(.0,.035,rim.y), s=texture(uTex,vP*.5+.5).r*.78, a=(1.-(1.-s)*open(vPos,vec3(0,1,0))); a=max(0.,a-.03)*1.03*uShade*away; col=vec4(uInk*a,a); }`;

const rgb = (hex: string): number[] => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const times = (a: M4, b: M4): M4 => { const o = new Float32Array(16); for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) { let s = 0; for (let k = 0; k < 4; k += 1) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
/** Unit part stretched along `dir` (its x axis), scaled and moved to `at`. */
const along = (at: readonly number[], dir: readonly number[], s: readonly number[]): M4 => {
  const x = unit([...dir]), z = unit(cross(x, Math.abs(x[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])), y = cross(z, x);
  return new Float32Array([x[0] * s[0], x[1] * s[0], x[2] * s[0], 0, y[0] * s[1], y[1] * s[1], y[2] * s[1], 0, z[0] * s[2], z[1] * s[2], z[2] * s[2], 0, at[0], at[1], at[2], 1]);
};
/** The capsules of LIGHT: from which joint to which, and how thick. */
const CAPSULES: readonly [string, string, number][] = [
  ['head', 'head', 0.09], ['neckA', 'L3', 0.115], ['L3', 'pelvis', 0.115],
  ...(['L', 'R'] as const).flatMap(S => [['hum' + S, 'ulna' + S, 0.046], ['ulna' + S, 'hand' + S, 0.036], ['fem' + S, 'tib' + S, 0.07], ['tib' + S, 'foot' + S, 0.05], ['foot' + S, 'toe' + S, 0.042], ['hand' + S, 'm2' + S, 0.03]] as [string, string, number][]),
];

export class AthleteRenderer {
  readonly canvas: HTMLCanvasElement;
  /** Canvas pixels per layout pixel. */ scale = 1;
  onRestored?: () => void;
  private gl!: WebGL2RenderingContext; private lost = false;
  private programs = new Map<string, Prog>(); private forms = new Map<string, Mesh>(); private making = new Map<string, Generator<void, Surface>>();
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer; private laid!: { tex: WebGLTexture; fbo: WebGLFramebuffer }[];
  private rod!: Mesh; private box!: Mesh; private plane!: Mesh; private none!: WebGLVertexArrayObject;
  private readonly palette: Float32Array; private readonly fore = new Float32Array(12); private readonly from = new Float32Array(LIMBS * 4); private readonly to = new Float32Array(LIMBS * 4);

  constructor(canvas: HTMLCanvasElement, private readonly figure: Figure, private readonly body: Body) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.palette = new Float32Array(body.names.length * 16);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.forms.clear();
    this.rod = this.mesh(rod(36)); this.box = this.mesh(box()); this.plane = this.mesh({ v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }); this.none = gl.createVertexArray()!;
    const texture = (format: number, w: number, h: number, filter: number) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const target = (point: number, tex: WebGLTexture) => { const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f; };
    this.boneTex = texture(gl.RGBA32F, this.body.names.length * 4, 1, gl.NEAREST);
    this.shadowTex = texture(gl.DEPTH_COMPONENT24, SHADOW, SHADOW, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); this.shadowFbo = target(gl.DEPTH_ATTACHMENT, this.shadowTex);
    this.laid = [0, 1].map(() => { const tex = texture(gl.RGBA8, FLOOR, FLOOR, gl.LINEAR); return { tex, fbo: target(gl.COLOR_ATTACHMENT0, tex) }; });
  }
  /** Dresses a person ahead of time. */
  prepare(person: Person): void { while (!this.dress(person)); }
  /** Whether this person is dressed and ready to draw. */
  dressed(person: Person): boolean { return this.lost || this.forms.has(person.id); }
  /** Does the next part of dressing a person, and says whether they are ready. */
  dress(person: Person): boolean {
    if (this.dressed(person)) return true;
    const work = this.making.get(person.id) ?? dressing(this.figure, person.build), step = work.next(); this.making.set(person.id, work);
    if (step.done) { this.making.delete(person.id); this.form(person, step.value); }
    return !!step.done;
  }
  private form(person: Person, f: Surface): void {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const fill = (data: ArrayBufferView) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data as ArrayBufferView<ArrayBuffer>, gl.STATIC_DRAW); };
    for (const [at, size, data] of [[0, 3, f.pos], [3, 3, f.nor], [4, 4, f.extra], [5, 3, f.rest]] as const) { fill(data); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0); }
    fill(f.bones); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    fill(f.weights); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f.indices as Uint32Array<ArrayBuffer>, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.forms.set(person.id, { vao, count: f.indices.length });
  }
  private mesh(m: { v: number[]; i: number[] }): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, count: m.i.length };
  }
  private program(id: string, vs: string, fs: string): Prog {
    const hit = this.programs.get(id); if (hit) return hit;
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(sh)}`); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(p)}`);
    const cache = new Map<string, WebGLUniformLocation | null>(), out: Prog = { p, u: n => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    this.programs.set(id, out); return out;
  }

  private writePose(row: Float32Array): void {
    // The body was sculpted with its arms a little out; the solver counts from its own rest pose. `bind` is the step between.
    const { names } = this.body, { bind } = this.figure, P = this.palette;
    for (let n = 0; n < names.length; n += 1) {
      const o = n * STRIDE, [ax, ay, az, aw] = [row[o], row[o + 1], row[o + 2], row[o + 3]], c = bind[n], [bx, by, bz, bw] = [-c[3], -c[4], -c[5], c[6]], q = n * 16;
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
      P.set([x, y, z, w], q + 12);
      for (let r = 0; r < 3; r += 1) { P[q + r * 4] = m[r * 3]; P[q + r * 4 + 1] = m[r * 3 + 1]; P[q + r * 4 + 2] = m[r * 3 + 2]; P[q + r * 4 + 3] = row[o + 4 + r] - (m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]); }
    }
    const place = (n: string) => { const o = names.indexOf(n) * STRIDE + 4; return [row[o], row[o + 1], row[o + 2]]; };
    ['ulnaL', 'handL', 'ulnaR', 'handR'].forEach((n, i) => this.fore.set(place(n), i * 3));
    CAPSULES.forEach(([a, b, r], i) => { const from = place(a), to = place(b); if (a === 'head') { const o = names.indexOf('head') * 16; [from, to].forEach(p => { for (let k = 0; k < 3; k += 1) p[k] = P[o + k * 4 + 1] * 1.595 + P[o + k * 4 + 2] * 0.035 + P[o + k * 4 + 3]; }); } this.from.set([...from, r], i * 4); this.to.set([...to, r], i * 4); });
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }
  private joint(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }

  /** The camera: `metre` pixels to a metre where the figure stands, with the floor on its line. */
  private camera(v: View, W: number, H: number): { vp: M4; eye: number[] } {
    const dist = DISTANCE, t = H / (2 * v.metre * dist), cp = Math.cos(v.pitch), c = [0, 0.8, v.middle], z = [Math.sin(v.yaw) * cp, Math.sin(v.pitch), Math.cos(v.yaw) * cp];
    const eye = [0, 1, 2].map(i => c[i] + z[i] * dist), x = unit(cross([0, 1, 0], z)), y = cross(z, x);
    const near = Math.max(0.1, dist - 4), far = dist + 5, lens = new Float32Array([H / W / t, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    // Where the floor under the figure would land, then the shift that puts it on its line.
    const ground = [-c[0], -c[1], 0], depth = dist - dot(ground, z), now = dot(ground, y) / (depth * t); lens[9] += now - (1 - 2 * v.floor / H);
    return { vp: times(lens, look(x, y, z, eye)), eye };
  }

  render(row: Float32Array, movement: Movement, person: Person, view: View): void {
    const gl = this.gl; if (this.lost) return;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, W = Math.round(w * this.scale), H = Math.round(h * this.scale); if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.prepare(person); const form = this.forms.get(person.id)!; this.writePose(row);
    // The lamp stands high to the left of the camera and goes round with it, as in a studio with the person on a turntable.
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), L = unit([-0.5 * cy + 0.62 * sy, 0.98, 0.5 * sy + 0.62 * cy]), steep = unit([L[0] * 0.42, L[1], L[2] * 0.42]), { vp, eye } = this.camera(view, w, h);
    const reach = view.reach, spot = [0, view.middle, reach + 0.55], parts = this.parts(row, movement, eye);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);

    // What the lamp sees, for the shade of one limb on another.
    const c = [0, Math.min(0.85, reach), view.middle], X = unit(cross([0, 1, 0], L)), Y = cross(L, X), from = c.map((v, k) => v + L[k] * 4), near = 1.5, far = 7, size = reach + 0.12;
    const svp = times(new Float32Array([1 / size, 0, 0, 0, 0, 1 / size, 0, 0, 0, 0, 2 / (near - far), 0, 0, 0, (far + near) / (near - far), 1]), look(X, Y, L, from));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('cast', VS_CAST, FS_NONE); gl.useProgram(cast.p); this.draw(cast, form, svp, 0);
    const castProp = this.program('cast-prop', VS_PROP, FS_NONE); gl.useProgram(castProp.p); gl.uniformMatrix4fv(castProp.u('uVP'), false, svp); for (const p of parts) if (p.solid) this.put(castProp, p);
    // The whole person laid flat on the floor, then blurred: a soft shadow that costs one lookup.
    gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, FLOOR, FLOOR); gl.bindFramebuffer(gl.FRAMEBUFFER, this.laid[0].fbo); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const flat = this.program('laid', VS_LAID, FS_NONE); gl.useProgram(flat.p); gl.uniform3fv(flat.u('uL'), steep); gl.uniform3fv(flat.u('uSpot'), spot); this.draw(flat, form, svp, 0);
    const flatProp = this.program('laid-prop', VS_PROP_LAID, FS_NONE); gl.useProgram(flatProp.p); gl.uniform3fv(flatProp.u('uL'), steep); gl.uniform3fv(flatProp.u('uSpot'), spot); for (const p of parts) if (p.solid) this.put(flatProp, p);
    const blur = this.program('blur', VS_FULL, FS_BLUR); gl.useProgram(blur.p); gl.uniform1i(blur.u('uTex'), 2); gl.activeTexture(gl.TEXTURE2); gl.bindVertexArray(this.none);
    const soft = 0.011 / (2 * spot[2]); for (const [a, b, s] of [[0, 1, [soft, 0]], [1, 0, [0, soft]]] as const) { gl.bindTexture(gl.TEXTURE_2D, this.laid[a].tex); gl.bindFramebuffer(gl.FRAMEBUFFER, this.laid[b].fbo); gl.uniform2fv(blur.u('uStep'), s); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindTexture(gl.TEXTURE_2D, this.laid[0].tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const light = (p: Prog) => { gl.useProgram(p.p); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uSoft'), 0.03 / (2 * size)); gl.uniform3fv(p.u('uEye'), eye); gl.uniform3fv(p.u('uL'), L); for (const [n, v] of [['uKey', studio.key], ['uSky', studio.sky], ['uGround', studio.ground], ['uBack', studio.back]] as const) gl.uniform3fv(p.u(n), v); gl.uniform4fv(p.u('uFrom'), this.from); gl.uniform4fv(p.u('uTo'), this.to); };
    const surf = this.program('body', VS_BODY, FS_BODY), smile = movement.smile ?? EASE; light(surf); gl.uniformMatrix4fv(surf.u('uSVP'), false, svp); gl.uniform1f(surf.u('uRecede'), person.build.recede); gl.uniform1f(surf.u('uAge'), person.build.age); gl.uniform1f(surf.u('uCheer'), smile); gl.uniform1f(surf.u('uBrows'), 1.1 - 0.25 * person.build.fine);
    const o = person.wear; for (const [n, v] of [['uSkin', o.skin], ['uWarm', o.warm], ['uLips', o.lips], ['uHair', o.hair], ['uTemple', o.temple], ['uBrow', o.brow], ['uIris', o.iris], ['uTee', o.tee], ['uTrousers', o.trousers], ['uShoe', o.shoe], ['uSole', o.sole]] as const) gl.uniform3fv(surf.u(n), rgb(v));
    this.draw(surf, form, vp, smile);
    const prop = this.program('prop', VS_PROP, FS_PROP); light(prop); gl.uniformMatrix4fv(prop.u('uVP'), false, vp); gl.uniformMatrix4fv(prop.u('uSVP'), false, svp);
    const paint = (p: Part) => { gl.uniform1f(prop.u('uAlpha'), p.alpha); gl.uniform1f(prop.u('uGloss'), p.gloss); gl.uniform3fv(prop.u('uColor'), rgb(p.color)); this.put(prop, p); };
    for (const p of parts) if (p.solid) paint(p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    const floor = this.program('floor', VS_FLOOR, FS_FLOOR); light(floor); gl.uniformMatrix4fv(floor.u('uVP'), false, vp); gl.uniform3fv(floor.u('uSpot'), spot); gl.uniform1i(floor.u('uTex'), 2); gl.uniform3fv(floor.u('uInk'), rgb(studio.ink).map(x => x ** (1 / 2.2))); gl.uniform1f(floor.u('uShade'), studio.shade); gl.uniform2f(floor.u('uSize'), W, H); gl.bindVertexArray(this.plane.vao); gl.drawElements(gl.TRIANGLES, this.plane.count, gl.UNSIGNED_SHORT, 0);
    gl.useProgram(prop.p); for (const p of parts) if (!p.solid && p.alpha > 0) paint(p);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  private draw(p: Prog, form: Mesh, vp: M4, smile: number): void {
    const gl = this.gl; gl.uniform1f(p.u('uSmile'), smile); gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniform3fv(p.u('uElbow'), this.joint('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.joint('handL')); gl.uniform3fv(p.u('uFore'), this.fore);
    gl.bindVertexArray(form.vao); gl.drawElements(gl.TRIANGLES, form.count, gl.UNSIGNED_INT, 0);
  }
  private put(p: Prog, part: Part): void { const gl = this.gl; gl.uniformMatrix4fv(p.u('uM'), false, part.at); gl.bindVertexArray(part.mesh.vao); gl.drawElements(gl.TRIANGLES, part.mesh.count, gl.UNSIGNED_SHORT, 0); }

  /** The weights, and whatever the person holds on to. */
  private parts(row: Float32Array, { track, prop }: Movement, eye: number[]): Part[] {
    const out: Part[] = [], x = track.bones * STRIDE, add = (mesh: Mesh, at: M4, color: string, gloss = 0.05, alpha = 1) => { out.push({ mesh, at, color, gloss, alpha, solid: alpha === 1 }); };
    const block = (at: number[], half: number[], color: string) => add(this.box, along(at, [1, 0, 0], [half[0], half[1], half[2]]), color, 0.02);
    for (let i = 0; i < track.bells; i += 1) {
      const at = [0, 1, 2].map(k => row[x + 3 + i * 3 + k]), d = unit([0, 1, 2].map(k => row[x + 9 + i * 3 + k])), big = track.id === 'goblet', r = big ? 0.062 : 0.05, off = big ? 0.1 : 0.094;
      add(this.rod, along(at, d, [off, 0.0145, 0.0145]), kit.grip, 0.3);
      for (const s of [-1, 1]) { const on = (n: number) => at.map((v, k) => v + d[k] * s * n); add(this.rod, along(on(off + 0.004), d, [0.026, r, r]), kit.weight, 0.08); add(this.rod, along(on(off + 0.004), d, [0.033, r * 0.9, r * 0.9]), kit.weightEdge, 0.08); add(this.rod, along(on(off + 0.004), d, [0.035, r * 0.4, r * 0.4]), kit.weight, 0.08); }
    }
    if (prop?.kind === 'rail') {
      add(this.rod, along([0, prop.y, prop.z], [1, 0, 0], [0.36, 0.016, 0.016]), kit.rail);
      for (const s of [-1, 1]) { add(this.rod, along([s * 0.345, prop.y / 2, prop.z], [0, 1, 0], [prop.y / 2 + 0.016, 0.016, 0.016]), kit.rail); add(this.rod, along([s * 0.345, 0.014, prop.z], [0, 0, 1], [0.14, 0.014, 0.014]), kit.rail); }
    }
    if (prop?.kind === 'bench') {
      const { x, y, z } = prop; block([x, y - 0.025, z], [0.27, 0.025, 0.15], kit.wood); block([x, y - 0.085, z], [0.235, 0.035, 0.115], kit.woodEdge);
      for (const a of [-1, 1]) for (const b of [-1, 1]) block([x + a * 0.225, (y - 0.05) / 2, z + b * 0.105], [0.022, (y - 0.05) / 2, 0.022], kit.wood);
    }
    if (prop?.kind === 'chair') {
      const { y, z } = prop; block([0, y - 0.02, z], [0.225, 0.02, 0.215], kit.wood); block([0, y - 0.07, z], [0.2, 0.03, 0.19], kit.woodEdge);
      for (const a of [-1, 1]) { block([a * 0.2, (y - 0.04) / 2, z + 0.19], [0.02, (y - 0.04) / 2, 0.02], kit.wood); block([a * 0.2, 0.44, z - 0.195], [0.02, 0.44, 0.02], kit.wood); }
      block([0, 0.8, z - 0.195], [0.2, 0.075, 0.012], kit.wood); block([0, 0.6, z - 0.195], [0.2, 0.03, 0.01], kit.wood);
    }
    // A plain piece of wall. From behind it only a trace of it stays before the person. Its foot is solid all round, so the floor line never goes.
    if (prop?.kind === 'wall') {
      const t = Math.min(1, Math.max(0, (prop.z - eye[2]) / DISTANCE / 0.12)); block([0, 0.035, prop.z + 0.02], [WALL.half, 0.035, 0.032], kit.wallFoot);
      add(this.box, along([0, WALL.up / 2, prop.z + 0.02], [1, 0, 0], [WALL.half, WALL.up / 2, 0.02]), kit.wall, 0, 0.12 + 0.879 * t * t * (3 - 2 * t));
    }
    return out;
  }
}
type Part = { mesh: Mesh; at: M4; color: string; gloss: number; alpha: number; /** Casts a shadow and hides what is behind it. */ solid: boolean };
const look = (x: number[], y: number[], z: number[], eye: number[]): M4 => new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);

/** Unit cylinder along x, from -1 to 1. */
function rod(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) { if (s > 0) i.push(o, o + k + 1, o + k + 2); else i.push(o, o + k + 2, o + k + 1); } } } return { v, i }; }
function box() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } if (s > 0) i.push(o, o + 1, o + 2, o, o + 2, o + 3); else i.push(o, o + 2, o + 1, o, o + 3, o + 2); } return { v, i }; }
