// Draws one pose on a clear canvas: a dressed person in even daylight, the weights, and a soft shadow where they meet the
// floor. Nothing else is painted, so the page shows through. WebGL2, so web only.
// Skinning, equipment and framing are adapted from the motion engine's reference view.
import type { Body } from '../../../shared/figure3d/body';
import { PLATE, STRIDE, type Track } from '../../../shared/figure3d/track';
import type { Figure } from './asset';
import type { Chair } from './clips';
import { rgb, type Look } from './look';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './mat';
import { dressGLSL, EYE, LEDGE, SHOE_TOP, SHORTS_HEM, SOCK_TOP, SWELL, swell, type Surface } from './surface';

export type View = { yaw: number; pitch: number; zoom: number };
type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.24;
const SHADOW = 2048, CONTACT = 512;
const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
/**
 * How much of the key light reaches a point of the shadow map. The depths are compared here rather than by the graphics chip,
 * because Safari on some iPhone chips answers "in shadow" for everything when the chip is asked.
 */
const LIT = `
float open1(vec2 u, float z){ return step(z,texture(uSM,u).r); }
float lit(vec3 q){ vec2 p=q.xy*SIDE-.5, f=fract(p), a=(floor(p)+.5)/SIDE; float e=1./SIDE; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }
float shade(vec4 at, float slack){ vec3 q=at.xyz/at.w*.5+.5; q.z-=slack; float s=lit(q); for(int k=0;k<8;k++){ float a=float(k)*2.399, r=.0011+.00042*float(k); s+=lit(q+vec3(cos(a)*r,sin(a)*r,0)); } return s/9.; }`.replaceAll('SIDE', SHADOW.toFixed(1));
/** Colours are mixed as light, then bent back for the screen. */
const LIGHT = `
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 out1(vec3 c){ c=max(c,0.); return pow(c*(1.+c*.06)/(1.+c*.12),vec3(1./2.2)); }
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra; layout(location=4) in vec3 aRest;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2];
out vec3 vPos, vNor, vRest; out float vAo, vCloth, vArm, vHead; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vec3 at=aPos; vPos=vec4(at,1.)*m; vNor=normalize(vec4(aNor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 c=(vec3(abs(at.x),at.yz)-SWELL_AT)/SWELL_SIZE, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/SWELL_SIZE*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m;
    vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // Averaging matrices flattens a twisted limb. The forearm turns its palm by up to 160 degrees, so there the rotations are
  // averaged instead. Its core stays on the straight line from elbow to wrist (uFore): the two forearm bones turn about
  // different centres, and averaging where they put it would bow the arm outward.
  if(aExtra.z>.5){
    vec3 side=vec3(aPos.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aPos.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,aNor),k)); } }
  // Skin that lies against skin at rest is open to the light once the bones that hold it turn apart, as in a lifted arm's pit.
  // Averaging turns that disagree shrinks the matrix, so its size tells how far apart they are.
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  vRest=aRest; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)); vCloth=aExtra.y; vArm=aExtra.z; vHead=aExtra.w; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vCloth, vArm, vHead; in vec4 vShadow;
uniform vec3 uEye, uL, uSkin, uHair, uBrow, uTee, uShorts, uSock, uShoe, uSole, uPage; uniform float uRim; uniform sampler2D uSM; out vec4 col;
DRESS
${LIT}${LIGHT}
/** 1 inside a line, 0 outside it, one pixel soft. */
float into(float d){ float w=min(fwidth(d)*.8,.003)+.0002; return 1.-smoothstep(-w,w,d); }
float soft(float d, float w){ return 1.-smoothstep(-w,w,d); }
/** Grain that turns into its own average once it is finer than a pixel. */
float grain(vec3 q){ vec3 w=fwidth(q); return mix(noise(q),.5,smoothstep(.35,1.1,max(w.x,max(w.y,w.z)))); }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor);
  float dTee=teeAt(p,vArm,vHead), tee=into(dTee-LEDGE), dShort=HEM-p.y, body=step(vArm,.5)*step(vHead,.5), shorts=into(dShort-LEDGE)*body*step(p.y,1.), dHair=hairAt(p), shoe=into(p.y-.0005-SHOE), sock=into(p.y-SOCK)*(1.-shoe);
  float hair=vHead>.5?soft(dHair+.009*(grain(p*vec3(420.,120.,420.))-.5),.007)*(1.-.35*smoothstep(-.012,.004,dHair)):0., cloth=max(tee,shorts);
  vec3 skin=lin(uSkin)*(.94+.12*noise(p*38.)), base=skin; float gloss=.05;
  if(vHead>.5&&p.z>.055){
    // A quiet, real face: eyes in their own sockets, grey brows, the lips a shade deeper than the skin.
    vec2 q=vec2(abs(p.x),p.y)-EYE.xy, ey=vec2(p.x-sign(p.x)*EYE.x,q.y); float lid=max(abs(q.y+.0004)-.0039*(1.-pow(clamp(abs(q.x)/.0135,0.,1.),2.2)),abs(q.x)-.0135);
    base=mix(base,skin*vec3(.74,.62,.58),(1.-smoothstep(.3,1.,length(q/vec2(.021,.0125))))*.55);
    vec3 eye=mix(lin(vec3(.80,.77,.73)),lin(vec3(.30,.27,.22)),soft(length(ey-vec2(0.,.0004))-.0050,.0007)); eye=mix(eye,vec3(.012),soft(length(ey-vec2(0.,.0004))-.0022,.0006)); eye*=mix(.5,1.,smoothstep(.0045,.0005,q.y)); base=mix(base,eye,soft(lid,.0006));
    base=mix(base,skin*vec3(.30,.22,.2),soft(abs(lid-.0004)-.0007,.0007)*smoothstep(-.001,.002,q.y)*.8);
    float brow=max(abs(q.y-.0205+9.*(q.x-.004)*(q.x-.004)-.05*q.x)-.0029*(1.-.5*smoothstep(0.,.02,q.x)),abs(q.x-.001)-.0185); base=mix(base,lin(uBrow),soft(brow,.0022)*(.55+.4*grain(p*vec3(700.,240.,300.)))*.8);
    vec2 m=vec2(p.x,p.y-1.5035); float lips=length(vec2(m.x/.0235,m.y/.0068))-1.; base=mix(base,skin*vec3(.80,.56,.53),(1.-smoothstep(-.45,.25,lips))*.6); base=mix(base,skin*vec3(.40,.26,.24),soft(max(abs(m.y-3.2*m.x*m.x+.0006)-.0004,abs(m.x)-.0215),.0008)*.75);
    // The lines a face has by sixty: beside the mouth, across the forehead, under the eyes. Faint, and only shade.
    float ax=abs(p.x), smile=soft(abs(ax-.0245-.42*(1.527-p.y)+3.*(p.y-1.515)*(p.y-1.515))-.0003,.0026)*smoothstep(1.492,1.503,p.y)*smoothstep(1.541,1.528,p.y);
    float brow2=(soft(abs(p.y-1.6215-.9*ax*ax),.0016)+.8*soft(abs(p.y-1.6125-1.4*ax*ax),.0015))*smoothstep(.042,.02,ax), bag=soft(abs(q.y+.0125-9.*q.x*q.x)-.0002,.0018)*smoothstep(.017,.006,abs(q.x)), crow=soft(abs(abs(q.y-.001)-.0035-.25*(q.x-.018))-.0001,.0011)*smoothstep(.0165,.019,q.x)*smoothstep(.029,.023,q.x);
    base*=1.-vec3(.18,.23,.25)*(smile*1.25+brow2*.55+bag*.8+crow*.6);
    // Closely shaved: a slightly cooler jaw.
    base=mix(base,base*vec3(.86,.88,.92),smoothstep(1.522,1.496,p.y)*.35);
  }
  // Greying hair, darker at the nape and lighter at the temples.
  float strand=.6*grain(p*vec3(900.,220.,900.))+.4*grain(p*vec3(260.,70.,260.)); vec3 grey=lin(uHair)*mix(.62,1.28,strand)*mix(.72,1.1,smoothstep(1.52,1.66,p.y)*.5+.5*smoothstep(.03,.07,abs(p.x))); base=mix(base,grey,hair);
  vec3 weave=vec3(.95+.1*grain(p*vec3(260.,520.,260.)));
  vec3 shirt=lin(uTee)*weave, short1=lin(uShorts)*weave;
  // Collar, sleeve and hem are stitched a shade deeper; the ledge below a hem is the shadow inside the cloth.
  shirt*=1.-.16*into(abs(dTee+.0075)-.0075)*step(vArm,.5)*step(1.25,p.y); shirt*=1.-.2*soft(abs(dTee+.017)-.0006,.0008)*(1.-step(vArm,.5)*step(1.25,p.y)); shirt*=mix(1.,.38,smoothstep(0.,.002,dTee));
  short1*=1.-.22*soft(abs(dShort+.019)-.0006,.0008); short1*=mix(1.,.38,smoothstep(0.,.002,dShort)); short1*=1.-.3*soft(abs(abs(p.z+.004)-.0)-.0006,.0009)*step(.1,abs(p.x));
  base=mix(base,short1,shorts); base=mix(base,shirt,tee);
  base=mix(base,lin(uSock)*(.9+.2*grain(p*vec3(300.,900.,300.))),sock);
  // A plain walking shoe: upper, laces, a toe seam, a pale midsole on a dark tread.
  if(p.y<.12){ vec2 q=onShoe(p); float on=q.y+.002, sole=into(p.y-.0245-.004*smoothstep(.02,-.03,q.x)), tongue=soft(max(abs(on)-.017-.05*max(0.,.1-q.x),abs(q.x-.115)-.045),.0015)*step(.045,p.y), lace=tongue*soft(abs(fract(q.x*62.)-.5)-.2,.08);
    float seam=soft(abs(q.x-.178+9.*on*on)-.0005,.0009)+soft(abs(q.x-.035-.5*(p.y-.02))-.0005,.0009)*step(p.y,.09); vec3 leather=lin(uShoe)*(1.-.35*tongue)*(1.-.22*seam); leather=mix(leather,lin(uSole)*.96,lace);
    leather=mix(leather,lin(uSole)*(1.-.18*soft(abs(p.y-.0235)-.0007,.001)),sole); leather*=1.-.45*smoothstep(.006,.001,p.y); base=mix(base,leather,shoe); }
  float skinny=1.-max(max(cloth,hair),max(shoe,sock)), solid=mix(vAo,1.,max(shoe,.5*cloth));
  // Loose cloth has soft folds that a scanned body does not.
  if(cloth>0.){ vec3 s=p*vec3(16.,9.,16.)+vec3(0.,p.x*6.,0.); float e=.35, n0=noise(s); vec3 g=vec3(noise(s+vec3(e,0,0))-n0,noise(s+vec3(0,e,0))-n0,noise(s+vec3(0,0,e))-n0)/e; N=normalize(N-.2*cloth*(g-N*dot(g,N))); }
  float open=mix(1.,shade(vShadow,.0014),smoothstep(-.02,.25,dot(N,uL))), ao=mix(.38,1.,smoothstep(-.1,.8,solid)), l=dot(N,uL), f=1.-max(dot(N,V),0.);
  // Bare skin just below a hem lies in the shade of the cloth.
  ao*=1.-.34*skinny*exp(-max(dShort,0.)/.02)*body*step(p.y,HEM)-.3*skinny*exp(-max(dTee,0.)/.016)*step(vHead,.5);
  // Light goes a little way into skin, red furthest, so its shade stays warm.
  vec3 wrap=mix(vec3(.16),vec3(.42,.24,.18),skinny), key=clamp((l+wrap)/(1.+wrap),0.,1.); key*=mix(mix(vec3(.10),vec3(.22,.12,.10),skinny),vec3(1.),open);
  vec3 page=lin(uPage), sky=vec3(.90,.95,1.), ground=mix(vec3(.50,.47,.43),page,.45); vec3 around=mix(ground,sky,smoothstep(-.9,.9,N.y))*ao;
  float fill=max(dot(N,normalize(vec3(-uL.x,.25,-uL.z)+V*.9)),0.);
  vec3 c=base*(vec3(1.0,.965,.91)*1.18*key*mix(.8,1.,ao)+around*.44+fill*.16*ao*vec3(.95,.98,1.));
  vec3 H=normalize(uL+V); c+=vec3(1.,.98,.95)*(pow(max(dot(N,H),0.),mix(9.,22.,skinny))*open*mix(.012,gloss*.75,skinny))*ao;
  c+=(uRim*vec3(.62,.78,.74)*(.3+.7*smoothstep(-.3,.8,N.y))+.02)*pow(f,3.5)*ao;
  col=vec4(out1(c),1.);
}`.replace('DRESS', () => dressGLSL).replaceAll('LEDGE', LEDGE.toFixed(4)).replaceAll('HEM', SHORTS_HEM.toFixed(4)).replaceAll('SHOE)', `${SHOE_TOP.toFixed(4)})`).replaceAll('SOCK)', `${SOCK_TOP.toFixed(4)})`).replaceAll('EYE.xy', `vec2(${EYE.slice(0, 2).map((x) => x.toFixed(4))})`).replaceAll('EYE.x', EYE[0].toFixed(4));
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos, vOwn; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; vOwn=aPos; mat3 m=mat3(uM); vNor=normalize(m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos, vOwn; in vec4 vShadow; uniform vec3 uColor, uL, uEye, uPage; uniform float uAlpha, uGloss, uRim, uWood; uniform sampler2D uSM; out vec4 col;${LIT}${LIGHT}
void main(){ vec3 N=normalize(vNor), V=normalize(uEye-vPos), H=normalize(uL+V), base=lin(uColor)*(.93+.14*noise(vPos*170.));
  // Wood shows its grain along the length of each part, faintly.
  if(uWood>.5){ vec3 q=vOwn.y>.4&&vOwn.y<.452?vOwn*vec3(130.,20.,7.):vOwn*vec3(120.,6.,120.); base=lin(uColor)*(.86+.18*noise(q)+.1*noise(q*vec3(3.1,1.7,3.1))); }
  float s=mix(1.,shade(vShadow,.002),smoothstep(-.02,.25,dot(N,uL))), f=pow(1.-max(dot(N,V),0.),4.);
  vec3 ground=mix(vec3(.50,.47,.43),lin(uPage),.45), c=base*(1.18*clamp((dot(N,uL)+.12)/1.12,0.,1.)*mix(.12,1.,s)+mix(ground,vec3(.9,.95,1.),smoothstep(-.9,.9,N.y))*.46);
  c+=uGloss*(pow(max(dot(N,H),0.),26.)*s+.35*pow(max(dot(N,H),0.),6.)*s)+(.03+.5*uRim*step(0.,N.y))*f; col=vec4(out1(c)*uAlpha,uAlpha); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec4 uBox; out vec2 vU; void main(){ vU=aPos.xz*.5+.5; gl_Position=uVP*vec4(uBox.x+aPos.x*uBox.z,0.,uBox.y+aPos.z*uBox.w,1.); }`;
/** The floor is seen from below: the closer something is to it, the darker and sharper the shadow. */
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vU; uniform sampler2D uTop; uniform vec3 uInk; uniform vec4 uBox; uniform float uShade, uHigh; out vec4 col;
float near(vec2 u, float fall){ float d=texture(uTop,u).r; return d>.9999?0.:exp(-d*uHigh/fall); }
void main(){ vec2 m=.5/uBox.zw; float tight=0., wide=0., nt=0., nw=0.;
  for(int i=0;i<56;i++){ float r=sqrt((float(i)+.5)/56.), a=float(i)*2.39996; vec2 d=vec2(cos(a),sin(a))*r; float w=1.-r*r*.8; tight+=near(vU+d*.035*m,.05)*w; nt+=w; wide+=near(vU+d*.17*m,.38)*w; nw+=w; }
  vec2 e=min(vU,1.-vU); float a=clamp(1.35*tight/nt+.55*wide/nw,0.,1.)*uShade*smoothstep(0.,.08,min(e.x,e.y)); a+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; a=max(a,0.); col=vec4(uInk*a,a); }`;

type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };
export type Posed = { track: Track; row: Float32Array; chair?: Chair | null };

export class FigureRenderer {
  readonly canvas: HTMLCanvasElement; scale = 1; onRestored?: () => void;
  private gl!: WebGL2RenderingContext; private readonly figure: Figure; private readonly body: Body;
  private readonly programs = new Map<string, Prog>(); private readonly bounds = new WeakMap<Track, Bounds>();
  private form!: WebGLVertexArrayObject; private rod!: Mesh; private bell!: Mesh; private plate!: Mesh; private box!: Mesh; private quad!: Mesh; private chair!: Mesh;
  private boneTex!: WebGLTexture; private key!: { tex: WebGLTexture; fbo: WebGLFramebuffer }; private top!: { tex: WebGLTexture; fbo: WebGLFramebuffer };
  private readonly palette: Float32Array; private readonly surface: Surface; private lost = false;
  private readonly fore = new Float32Array(12); private readonly swell = new Float32Array(6);

  constructor(canvas: HTMLCanvasElement, surface: Surface, body: Body) {
    if (surface.figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.body = body; this.palette = new Float32Array(body.names.length * 16); this.surface = surface; this.figure = surface.figure;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { try { this.build(); this.lost = false; this.onRestored?.(); } catch { /* The page keeps its words. */ } });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear();
    const { figure, surface } = this, buffer = (data: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    this.form = gl.createVertexArray()!; gl.bindVertexArray(this.form);
    [[0, 3, surface.pos], [3, 3, surface.nor], [4, 3, surface.rest], [5, 4, surface.extra]].forEach(([at, n, data]) => { buffer(data as BufferSource); gl.enableVertexAttribArray(at as number); gl.vertexAttribPointer(at as number, n as number, gl.FLOAT, false, 0, 0); });
    buffer(figure.bones as BufferSource); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    buffer(figure.weights as BufferSource); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices as BufferSource, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.rod = this.mesh(lathe([[-1, 0], [-1, 1], [1, 1], [1, 0]], 24)); this.box = this.mesh(cube()); this.chair = this.mesh(chairMesh()); this.quad = this.mesh({ v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] });
    // Cast iron has worn edges and a raised hub, never a sharp cylinder.
    this.bell = this.mesh(lathe([[-1, 0], [-1, 0.72], [-0.9, 0.9], [-0.68, 1], [0.68, 1], [0.9, 0.9], [1, 0.72], [1, 0.36], [0.88, 0.32], [0.88, 0]], 36));
    this.plate = this.mesh(lathe([[-0.62, 0], [-0.62, 0.16], [-1, 0.18], [-1, 0.3], [-0.6, 0.36], [-0.6, 0.82], [-1, 0.87], [-1, 0.97], [-0.7, 1], [0.7, 1], [1, 0.97], [1, 0.87], [0.6, 0.82], [0.6, 0.36], [1, 0.3], [1, 0.18], [0.62, 0.16], [0.62, 0]], 56));
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const depth = (size: number) => {
      const tex = gl.createTexture()!, fbo = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { tex, fbo };
    };
    this.key = depth(SHADOW); this.top = depth(CONTACT);
    // Every shader is made here, so a device that cannot run one is known before anything is on the page.
    this.program('depth', VS, FS_FLAT); this.program('prop-depth', VS_PROP, FS_FLAT); this.program('floor', VS_FLOOR, FS_FLOOR); this.program('body', VS, FS_BODY); this.program('prop', VS_PROP, FS_PROP);
  }
  private mesh(m: { v: number[]; i: number[] }): Mesh {
    const gl = this.gl, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, count: m.i.length };
  }
  private program(id: string, vs: string, fs: string): Prog {
    const hit = this.programs.get(id); if (hit) return hit;
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getShaderInfoLog(sh)}`); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${id}: ${gl.getProgramInfoLog(p)}`);
    const cache = new Map<string, WebGLUniformLocation | null>(), out: Prog = { p, u: (n) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; } };
    this.programs.set(id, out); return out;
  }

  /** The room the whole rep needs, the full bar included, so nothing is ever cut off at the edge of the picture. */
  private boundsOf({ track, chair }: Posed): Bounds {
    const hit = this.bounds.get(track); if (hit) return hit;
    const b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
    for (let s = 0; s < track.samples; s += 6) for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
    // Joints sit inside the body: allow for the skull, hands and soft tissue around them.
    b.y1 += 0.17; b.z0 -= 0.13; b.z1 += 0.14; b.r += 0.12;
    if (track.bells) { b.z0 -= 0.06; b.z1 += 0.06; }
    // Lying down, the skull reaches further past its joint along the floor than up.
    if (track.exercise.root.mode === 'bench') b.z0 -= 0.07;
    if (track.hasBar) { let high = 0; for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; high = Math.max(high, track.data[o + 1]); b.z0 = Math.min(b.z0, track.data[o + 2] - 0.24); b.z1 = Math.max(b.z1, track.data[o + 2] + 0.24); } b.y1 = Math.max(b.y1, high + 0.24); b.r = Math.max(b.r, 1.08); }
    if (chair) for (const x of [-0.23, 0.23]) for (const z of [0.02, -0.5]) { const [p, q] = standing(chair, x, z); b.r = Math.max(b.r, Math.abs(p) + 0.02); b.z0 = Math.min(b.z0, q - 0.02); b.z1 = Math.max(b.z1, q + 0.02); b.y1 = Math.max(b.y1, 0.9); }
    this.bounds.set(track, b); return b;
  }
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
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }
  private camera(posed: Posed, v: View, aspect: number): { vp: M4; eye: number[] } {
    const b = this.boundsOf(posed), cy = Math.sin(v.yaw), cz = Math.cos(v.yaw), depth = (b.z1 - b.z0) / 2, cp = Math.cos(v.pitch);
    const wide = Math.abs(cz) * b.r + Math.abs(cy) * depth, tall = (b.y1 - b.y0) / 2 * cp + Math.abs(Math.sin(v.pitch)) * (Math.abs(cz) * depth + Math.abs(cy) * Math.min(0.5, b.r)), back = Math.abs(cz) * depth + Math.abs(cy) * b.r;
    const dist = (Math.max(tall, wide / aspect) / Math.tan(FOV / 2) + back * 0.6) * 1.04 / v.zoom, c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2];
    const eye = [c[0] + cy * cp * dist, c[1] + Math.sin(v.pitch) * dist, c[2] + cz * cp * dist];
    return { vp: mulM(perspective(FOV, aspect, Math.max(0.1, dist - 5), dist + 9), lookAt(eye, c)), eye };
  }

  /** Draws the figure, filling the canvas. */
  render(posed: Posed, v: View, look: Look, page: string): void {
    const { track, row } = posed;
    const gl = this.gl; if (this.lost) return;
    const W = Math.round(this.canvas.clientWidth * this.scale), H = Math.round(this.canvas.clientHeight * this.scale); if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.writePose(row); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
    // Daylight from the upper left of whoever looks. It goes round with the camera, so the side you look at is always lit.
    const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm3([-0.52 * cy + 0.62 * sy, 0.86, 0.52 * sy + 0.62 * cy]);
    const b = this.boundsOf(posed), reach = Math.max(b.r, track.hasBar ? 1.34 : 0, track.hasFixedBar ? 0.78 : 0), c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], from = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-reach, reach]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(from[0] * x + from[4] * y + from[8] * z + from[12])); Y = Math.max(Y, Math.abs(from[1] * x + from[5] * y + from[9] * z + from[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), from); this.cast(this.key.fbo, SHADOW, svp, posed, L);
    // From straight below: how high everything stands above the floor.
    const box = [0, c[2], reach + 0.35, (b.z1 - b.z0) / 2 + 0.35], high = b.y1 + 0.1, below = new Float32Array([1 / box[2], 0, 0, 0, 0, 0, 2 / high, 0, 0, 1 / box[3], 0, 0, 0, -box[1] / box[3], -1, 1]);
    this.cast(this.top.fbo, CONTACT, below, posed, L);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.key.tex); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.top.tex); gl.activeTexture(gl.TEXTURE0);
    const { vp, eye } = this.camera(posed, v, W / H);
    const floor = this.program('floor', VS_FLOOR, FS_FLOOR); gl.useProgram(floor.p); gl.uniformMatrix4fv(floor.u('uVP'), false, vp); gl.uniform1i(floor.u('uTop'), 2); gl.uniform4fv(floor.u('uBox'), box); gl.uniform1f(floor.u('uHigh'), high); gl.uniform3fv(floor.u('uInk'), rgb(look.shadow)); gl.uniform1f(floor.u('uShade'), look.shade);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
    const surf = this.program('body', VS, FS_BODY); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L); gl.uniform1i(surf.u('uSM'), 1); gl.uniform1f(surf.u('uRim'), look.rim); gl.uniform3fv(surf.u('uPage'), rgb(page));
    for (const [n, hex] of [['uSkin', look.skin], ['uHair', look.hair], ['uBrow', look.brow], ['uTee', look.tee], ['uShorts', look.shorts], ['uSock', look.sock], ['uShoe', look.shoe], ['uSole', look.sole]]) gl.uniform3fv(surf.u(n), rgb(hex));
    this.draw(surf, vp, svp); this.props(posed, vp, svp, L, eye, look, page); gl.bindVertexArray(null);
  }
  /** Fills a depth map with everything that can cast a shadow. */
  private cast(fbo: WebGLFramebuffer, size: number, vp: M4, posed: Posed, L: number[]): void {
    const gl = this.gl; for (const unit of [gl.TEXTURE1, gl.TEXTURE2]) { gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, null); } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, size, size); gl.clear(gl.DEPTH_BUFFER_BIT);
    const p = this.program('depth', VS, FS_FLAT); gl.useProgram(p.p); this.draw(p, vp, vp); this.props(posed, vp, vp, L, [0, 0, 0], null, '#ffffff');
  }
  private jointAt(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }
  private draw(p: Prog, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(this.form); gl.drawElements(gl.TRIANGLES, this.figure.indices.length, gl.UNSIGNED_INT, 0);
  }
  private props({ track, row, chair }: Posed, vp: M4, svp: M4, L: number[], eye: number[], look: Look | null, page: string): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, depth = !look, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP), x = track.bones * STRIDE; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform3fv(p.u('uPage'), rgb(page)); gl.uniform1f(p.u('uRim'), look?.rim ?? 0);
    type Part = 'steel' | 'iron' | 'pad' | 'frame' | 'wood'; const put = (m: Mesh, mat: M4, part: Part, alpha = 1) => { gl.uniform3fv(p.u('uColor'), look ? rgb(look[part]) : [0, 0, 0]); gl.uniform1f(p.u('uGloss'), part === 'steel' ? 0.3 : part === 'iron' ? 0.05 : 0.02); gl.uniform1f(p.u('uAlpha'), alpha); gl.uniform1f(p.u('uWood'), part === 'wood' ? 1 : 0); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    const X = [1, 0, 0], late: (() => void)[] = [];
    if (track.hasBar) {
      const [y, z] = [row[x + 1], row[x + 2]];
      // The bar curves from the hands out; sleeves and plates tilt with it.
      const bend = row[x + 23], drop = (at: number) => { const k = Math.max(0, Math.abs(at) - 0.18) / 0.52; return bend * k * k * (1.5 - 0.5 * Math.min(k, 1)); };
      const cuts = [-0.66, -0.5, -0.34, -0.18, 0.18, 0.34, 0.5, 0.66];
      for (let i = 0; i + 1 < cuts.length; i += 1) { const [a, b] = [cuts[i], cuts[i + 1]], ya = y - drop(a), yb = y - drop(b), l = Math.hypot(b - a, yb - ya); put(this.rod, placeAlong([(a + b) / 2, (ya + yb) / 2, z], [(b - a) / l, (yb - ya) / l, 0], [l / 2 + 0.001, 0.0145, 0.0145]), 'steel'); }
      // From the side a plate would hide the lift, so it thins as the camera comes round.
      const side = Math.abs(eye[0]) / (Math.hypot(eye[0], eye[1] - y, eye[2] - z) || 1), a = depth ? 1 : 1 - 0.8 * smooth(0.74, 0.97, side);
      for (const s of [-1, 1]) {
        const tilt = (drop(0.7) - drop(0.64)) / 0.06, N = norm3([s, -tilt, 0]), on = (at: number) => [s * at, y - drop(0.7) - tilt * (at - 0.7), z];
        late.push(() => { put(this.rod, placeAlong(on(0.86), N, [0.2, 0.025, 0.025]), 'steel', a); put(this.rod, placeAlong(on(0.665), N, [0.012, 0.04, 0.04]), 'steel', a); put(this.plate, placeAlong(on(0.70), N, [0.024, PLATE, PLATE]), 'iron', a); put(this.plate, placeAlong(on(0.747), N, [0.02, 0.15, 0.15]), 'iron', a); });
      }
    }
    if (track.hasFixedBar) put(this.rod, placeAlong([0, row[x + 16], row[x + 17]], X, [0.75, 0.016, 0.016]), 'steel');
    for (let i = 0; i < track.bells; i += 1) { const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]]; put(this.rod, placeAlong(at, d, [0.075, 0.0145, 0.0145]), 'steel'); for (const s of [-1, 1]) put(this.bell, placeAlong([at[0] + d[0] * s * 0.101, at[1] + d[1] * s * 0.101, at[2] + d[2] * s * 0.101], d.map((k) => k * s), [0.035, 0.056, 0.056]), 'iron'); }
    if (track.bench) { const { height: h, from, to } = track.bench, c = (from + to) / 2, l = (to - from) / 2; put(this.box, placeAlong([0, h - 0.035, c], X, [0.14, 0.035, l + 0.09]), 'pad'); for (const z of [from + 0.12, to - 0.05]) { put(this.box, placeAlong([0, (h - 0.07) / 2, z], X, [0.025, (h - 0.07) / 2, 0.025]), 'frame'); put(this.box, placeAlong([0, 0.018, z], X, [0.2, 0.018, 0.025]), 'frame'); } }
    if (chair) { const c = Math.cos(chair.turn * Math.PI / 180), n = Math.sin(chair.turn * Math.PI / 180); put(this.chair, new Float32Array([c, 0, -n, 0, 0, chair.seat / 0.45, 0, 0, n, 0, c, 0, chair.at[0], 0, chair.at[1], 1]), 'wood'); }
    if (late.length) { if (!depth) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } for (const f of late) f(); gl.disable(gl.BLEND); }
  }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Turns a profile of [along, out] points about the x axis. Every face keeps its own flat edge, softened by the bevels in the profile. */
function lathe(profile: readonly [number, number][], n: number) {
  const v: number[] = [], i: number[] = [];
  for (let s = 0; s + 1 < profile.length; s += 1) {
    const [[x0, r0], [x1, r1]] = [profile[s], profile[s + 1]], l = Math.hypot(x1 - x0, r1 - r0) || 1, nx = -(r1 - r0) / l, nr = (x1 - x0) / l, o = v.length / 6;
    for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); v.push(x0, c * r0, d * r0, nx, c * nr, d * nr, x1, c * r1, d * r1, nx, c * nr, d * nr); if (k < n) { const q = o + k * 2; i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  }
  return { v, i };
}
/** Where a point of the chair stands in the room. */
const standing = (c: Chair, x: number, z: number): [number, number] => { const a = c.turn * Math.PI / 180; return [c.at[0] + x * Math.cos(a) + z * Math.sin(a), c.at[1] - x * Math.sin(a) + z * Math.cos(a)]; };
/**
 * A plain, solid kitchen chair: square legs, a rail under the seat and two broad slats in a back that leans a little. Its seat
 * is 45 cm high. The middle of the seat's front edge is at zero and the back stands behind it.
 */
function chairMesh() {
  const v: number[] = [], i: number[] = [], EDGE = 0.005;
  /** A block with its edges taken off, so they catch the light as sanded wood does. `lean` moves its top back. */
  const block = (c: number[], h: number[], lean = 0) => {
    for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const b = (a + 1) % 3, d = (a + 2) % 3, o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = [0, 0, 0], n = [0, 0, 0]; x[a] = s * h[a]; x[b] = p * (h[b] - EDGE); x[d] = q * (h[d] - EDGE); n[a] = s; const y = c[1] + x[1]; v.push(c[0] + x[0], y, c[2] + x[2] - lean * Math.max(0, y - 0.45), ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    for (let a = 0; a < 3; a += 1) { const b = (a + 1) % 3, d = (a + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) { const o = v.length / 6; for (const [e, u] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const x = [0, 0, 0], n = [0, 0, 0]; x[a] = e * (h[a] - EDGE); x[b] = s * (h[b] - (u ? EDGE : 0)); x[d] = t * (h[d] - (u ? 0 : EDGE)); n[b] = s * Math.SQRT1_2; n[d] = t * Math.SQRT1_2; const y = c[1] + x[1]; v.push(c[0] + x[0], y, c[2] + x[2] - lean * Math.max(0, y - 0.45), ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
  };
  block([0, 0.434, -0.21], [0.215, 0.016, 0.21]);
  for (const s of [-1, 1]) { block([s * 0.185, 0.209, -0.035], [0.019, 0.209, 0.019]); block([s * 0.185, 0.209, -0.395], [0.019, 0.209, 0.019]); block([s * 0.185, 0.66, -0.4], [0.017, 0.21, 0.015], 0.16); block([s * 0.185, 0.388, -0.215], [0.011, 0.03, 0.161]); block([s * 0.185, 0.16, -0.215], [0.01, 0.014, 0.161]); }
  block([0, 0.388, -0.035], [0.166, 0.03, 0.011]); block([0, 0.388, -0.395], [0.166, 0.03, 0.011]);
  block([0, 0.815, -0.4], [0.17, 0.045, 0.009], 0.16); block([0, 0.655, -0.4], [0.17, 0.03, 0.009], 0.16);
  return { v, i };
}
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
