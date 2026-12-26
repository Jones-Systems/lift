// Draws the turnable athlete as cut paper: three flat tones per material, a cream cut edge and a flat shadow on the floor.
// WebGL2, on a clear canvas, so the edition's own backdrop shows behind. Skinning is adapted from
// design/form-figure-engine/view/renderer.ts; the paper light, clothes, hair and props are this figure's.
import type { Body } from '../../features/shared/figure3d/body';
import { STRIDE } from '../../features/shared/figure3d/track';
import { buildSurface, cut, hairGLSL, type Figure } from './figure';
import type { Movement } from './moves';
import type { Outfit } from './outfit';

/** `floor` is how far down the canvas the floor line lies, `metre` how many pixels a metre is there. */
export type View = { yaw: number; pitch: number; floor: number; metre: number; middle: number };
type M4 = Float32Array;
type Prog = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
type Mesh = { vao: WebGLVertexArrayObject; count: number };

/** A long lens, so the near arm does not loom. */
const FOV = 0.27, HEAD = 1.13, NECK = [0, 1.485, 0.02], EYE = [0.0329, 1.578], EDGE = 0.0065;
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
const VS_EDGE = `#version 300 es
precision highp float;${SKIN}
uniform mat4 uVP; uniform float uGrow; out vec3 vRest; void main(){ skin(); vRest=aPos; gl_Position=uVP*vec4(pos+nor*uGrow*mix(1.,.45,step(.9,aExtra.y)*step(aPos.y,.9)),1.); }`;
const VS_CAST = `#version 300 es
precision highp float;${SKIN}
uniform mat4 uVP; uniform vec3 uL; void main(){ skin(); gl_Position=uVP*vec4(pos.x-uL.x/uL.y*pos.y,.002,pos.z-uL.z/uL.y*pos.y,1.); }`;
// How paper takes the light: a lit side, the sheet itself and a fold, with crisp borders between them.
const TONES = `
vec3 tone(mat3 m, float l){ float w=fwidth(l)*.7+.012; return mix(mix(m[2],m[1],smoothstep(.36-w,.36+w,l)),m[0],smoothstep(.83-w,.83+w,l)); }`;
const FS_BODY = `#version 300 es
precision highp float; in vec3 vNor, vPos, vRest, vExtra; uniform vec3 uEye, uL, uFace, uWhite, uShoulder, uElbow, uWrist; uniform vec3 uHip, uKnee, uAnkle; uniform mat3 uSkin, uTop, uTights, uHair, uTrim, uStripe, uShoe, uAccent, uBand; uniform float uBanded; out vec4 col;
${hairGLSL}${TONES}
float into(float d){ float w=fwidth(d)*.8+.0003; return 1.-smoothstep(-w,w,d); }
float band(float d, float a, float b){ return into(a-d)*into(d-b); }
mat3 over(mat3 a, mat3 b, float k){ return a*(1.-k)+b*k; }
void main(){
  vec3 p=vRest, q=vec3(abs(p.x),p.yz), N=normalize(vNor), V=normalize(uEye-vPos); if(dot(N,V)<0.&&!gl_FrontFacing) N=-N;
  float arm=vExtra.y, head=step(.5,vExtra.z); mat3 m=uSkin;
  float upper=dot(q-uShoulder,uElbow-uShoulder)/dot(uElbow-uShoulder,uElbow-uShoulder), fore=dot(q-uElbow,uWrist-uElbow)/dot(uWrist-uElbow,uWrist-uElbow);
  bool trunk=arm<.5;
  if(trunk&&head<.5){
    float neck=p.y-(p.z>0.?1.378+5.2*p.x*p.x:1.425); float tee=max(CUTWAIST-p.y,neck);
    m=over(m,uTop,into(tee)); m=over(m,uTrim,band(neck,-.011,0.)*step(1.3,p.y)*into(q.x-.1)); m=over(m,uTrim,band(p.y-CUTWAIST,0.,.0125));
    float below=into(p.y-CUTWAIST)*into(CUTANKLE-p.y); m=over(m,uTights,below);
    // A stripe down the outside of each leg, and a slanted one round the calf.
    vec3 A=p.y>uKnee.y?uHip:uKnee, B=p.y>uKnee.y?uKnee:uAnkle; vec3 line=mix(A,B,clamp((A.y-p.y)/(A.y-B.y),0.,1.));
    m=over(m,uStripe,below*band(q.z-line.z+.004,-.0075,.0075)*step(line.x+.012,q.x)*into(p.y-.93)*into(.33-p.y)); m=over(m,uStripe,below*band(p.y-.265-.18*q.z,-.0085,.0085));
    mat3 sock=mat3(uWhite,uWhite,uTrim[2]); m=over(m,sock,into(p.y-CUTANKLE)*into(CUTSHOE-p.y)); m=over(m,uAccent,band(p.y-.148,-.006,.006));
    float shoe=into(p.y-CUTSHOE); m=over(m,uShoe,shoe); m=over(m,uAccent,shoe*into(p.z+.062+.3*(p.y-.05))*into(.026-p.y)); m=over(m,uAccent,shoe*band(p.z-.012-.7*(p.y-.05),-.007,.007)*into(.028-p.y)*step(uAnkle.x,q.x)); m=over(m,sock,shoe*into(p.y-.022));
    m=over(m,sock,shoe*into(.052-p.y)*band(p.z,.028,.062)*step(.55,fract(p.z*62.))*band(q.x-uAnkle.x-.02,-.024,.022));
  } else if(!trunk){
    m=over(m,uTop,into(upper-CUTSLEEVE)); m=over(m,uTrim,band(upper-CUTSLEEVE,-.055,0.));
    if(p.x<0.){ m=over(m,mat3(uFace,uFace,uFace),band(fore,.79,.875)); m=over(m,mat3(uWhite,uWhite,uTrim[2]),band(fore,.8,.865)*into(length((q-mix(uElbow,uWrist,.832)).xz*vec2(1.,.9)-vec2(.03,-.012))-.022)); }
  }
  float hair=head*into(hairAt(p));
  if(head>.5&&p.z>.05){
    vec2 e=vec2(q.x,p.y)-EYE; float eye=length(e/vec2(.0076,.0118))-1.; m=over(m,mat3(uFace,uFace,uFace),into(eye*.01));
    m=over(m,mat3(uWhite,uWhite,uWhite),into((length((vec2(p.x-sign(p.x)*EYE.x,e.y)-vec2(-.0022,.004))/.0027)-1.)*.003));
    float brow=max(abs(e.y-.027+15.*(e.x-.003)*(e.x-.003))-.0026,abs(e.x-.001)-.012); m=over(m,uHair,into(brow));
    float smile=max(abs(p.y-1.5015-10.*p.x*p.x)-.0021,abs(p.x)-.0235); m=over(m,mat3(uSkin[2]*.72,uSkin[2]*.72,uSkin[2]*.72),into(smile));
  }
  m=over(m,uHair,hair); float strap=dot(p-vec3(0.,1.632,.02),normalize(vec3(0.,1.,-.16))); m=over(m,uBand,uBanded*head*band(strap,-.0125,.0125)*mix(hair,1.,step(.045,p.z)));
  // Contact shade darkens a fold a little earlier; light from the front left keeps the side you look at open.
  float l=dot(N,uL)*.5+.5; l=l*mix(.8,1.,smoothstep(.1,.65,vExtra.x))+.05*N.y; l=mix(l,max(l,.42),head*(1.-hair)*step(.05,p.z));
  col=vec4(tone(m,l),1.);
}`.replaceAll('CUTWAIST', cut.waist.toFixed(4)).replaceAll('CUTANKLE', cut.ankle.toFixed(4)).replaceAll('CUTSHOE', cut.shoe.toFixed(4)).replaceAll('CUTSLEEVE', cut.sleeve.toFixed(4)).replaceAll('EYE.x', EYE[0].toFixed(4)).replaceAll('EYE', `vec2(${EYE.map(x => x.toFixed(4))})`);
const FS_FLAT = `#version 300 es
precision highp float; uniform vec4 uColor; out vec4 col; void main(){ col=uColor; }`;
// Eyes and mouth fold inwards; a cut line there would look like chalk.
const FS_EDGE = `#version 300 es
precision highp float; in vec3 vRest; uniform vec4 uColor; out vec4 col; void main(){ vec2 e=vec2(abs(vRest.x),vRest.y); if(vRest.z>.05&&vRest.y>1.45&&(length((e-vec2(.033,1.578))/vec2(.026,.02))<1.||(e.x<.04&&abs(e.y-1.503)<.024))) discard; col=uColor; }`;
const VS_PROP = `#version 300 es
precision highp float; layout(location=0) in vec3 aPos; layout(location=3) in vec3 aNor; uniform mat4 uVP, uM; uniform vec3 uCast; uniform float uGrow; out vec3 vNor;
void main(){ mat3 m=mat3(uM); vec3 s=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])); vNor=normalize(m*(aNor/max(s,1e-9))); vec3 p=(uM*vec4(aPos,1.)).xyz+vNor*uGrow; if(uCast.y>0.) p=vec3(p.x-uCast.x/uCast.y*p.y,.002,p.z-uCast.z/uCast.y*p.y); gl_Position=uVP*vec4(p,1.); }`;
const FS_PROP = `#version 300 es
precision highp float; in vec3 vNor; uniform mat3 uTones; uniform vec3 uL; uniform float uAlpha; out vec4 col;${TONES}
void main(){ col=vec4(tone(uTones,dot(normalize(vNor),uL)*.5+.5),1.)*uAlpha; }`;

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
  private programs = new Map<string, Prog>(); private forms = new Map<number, WebGLVertexArrayObject>();
  private boneTex!: WebGLTexture; private boneBuf!: WebGLBuffer; private weightBuf!: WebGLBuffer; private indexBuf!: WebGLBuffer;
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
  }
  /** The two builds share the skeleton, weights and triangles. */
  private form(slim: number): WebGLVertexArrayObject {
    const hit = this.forms.get(slim); if (hit) return hit;
    const gl = this.gl, f = buildSurface(this.figure, { slim }), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    [f.pos, f.nor, f.extra].forEach((data, i) => { const at = [0, 3, 4][i], b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data as BufferSource, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boneBuf); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.weightBuf); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuf); gl.bindVertexArray(null); this.forms.set(slim, vao); return vao;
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
    const form = this.form(outfit.slim); this.writePose(row);
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), L = unit([-0.5 * cy + 0.62 * sy, 0.92, 0.5 * sy + 0.62 * cy]), { vp, eye } = this.camera(view, w, h);
    gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const parts = this.parts(row, movement, outfit, eye);
    // One flat shadow: it replaces what is there instead of adding up, so crossing limbs do not darken it twice.
    const shade = rgb(outfit.shadow).map(x => x * 0.2), cast = this.program('cast', VS_CAST, FS_FLAT), steep = unit([L[0] * 0.3, L[1], L[2] * 0.3]); gl.useProgram(cast.p); gl.uniform4fv(cast.u('uColor'), [...shade, 0.2]); gl.uniform3fv(cast.u('uL'), steep); this.draw(cast, form, vp);
    const under = this.program('under', VS_PROP, FS_FLAT); gl.useProgram(under.p); gl.uniformMatrix4fv(under.u('uVP'), false, vp); gl.uniform4fv(under.u('uColor'), [...shade, 0.2]); gl.uniform3fv(under.u('uCast'), steep); gl.uniform1f(under.u('uGrow'), 0); for (const p of parts) if (p.alpha === 1) this.put(under, p);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    // The cut edge: the same shape a few millimetres larger, seen from inside.
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); const edge = this.program('edge', VS_EDGE, FS_EDGE); gl.useProgram(edge.p); gl.uniform4fv(edge.u('uColor'), [...rgb(outfit.edge), 1]); gl.uniform1f(edge.u('uGrow'), EDGE); this.draw(edge, form, vp);
    gl.useProgram(under.p); gl.uniform4fv(under.u('uColor'), [...rgb(outfit.edge), 1]); gl.uniform3fv(under.u('uCast'), [0, 0, 0]); gl.uniform1f(under.u('uGrow'), EDGE * 0.8); for (const p of parts) if (p.alpha === 1) this.put(under, p);
    gl.disable(gl.CULL_FACE);
    const surf = this.program('body', VS_BODY, FS_BODY); gl.useProgram(surf.p); gl.uniform3fv(surf.u('uEye'), eye); gl.uniform3fv(surf.u('uL'), L);
    for (const [n, tones] of [['uSkin', outfit.skin], ['uTop', outfit.top], ['uTights', outfit.tights], ['uHair', outfit.hair], ['uTrim', outfit.trim], ['uStripe', outfit.stripe], ['uShoe', outfit.shoe], ['uAccent', outfit.accent], ['uBand', outfit.band ?? outfit.trim]] as const) gl.uniformMatrix3fv(surf.u(n), false, tones.flatMap(rgb));
    gl.uniform1f(surf.u('uBanded'), outfit.band ? 1 : 0); gl.uniform3fv(surf.u('uFace'), rgb(outfit.hair[1])); gl.uniform3fv(surf.u('uWhite'), rgb(outfit.edge));
    for (const [n, j] of [['uShoulder', 'humL'], ['uHip', 'femL'], ['uKnee', 'tibL'], ['uAnkle', 'footL']] as const) gl.uniform3fv(surf.u(n), this.joint(j));
    this.draw(surf, form, vp);
    const prop = this.program('prop', VS_PROP, FS_PROP); gl.useProgram(prop.p); gl.uniformMatrix4fv(prop.u('uVP'), false, vp); gl.uniform3fv(prop.u('uL'), L); gl.uniform3fv(prop.u('uCast'), [0, 0, 0]); gl.uniform1f(prop.u('uGrow'), 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const p of parts) { if (p.alpha <= 0) continue; gl.uniform1f(prop.u('uAlpha'), p.alpha); gl.uniformMatrix3fv(prop.u('uTones'), false, p.tones.flatMap(rgb)); this.put(prop, p); } gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
  private draw(p: Prog, form: WebGLVertexArrayObject, vp: M4): void {
    const gl = this.gl; gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniform3fv(p.u('uElbow'), this.joint('ulnaL')); gl.uniform3fv(p.u('uWrist'), this.joint('handL')); gl.uniform3fv(p.u('uFore'), this.fore);
    gl.bindVertexArray(form); gl.drawElements(gl.TRIANGLES, this.figure.indices.length, gl.UNSIGNED_INT, 0);
  }
  private put(p: Prog, part: Part): void { const gl = this.gl; gl.uniformMatrix4fv(p.u('uM'), false, part.at); gl.bindVertexArray(part.mesh.vao); gl.drawElements(gl.TRIANGLES, part.mesh.count, gl.UNSIGNED_SHORT, 0); }

  /** The bun, the weights and whatever the athlete holds on to. */
  private parts(row: Float32Array, { track, prop, supine }: Movement, o: Outfit, eye: number[]): Part[] {
    const out: Part[] = [], x = track.bones * STRIDE, add = (mesh: Mesh, at: M4, tones: readonly string[], alpha = 1) => { out.push({ mesh, at, tones, alpha }); };
    if (o.bun) {
      const q = this.body.names.indexOf('head') * 16, P = this.palette, bone = new Float32Array([P[q], P[q + 4], P[q + 8], 0, P[q + 1], P[q + 5], P[q + 9], 0, P[q + 2], P[q + 6], P[q + 10], 0, P[q + 3], P[q + 7], P[q + 11], 1]);
      const on = (p: number[], s: number[]) => times(bone, along(p.map((v, i) => NECK[i] + (v - NECK[i]) * HEAD), [1, 0, 0], s));
      if (supine) { add(this.ball, on([0, 1.715, 0.02], [0.05, 0.036, 0.05]), o.hair); add(this.ball, on([0, 1.694, 0.02], [0.034, 0.014, 0.034]), o.band ?? o.top); }
      else { add(this.ball, on([0, 1.7, -0.088], [0.052, 0.05, 0.052]), o.hair); add(this.ball, on([0, 1.672, -0.062], [0.034, 0.026, 0.026]), o.band ?? o.top); }
    }
    const plate = [o.tights[0], o.hair[1], o.hair[1]];
    for (let i = 0; i < track.bells; i += 1) {
      const at = [0, 1, 2].map(k => row[x + 3 + i * 3 + k]), d = unit([0, 1, 2].map(k => row[x + 9 + i * 3 + k])), goblet = track.id === 'goblet', r = goblet ? 0.066 : 0.054, off = goblet ? 0.098 : 0.094;
      add(this.rod, along(at, d, [off, 0.0145, 0.0145]), [o.edge, o.tights[0], o.tights[0]]);
      for (const s of [-1, 1]) { const on = (n: number) => at.map((v, k) => v + d[k] * s * n); add(this.rod, along(on(off), d, [0.034, r, r]), plate); add(this.rod, along(on(off + 0.012), d, [0.009, r + 0.002, r + 0.002]), o.stripe); add(this.rod, along(on(off + 0.036), d, [0.004, r * 0.55, r * 0.55]), o.stripe); }
    }
    if (prop?.kind === 'rail') {
      add(this.rod, along([0, prop.y, prop.z], [1, 0, 0], [0.36, 0.015, 0.015]), plate);
      for (const s of [-1, 1]) { add(this.rod, along([s * 0.34, prop.y / 2, prop.z], [0, 1, 0], [prop.y / 2, 0.013, 0.013]), plate); add(this.box, along([s * 0.34, 0.012, prop.z], [1, 0, 0], [0.03, 0.012, 0.13]), plate); add(this.rod, along([s * 0.34, 0.2, prop.z], [0, 1, 0], [0.012, 0.0155, 0.0155]), o.stripe); }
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
