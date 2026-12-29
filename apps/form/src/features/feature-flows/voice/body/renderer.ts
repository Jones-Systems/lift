// Draws one pose on one canvas: a dressed, evenly lit person with a soft shadow on the floor, and nothing behind them, so
// the colour of the page shows through. WebGL2, so web only.
// Adapted from design/form-figure-engine/view/renderer.ts (skinning, shadow and equipment are the same).
import type { Body } from '../../../shared/figure3d/body';
import { EXTRA, STRIDE, type Track } from '../../../shared/figure3d/track';
import type { PlayerFrame } from '../../../shared/figure3d/player';
import type { Figure } from './asset';
import { dressGLSL, EYE, LOW, SWELL, swell, type Surface } from './surface';
import type { Look } from './looks';
import { lookAt, mulM, ortho, perspective, placeAlong, type M4 } from './mat';

export type View = { /** Device-independent pixels inside the canvas, from the top left. */ x: number; y: number; w: number; h: number; yaw: number; pitch: number; zoom: number; /** Moves the picture up by this share of the view's height, to leave room for words below. */ rise?: number; /** Look here instead of at the middle of the movement. */ focus?: number[]; /** Camera distance, when several views must show the body at one size. See `fit`. */ distance?: number; /** Moves the picture right by this share of the view's width. */ shift?: number };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
/** A long lens: body proportions stay true and the near side does not loom. */
const FOV = 0.27;
const SHADOW = 1024;
/** A short bar with small plates, as people have at home. Radius in metres. */
const HOME_PLATE = 0.165;
/** How fast a shadow fades with the height of what casts it, per metre. */
const CONTACT = 2.1;
/** How far an empty hand opens: 0 is closed round a handle, 1 is as it was sculpted. */
const EASE = 0.8;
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
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=5) in vec4 aExtra; 
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform float uBreath;
out vec3 vPos, vNor, vRest; out float vAo, vShirt, vArm, vHead; out vec4 vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w;
  vec3 at=aPos;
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
  vRest=aPos; vAo=mix(aExtra.x,1.,smoothstep(.0,.35,1.-whole)); vShirt=aExtra.y; vArm=aExtra.z; vHead=aExtra.w; vShadow=uSVP*vec4(vPos+vNor*.007,1.); gl_Position=uVP*vec4(vPos,1.);
}`.replaceAll('SWELL_AT', vec3(SWELL.at)).replaceAll('SWELL_SIZE', vec3(SWELL.size));
// vRest is the body standing still, so clothes and face stay put as it moves.
const FS_BODY = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vPos, vNor, vRest; in float vAo, vShirt, vArm, vHead; in vec4 vShadow;
uniform vec3 uEye, uL, uSkin, uLip, uHair, uHairDark, uBrow, uEyeWhite, uIris, uLash, uShirt, uTrousers, uShoe, uSole, uShade, uRim; uniform sampler2D uSM; out vec4 col;
DRESS
float edge(float at, float x){ float w=fwidth(x)*.8+.0004; return smoothstep(at-w,at+w,x); }
float into(float d){ float w=fwidth(d)*.8+.0004; return 1.-smoothstep(-w,w,d); }
${LIT}
float shade(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0014; float s=lit(q); for(int k=0;k<4;k++) s+=lit(q+vec3(vec2(k%2==0?-1.:1.,k<2?-1.:1.)*.0024,0)); return s/5.; }
float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
/** Fine detail goes before it is smaller than a pixel, so nothing crawls as the body moves. */
float fine(float size){ return 1.-smoothstep(.25,.9,length(fwidth(vRest))/size); }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor), H=normalize(uL+V); float ax=abs(p.x), sh=mix(1.,shade(),smoothstep(0.,.3,dot(N,uL)));
  bool head=vHead>.5, trunk=vArm<.5;
  float shirt=head?0.:into(vShirt), shoe=trunk&&p.y<.4?1.-into(vShirt-LOW):0., trousers=trunk&&!head&&p.y<1.1?(1.-shirt)*(1.-shoe):0., hair=0.;
  vec3 base=uSkin;
  if(head){
    float strand=mix(noise(p*vec3(760.,70.,70.)),noise(p*vec3(90.,90.,760.)),smoothstep(.035,.06,ax))-.5, line=hairAt(p)+(noise(p*600.)-.5)*.003*fine(.002);
    // Short hair thins out at its line instead of ending there.
    hair=1.-smoothstep(-.007,.0015,line); vec3 grey=mix(uHairDark,uHair,clamp(.62+.5*smoothstep(1.66,1.6,p.y)-.35*smoothstep(.02,-.06,p.z)+strand*1.2*fine(.0026),0.,1.)); grey*=.93+.14*noise(p*vec3(120.,45.,45.));
    base*=1.+.05*(noise(p*60.)-.5); base=mix(base,grey,hair*(.86+.14*smoothstep(0.,-.012,line)));
    if(p.z>.05&&hair<.99){
      vec2 q=vec2(ax,p.y)-vec2(EYE).xy;
      // An open eye in its socket: white, iris, pupil, the line of the upper lid, and soft shade round it.
      vec3 face=uSkin*(1.-.13*exp(-dot(q/vec2(.021,.012),q/vec2(.021,.012))));
      face*=1.-.07*exp(-dot((q-vec2(-.002,-.0125))/vec2(.013,.0035),(q-vec2(-.002,-.0125))/vec2(.013,.0035)));
      float lid=q.x/.0136, open=.0043*(1.-lid*lid), inEye=into(max(q.y-open,-q.y-open*.74)); vec2 g=vec2(p.x-sign(p.x)*EYEX,q.y-.0008);
      face=mix(face,uEyeWhite*(.8+.2*smoothstep(.004,-.002,q.y)),inEye); face=mix(face,uIris,inEye*into(length(g)-.0057)); face=mix(face,uLash,inEye*into(length(g)-.0024)); face=mix(face,uEyeWhite,inEye*into(length(g-vec2(-.0016,.0018))-.0008));
      face=mix(face,uLash,into(max(abs(q.y-open)-.0009,ax-EYEX-.0142))*step(-.0142,q.x)*.75);
      // Brows of hair: thick by the nose, thin outward.
      float along=clamp((q.x+.017)/.039,0.,1.), brow=abs(q.y-.0226-.0034*sin(along*2.4)+.0034*along)-.0036*(1.-.75*along)*smoothstep(-.25,.2,along); face=mix(face,uBrow,(1.-smoothstep(-.0016,.0014,brow))*step(0.,along)*step(along,1.)*step(-.0175,q.x)*step(q.x,.022)*.62);
      // The lips have the colour of lips, softly. Lines that years leave: on the forehead, beside the eyes.
      vec2 m=vec2(ax/.0245,(p.y-1.5095)/(p.y>1.5095?.0068:.0088)); face=mix(face,uLip,(1.-smoothstep(.55,1.05,dot(m,m)))*.5);
      float years=smoothstep(.0011,.0,abs(p.y-1.6215-.05*ax))+smoothstep(.0011,.0,abs(p.y-1.632-.03*ax)); face*=1.-.05*years*smoothstep(.036,.02,ax)*fine(.002);
      base=mix(face,base,hair);
    }
  }
  base=mix(base,uTrousers,trousers);
  // A plain low shoe: a pale sole with a fine seam, and laces over the instep.
  if(shoe>0.){ vec3 low=uShoe*(1.-.12*smoothstep(.0014,.0,abs(p.y-.0255))); float sx=ax-.176-.42*(p.z+.02); low=mix(low,uSole,into(max(abs(fract(p.z*62.)-.5)*.0161-.0032,max(abs(sx)-.016,max(-.012-p.z,p.z-.05))))*step(.045,p.y)*.75*fine(.006)); base=mix(base,mix(low,uSole,1.-edge(.0235,p.y)),shoe); }
  // A T-shirt has a ribbed collar and a stitched hem, both only a shade darker.
  float collar=trunk&&p.y>1.33?1.:0.; vec3 knit=uShirt*(1.-.05*collar*step(-.0155,vShirt)-.09*(1.-collar)*(smoothstep(.0012,.0004,abs(vShirt+.0165)))*fine(.004)-.07*collar*smoothstep(.0012,.0004,abs(vShirt+.0155))*fine(.004));
  base=mix(base,knit,shirt);
  float worn=max(max(shoe,hair),max(shirt,trousers));
  // Cloth that stands off the body shades what is just under it.
  float under=(1.-shirt)*(head?0.:1.)*(1.-smoothstep(.0,.016,vShirt))*(collar>.5?.12:.22); under=max(p.y<.5?0.:under,shoe*.34*smoothstep(.02,.0,vShirt-LOW));
  // Light and shade are two tints of the same colour, so nothing on the person ever turns flat grey.
  float d=smoothstep(-.6,.8,dot(N,uL))*mix(.72,1.,sh), ao=smoothstep(-.25,.75,vAo), f=1.-max(dot(N,V),0.);
  vec3 c=base*mix(uShade,vec3(1.05,1.035,1.01),d*mix(.6,1.,ao))*(1.-under);
  c+=uRim*pow(f,3.)*(.22+.2*N.y); c+=pow(max(dot(N,H),0.),14.)*sh*mix(.075,.012,worn);
  col=vec4(c,1.);
}`.replace('DRESS', () => dressGLSL).replaceAll('LOW', LOW.toFixed(4)).replaceAll('EYEX', EYE[0].toFixed(4)).replace('vec2(EYE).xy', `vec2(${EYE.slice(0, 2).map((x) => x.toFixed(4))})`);
const FS_FLAT = `#version 300 es
precision highp float; out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; mat3 m=mat3(uM); vNor=normalize(vec3(dot(m[0],m[0])>0.?m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))):aNor)); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PROP = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 vNor, vPos; in vec4 vShadow; uniform vec3 uColor, uL, uEye; uniform float uFlat, uAlpha, uShadow; uniform sampler2D uSM; out vec4 col;${LIT}
void main(){ vec3 n=normalize(vNor), V=normalize(uEye-vPos); vec3 q=vShadow.xyz*.5+.5; float s=uShadow>0.?mix(1.,lit(vec3(q.xy,q.z-.002)),uShadow):1.; float d=clamp(dot(n,uL)*.6+.4,0.,1.)*mix(.6,1.,s); vec3 c=uColor*mix(.45+.85*d,1.,uFlat)+(1.-uFlat)*.22*pow(max(dot(n,normalize(uL+V)),0.),40.)*s; float rim=pow(1.-abs(dot(n,V)),3.); col=vec4(c,mix(min(1.,uAlpha+rim*.35),1.,step(.99,uAlpha))); }`;
const VS_FLOOR = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*6.,0.,aPos.z*6.)*2.+vec3(uC.x,0.,uC.z); vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
/** What is near the floor darkens it; what is high above it hardly does. That keeps the shadow under the feet and hands. */
const FS_FLOOR = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk; uniform float uShade, uSoft; uniform vec4 uFeet[2]; out vec4 col;${LIT}
void main(){ float r=length(vP), a=0.;
 { vec3 q=vShadow.xyz*.5+.5; float s=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ float z=texture(uSM,q.xy+vec2(x,y)*.0034).r, gap=(q.z-z)*8.; if(gap>.006) s+=exp(-gap*uSoft); } a=s/25.*uShade*(1.-smoothstep(.9,1.8,r)); }
 for(int i=0;i<2;i++){ vec2 d=vP-uFeet[i].xy; float c=(exp(-dot(d,d)*uFeet[i].w)+.45*exp(-dot(d,d)*26.))*uFeet[i].z; a+=c*uShade*(1.-a); }
 col=vec4(uInk*a,a); }`;
export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

export class FormRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private readonly figure: Figure;
  private readonly body: Body;
  private programs = new Map<string, Prog>();
  private readonly surface: Surface; private person!: WebGLVertexArrayObject; private boneBuf!: WebGLBuffer; private weightBuf!: WebGLBuffer; private indexBuf!: WebGLBuffer;
  private cyl!: Mesh; private box!: Mesh; private quad!: Mesh;
  private boneTex!: WebGLTexture; private shadowTex!: WebGLTexture; private shadowFbo!: WebGLFramebuffer;
  private palette: Float32Array;
  private bounds: Bounds = { y0: 0, y1: 1.75, z0: -0.4, z1: 0.4, r: 0.5 };
  private lost = false;
  look: Look; scale = 1;
  /** How far the chest is lifted by a breath, in metres. */ breath = 0;
  /** The pose version each view last drew. They are always equal; tests assert it. */
  drawn: number[] = [];
  private shown: Track | null = null;
  onLost?: () => void; onRestored?: () => void;

  constructor(canvas: HTMLCanvasElement, figure: Figure, body: Body, look: Look, surface: Surface) {
    if (figure.joints.join() !== body.names.join()) throw new Error('The figure does not match the skeleton');
    this.canvas = canvas; this.figure = figure; this.body = body; this.look = look; this.surface = surface;
    this.palette = new Float32Array(body.names.length * 16); this.eased = new Float32Array(body.names.length * STRIDE + EXTRA);
    body.names.forEach((name, bone) => {
      if (!/^(th[ABC]|[imrl]\d)[LR]$/.test(name)) return;
      const hand = body.names.indexOf('hand' + name.slice(-1)), a = figure.bind[hand], b = figure.bind[bone], back = [-a[3], -a[4], -a[5], a[6]];
      this.fingers.push({ bone, hand, at: spin(back, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]), turn: times(back, b.slice(3)) });
    });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; this.onRestored?.(); });
    this.build();
  }
  get ready(): boolean { return !this.lost; }

  private build(): void {
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This device cannot draw 3D');
    this.gl = gl; this.programs.clear();
    const { figure } = this, buffer = (data: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    this.boneBuf = buffer(figure.bones as BufferSource); this.weightBuf = buffer(figure.weights as BufferSource);
    this.indexBuf = gl.createBuffer()!; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, figure.indices as BufferSource, gl.STATIC_DRAW);
    this.cyl = this.mesh(cylinder(40)); this.box = this.mesh(cube()); this.quad = this.mesh(plane()); this.person = this.dressed();
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
  }
  /** The dressed body: points, normals, and the bones that carry each point. */
  private dressed(): WebGLVertexArrayObject {
    const gl = this.gl, { pos, nor, extra } = this.surface, vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    for (const [at, size, data] of [[0, 3, pos], [3, 3, nor], [5, 4, extra]] as const) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boneBuf); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.weightBuf); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bindVertexArray(null);
    return vao;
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
    b.y1 += 0.175; b.z0 -= 0.13; b.z1 += 0.14; b.r += 0.12;
    if (track.hasBar) { let top = 0; for (let s = 0; s < track.samples; s += 6) { const o = s * track.row + track.bones * STRIDE; top = Math.max(top, track.data[o + 1]); b.z0 = Math.min(b.z0, track.data[o + 2] - 0.18); b.z1 = Math.max(b.z1, track.data[o + 2] + 0.18); } b.y1 = Math.max(b.y1, top + 0.18); b.r = Math.max(b.r, 0.62); }
    this.bounds = b;
  }
  /** Brings the framing in line with a frame. `render` does this too; call it first when cameras depend on `fit`. */
  follow(frame: PlayerFrame): void { if (!this.lost && frame.track && frame.track !== this.shown) this.setTrack(frame.track); }

  /** Elbow and wrist centres of both arms in the frame being drawn. */
  private readonly fore = new Float32Array(12);
  /** How far the trapezius swells on each side in the frame being drawn. */
  private readonly swell = new Float32Array(6);
  /** Every finger bone with its hand, and where it lies in the sculpted hand, which is open and at ease. */
  private readonly fingers: { bone: number; hand: number; at: number[]; turn: number[] }[] = [];
  /** An empty hand hangs open. The engine closes every hand round a handle, so without one the fingers are laid back. */
  private readonly eased: Float32Array;
  private ease(row: Float32Array): Float32Array {
    const out = this.eased; out.set(row);
    for (const f of this.fingers) {
      const h = f.hand * STRIDE, o = f.bone * STRIDE, q = [row[h], row[h + 1], row[h + 2], row[h + 3]], p = spin(q, f.at); let t = times(q, f.turn); if (t[0] * row[o] + t[1] * row[o + 1] + t[2] * row[o + 2] + t[3] * row[o + 3] < 0) t = t.map((x) => -x);
      const n = t.map((x, i) => x * EASE + row[o + i] * (1 - EASE)), l = Math.hypot(...n); for (let i = 0; i < 4; i += 1) out[o + i] = n[i] / l;
      for (let i = 0; i < 3; i += 1) out[o + 4 + i] = (row[h + 4 + i] + p[i]) * EASE + row[o + 4 + i] * (1 - EASE);
    }
    return out;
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
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }

  /** Distance at which the whole rep fits this view. */
  fit(v: View): number {
    const b = this.bounds, fov = FOV, aspect = v.w / v.h, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw);
    const depth = (b.z1 - b.z0) / 2, wide = Math.abs(cz) * b.r + Math.abs(cy) * depth, tall = (b.y1 - b.y0) / 2 * Math.cos(v.pitch) + Math.abs(Math.sin(v.pitch)) * Math.max(depth, b.r);
    const back = Math.abs(cz) * depth + Math.abs(cy) * b.r;
    return (Math.max(tall, wide / aspect) / Math.tan(fov / 2) + back * 0.6) * 1.05;
  }
  camera(v: View): { vp: M4; eye: number[] } {
    const b = this.bounds, fov = FOV, aspect = v.w / v.h, cy = Math.sin(v.yaw), cz = Math.cos(v.yaw), dist = (v.distance ?? this.fit(v)) / v.zoom;
    const c = v.focus ?? [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], cp = Math.cos(v.pitch);
    const eye = [c[0] + cy * cp * dist, c[1] + Math.sin(v.pitch) * dist, c[2] + cz * cp * dist];
    const lens = perspective(fov, aspect, Math.max(0.1, dist - 5), dist + 9); lens[9] -= 2 * (v.rise ?? 0); lens[8] -= 2 * (v.shift ?? 0);
    return { vp: mulM(lens, lookAt(eye, c)), eye };
  }

  render(frame: PlayerFrame, views: readonly View[]): void {
    const gl = this.gl, track = frame.track; if (this.lost || !track) return;
    const W = Math.round(this.canvas.clientWidth * this.scale), H = Math.round(this.canvas.clientHeight * this.scale);
    if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.follow(frame); this.writePose(track.exercise.load.kind === 'none' && track.exercise.root.mode === 'stand' ? this.ease(frame.row) : frame.row);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
    views.forEach((v, vi) => {
      const x = Math.round(v.x * this.scale), w = Math.round(v.w * this.scale), h = Math.round(v.h * this.scale), y = H - Math.round(v.y * this.scale) - h;
      if (w < 2 || h < 2) return;
      // The lamp stands to the left of the camera and goes round with it, as in a studio with the figure on a turntable.
      // One lamp lights the body and casts the shadow, so the two always agree and the side you look at is always lit.
      const look = this.look, body = this.person, cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), L = norm3([-0.46 * cy + 0.52 * sy, 0.84, 0.46 * sy + 0.52 * cy]);
      const svp = this.shadow(track, frame.row, body, L);
      gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      const { vp, eye } = this.camera(v);
      if (v.pitch > -0.02) this.floor(track, frame.row, vp, svp, look);
      const surf = this.program('body', VS, FS_BODY); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L); gl.uniform1i(surf.u('uSM'), 1);
      for (const [n, c] of [['uSkin', look.skin], ['uLip', look.lip], ['uHair', look.hair], ['uHairDark', look.hairDark], ['uBrow', look.brow], ['uEyeWhite', look.eyeWhite], ['uIris', look.iris], ['uLash', look.lash], ['uShirt', look.shirt], ['uTrousers', look.trousers], ['uShoe', look.shoe], ['uSole', look.sole], ['uShade', look.shadeTint], ['uRim', look.rim]]) gl.uniform3fv(surf.u(n), rgb(c));
      gl.uniform1f(surf.u('uBreath'), this.breath);
      this.draw(surf, body, vp, svp);
      this.props(track, frame.row, vp, svp, L, eye, look);
      this.drawn[vi] = frame.version;
    });
    this.drawn.length = views.length;
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }
  /** Draws the shadow map for one lamp, fitted round everything that can cast a shadow, the whole bar included. */
  private shadow(track: Track, row: Float32Array, body: WebGLVertexArrayObject, L: number[]): M4 {
    const gl = this.gl, b = this.bounds, wide = Math.max(b.r, track.hasBar ? 0.8 : 0, track.hasFixedBar ? 0.78 : 0), c = [0, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], view = lookAt([c[0] + L[0] * 4.5, c[1] + L[1] * 4.5, c[2] + L[2] * 4.5], c);
    let X = 0, Y = 0; for (const x of [-wide, wide]) for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(ortho(X * 1.03, Y * 1.03, 0.5, 8.5), view);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.scissor(0, 0, SHADOW, SHADOW); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const cast = this.program('depth', VS, FS_FLAT); gl.useProgram(cast.p); this.draw(cast, body, svp, svp); this.props(track, row, svp, svp, L, [0, 0, 0], null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.activeTexture(gl.TEXTURE0);
    return svp;
  }
  private jointAt(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }
  private draw(p: Prog, body: WebGLVertexArrayObject, vp: M4, svp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), this.jointAt('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.jointAt('handL')); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell);
    gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, this.figure.indices.length, gl.UNSIGNED_INT, 0);
  }
  private floor(track: Track, row: Float32Array, vp: M4, svp: M4, look: Look): void {
    const gl = this.gl, p = this.program('floor', VS_FLOOR, FS_FLOOR), c = (this.bounds.z0 + this.bounds.z1) / 2; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3f(p.u('uC'), 0, 0, c); gl.uniform3fv(p.u('uInk'), rgb(look.shadow)); gl.uniform1f(p.u('uShade'), look.shade); gl.uniform1f(p.u('uSoft'), CONTACT);
    const feet = new Float32Array(8); ['footL', 'footR'].forEach((n, i) => { const o = this.body.names.indexOf(n) * STRIDE + 4, t = this.body.names.indexOf(n.replace('foot', 'toe')) * STRIDE + 4; feet.set([(row[o] + row[t]) / 2, (row[o + 2] + row[t + 2]) / 2 - c, Math.max(0, 1 - row[t + 1] * 6), 160], i * 4); });
    gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.quad.vao); gl.drawElements(gl.TRIANGLES, this.quad.count, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  private props(track: Track, row: Float32Array, vp: M4, svp: M4, L: number[], eye: number[], look: Look | null): void {
    // The shadow pass must not touch the shader that reads the shadow map it is writing.
    const gl = this.gl, depth = !look, p = depth ? this.program('prop-depth', VS_PROP, FS_FLAT) : this.program('prop', VS_PROP, FS_PROP), x = track.bones * STRIDE; gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSM'), 1); gl.uniform1f(p.u('uShadow'), depth ? 0 : 1); gl.uniform1f(p.u('uFlat'), 0.35);
    type Part = 'steel' | 'handle' | 'plate' | 'plateInner' | 'bench'; const put = (m: Mesh, mat: M4, part: Part, alpha = 1) => { gl.uniform3fv(p.u('uColor'), look ? rgb(look[part]) : [0, 0, 0]); gl.uniform1f(p.u('uAlpha'), alpha); gl.uniformMatrix4fv(p.u('uM'), false, mat); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); };
    const X = [1, 0, 0], late: (() => void)[] = [];
    if (track.hasBar) {
      const [, y, z] = [0, row[x + 1], row[x + 2]];
      // The bar curves from the hands out; sleeves and plates tilt with it.
      const bend = row[x + 23], drop = (at: number) => { const k = Math.max(0, Math.abs(at) - 0.18) / 0.52; return bend * k * k * (1.5 - 0.5 * Math.min(k, 1)); };
      const cuts = [-0.55, -0.42, -0.3, -0.18, 0.18, 0.3, 0.42, 0.55];
      for (let i = 0; i + 1 < cuts.length; i += 1) { const [a, b] = [cuts[i], cuts[i + 1]], ya = y - drop(a), yb = y - drop(b), l = Math.hypot(b - a, yb - ya); put(this.cyl, placeAlong([(a + b) / 2, (ya + yb) / 2, z], [(b - a) / l, (yb - ya) / l, 0], [l / 2 + 0.001, 0.014, 0.014]), 'steel'); }
      // From the side a plate would hide the lift, so it thins to a rim exactly as the camera comes round.
      const side = Math.abs(eye[0]) / (Math.hypot(eye[0], eye[1] - y, eye[2] - z) || 1), a = depth ? 1 : 1 - 0.68 * smooth(0.88, 0.985, side), hub = depth ? 1 : 1 - smooth(0.86, 0.96, side);
      for (const s of [-1, 1]) {
        const tilt = (drop(0.55) - drop(0.49)) / 0.06, N = norm3([s, -tilt, 0]), on = (at: number) => [s * at, y - drop(0.55) - tilt * (at - 0.55), z];
        late.push(() => {
          put(this.cyl, placeAlong(on(0.544), N, [0.01, 0.034, 0.034]), 'steel', a); put(this.cyl, placeAlong(on(0.58), N, [0.022, HOME_PLATE, HOME_PLATE]), 'plate', a); if (hub <= 0.01) return;
          put(this.cyl, placeAlong(on(0.635), N, [0.085, 0.022, 0.022]), 'steel', hub); put(this.cyl, placeAlong(on(0.58), N, [0.024, 0.066, 0.066]), 'plateInner', hub); put(this.cyl, placeAlong(on(0.626), N, [0.018, 0.12, 0.12]), 'plate', hub); put(this.cyl, placeAlong(on(0.626), N, [0.02, 0.05, 0.05]), 'plateInner', hub);
        });
      }
    }
    if (track.hasFixedBar) put(this.cyl, placeAlong([0, row[x + 16], row[x + 17]], X, [0.75, 0.016, 0.016]), 'steel');
    for (let i = 0; i < track.bells; i += 1) { const at = [row[x + 3 + i * 3], row[x + 4 + i * 3], row[x + 5 + i * 3]], d = [row[x + 9 + i * 3], row[x + 10 + i * 3], row[x + 11 + i * 3]]; put(this.cyl, placeAlong(at, d, [0.075, 0.015, 0.015]), 'handle'); for (const s of [-1, 1]) put(this.cyl, placeAlong([at[0] + d[0] * s * 0.1, at[1] + d[1] * s * 0.1, at[2] + d[2] * s * 0.1], d, [0.036, 0.058, 0.058]), 'plate'); }
    if (track.bench) { const { height: h, from, to } = track.bench, c = (from + to) / 2, l = (to - from) / 2; put(this.box, placeAlong([0, h - 0.035, c], X, [0.14, 0.035, l + 0.09]), 'bench'); for (const z of [from + 0.12, to - 0.05]) put(this.box, placeAlong([0, (h - 0.07) / 2, z], X, [0.03, (h - 0.07) / 2, 0.03]), 'steel'); }
    if (late.length) { if (!depth) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } for (const f of late) f(); gl.disable(gl.BLEND); }
  }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Quaternions as [x, y, z, w]: one turn after another, and a point turned. */
const times = (a: number[], b: number[]) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const spin = (q: number[], v: number[]) => { const c = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], u = c(q, v), t = c(q, u.map((x, i) => x + q[3] * v[i])); return v.map((x, i) => x + 2 * t[i]); };
const norm3 = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Unit cylinder along x, from -1 to 1. */
function cylinder(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) i.push(o, o + k + 1, o + k + 2); } } return { v, i }; }
function cube() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } i.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { v, i }; }
function plane() { return { v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] }; }
