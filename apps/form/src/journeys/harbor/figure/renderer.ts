// Draws one pose on one clear canvas: a dressed, evenly lit person and the shadow they cast. WebGL2, so web only.
// The person stands straight on the page's own colour, so there is no backdrop, mat, bench or weight in here.
// Skinning comes from the shared figure study; the clothes, hair, face, light and floor shadow are Harbor's.
import type { Body } from '../../../features/shared/figure3d/body';
import { STRIDE, type Track } from '../../../features/shared/figure3d/track';
import type { PlayerFrame } from '../../../features/shared/figure3d/player';
import type { Figure } from './asset';
import { buildSurface, EYE, normals, PART, SOLE, SWELL, swell, swellAt } from './surface';
import { HEAD_SCALE, type Look } from './looks.tokens';
import type { Shape } from './surface';
import { lookAt, mulM, ortho, perspective, type M4 } from './mat';

export type View = { /** Device-independent pixels inside the canvas, from the top left. */ x: number; y: number; w: number; h: number; yaw: number; pitch: number; zoom: number; /** Moves the picture up by this share of the view's height, to leave room for words below. */ rise?: number; /** Look here instead of at the middle of the movement. */ focus?: number[]; /** Camera distance, when several views must show the body at one size. See `fit`. */ distance?: number; /** Moves the picture right by this share of the view's width. */ shift?: number };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;
const SHADOW = 2048, FLOOR = 192;
/** The head grows about the top of the neck. */
const NECK = [0, 1.485, 0.02];

const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
/**
 * How much lamplight reaches a point of the shadow map. The depths are compared here rather than by the graphics chip, because
 * Safari on some iPhone chips answers "in shadow" for everything when the chip is asked.
 */
const LIT = `
float open1(vec2 u, float z){ return step(z,texture(uSM,u).r); }
float lit(vec3 q){ vec2 p=q.xy*SIDE-.5, f=fract(p), a=(floor(p)+.5)/SIDE; float e=1./SIDE; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }`.replaceAll('SIDE', SHADOW.toFixed(1));
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=4) in float aPart; layout(location=5) in vec4 aExtra;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform float uBreath;
out vec3 vPos, vNor, vRest; out float vAo, vEdge, vArm, vHead, vCrease; flat out int vPart; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vec3 at=mix(aPos,NECK+(aPos-NECK)*HEAD,aExtra.w);
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // A breath lifts the ribs a little, most at the front of the chest.
  if(uBreath>0.&&aExtra.z<.5){ vec3 c=(at-vec3(0.,1.25,.07))/vec3(.19,.17,.15); vPos+=(vNor+vec3(0.,.5,0.))*uBreath*exp(-dot(c,c)); }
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
  vPart=int(aPart+.5);
  // Slack cloth sinks towards the floor, most at a hem: it lies on a raised arm and hangs below it.
  if((vPart==PART_SHIRT&&(aExtra.z>.5||aPos.y<1.2))||vPart==PART_TROUSERS){ float free=smoothstep(-.12,0.,-abs(aExtra.y)); vPos.y-=free*(aExtra.z>.5?.0085:.005); }
  vRest=aPos; vCrease=smoothstep(.0,.35,1.-whole); vAo=mix(aExtra.x,1.,vCrease); vEdge=aExtra.y; vArm=aExtra.z; vHead=aExtra.w; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('NECK', vec3(NECK)).replaceAll('HEAD', HEAD_SCALE.toFixed(3)).replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size)).replaceAll('PART_SHIRT', String(PART.shirt)).replaceAll('PART_TROUSERS', String(PART.trousers));
// vRest is the body standing still, so clothes and face stay put as it moves. vEdge is metres inside the hairline or the hem.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vEdge, vArm, vHead, vCrease; in vec4 vShadow; flat in int vPart;
uniform vec3 uEye, uL, uSkin, uSkinShade, uLip, uHair, uHairSide, uBrow, uWhite, uIris, uLash, uTop, uTrousers, uShoe, uSole, uSock, uShade, uRim; uniform sampler2D uSM; out vec4 col;
float hash(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1);
  return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z); }
${LIT}
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0016; float s=lit(q)*2.; for(int k=0;k<5;k++){ float a=float(k)*2.4+.5; s+=lit(q+vec3(vec2(cos(a),sin(a))*(.0024+.0017*float(k)),-.0011*float(k))); } return s/7.; }
// A soft line on the face: how much of it covers this point.
float line(float d, float w){ return exp(-d*d/(w*w)); }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor);
  // Cloth folded over itself can show its back: light it as a surface that faces the viewer.
  { float a=dot(N,V); if(a<-.35) N=-N; else if(a<0.) N=normalize(N-V*a); }
  float px=length(fwidth(p)), cloth=0., wet=0., inner=0.; vec3 base=uSkin, deep=uSkinShade; float ao=smoothstep(-.25,.75,vAo);
  if(vPart==PART_SKIN){
    float ax=abs(p.x);
    if(vHead>.5&&p.z>.05){
      vec2 q=vec2(ax,p.y)-EYE.xy;
      // Lips: a tint that follows the sculpted mouth and fades at its border.
      { float u=ax/.0285, arc=max(0.,1.-u*u), y=p.y-1.5066, hi=.0072*arc-.0012*exp(-ax*ax/.00002), lo=-.0098*arc; float m=smoothstep(-.0016-px,.0016+px,hi-y)*smoothstep(-.0016-px,.0016+px,y-lo)*step(.128,p.z)*smoothstep(1.12,.9,u);
        base=mix(base,uLip,m*.45); base*=1.-.38*line(y,.0009+px*.5)*smoothstep(1.05,.85,u)*step(.128,p.z); }
      // Age sits in faint soft lines: beside the nose, across the brow, at the corner of the eye and under it.
      { float fold=line(ax-(.0205+.55*(1.531-p.y)+4.*(1.531-p.y)*(1.531-p.y)),.0036+px)*smoothstep(1.500,1.512,p.y)*smoothstep(1.536,1.526,p.y);
        float brow=(line(p.y-1.6225-1.2*ax*ax,.0011+px*.6)+line(p.y-1.6315-1.6*ax*ax,.0011+px*.6)*.8)*smoothstep(.04,.02,ax);
        float crow=(line(q.y+.001-.42*(q.x-.018),.0008+px*.6)+line(q.y+.003+.10*(q.x-.018),.0008+px*.6))*smoothstep(.0165,.021,q.x)*smoothstep(.033,.025,q.x);
        float bag=line(q.y+.0145-14.*q.x*q.x,.0018+px)*smoothstep(.016,.008,abs(q.x));
        base*=1.-.10*fold-.035*brow-.05*crow-.06*bag; }
      // The sculpted eye is a bare ball; the lids are painted down over it so that it looks out calmly and a little down.
      { float k=clamp((q.x+.0145)/.029,0.,1.), up=.0041*pow(sin(3.1416*pow(k,.86)),.72)-.0002+(k-.5)*.0014, lo=-.0050*pow(sin(3.1416*pow(k,1.12)),.8)-.0002+(k-.5)*.0014, w=.0005+px*.7;
        float in_=step(.0001,k)*step(k,.9999)*smoothstep(-w,w,up-q.y)*smoothstep(-w,w,q.y-lo);
        vec2 g=vec2(q.x+.0007,q.y+.0013); float r=length(g); vec3 ball=uWhite*mix(1.,.72,smoothstep(.0035,.0,up-q.y)); ball=mix(ball,uLip,.18*smoothstep(-.009,-.0135,q.x));
        ball=mix(ball,mix(uIris*1.15,uIris*.55,smoothstep(.0038,.0060,r)),1.-smoothstep(.0059-w,.0059+w,r)); ball=mix(ball,uLash*.45,1.-smoothstep(.0025-w*.7,.0025+w*.7,r)); ball*=mix(1.,.62,smoothstep(.0028,.0,up-q.y));
        float glint=1.-smoothstep(.0006,.0013+px*.5,length(vec2(p.x-sign(p.x)*EYE.x,q.y)-vec2(-.0016,.0016))); ball+=glint*.35;
        base=mix(base,ball,in_); wet=in_;
        float lid=smoothstep(.0165,.0145,abs(q.x));
        base=mix(base,uLash,.62*line(q.y-up-.0002,.0007+px*.55)*lid*(1.-.5*in_)); base*=1.-.16*line(q.y-lo+.0004,.0007+px*.5)*lid; base*=1.-.20*line(q.y-up-.0036,.0009+px*.6)*lid; }
      // Brows: short hairs that thin out towards the temple.
      { float t=clamp((ax-.0125)/.0375,0.,1.), mid=1.5978+.0032*sin(2.2*t)-.0040*t*t, thick=mix(.0038,.0022,t); float hairs=.62+.38*noise(vec3(p.x*900.+p.y*500.,p.y*260.,1.)); float m=smoothstep(thick+.0014+px*.4,thick-.0016-px*.4,abs(p.y-mid))*smoothstep(.0095,.0155,ax)*smoothstep(.0525,.043,ax);
        base=mix(base,uBrow,m*hairs*.72); }
    }
    // Hair starts as single strands and closes further in; it greys at the temples first.
    if(vHead>.5&&vEdge>-.012){
      vec3 flow=normalize(vec3(p.x*1.2,p.y-1.60,p.z-.02)), s=vec3(atan(p.x,p.z-.02)*52.,p.y*58.,p.z*40.);
      float fine=noise(vec3(atan(p.x,p.z-.03)*95.,p.y*150.,p.z*150.)*2.2), broad=noise(s*.55), h=smoothstep(-.005,.011,vEdge+(fine-.5)*.011);
      vec3 tone=mix(uHair,uHairSide,clamp(smoothstep(1.655,1.585,p.y)*.75+(broad-.5)*.5,0.,1.)); tone*=.80+.34*fine;
      base=mix(base,tone,h); deep=mix(deep,uShade*tone*1.05,h); cloth=h;
      N=normalize(N+h*(vec3(noise(s*4.1),noise(s*4.1+7.),noise(s*4.1+13.))-.5)*.55*smoothstep(.0035,.0008,px)); }
    { float w=px*.8+.0004, sock=(1.-smoothstep(.17-w,.17+w,p.y))*(1.-step(.5,vArm)); base=mix(base,uSock,sock); deep=mix(deep,uSock*uShade,sock); cloth=max(cloth,sock); }
  } else if(vPart==PART_SHOE){
    float w=px*.8+.0004; base=mix(uSole,uShoe,smoothstep(SOLE-w,SOLE+w,p.y)); base*=1.-.25*line(p.y-SOLE,.0012+px*.5); cloth=1.; deep=base*uShade;
  } else {
    base=vPart==PART_SHIRT?uTop:uTrousers; cloth=1.;
    // A line of stitching above the hem, or a knitted band round the neck.
    float d=-vEdge; bool neck=vPart==PART_SHIRT&&p.y>1.33&&vArm<.5; if(neck) d=.7*(length(vec2(p.x,p.z-.012))-.068)-.7*(p.y-1.443+.049*smoothstep(-.01,.07,p.z)); base*=1.-(neck?.13:.10)*line(d-(neck?.017:.021),.0011+px*.5)-(neck?.05*smoothstep(.0175,.0165,d):0.);
    if(!gl_FrontFacing) inner=max(smoothstep(.085,.05,abs(vEdge)),step(p.y,1.05));
    ao=mix(ao,1.,vPart==PART_SHIRT?.9:.72);
    deep=base*uShade;
  }
  float key=dot(N,uL), sh=mix(1.,shade(),smoothstep(0.,.25,key)), d=smoothstep(-.75,.95,key)*mix(.74,1.,sh);
  float light=(.16+.84*d)*mix(.5,1.,ao)*(1.-.42*inner);
  // Light and shade are two tints of the same colour, so nothing on the figure ever turns grey.
  vec3 c=mix(mix(deep,base*.92,smoothstep(0.,.55,light)),base*vec3(1.07,1.05,1.02),smoothstep(.4,1.,light));
  if(wet>0.) c=mix(c,base*(.62+.42*light),wet);
  float face=dot(N,V), f=1.-max(face,0.); c+=uRim*pow(f,3.2)*(.16+.14*N.y)*(1.-inner)*smoothstep(-.12,.12,face)*(1.-vCrease); c+=vec3(1.,.95,.88)*pow(max(dot(N,normalize(uL+V)),0.),18.)*sh*.07*(1.-cloth);
  col=vec4(c,1.);
}`.replaceAll('PART_SKIN', String(PART.skin)).replaceAll('PART_SHIRT', String(PART.shirt)).replaceAll('PART_SHOE', String(PART.shoe)).replaceAll('SOLE', SOLE.toFixed(4)).replaceAll('EYE', vec3(EYE));
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
/** Seen from below the floor, every point keeps how near the body comes to it. Blurred, that is the soft shadow of an evenly lit room: dark under the feet, faint under a lifted body, and it never reaches far away. */
const FS_NEAR = `#version 300 es
precision highp float; in vec3 vPos; out vec4 col; void main(){ float y=max(vPos.y,0.); col=vec4(exp(-y*16.),exp(-y*3.2),0.,1.); }`;
const VS_FULL = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; out vec2 vP; void main(){ vP=aPos.xz*.5+.5; gl_Position=vec4(aPos.xz,0.,1.); }`;
const FS_BLUR = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uMap; uniform vec2 uStep; out vec4 col;
void main(){ vec2 s=vec2(0); float n=0.; for(int i=-8;i<=8;i++){ float x=float(i)/8., w=exp(-x*x*3.); s+=vec2(texture(uMap,vP+uStep*x*.022).r,texture(uMap,vP+uStep*x*.085).g)*w; n+=w; } col=vec4(s/n,0.,1.); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec4 uArea; out vec2 vP; void main(){ vP=aPos.xz; gl_Position=uVP*vec4(uArea.x+aPos.x*uArea.z,0.,uArea.y+aPos.z*uArea.w,1.); }`;
const FS_FLOOR = `#version 300 es
precision highp float; in vec2 vP; uniform sampler2D uMap; uniform vec3 uInk; uniform float uShade; out vec4 col;
void main(){ vec2 e=smoothstep(vec2(1.),vec2(.86),abs(vP)), m=texture(uMap,vP*.5+.5).rg; float a=(1.-(1.-min(1.,m.r*1.5))*(1.-min(1.,m.g*1.15)))*uShade*e.x*e.y;
  // A grain finer than one step of colour, so that the fade shows no rings.
  a=max(0.,a+(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)*.016*smoothstep(0.,.02,a)); col=vec4(uInk*a,a); }`;
export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

export class FormRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private readonly figure: Figure;
  private readonly body: Body;
  private programs = new Map<string, Prog>();
  private forms = new Map<string, WebGLVertexArrayObject>(); private counts = new Map<WebGLVertexArrayObject, number>();
  private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer; private floorMaps: { tex: WebGLTexture; fbo: WebGLFramebuffer }[] = [];
  private palette: Float32Array;
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 };
  private lost = false;
  look: Look; shape: Shape; scale = 1;
  /** How far the chest is lifted by a breath, in metres. */ breath = 0;
  /** The pose version each view last drew. They are always equal; tests assert it. */
  drawn: number[] = [];
  private shown: Track | null = null;
  private flat?: Float32Array; 
  onLost?: () => void; onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, figure: Figure, body: Body, look: Look, shape: Shape) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.figure = figure; this.body = body; this.look = look; this.shape = shape;
    this.palette = new Float32Array(body.names.length * 16);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear(); this.forms.clear(); this.counts.clear();
    this.quad = this.mesh(plane());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // The floor shadow is drawn small and blurred, so eight bits and a chip's own smoothing are enough.
    this.floorMaps = [0, 1, 2].map((i) => {
      const tex = gl.createTexture()!, fbo = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, FLOOR, FLOOR);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (!i) { const depth = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, FLOOR, FLOOR); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); }
      return { tex, fbo };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }
  /** Makes a build ahead of time. */
  prepare(shape: Shape): void { if (!this.lost) this.form(shape); }
  /** All builds share the skeleton, weights and triangles. */
  private form(shape: Shape): WebGLVertexArrayObject {
    const id = JSON.stringify(shape), hit = this.forms.get(id); if (hit) return hit;
    const gl = this.gl, f = buildSurface(this.figure, this.body.names, shape), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    const put = (at: number, n: number, b: WebGLBuffer) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); };
    const own = (data: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    put(0, 3, own(f.pos as BufferSource)); put(3, 3, own(f.nor as BufferSource)); put(5, 4, own(f.extra as BufferSource));
    own(f.part as BufferSource); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.UNSIGNED_BYTE, false, 0, 0);
    own(f.bones as BufferSource); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    own(f.weights as BufferSource); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.counts.set(vao, f.indices.length);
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

  /** How the camera frames the whole rep. Runs when the pose on screen changes exercise, never before. */
  private setTrack(track: Track): void {
    this.shown = track;
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.2; b.z0 -= 0.14; b.z1 += 0.16; b.r += 0.14;
    this.bounds = b;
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

  /** Distance at which the whole rep fits this view. */
  fit(v: View): number {
    const b = this.bounds, fov = FOV, aspect = v.w / v.h, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw);
    const depth = (b.z1 - b.z0) / 2, wide = Math.abs(cz) * b.r + Math.abs(cy) * depth, tall = (b.y1 - b.y0) / 2 * Math.cos(v.pitch) + Math.abs(Math.sin(v.pitch)) * Math.max(depth, b.r);
    const back = Math.abs(cz) * depth + Math.abs(cy) * b.r;
    return (Math.max(tall, wide / aspect) / Math.tan(fov / 2) + back * 0.6) * 1.07;
  }
  camera(v: View): { vp: M4; eye: number[] } {
    const b = this.bounds, fov = FOV, aspect = v.w / v.h, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw), dist = (v.distance ?? this.fit(v)) / v.zoom;
    const c = v.focus ?? [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], cp = Math.cos(v.pitch);
    const eye = [c[0] + cy * cp * dist, c[1] + Math.sin(v.pitch) * dist, c[2] + cz * cp * dist];
    const lens = perspective(fov, aspect, Math.max(0.1, dist - 5), dist + 9); lens[9] -= 2 * (v.rise ?? 0); lens[8] -= 2 * (v.shift ?? 0);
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
  /** The nearest point of the body under a canvas position, or -1. A larger step looks at fewer points. `within` is in metres on the body, so a small body is not searched too widely. */
  pick(x: number, y: number, view: View, step = 1, within?: number): number {
    const { vp } = this.camera(view), p = [0, 0, 0], metre = Math.hypot(vp[1], vp[5], vp[9]) * view.h / 2; let best = -1, near = Infinity;
    for (let v = 0; v < this.figure.count; v += step) {
      this.posed(v, p); const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      const dx = view.x + ((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * 0.5 + 0.5) * view.w - x, dy = view.y + (0.5 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * 0.5) * view.h - y, d = Math.hypot(dx, dy);
      if (d < (within === undefined ? 9 * Math.sqrt(step) : within * metre / w) && w + d * 0.006 < near) { near = w + d * 0.006; best = v; }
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
      const look = this.look, body = this.form(this.shape), cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm3([-0.46 * cy + 0.52 * sy, 0.84, 0.46 * sy + 0.52 * cy]);
      const svp = this.shadow(body, L), under = v.pitch > -0.02, area = under ? this.near(body) : [];
      gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      const { vp, eye } = this.camera(v);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (under) this.floor(area, vp, look);
      const surf = this.program('body', VS, FS_BODY); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L); gl.uniform1i(surf.u('uSM'), 1);
      for (const [n, c] of [['uSkin', look.skin], ['uSkinShade', look.skinShade], ['uLip', look.lip], ['uHair', look.hair], ['uHairSide', look.hairSide], ['uBrow', look.brow], ['uWhite', look.white], ['uIris', look.iris], ['uLash', look.lash], ['uTop', look.top], ['uTrousers', look.trousers], ['uShoe', look.shoe], ['uSole', look.sole], ['uSock', look.sock], ['uShade', look.shadeTint], ['uRim', look.rim]]) gl.uniform3fv(surf.u(n), rgb(c));
      gl.uniform1f(surf.u('uBreath'), this.breath);
      this.draw(surf, body, vp, svp);
      this.drawn[vi] = frame.version;
    });
    this.drawn.length = views.length;
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }
  /** Draws the shadow map for one lamp, fitted round the whole repetition. It only shades the body itself. */
  private shadow(body: WebGLVertexArrayObject, L: number[]): M4 {
    const gl = this.gl, b = this.bounds, wide = b.r, c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-wide, wide]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.scissor(0, 0, SHADOW, SHADOW); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS, FS_FLAT); gl.useProgram(cast.p); this.draw(cast, body, svp, svp);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private jointAt(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }
  private draw(p: Prog, body: WebGLVertexArrayObject, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, this.counts.get(body)!, gl.UNSIGNED_INT, 0);
  }
  /** How near the body comes to the floor, seen from below and blurred. Returns the middle and half the size of the patch of floor it covers. */
  private near(body: WebGLVertexArrayObject): number[] {
    const gl = this.gl, b = this.bounds, area = [0, (b.z0 + b.z1) / 2, b.r + 0.35, (b.z1 - b.z0) / 2 + 0.35], [cx, cz, w, d] = area, H = 2.4, [map, side, done] = this.floorMaps;
    // Straight up from the floor: across is x, up the picture is z, and depth is height.
    const up = new Float32Array([1 / w, 0, 0, 0, 0, 0, 2 / H, 0, 0, 1 / d, 0, 0, -cx / w, -cz / d, -0.98, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.fbo); gl.viewport(0, 0, FLOOR, FLOOR); gl.scissor(0, 0, FLOOR, FLOOR); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const cast = this.program('near', VS, FS_NEAR); gl.useProgram(cast.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex); this.draw(cast, body, up, up);
    const blur = this.program('blur', VS_FULL, FS_BLUR); gl.useProgram(blur.p); gl.uniform1i(blur.u('uMap'), 2); gl.activeTexture(gl.TEXTURE2); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.quad.vao);
    for (const [from, to, x, y] of [[map, side, 1 / w, 0], [side, done, 0, 1 / d]] as const) { gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo); gl.bindTexture(gl.TEXTURE_2D, from.tex); gl.uniform2f(blur.u('uStep'), x, y); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, done.tex); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST);
    return area;
  }
  private floor(area: number[], vp: M4, look: Look): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR); gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniform4fv(p.u('uArea'), area); gl.uniform1i(p.u('uMap'), 2); gl.uniform3fv(p.u('uInk'), rgb(look.shadow)); gl.uniform1f(p.u('uShade'), look.shade);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
