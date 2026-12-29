// Draws the turnable person in soft, even light: plain clothes, a natural face and a gentle shadow on the floor.
// WebGL2, on a clear canvas, so the page's own colour shows behind. Skinning is adapted from
// design/form-figure-engine/view/renderer.ts; the light, clothes, hair and props are this figure's.
import type { Body } from '../../features/shared/figure3d/body';
import { STRIDE } from '../../features/shared/figure3d/track';
import { buildSurface, cut, hairGLSL, type Build, type Figure } from './figure';
import type { Movement } from './moves';
import type { Outfit } from './outfit';

/** `floor` is how far down the canvas the floor line lies, `metre` how many pixels a metre is there. */
export type View = { yaw: number; pitch: number; floor: number; metre: number; middle: number };
type M4 = Float32Array;
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

/** A long lens, so the near arm does not loom. */
const FOV = 0.27, HEAD = 1.02, NECK = [0, 1.485, 0.02], EYE = [0.0329, 1.578];
const vec3 = (v: readonly number[]) => `vec3(${v.map(x => x.toFixed(4))})`;

const SKIN = `
layout(location=0) in vec3 aPos; layout(location=1) in uvec4 aJi; layout(location=2) in vec4 aJw; layout(location=3) in vec3 aNor; layout(location=4) in vec3 aExtra;
uniform highp sampler2D uBones; uniform vec3 uElbow, uWrist, uFore[4]; vec3 at, pos, nor;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void skin(){
  mat3x4 m=bone(aJi.x)*aJw.x+bone(aJi.y)*aJw.y+bone(aJi.z)*aJw.z+bone(aJi.w)*aJw.w; at=mix(aPos,NECK+(aPos-NECK)*HEAD,aExtra.z);
  pos=vec4(at,1.)*m; nor=normalize(vec4(aNor,0.)*m);
  // Averaging matrices would wring a twisted forearm like a sweet wrapper, so there the turns are averaged instead.
  if(aExtra.y>.5){
    vec3 side=vec3(aPos.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aJi.x), q=a*aJw.x, b; b=turn(aJi.y); q+=b*aJw.y*(dot(a,b)<0.?-1.:1.); b=turn(aJi.z); q+=b*aJw.z*(dot(a,b)<0.?-1.:1.); b=turn(aJi.w); q+=b*aJw.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=aPos.x>0.?0:2; pos=mix(pos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); nor=normalize(mix(nor,rot(q,aNor),k)); } }
}`.replaceAll('HEAD', HEAD.toFixed(3)).replaceAll('NECK', vec3(NECK));
const VS_BODY = `#version 300 es
precision highp float;${SKIN}
uniform mat4 uVP; out vec3 vNor, vPos, vRest, vExtra;
void main(){ skin(); vPos=pos; vNor=nor; vRest=aPos; vExtra=aExtra; gl_Position=uVP*vec4(pos,1.); }`;
/** The floor from straight above: how much of what stands on it is near. Blurred, it is the shadow. */
const FLOOR = { x: 1.3, z: 1.75, side: 256 };
const CAST = 'vec4 seen(vec3 p, float mid){ h=p.y; return vec4((p.x+p.y*uLean.x)/FX,(p.z-mid+p.y*uLean.y)/FZ,0.,1.); }'.replace('FX', FLOOR.x.toFixed(3)).replace('FZ', FLOOR.z.toFixed(3));
const VS_CAST = `#version 300 es
precision highp float;${SKIN}
uniform float uMid; uniform vec2 uLean; out float h; ${CAST} void main(){ skin(); gl_Position=seen(pos,uMid); }`;
const VS_UNDER = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; uniform mat4 uM; uniform float uMid; uniform vec2 uLean; out float h; ${CAST} void main(){ gl_Position=seen((uM*vec4(aPos,1.)).xyz,uMid); }`;
const FS_CAST = `#version 300 es
precision highp float; in float h; out vec4 col; void main(){ float k=.3+.7*exp(-max(h,0.)*3.2); col=vec4(k,exp(-max(h,0.)*16.),0.,k); }`;
const VS_FLOOR = `#version 300 es
precision highp float; uniform mat4 uVP; uniform float uMid; out vec2 at; void main(){ vec2 c=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))-.5; c=c*2.; at=c*.5+.5; gl_Position=uVP*vec4(c.x*FX,.001,uMid+c.y*FZ,1.); }`.replace('FX', FLOOR.x.toFixed(3)).replace('FZ', FLOOR.z.toFixed(3));
const FS_FLOOR = `#version 300 es
precision highp float; in vec2 at; uniform sampler2D uMap; uniform vec3 uColor; out vec4 col;
void main(){ float wide=0., near=0., n=0.; for(int i=0;i<44;i++){ float r=sqrt((float(i)+.5)/44.), a=float(i)*2.39996; vec2 d=r*vec2(cos(a),sin(a)); vec2 k=vec2(1./FX,1./FZ); float w=1.-r*r*.75; wide+=texture(uMap,at+d*k*.085).r*w; near+=texture(uMap,at+d*k*.022).g*w; n+=w; }
  float s=clamp(wide/n*.26+near/n*.34,0.,.6); vec2 e=smoothstep(vec2(0.),vec2(.08),at)*smoothstep(vec2(1.),vec2(.92),at); s*=e.x*e.y; col=vec4(uColor*s,s); }`.replaceAll('FX', FLOOR.x.toFixed(3)).replaceAll('FZ', FLOOR.z.toFixed(3));
// Every colour has a shaded, an own and a lit tone, and the light passes softly from one to the next.
const TONES = `
vec3 tone(mat3 m, float l){ l=clamp(l,0.,1.); return l<.55?mix(m[2],m[1],smoothstep(0.,1.,l/.55)):mix(m[1],m[0],smoothstep(0.,1.,(l-.55)/.45)); }`;
const FS_BODY = `#version 300 es
precision highp float; in vec3 vNor, vPos, vRest, vExtra; uniform vec3 uEye, uL, uShoulder, uElbow, uWrist, uSole, uIris, uRim; uniform mat3 uSkin, uTop, uTights, uHair, uTrim, uShoe; uniform float uGrey, uAge; uniform vec2 uLook; out vec4 col;
${hairGLSL}${TONES}
float px; float into(float d){ float w=px*.8+.0003; return 1.-smoothstep(-w,w,d); }
float soft(float d, float w){ return 1.-smoothstep(-w,w,d); }
float band(float d, float a, float b){ return into(a-d)*into(d-b); }
mat3 over(mat3 a, mat3 b, float k){ return a*(1.-k)+b*k; }
mat3 flatly(vec3 c){ return mat3(c,c,c*.8); }
float grain(vec3 p){ return sin(p.x*61.+3.*sin(p.y*23.))*sin(p.y*47.+2.*sin(p.z*31.))*sin(p.z*53.+p.x*19.); }
void main(){
  px=length(fwidth(vRest)); vec3 p=vRest, q=vec3(abs(p.x),p.yz), N=normalize(vNor), V=normalize(uEye-vPos); if(dot(N,V)<0.&&!gl_FrontFacing) N=-N;
  float arm=vExtra.y, head=step(.5,vExtra.z), cloth=0.; mat3 m=uSkin;
  float upper=dot(q-uShoulder,uElbow-uShoulder)/dot(uElbow-uShoulder,uElbow-uShoulder);
  bool trunk=arm<.5;
  if(trunk&&head<.5){
    float neck=p.y-(p.z>0.?1.405+4.2*p.x*p.x:1.44), tee=max(CUTWAIST-p.y,neck), on=into(tee);
    m=over(m,uTop,on); m=over(m,uTrim,on*band(neck,-.012,0.)*step(1.3,p.y)*into(q.x-.1)*.5);
    float below=into(p.y-CUTWAIST)*into(CUTANKLE-p.y); m=over(m,uTights,below); cloth=max(on,below);
    m=over(m,uTights,into(p.y-CUTANKLE)*into(CUTSHOE-p.y)); m=over(m,uShoe,into(p.y-CUTSHOE)); m=over(m,flatly(uSole),into(p.y-CUTSHOE)*into(p.y-.024));
    // The hem of the tee throws a little shade on the trousers.
    float hem=smoothstep(.03,0.,CUTWAIST-p.y)*below; m=over(m,mat3(uTights[2],uTights[2],uTights[2]),hem*.7);
  } else if(!trunk){ float on=into((upper-CUTSLEEVE)*.28); m=over(m,uTop,on); cloth=on; m=over(m,mat3(uSkin[1],mix(uSkin[1],uSkin[2],.6),uSkin[2]),(1.-on)*smoothstep(CUTSLEEVE+.08,CUTSLEEVE,upper)); }
  float edge=hairAt(p), calm=0., hair=head*soft(edge+.0035*grain(p*5.),.0085), stubble=0.;
  vec3 lipTone=mix(uSkin[1],vec3(.62,.27,.24),.32);
  if(head>.5&&p.z>.05){
    // The sculpt already has a brow, a nose and a mouth. Colour only says where the eyes, brows and lips are.
    vec2 e=vec2(q.x,p.y)-EYE; float s=p.x>0.?1.:-1.;
    float lid=length((e-vec2(0.,.0004))/vec2(.0142,.0043+.0014*(1.-abs(e.x)/.0145)))-1.;
    m=over(m,mat3(uSkin[1],mix(uSkin[1],uSkin[2],.55),uSkin[2]),soft(length((e-vec2(.001,.002))/vec2(.021,.0135))-1.,.35)*.8);
    m=over(m,mat3(vec3(.8,.76,.72),vec3(.7,.65,.61),vec3(.46,.39,.37)),soft(lid*.01,.0012));
    float iris=length(e-vec2(.0005+s*uLook.x,.0006+uLook.y))-.0046; m=over(m,flatly(uIris),soft(iris,.0007)*soft(lid*.01,.001)); m=over(m,flatly(vec3(.05)),soft(iris+.0026,.0006)*soft(lid*.01,.001));
    m=over(m,flatly(uIris*.55),soft(abs(lid*.0085)-.0011,.0008)*smoothstep(-.001,.003,e.y)*.9);
    float brow=max(abs(e.y-.0195+9.*(e.x-.002)*(e.x-.002))-.0026,abs(e.x-.002)-.0175); m=over(m,uHair,soft(brow,.0022)*.72);
    // The sculpted lips meet at this height.
    float meet=p.y-1.5083-1.2*p.x*p.x;
    float lips=length(vec2(p.x/.0268,meet/(meet>0.?.0064:.0086)))-1.; m=over(m,mat3(lipTone*1.08,lipTone,lipTone*.68),soft(lips*.01,.0024)*.75); calm=soft(length(vec2(p.x/.036,meet/.014))-1.,.3);
    m=over(m,flatly(lipTone*.45),soft(max(abs(meet)-.0004,abs(p.x)-.0255),.0009)*.6);
  }
  // Grey comes in first at the sides.
  mat3 grey=mat3(vec3(.86,.85,.83),vec3(.66,.65,.63),vec3(.36,.35,.35)); float side=smoothstep(.05,.085,q.x)*smoothstep(1.66,1.58,p.y);
  m=over(m,over(uHair,grey,clamp(uGrey+side*uGrey*1.5,0.,1.)),hair);
  // Short hair: a fine, uneven grain instead of drawn strands.
  vec3 g=p*vec3(1500.,620.,1100.); float strand=hair*(.5+.25*(sin(g.x+2.*sin(g.y))+sin(g.z+2.*sin(g.y*1.3)+g.x*.4)))*smoothstep(.0022,.0008,px);
  // Cloth folds: slow ripples that gather where the body bends.
  if(cloth>.0){ float f=.5+.5*smoothstep(.12,0.,min(abs(p.y-1.02),min(abs(p.y-.5),abs(p.y-.17)))); N=normalize(N+cloth*f*.1*vec3(sin(p.y*74.+p.x*38.+2.*sin(p.z*30.)),sin(p.y*52.+p.z*40.),sin(p.y*63.-p.x*33.))); }
  // Years show as soft lines: across the brow, beside the eyes, under them, and from the nose to the mouth.
  float years=0.;
  if(head>.5&&p.z>.03&&uAge>0.){
    float wave=.0012*sin(q.x*130.);
    for(int i=0;i<3;i++){ float y=1.6145+.0105*float(i); years+=.5*exp(-pow((p.y-y-wave)/.0011,2.))*smoothstep(.042-.005*float(i),.02,q.x); }
    years+=.55*exp(-pow((q.x-.0205-.45*(1.5265-p.y)-7.*pow(1.5265-p.y,2.))/.0022,2.))*smoothstep(1.499,1.509,p.y)*smoothstep(1.5285,1.519,p.y);
    vec2 u=vec2(q.x,p.y)-EYE; years+=.6*exp(-pow((u.y+.0125-14.*u.x*u.x)/.0014,2.))*smoothstep(.018,.008,abs(u.x));
    for(int i=0;i<3;i++){ float a=float(i-1); years+=.5*exp(-pow((u.y-.001-a*(.0035+.42*(u.x-.018)))/.0009,2.))*smoothstep(.018,.021,u.x)*smoothstep(.032,.024,u.x); }
  }
  // Around the mouth the light falls evenly, so small creases in the sculpt stay quiet.
  if(calm>0.) N=normalize(mix(N,normalize(mix(N,V,.5)),calm*.6));
  float ao=smoothstep(.02,.75,vExtra.x), key=dot(N,uL)*.5+.5, fill=.5+.5*N.y, face=pow(1.-max(dot(N,V),0.),3.);
  float l=.08+.78*key*key+.2*fill; l*=mix(mix(.56,.8,cloth),1.,ao); l-=strand*.13+years*uAge*.16;
  vec3 c=tone(m,l);
  vec3 H=normalize(uL+V); float shine=pow(max(dot(N,H),0.),22.); c+=shine*mix(.075,.0,max(cloth,max(hair,calm)))*uSkin[0]; c+=uRim*face*(.35+.65*fill)*mix(.5,1.,cloth)*smoothstep(.1,.7,ao);
  col=vec4(c,1.);
}`.replaceAll('CUTWAIST', cut.waist.toFixed(4)).replaceAll('CUTANKLE', cut.ankle.toFixed(4)).replaceAll('CUTSHOE', cut.shoe.toFixed(4)).replaceAll('CUTSLEEVE', cut.sleeve.toFixed(4)).replaceAll('EYE', `vec2(${EYE.map(x => x.toFixed(4))})`).replaceAll('uvec2', 'uEye');
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=3) in vec3 aNor; uniform mat4 uVP, uM; out vec3 vNor;
void main(){ mat3 m=mat3(uM); vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])); vNor=normalize(m*(aNor/max(s,1e-9))); vec3 p=(uM*vec4(aPos,1.)).xyz; gl_Position=uVP*vec4(p,1.); }`;
const FS_PROP = `#version 300 es
precision highp float; in vec3 vNor; uniform mat3 uTones; uniform vec3 uL; uniform float uAlpha; out vec4 col;${TONES}
void main(){ float k=dot(normalize(vNor),uL)*.5+.5; col=vec4(tone(uTones,.1+.9*k*k),1.)*uAlpha; }`;

const rgb = (hex: string): number[] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const times = (a: M4, b: M4): M4 => { const o = new Float32Array(16); for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) { let s = 0; for (let k = 0; k < 4; k += 1) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
/** Unit part stretched along `dir` (its x axis), scaled and moved to `at`. */
const along = (at: readonly number[], dir: readonly number[], s: readonly number[]): M4 => {
  const x = unit([...dir]), z = unit(cross(x, Math.abs(x[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])), y = cross(z, x);
  return new Float32Array([x[0] * s[0], x[1] * s[0], x[2] * s[0], 0, y[0] * s[1], y[1] * s[1], y[2] * s[1], 0, z[0] * s[2], z[1] * s[2], z[2] * s[2], 0, at[0], at[1], at[2], 1]);
};

export class AthleteRenderer {
  readonly canvas: HTMLCanvasElement;
  /** Canvas pixels per layout pixel. */ scale = 1;
  onRestored?: () => void;
  private gl!: WebGL2RenderingContext; private lost = false;
  private programs = new Map<string, Prog>(); private forms = new Map<string, WebGLVertexArrayObject>();
  private boneTex!: WebGLTexture; private floorTex!: WebGLTexture; private floorBuf!: WebGLFramebuffer; private boneBuf!: WebGLBuffer; private weightBuf!: WebGLBuffer; private indexBuf!: WebGLBuffer;
  private rod!: Mesh; private ball!: Mesh; private box!: Mesh;
  private readonly palette: Float32Array; private readonly fore = new Float32Array(12);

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
    const buffer = (data: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    this.boneBuf = buffer(this.figure.bones as BufferSource); this.weightBuf = buffer(this.figure.weights as BufferSource);
    this.indexBuf = gl.createBuffer()!; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.figure.indices as BufferSource, gl.STATIC_DRAW);
    this.rod = this.mesh(rod(28)); this.ball = this.mesh(ball(20, 28)); this.box = this.mesh(box());
    this.boneTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, this.body.names.length * 4, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.floorTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.floorTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, FLOOR.side, FLOOR.side);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.floorBuf = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.floorBuf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.floorTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Every build shares the skeleton, weights and triangles. */
  private form(build: Build): WebGLVertexArrayObject {
    const id = Object.values(build).join(), hit = this.forms.get(id); if (hit) return hit;
    const gl = this.gl, f = buildSurface(this.figure, build), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    [f.pos, f.nor, f.extra].forEach((data, i) => { const at = [0, 3, 4][i], b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boneBuf); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.weightBuf); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bindVertexArray(null); this.forms.set(id, vao); return vao;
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
    ['ulnaL', 'handL', 'ulnaR', 'handR'].forEach((n, i) => { const o = names.indexOf(n) * STRIDE + 4; this.fore.set([row[o], row[o + 1], row[o + 2]], i * 3); });
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.boneTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, names.length * 4, 1, gl.RGBA, gl.FLOAT, P);
  }
  private joint(name: string): number[] { return this.figure.bind[this.body.names.indexOf(name)].slice(0, 3); }

  /** The camera: `metre` pixels to a metre where the figure stands, with the floor on its line in the backdrop. */
  private camera(v: View, W: number, H: number): { vp: M4; eye: number[] } {
    const t = Math.tan(FOV / 2), dist = H / (2 * v.metre * t), cp = Math.cos(v.pitch), c = [0, 0.8, v.middle], z = [Math.sin(v.yaw) * cp, Math.sin(v.pitch), Math.cos(v.yaw) * cp];
    const eye = [0, 1, 2].map(i => c[i] + z[i] * dist), x = unit(cross([0, 1, 0], z)), y = cross(z, x), dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const look = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
    const near = Math.max(0.1, dist - 4), far = dist + 5, lens = new Float32Array([H / W / t, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    // Where the floor under the figure would land, then the shift that puts it on its line.
    const ground = [-c[0], -c[1], 0], depth = dist - dot(ground, z), now = dot(ground, y) / (depth * t); lens[9] += now - (1 - 2 * v.floor / H);
    return { vp: times(lens, look), eye };
  }

  render(row: Float32Array, movement: Movement, outfit: Outfit, view: View): void {
    const gl = this.gl; if (this.lost) return;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, W = Math.round(w * this.scale), H = Math.round(h * this.scale); if (W < 2 || H < 2) return;
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const form = this.form(outfit.build); this.writePose(row);
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), L = unit([-0.5 * cy + 0.62 * sy, 0.92, 0.5 * sy + 0.62 * cy]), { vp, eye } = this.camera(view, w, h);
    gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const parts = this.parts(row, movement, outfit, eye);
    // The shadow first: the figure seen from above, blurred onto the floor.
    const lean = [-L[0] * 0.22, -L[2] * 0.22]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.floorBuf); gl.viewport(0, 0, FLOOR.side, FLOOR.side); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    const cast = this.program('cast', VS_CAST, FS_CAST); gl.useProgram(cast.p); gl.uniform1f(cast.u('uMid'), view.middle); gl.uniform2fv(cast.u('uLean'), lean); this.draw(cast, form, vp);
    const under = this.program('under', VS_UNDER, FS_CAST); gl.useProgram(under.p); gl.uniform1f(under.u('uMid'), view.middle); gl.uniform2fv(under.u('uLean'), lean); for (const p of parts) if (p.alpha === 1) this.put(under, p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const floor = this.program('floor', VS_FLOOR, FS_FLOOR); gl.useProgram(floor.p); gl.uniformMatrix4fv(floor.u('uVP'), false, vp); gl.uniform1f(floor.u('uMid'), view.middle); gl.uniform3fv(floor.u('uColor'), rgb(outfit.shadow)); gl.uniform1i(floor.u('uMap'), 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.floorTex); gl.bindVertexArray(this.box.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    const surf = this.program('body', VS_BODY, FS_BODY); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L);
    for (const [n, tones] of [['uSkin', outfit.skin], ['uTop', outfit.top], ['uTights', outfit.trousers], ['uHair', outfit.hair], ['uTrim', outfit.trim], ['uShoe', outfit.shoe]] as const) gl.uniformMatrix3fv(surf.u(n), false, tones.flatMap(rgb));
    gl.uniform3fv(surf.u('uSole'), rgb(outfit.sole)); gl.uniform3fv(surf.u('uIris'), rgb(outfit.iris)); gl.uniform3fv(surf.u('uRim'), rgb(outfit.rim)); gl.uniform1f(surf.u('uGrey'), outfit.grey); gl.uniform1f(surf.u('uAge'), outfit.age); gl.uniform2fv(surf.u('uLook'), this.look(eye));
    gl.uniform3fv(surf.u('uShoulder'), this.joint('humL'));
    this.draw(surf, form, vp);
    const prop = this.program('prop', VS_PROP, FS_PROP); gl.useProgram(prop.p); gl.uniformMatrix4fv(prop.u('uVP'), false, vp); gl.uniform3fv(prop.u('uL'), L);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const p of parts) { if (p.alpha <= 0) continue; gl.uniform1f(prop.u('uAlpha'), p.alpha); gl.uniformMatrix3fv(prop.u('uTones'), false, p.tones.flatMap(rgb)); this.put(prop, p); } gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
  /** How far the eyes turn to meet the viewer, in metres on the face. Someone turned well away looks where they are going. */
  private look(eye: number[]): [number, number] {
    const q = this.body.names.indexOf('head') * 16, P = this.palette, from = [0, 1, 2].map(i => eye[i] - P[q + i * 4 + 3]);
    const d = unit([0, 1, 2].map(i => P[q + i] * from[0] + P[q + 4 + i] * from[1] + P[q + 8 + i] * from[2]).map((v, i) => v - [0, 1.578, 0.1][i]));
    const met = Math.min(1, Math.max(0, (d[2] - 0.45) / 0.3)); return [d[0] * 0.0058 * met, Math.max(-0.001, Math.min(0.001, d[1] * 0.004)) * met];
  }
  private draw(p: Prog, form: WebGLVertexArrayObject, vp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniform3fv(p.u('uElbow'), this.joint('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.joint('handL')); gl.uniform3fv(p.u('uFore'), this.fore);
    gl.bindVertexArray(form); gl.drawElements(gl.TRIANGLES, this.figure.indices.length, gl.UNSIGNED_INT, 0);
  }
  private put(p: Prog, part: Part): void { const gl = this.gl; gl.uniformMatrix4fv(p.u('uM'), false, part.at); gl.bindVertexArray(part.mesh.vao); gl.drawElements(gl.TRIANGLES, part.mesh.count, gl.UNSIGNED_SHORT, 0); }

  /** The weights and whatever the athlete holds on to. */
  private parts(row: Float32Array, { track, prop }: Movement, o: Outfit, eye: number[]): Part[] {
    const out: Part[] = [], x = track.bones * STRIDE, add = (mesh: Mesh, at: M4, tones: readonly string[], alpha = 1) => { out.push({ mesh, at, tones, alpha }); };
    if (o.tied) {
      const q = this.body.names.indexOf('head') * 16, P = this.palette, bone = new Float32Array([P[q], P[q + 4], P[q + 8], 0, P[q + 1], P[q + 5], P[q + 9], 0, P[q + 2], P[q + 6], P[q + 10], 0, P[q + 3], P[q + 7], P[q + 11], 1]);
      const on = (p: number[], s: number[]) => times(bone, along(p.map((v, i) => NECK[i] + (v - NECK[i]) * HEAD), [1, 0, 0], s));
      add(this.ball, on([0, 1.583, -0.079], [0.037, 0.034, 0.032]), o.hair);
    }
    const iron: readonly string[] = ['#7b858c', '#4a545b', '#262d33'], steel: readonly string[] = ['#eef0f0', '#a9b1b5', '#6a7378'];
    for (let i = 0; i < track.bells; i += 1) {
      const at = [0, 1, 2].map(k => row[x + 3 + i * 3 + k]), d = unit([0, 1, 2].map(k => row[x + 9 + i * 3 + k])), goblet = track.id === 'goblet', r = goblet ? 0.064 : 0.052, off = goblet ? 0.096 : 0.092;
      add(this.rod, along(at, d, [off, 0.0145, 0.0145]), steel);
      for (const s of [-1, 1]) { const on = (n: number) => at.map((v, k) => v + d[k] * s * n); add(this.rod, along(on(off), d, [0.032, r, r]), iron); add(this.rod, along(on(off + 0.034), d, [0.004, r * 0.86, r * 0.86]), iron); }
    }
    // The back of a sturdy chair, its seat facing away.
    if (prop?.kind === 'rail') {
      const wood = o.wood, seat = prop.z + 0.24;
      add(this.box, along([0, prop.y - 0.03, prop.z], [1, 0, 0], [0.25, 0.035, 0.013]), wood);
      add(this.box, along([0, prop.y - 0.25, prop.z], [1, 0, 0], [0.22, 0.025, 0.01]), wood);
      add(this.box, along([0, 0.46, seat], [1, 0, 0], [0.24, 0.017, 0.23]), wood);
      for (const s of [-1, 1]) { add(this.box, along([s * 0.225, prop.y / 2, prop.z], [0, 1, 0], [prop.y / 2, 0.016, 0.016]), wood); add(this.box, along([s * 0.215, 0.225, seat + 0.2], [0, 1, 0], [0.225, 0.016, 0.016]), wood); }
    }
    // A wall would hide the athlete from the front, so it clears as the camera comes round behind it.
    if (prop?.kind === 'wall') { const ahead = eye[2] / (Math.hypot(eye[0], eye[2]) || 1), t = Math.min(1, Math.max(0, (0.62 - ahead) / 0.3)); add(this.box, along([0, 0.93, prop.z + 0.036], [1, 0, 0], [0.62, 0.93, 0.03]), o.wall, t * t * (3 - 2 * t) * 0.999 + 0.001); }
    return out;
  }
}
type Part = { mesh: Mesh; at: M4; tones: readonly string[]; alpha: number };

/** Unit cylinder along x, from -1 to 1. */
function rod(n: number) { const v: number[] = [], i: number[] = []; for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); v.push(-1, y, z, 0, y, z, 1, y, z, 0, y, z); if (k < n) { const o = k * 2; i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } } for (const s of [-1, 1]) { const o = v.length / 6; v.push(s, 0, 0, s, 0, 0); for (let k = 0; k <= n; k += 1) { const a = k / n * Math.PI * 2; v.push(s, Math.cos(a), Math.sin(a), s, 0, 0); if (k < n) { if (s > 0) i.push(o, o + k + 1, o + k + 2); else i.push(o, o + k + 2, o + k + 1); } } } return { v, i }; }
function ball(rows: number, n: number) { const v: number[] = [], i: number[] = []; for (let r = 0; r <= rows; r += 1) for (let k = 0; k <= n; k += 1) { const a = r / rows * Math.PI, b = k / n * Math.PI * 2, p = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; v.push(...p, ...p); if (r < rows && k < n) { const o = r * (n + 1) + k; i.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); } } return { v, i }; }
function box() { const v: number[] = [], i: number[] = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; n[a] = s; c[(a + 1) % 3] = p; c[(a + 2) % 3] = q; v.push(...c, ...n); } if (s > 0) i.push(o, o + 1, o + 2, o, o + 2, o + 3); else i.push(o, o + 2, o + 1, o, o + 3, o + 2); } return { v, i }; }
