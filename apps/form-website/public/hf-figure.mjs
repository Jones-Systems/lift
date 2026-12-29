// The 3D person of the Form website: one calm adult who shows a movement, on a clear background. WebGL2, no dependencies.
//
// Credits. Body: Human Base Meshes, Blender Studio, CC0 1.0. Muscle borders: BodyParts3D, (c) The Database Center for Life
// Science, licensed under CC Attribution 4.0 International. Movements, muscle timing and the skinning come from the Form app's own
// figure engine. scripts/hero-figure-bake.mjs makes hf-figure-data.txt from them.
//
// One canvas serves the whole page. `attach` moves it into a host and leaves a still picture behind in the host it came from.
// The clock and the drawing stop when the canvas is off screen, the page is hidden, or `pause` was called.

const FOV = 0.27, SHADOW = 1024, TURN = 0.0095, BREATH = 7.2, BAR = { plates: 0.6, disc: 0.165, end: 0.8 };

/** Every movement: its name, one thing to think about, the muscles in everyday words, and where the camera starts [turn, height, closeness]. */
export const MOVES = {
  'back-squat': { name: 'Back squat', cue: 'Sit between your feet.', main: ['Quads', 'Glutes'], help: ['Inner thighs'], view: [0.72, 0.1, 1] },
  'bent-over-row': { name: 'Bent-over row', cue: 'Pull toward your belly.', main: ['Lats', 'Mid back'], help: ['Rear shoulders', 'Biceps'], view: [2.2, 0.22, 1] },
  'bench-press': { name: 'Bench press', cue: 'Lower with control.', main: ['Chest', 'Triceps'], help: ['Front shoulders'], view: [2.4, 0.42, 1] },
  'push-up': { name: 'Push-up', cue: 'Keep one long line.', main: ['Chest', 'Triceps'], help: ['Front shoulders'], view: [1.02, 0.14, 1] },
  'romanian-deadlift': { name: 'Romanian deadlift', cue: 'Send your hips back.', main: ['Hamstrings', 'Glutes'], help: ['Lower back'], view: [2.2, 0.13, 1] },
  'reverse-lunge': { name: 'Reverse lunge', cue: 'Drop straight down.', main: ['Quads', 'Glutes'], help: ['Hamstrings'], view: [0.95, 0.09, 1] },
  'overhead-press': { name: 'Overhead press', cue: 'Ribs down, legs still.', main: ['Front shoulders', 'Triceps'], help: ['Upper traps'], view: [0.5, 0.07, 1] },
  'lateral-raise': { name: 'Lateral raise', cue: 'Stop at shoulder height.', main: ['Side shoulders'], help: ['Upper traps'], view: [0.32, 0.07, 1] },
  'biceps-curl': { name: 'Biceps curl', cue: 'Lower slower than you lift.', main: ['Biceps'], help: ['Forearms'], view: [0.55, 0.07, 1] },
  'calf-raise': { name: 'Calf raise', cue: 'Rise, pause, lower.', main: ['Calves'], help: [], view: [2.45, 0.07, 1] },
};
const STANDING = [0.42, 0.06, 1];
const NAME = { abs: 'Abs', adductors: 'Inner thighs', biceps: 'Biceps', calves: 'Calves', cuff: 'Rotator cuff', deltFront: 'Front shoulders', deltRear: 'Rear shoulders', deltSide: 'Side shoulders', erectors: 'Lower back', forearm: 'Forearms', gluteMax: 'Glutes', gluteMed: 'Side glutes', hams: 'Hamstrings', lats: 'Lats', obliques: 'Obliques', pecs: 'Chest', quads: 'Quads', rhomboids: 'Mid back', serratus: 'Side ribs', trapLower: 'Lower traps', trapMid: 'Mid back', trapUpper: 'Upper traps', triceps: 'Triceps' };

/** Three people in calm clothes, about 60, 70 and 55 years old. `shape: 1` is the second body and hair, for any look. `grey` is the share of grey hairs; `build` a fuller waist, slimmer arms and slimmer legs, in metres. */
export const LOOKS = {
  stone: { build: [0.012, 0.001, 0.001], skin: '#c99f88', lip: '#a8645a', iris: '#3d2c22', hair: '#3a302a', silver: '#a7a29a', grey: 0.42, shirt: '#c9c0ae', shorts: '#2c3b43', sock: '#e4dfd3', shoe: '#3b4245', sole: '#e6e1d6' },
  ink: { shape: 1, build: [0.006, 0.001, 0.001], skin: '#7c5a48', lip: '#7a4440', iris: '#24180f', hair: '#4a4542', silver: '#c4c0b9', grey: 0.86, shirt: '#33445c', shorts: '#8f8b80', sock: '#d9d4c8', shoe: '#d8d2c5', sole: '#f0ece2' },
  clay: { build: [0.015, 0, -0.001], skin: '#b48769', lip: '#98584c', iris: '#2c1d13', hair: '#2b211c', silver: '#968e85', grey: 0.24, shirt: '#97705f', shorts: '#47433e', sock: '#4a4743', shoe: '#3b3936', sole: '#d9d3c6' },
};
const MUSCLE = { main: ['#96493a', '#a43a26'], help: ['#4a7288', '#28647f'] };
const CONTEXT = { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' };
/** When `focus` changes the body turns by itself to a side from which that muscle shows plainly: [the best side, from, to], in the same turns as `view`. `first` is where a picture with muscles starts, when the usual side hides them. */
const SIDES = {
  'back-squat': { Quads: [0.72, -1.3, 1.3], Glutes: [2.55, 2.35, 3.95], 'Inner thighs': [0.35, -0.5, 0.5] },
  'bent-over-row': { Lats: [2.4, 2, 4.3], 'Mid back': [2.5, 2.1, 4.2], 'Rear shoulders': [2.75, 2.5, 3.9], Biceps: [0.7, -1.2, 1.2] },
  'bench-press': { Chest: [2.5, 2.3, 4], Triceps: [0.15, -0.4, 0.35], 'Front shoulders': [2.75, 2.5, 3.8] },
  'push-up': { first: 0.6, Chest: [0.4, -0.6, 0.65], Triceps: [0.4, -0.6, 0.65], 'Front shoulders': [0.25, -0.4, 0.4] },
  'romanian-deadlift': { Hamstrings: [2.5, 2, 4.3], Glutes: [2.5, 2.05, 4.25], 'Lower back': [2.6, 2.3, 4] },
  'reverse-lunge': { Quads: [0.8, -0.7, 1.4], Glutes: [2.2, 1.8, 3.3], Hamstrings: [1.8, 1.6, 2.5] },
  'overhead-press': { 'Front shoulders': [0.5, -0.8, 0.85], Triceps: [0.5, -9, 9], 'Upper traps': [2.65, 2.4, 3.9] },
  'lateral-raise': { first: 2.5, 'Side shoulders': [2.5, 1.7, 4.6], 'Upper traps': [2.65, 2.3, 4] },
  'biceps-curl': { Biceps: [0.5, -0.5, 0.85], Forearms: [0.5, -1, 1.1] },
  'calf-raise': { Calves: [2.45, 1.85, 4.3] },
};
const DEFAULTS = { move: 'back-squat', mode: 'play', at: 0, speed: 1, look: 'stone', muscles: false, focus: null, yaw: null, turnable: true, tone: 'light', zoom: 1, calm: false, bare: false, reps: null };

// ---- numbers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const round = (d) => Math.atan2(Math.sin(d), Math.cos(d)), linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const mulM = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) { let s = 0; for (let k = 0; k < 4; k += 1) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const lookAt = (e, c) => { const z = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x), d = (a) => -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]); };
/** A part whose own x axis points along `dir`, stretched [length, height, depth] and moved to `at`. */
const place = (at, dir, s) => { const x = norm(dir), z = norm(cross(x, Math.abs(x[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])), y = cross(z, x); return new Float32Array([x[0] * s[0], x[1] * s[0], x[2] * s[0], 0, y[0] * s[1], y[1] * s[1], y[2] * s[1], 0, z[0] * s[2], z[1] * s[2], z[2] * s[2], 0, at[0], at[1], at[2], 1]); };

// ---- shaders
const LIT = `
float open1(vec2 u, float z){ return step(z,texture(uSM,u).r); }
float lit(vec3 q){ vec2 p=q.xy*S-.5, f=fract(p), a=(floor(p)+.5)/S; float e=1./S; return mix(mix(open1(a,q.z),open1(a+vec2(e,0),q.z),f.x),mix(open1(a+vec2(0,e),q.z),open1(a+e,q.z),f.x),f.y); }`.replaceAll('S,', SHADOW + '.,').replaceAll('S-', SHADOW + '.-').replaceAll('/S', '/' + SHADOW + '.');
const HEAD = '#version 300 es\nprecision highp float; precision highp sampler2D;\n';
const VS = `${HEAD}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in uvec4 aBone; layout(location=3) in vec4 aWeight; layout(location=4) in vec4 aKind; layout(location=5) in uvec4 aGroup; layout(location=6) in vec4 aShare; layout(location=7) in vec4 aWay; layout(location=8) in vec4 aNor2;
uniform sampler2D uBones; uniform mat4 uVP, uSVP; uniform vec3 uElbow, uWrist, uFore[4], uSwell[2]; uniform vec4 uWork[32]; uniform float uBreath, uSide; uniform vec3 uBuild; uniform float uTuck, uShape;
out vec3 vPos, vNor, vRest; out vec4 vKind, vTint, vShadow;
mat3x4 bone(uint j){ int x=int(j)*4; return mat3x4(texelFetch(uBones,ivec2(x,0),0),texelFetch(uBones,ivec2(x+1,0),0),texelFetch(uBones,ivec2(x+2,0),0)); }
vec4 turn(uint j){ return texelFetch(uBones,ivec2(int(j)*4+3,0),0); }
vec3 rot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){
  mat3x4 m=bone(aBone.x)*aWeight.x+bone(aBone.y)*aWeight.y+bone(aBone.z)*aWeight.z+bone(aBone.w)*aWeight.w; vec3 way=aWay.xyz*(uShape/4000.), at=aPos+way, nor=normalize(mix(aNor.xyz,aNor2.xyz,uShape));
  // People differ: a fuller waist, slimmer arms, slimmer legs. The hands stay as they are, so they still fit the bar.
  if(aKind.z<.5&&at.y>.74&&at.y<1.3){ float d=(at.y-1.0)/.115, f=uBuild.x*exp(-d*d)*(max(nor.z,0.)+.62*abs(nor.x)+.25*max(-nor.z,0.)); at+=vec3(nor.x,0.,nor.z)*f; nor=normalize(nor+vec3(0.,2.*d/.115*f,0.)); }
  at-=nor*(aKind.z*uBuild.y*smoothstep(.9,.98,at.y)*smoothstep(1.36,1.2,at.y)+(1.-aKind.z)*uBuild.z*smoothstep(.13,.2,at.y)*smoothstep(.6,.46,at.y));
  vPos=vec4(at,1.)*m; vNor=normalize(vec4(nor,0.)*m);
  // A risen shoulder squeezes the trapezius against the neck and the muscle swells. Bones alone would leave a dip there.
  { vec3 z=vec3(.052,.06,.065), c=(vec3(abs(at.x),at.yz)-vec3(.138,1.405,0.))/z, push=uSwell[at.x>0.?0:1]; float g=exp(-dot(c,c)); vec3 slope=vec4(-2.*g*c/z*vec3(at.x>0.?1.:-1.,1.,1.),0.)*m; vPos+=push*g; vNor=normalize(vNor-slope*dot(push,vNor)/max(1.+dot(push,slope),.3)); }
  // A breath lifts the ribs a little, most at the front of the chest.
  if(aKind.z<.5){ vec3 c=(at-vec3(0.,1.24,.07))/vec3(.2,.16,.16); vPos+=(vNor+vec3(0.,.4,0.))*uBreath*exp(-dot(c,c)); }
  // Averaging matrices flattens a twisted forearm. There the rotations are averaged, about the straight line from elbow to wrist.
  if(aKind.z>.5){ vec3 side=vec3(at.x>0.?1.:-1.,1.,1.), E=uElbow*side, A=uWrist*side-E; float t=dot(at-E,A)/dot(A,A), k=smoothstep(.0,.16,t)*(1.-smoothstep(1.,1.12,t));
    if(k>0.){ vec4 a=turn(aBone.x), q=a*aWeight.x, b; b=turn(aBone.y); q+=b*aWeight.y*(dot(a,b)<0.?-1.:1.); b=turn(aBone.z); q+=b*aWeight.z*(dot(a,b)<0.?-1.:1.); b=turn(aBone.w); q+=b*aWeight.w*(dot(a,b)<0.?-1.:1.); q=normalize(q);
      vec3 c=E+A*clamp(t,0.,1.); int s=at.x>0.?0:2; vPos=mix(vPos,mix(uFore[s],uFore[s+1],clamp(t,0.,1.))+rot(q,at-c),k); vNor=normalize(mix(vNor,rot(q,nor),k)); } }
  // Skin that lies against skin at rest is open to the light once the bones that hold it turn apart.
  float whole=(dot(m[0].xyz,m[0].xyz)+dot(m[1].xyz,m[1].xyz)+dot(m[2].xyz,m[2].xyz))/3.;
  // uWork, per muscle: main or not, helping or not, strength now, how much it stands out. Sums are divided later, so borders do not fade.
  vTint=vec4(0); if(uSide*at.x>=0.) for(int k=0;k<3;k++){ vec4 w=uWork[aGroup[k]]; float s=aShare[k]; vTint+=vec4(w.x*s,w.y*s,(w.x+w.y)*w.z*s,(w.x+w.y)*w.w*s); }
  bool cap=aKind.x>5.5; vRest=at-way; vKind=vec4(cap?0.:aKind.x,mix(aKind.y,1.,smoothstep(.0,.35,1.-whole)),aKind.z,cap?1.:aKind.w*(1.-uShape)); vShadow=uSVP*vec4(vPos+vNor*.008,1.); gl_Position=uVP*vec4(vPos,1.);
  // The waistband stays under the shirt in every pose: it is drawn as if it lay 6 cm further back.
  if(aKind.x>1.5&&aKind.x<2.5) { float d=.06*smoothstep(.785,.81,at.y); gl_Position.z+=uTuck*d/(gl_Position.w+d); }
}`;
const LIGHT = `
uniform vec3 uEye, uL, uBack; uniform float uDeep, uShape;
const vec3 SUN=vec3(1.0,.95,.885);
vec3 sky(vec3 n){ return mix(mix(vec3(.27,.245,.225),vec3(.40,.41,.41),n.y*.5+.5),mix(vec3(.14,.165,.155),vec3(.34,.36,.355),n.y*.5+.5),uDeep); }
vec3 shown(vec3 c){ c=min(c,mix(c,1.-exp(-c*1.25),smoothstep(.55,1.2,c))); return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); }`;
const FS = `${HEAD}
in vec3 vPos, vNor, vRest; in vec4 vKind, vTint, vShadow;
uniform vec3 uSkin, uLip, uIris, uHair, uSilver, uShirt, uShorts, uSock, uShoe, uSole, uMain[2], uHelp[2]; uniform float uGrey, uShow, uPix; uniform sampler2D uSM; out vec4 col;
${LIGHT}${LIT}
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
float into(float d){ float w=fwidth(d)*.7+.0002; return 1.-smoothstep(-w,w,d); }
vec3 bump(vec3 n, float h){ vec3 x=dFdx(vPos), y=dFdy(vPos), a=cross(y,n), b=cross(n,x); float d=dot(x,a); vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(d)*n-g+1e-12*n); }
void main(){
  vec3 p=vRest, V=normalize(uEye-vPos), N=normalize(vNor); bool back=!gl_FrontFacing&&vKind.x>.5; if(back) N=-N;
  float kind=floor(vKind.x+.5), ao=smoothstep(-.1,.85,vKind.y), arm=vKind.z, side=p.x>0.?1.:-1., ax=abs(p.x), fine=1.-smoothstep(.0004,.0016,uPix);
  vec3 base=uSkin; float skin=0., gloss=.05, tight=18., fuzz=.0, wet=0., tinted=1.;
  if(kind<.5){ skin=1.; bool head=p.y>1.45&&arm<.5;
    // Blood shows where skin is thin or often in the sun: cheeks, nose, ears, knuckles, elbows, knees.
    float warm=0.;
    if(head){ warm+=.55*exp(-pow(length((vec3(ax,p.yz)-vec3(.043,1.545,.112))/vec3(.021,.017,.03)),2.))+.5*exp(-pow(length((p-vec3(0.,1.546,.15))/vec3(.014,.012,.02)),2.))+.45*smoothstep(.074,.082,ax)*step(p.y,1.592); }
    else if(arm>.5) warm+=.35*smoothstep(.9,.8,p.y)+.18*exp(-pow((p.y-1.09)/.03,2.)); else warm+=.22*exp(-pow((p.y-.465)/.04,2.))*step(0.,p.z);
    base*=mix(vec3(1),vec3(1.07,.86,.82),clamp(warm,0.,1.)); base*=.965+.07*noise(p.xy*60.+p.z*40.); gloss=.075; tight=16.;
    if(head&&p.z>.075&&vKind.w<.6){ vec3 e=vec3(ax,p.yz)-vec3(.0329,1.578,.1218); float r=length(e), ball=into(r-.0147)*step(0.,e.z);
      // Lips: a little redder than the skin, with a soft edge and a quiet line where they meet.
      float t=clamp(ax/.0245,0.,1.), dy=p.y-1.5062-.0021*exp(-pow((ax-.024)/.009,2.)), up=.0072*pow(1.-t*t,.75)*(1.-.2*exp(-p.x*p.x/2.6e-5)), low=.0088*pow(1.-t*t,.6), lip=(1.-smoothstep(-.0018,.0008,dy>0.?dy-up*(1.+.3*uShape):-dy-low*(1.+.25*uShape)))*step(.1,p.z);
      base=mix(base,uLip,lip*.6); base*=1.-.5*exp(-pow(dy/.0010,2.))*(1.-smoothstep(.017,.0255,ax))*step(.1,p.z); gloss+=lip*.03;
      // Quiet signs of age: under the eyes, from nose to mouth, and faint lines across the forehead.
      base*=1.-.17*exp(-pow(length((e.xy-vec2(-.001,-.0135))/vec2(.013,.0032)),2.)); { vec2 a=vec2(.0185,1.537), b=vec2(.0325,1.506), q=vec2(ax,p.y); float h=clamp(dot(q-a,b-a)/dot(b-a,b-a),0.,1.), c=length(q-mix(a,b,h)-vec2(.002*sin(h*3.14),0.)); base*=1.-.18*exp(-c*c/9e-6)*(1.-.5*h); }
      { vec2 d=vec2(ax-.0465,p.y-1.5775); float a=atan(d.y,max(d.x,.0001))+.15, l=exp(-pow((abs(a)-.0)/.09,2.))+exp(-pow((abs(a)-.5)/.09,2.)); base*=1.-.13*l*smoothstep(.0015,.005,d.x)*(1.-smoothstep(.009,.0145,d.x))*fine; }
      { float c=abs(ax-.0265-.10*(1.494-p.y)), v=1.494-p.y; base*=1.-.10*exp(-c*c/1e-5)*smoothstep(-.004,.004,v)*(1.-smoothstep(.010,.020,v)); }
      { float l=0.; for(int k=0;k<3;k++) l+=exp(-pow((p.y-1.6155-.0082*float(k)-.0025*cos(ax*40.)-.0008*sin(p.x*170.+float(k)*2.))/.0008,2.)); base*=1.-.12*l*(1.-smoothstep(.022,.045,ax))*fine; }
      // Brows: short hairs along the ridge, level and calm.
      { float u=(ax-.0125)/.043, mid=1.5938+(.0036+.0014*uShape)*sin(clamp(u,0.,1.)*2.5)-.0022*u, thick=mix(.0040,.0018,clamp(u,0.,1.))*mix(1.,.74,uShape), h=noise(vec2(ax*900.+p.y*700.,p.y*260.)); float b=(1.-smoothstep(thick*.4,thick*1.3,abs(p.y-mid)))*smoothstep(-.08,.1,u)*(1.-smoothstep(.8,1.08,u)); base=mix(base,mix(uHair,uSilver,uGrey*.4)*.9,b*mix(.62,.45+.45*h,fine)); }
      // Eyes. The lids lie on the ball of the eye: open as far as a relaxed adult's, a dark upper edge, the iris partly under it.
      if(ball>0.){ float x=(e.x+.0006)/.0136, open=max(1.-x*x,0.), top=.0044*pow(open,.7)-.0004, bot=-.0050*pow(open,.62)-.0004, slit=min(top-e.y,e.y-bot), w=max(uPix*.6,.00035), in1=smoothstep(-w,w,slit)*step(abs(x),1.);
        vec3 lid=base*mix(vec3(.93,.86,.83),vec3(1),smoothstep(.0,.004,-slit)); lid*=1.-.72*exp(-pow((e.y-top)/.00085,2.))*step(abs(x),1.02)-.16*exp(-pow((e.y-bot)/.0009,2.))*step(abs(x),1.);
        vec3 g=normalize(vec3(-.04,-.03,1.)), q=normalize(e); float a=acos(clamp(dot(q,g),-1.,1.)); vec3 eye=mix(vec3(.37,.33,.30),vec3(.29,.185,.15),smoothstep(.45,.95,abs(x))*.75);
        eye=mix(eye,uIris*(.75+.9*smoothstep(.12,.36,a)),1.-smoothstep(.425,.48,a)); eye=mix(eye,vec3(.006),1.-smoothstep(.15,.19,a)); eye*=1.-.55*smoothstep(-.0005,.0042,e.y); base=mix(base,mix(lid,eye,in1),ball); skin=mix(skin,.3,ball*in1); wet=ball*in1; }
      else base*=1.-.35*(1.-smoothstep(.0147,.0162,r))*step(0.,e.z);
    }
    if(uShape>.5&&vKind.w>.02){ // The second head of hair: short, close curls, thinner towards the hairline.
      vec3 q=p*210.; q+=1.1*vec3(noise(q.yz*.45),noise(q.zx*.45+7.),noise(q.xy*.45+3.)); vec3 w=abs(normalize(p-vec3(0.,1.59,.03))); w=w*w; float c=dot(w,vec3(noise(q.yz),noise(q.zx),noise(q.xy))), c2=dot(w,vec3(noise(q.yz*2.7),noise(q.zx*2.7),noise(q.xy*2.7))), d=mix(.5,c2,fine), h=smoothstep(.3,.7,vKind.y+(c-.5)*.38+(d-.5)*.4); if(h<.3) discard; h=1.;
      base=mix(base,mix(uHair,uSilver,clamp(uGrey+(d-.5)*.35+(c-.5)*.2,0.,1.))*(.62+.42*c+.24*d),h); skin*=1.-h; gloss=mix(gloss,.02,h); fuzz=h*.10; tinted=1.-h; N=bump(N,h*(c*.0022+d*.0008*fine)); ao=1.;
    } else if(vKind.w>.02){ // Hair: combed back, so strands lie in planes through the forehead and the nape. Grey and dark hairs lie side by side.
      vec3 A=normalize(vec3(-.02,.115,.215)), c=p-vec3(0.,1.495,-.072), u=normalize(cross(vec3(1,0,0),A)), v=cross(A,u); float f=atan(dot(c,v),dot(c,u)), l=dot(c,A), tidy=smoothstep(.02,.07,length(c-l*A)); f+=.05*sin(l*38.+f*3.)+.03*noise(vec2(f*9.,l*30.));
      float s=mix(.5,noise(vec2(f*38.,l*22.)),tidy), s2=noise(vec2(f*150.,l*36.)), s3=noise(vec2(f*330.,l*50.)), d=mix(.5,.5*s2+.5*s3,fine*tidy), h=smoothstep(.34,.98,vKind.w+(d-.5)*.5+(s-.5)*.1);
      float g=clamp(uGrey+(d-.5)*.45*(1.-abs(2.*uGrey-1.)*.6)+(s-.5)*.22+.22*smoothstep(1.625,1.575,p.y)*(1.-uGrey),0.,1.); vec3 hc=mix(uHair,uSilver,g)*(.80+.26*d+.14*s);
      base=mix(base,hc,h); skin*=1.-h; gloss=mix(gloss,.05,h); tight=mix(tight,22.,h); fuzz=h*.05; tinted=1.-h; N=bump(N,h*(s*.0013+d*.0007*fine)); ao=mix(ao,1.,h*.5); }
  } else if(kind<1.5){ base=uShirt; fuzz=.14; gloss=.0; float al=(ax-.1758)*.4284-(p.y-1.3383)*.9036, nk=mix(1.424+3.*ax*ax,1.367+5.8*ax*ax,smoothstep(-.035,.05,p.z))+45.*pow(max(0.,ax-.07),2.)-p.y;
    float hem=arm>.5?.178-al:p.y-.806, rib=arm>.5?1.:smoothstep(.0,.0015,nk-.0165); base*=1.-.16*exp(-pow((hem-.016)/.0011,2.))*fine; base*=mix(.93,1.,rib); base*=1.-.25*exp(-pow((nk-.0172)/.0012,2.))*(arm>.5?0.:1.);
    base*=.985+.03*noise(p.xy*vec2(420.,300.)+p.z*300.)*fine;
  } else if(kind<2.5){ base=uShorts; fuzz=.1; gloss=.02; base*=1.-.18*exp(-pow((p.y-.5-.02)/.0011,2.))*fine; base*=1.-.2*exp(-pow((abs(p.z-.004)-.0)/.0016,2.))*step(.1,ax)*fine; base*=.985+.03*noise(p.yz*vec2(400.,400.)+p.x*300.)*fine;
  } else if(kind<3.5){ base=uSock; fuzz=.1; tinted=.0; base*=1.-.12*exp(-pow((p.y-.132)/.0012,2.))*fine;
  } else if(kind<4.5){ tinted=0.; vec2 q=vec2(ax,p.z)-vec2(.17646,-.088), c=vec2(dot(q,vec2(.3377,.9412)),dot(q,vec2(.9412,-.3377))); base=uShoe; gloss=.03; tight=12.;
    // Laces, tone on tone, a seam round the toe and a padded collar.
    float mid=c.y+.012-.06*(c.x-.1), on=smoothstep(.088,.092,c.x)*(1.-smoothstep(.150,.154,c.x))*step(.05,p.y), w=smoothstep(.30,.42,abs(fract(c.x*88.)-.5)); base=mix(base,mix(uShoe,uSole,.22),on*w*smoothstep(.0205,.019,abs(mid))); base*=1.-.35*on*(1.-w)*smoothstep(.0205,.019,abs(mid)); base*=1.-.3*exp(-pow((abs(mid)-.0215)/.0009,2.))*on*fine;
    base*=1.-.22*exp(-pow((c.x-.186+3.*c.y*c.y)/.001,2.))*fine; base*=1.-.2*smoothstep(.077,.084,p.y+.09*max(0.,c.x-.07));
  } else { tinted=0.; base=uSole*(1.-.18*exp(-pow((p.y-.0125)/.0011,2.))*fine); gloss=.03; tight=10.; }
  // Muscles: clothes turn paler so the two colours read, and a working muscle deepens as it pushes.
  if(kind>1.5) base=mix(base,base*1.35+.012,uDeep); // dark cloth keeps its shape on a dark page
  float cloth=(kind>.5&&kind<2.5)?1.:0.; { float l=dot(base,vec3(.3,.6,.1)), m=mix(l,.46,.42); base=mix(base,mix(vec3(m),base*m/max(l,.01),kind>1.5?.22:.4),cloth*uShow); } if(back){ base*=.72; skin=0.; tinted=0.; }
  { float sum=max(vTint.x+vTint.y,1e-3), lv=clamp(vTint.z/sum,0.,1.), st=clamp(vTint.w/sum,0.,1.), k=smoothstep(.25,.95,lv), a=mix(.8,.97,k)*st*uShow*tinted;
    float h=smoothstep(.40,.58,vTint.y), m=smoothstep(.40,.58,vTint.x), rim=1.-.16*a*(h*(1.-smoothstep(.56,.70,vTint.y))+m*(1.-smoothstep(.56,.70,vTint.x))); base=mix(base,mix(uHelp[0],uHelp[1],k),a*.88*h); base=mix(base,mix(uMain[0],uMain[1],k),a*.92*m); base*=rim; skin*=1.-.4*a*step(.5,max(vTint.x,vTint.y)); }
  // Light: one soft lamp that goes round with the camera, light from all round, and a little from behind.
  float nl=dot(N,uL), sh=1.; if(nl>-.05){ vec3 q=vShadow.xyz*.5+.5; q.z-=.0022; float s=lit(q); float soft=mix(1.,3.6,cloth); q.z-=.0026*cloth; for(int k=0;k<10;k++){ float a=float(k)*2.4+.4; s+=lit(q+vec3(cos(a),sin(a),0.)*soft*.0044*sqrt((float(k)+.7)/10.)); } sh=mix(1.,s/11.,smoothstep(-.05,.25,nl)); sh=mix(sh,1.,.55*cloth); }
  vec3 wrap=mix(vec3(.14),vec3(.34,.25,.22),skin), d=clamp((nl+wrap)/(1.+wrap),0.,1.); vec3 shade=mix(vec3(sh),pow(vec3(max(sh,.001)),vec3(.82,1.,1.05)),skin);
  vec3 H=normalize(uL+V); float nv=max(dot(N,V),0.), nh=max(dot(N,H),0.), f=pow(1.-nv,4.);
  vec3 c=base*(SUN*d*shade*mix(.62,1.,ao)+sky(N)*mix(.35,1.,ao)*mix(vec3(1),vec3(1.06,.97,.94),skin));
  c+=base*vec3(1.,.9,.8)*pow(clamp(dot(N,uBack)*.6+.4,0.,1.),2.)*mix(.18,.34,uDeep)*ao;
  c+=SUN*sh*(gloss*pow(nh,tight)*(.5+f)+gloss*.35*pow(nh,tight*4.)*skin)*step(0.,nl)*ao+wet*SUN*sh*.55*pow(nh,420.);
  c+=(fuzz*sqrt(base)+.05*skin*vec3(1.,.8,.7)+mix(0.,.035,uDeep))*f*sky(N)*1.4*ao;
  col=vec4(shown(c),1.);
}`;
const FS_NONE = `${HEAD}out vec4 col; void main(){ col=vec4(0.); }`;
const VS_PART = `${HEAD}layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; uniform mat4 uVP, uSVP, uM; out vec3 vNor, vPos, vOwn; out vec4 vShadow;
void main(){ vec4 p=uM*vec4(aPos,1.); vPos=p.xyz; vOwn=aPos; mat3 m=mat3(uM); vNor=m*(aNor/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))); vShadow=uSVP*p; gl_Position=uVP*p; }`;
const FS_PART = `${HEAD}in vec3 vNor, vPos, vOwn; in vec4 vShadow; uniform vec3 uColor; uniform vec4 uMetal; uniform vec2 uSize; uniform sampler2D uSM; out vec4 col;${LIGHT}${LIT}
void main(){ vec3 N=normalize(vNor), V=normalize(uEye-vPos); if(uMetal.w>1.5&&(abs(vOwn.x)>.97||dot(N,V)<0.)) discard; if(dot(N,V)<0.) N=-N; vec3 q=vShadow.xyz*.5+.5; q.z-=.002; float s=(lit(q)+lit(q+vec3(.0016,.0016,0.))+lit(q-vec3(.0016,.0016,0.)))/3., nl=max(dot(N,uL),0.), nh=max(dot(N,normalize(uL+V)),0.), f=pow(1.-max(dot(N,V),0.),4.);
  // A made-up studio for the metal to mirror: bright above and to the side, dark below.
  vec3 R=reflect(-V,N); float room=smoothstep(-.2,.9,R.y)*.55+.75*smoothstep(.75,.97,dot(R,uL))*s+.12; vec3 c=uColor*(SUN*nl*s+sky(N))*(1.-uMetal.x)+uColor*room*2.*uMetal.x+vec3(uMetal.y*pow(nh,uMetal.z)*s+f*.10)*SUN*.6;
  float e=smoothstep(0.,uSize.x*.07,min(gl_FragCoord.x,uSize.x-gl_FragCoord.x))*min(uMetal.w,1.); col=vec4(shown(c)*e,e); }`;
const VS_FLOOR = `${HEAD}layout(location=0) in vec3 aPos; uniform mat4 uVP, uSVP; uniform vec3 uC; out vec2 vP; out vec4 vShadow; void main(){ vec3 p=vec3(aPos.x*3.,0.,aPos.z*3.)+uC; vP=p.xz-uC.xz; vShadow=uSVP*vec4(p,1.); gl_Position=uVP*vec4(p,1.); }`;
const FS_FLOOR = `${HEAD}in vec2 vP; in vec4 vShadow; uniform sampler2D uSM; uniform vec3 uInk; uniform float uDark, uReach; uniform vec4 uFeet[4]; uniform vec2 uSize; out vec4 col;${LIT}
void main(){ vec3 q=vShadow.xyz*.5+.5; q.z-=.001; float s=0., n=0.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ float w=exp(-float(x*x+y*y)*.18); s+=lit(q+vec3(vec2(x,y)*.0062,0.))*w; n+=w; } float a=(1.-s/n)*.62; float r=length(vP); a*=1.-smoothstep(uReach*.45,uReach,r);
 for(int i=0;i<4;i++){ vec2 d=vP-uFeet[i].xy; float k=dot(d,d); a+=(exp(-k*150.)*.62+exp(-k*22.)*.22)*uFeet[i].z*(1.-a); }
 vec2 g=gl_FragCoord.xy; a*=uDark*smoothstep(0.,uSize.x*.09,min(g.x,uSize.x-g.x))*smoothstep(0.,uSize.y*.03,g.y); col=vec4(uInk*a,a); }`;

// ---- work in small pieces, so a tap is always answered in between
const rest = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }));
/** Runs a job made of steps. A step that answers `true` waits for the graphics chip and is asked again a little later. */
const inSteps = async (job) => { for (let s = job.next(); !s.done; s = job.next()) if (s.value) await new Promise((r) => { setTimeout(r, 12); }); else await rest(); };

// ---- the data file
const load8 = (raw, [o, l], n, cols) => { const out = new Uint8Array(l); for (let c = 0; c < cols; c += 1) { let x = 0; for (let i = 0; i < n; i += 1) { x = (x + raw[o + c * n + i]) & 255; out[i * cols + c] = x; } } return out; };
const load16 = (raw, [o], n, cols, signed) => { const all = n * cols, out = signed ? new Int16Array(all) : new Uint16Array(all); for (let c = 0; c < cols; c += 1) { let x = 0; for (let i = 0; i < n; i += 1) { const z = raw[o + c * n + i] | raw[o + all + c * n + i] << 8; x = (x + ((z >>> 1) ^ -(z & 1))) & 65535; out[i * cols + c] = x; } } return out; };
async function readData(url) {
  const answer = await fetch(url); if (!answer.ok) throw new Error('No figure data'); const [, line, text] = (await answer.text()).split('\n'); await rest(); const info = JSON.parse(line); await rest(); const coded = atob(text), bytes = new Uint8Array(coded.length); await rest(); for (let i = 0; i < coded.length; i += 1) bytes[i] = coded.charCodeAt(i); await rest();
  const raw = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), { points: n, views, names } = info, B = names.length, at = Object.fromEntries(names.map((b, i) => [b, i]));
  await rest(); const pos = Float32Array.from(load16(raw, views.pos, n, 3), (x, i) => info.lo[i % 3] + x / 16383 * info.span), nor = Int8Array.from(load8(raw, views.nor, n, 3), (x) => x - 128), ao = load8(raw, views.ao, n, 1), mat = load8(raw, views.mat, n, 1), bone = load8(raw, views.bone, n, 4), weight = load8(raw, views.weight, n, 4), group = load8(raw, views.group, n, 3), share = load8(raw, views.share, n, 3), index = load16(raw, views.idx, info.corners / 3, 3);
  await rest();
  // Everything about a corner that only the colours need: what it is, contact shade, share of arm, hair.
  const isArm = names.map((b) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(b)), kind = new Float32Array(n * 4); for (let i = 0; i < n; i += 1) { let arm = 0; for (let k = 0; k < 4; k += 1) if (isArm[bone[i * 4 + k]]) arm += weight[i * 4 + k]; kind.set([mat[i] > 63 ? mat[i] - 63 : 0, ao[i] / 255, arm / 255, mat[i] > 63 ? 0 : mat[i] / 63], i * 4); }
  const nor4 = new Int8Array(n * 4), group4 = new Uint8Array(n * 4), share4 = new Uint8Array(n * 4); for (let i = 0; i < n; i += 1) for (let k = 0; k < 3; k += 1) { nor4[i * 4 + k] = nor[i * 3 + k]; group4[i * 4 + k] = group[i * 3 + k]; share4[i * 4 + k] = share[i * 3 + k]; }
  const cols = B * 7 + 24, tracks = {}; for (const [i, t] of info.tracks.entries()) { await rest(); const whole = load16(raw, views['t' + i], t.n, cols, true), rows = new Float32Array(whole.length); for (let k = 0; k < whole.length; k += 1) { const c = k % cols; rows[k] = whole[k] / (c < B * 7 && c % 7 < 4 ? info.turn : info.place); } const v = views['l' + i]; tracks[t.id] = { ...t, rows, level: v ? raw.subarray(v[0], v[0] + v[1]) : null }; }
  await rest();
  // The second body: how far each corner moves, and how its normal turns with it.
  const step3 = load8(raw, views.way, n, 3), way = new Int8Array(n * 4), nor2 = new Int8Array(n * 4), bend = new Float32Array(n * 3); for (let i = 0; i < n; i += 1) for (let k = 0; k < 3; k += 1) way[i * 4 + k] = step3[i * 3 + k];
  for (const [sign, of] of [[-1, 0], [1, 1 / 4000]]) { const sum = new Float32Array(n * 3), p = (i, k) => pos[i * 3 + k] + way[i * 4 + k] * of; for (let i = 0; i < index.length; i += 3) { const a = index[i], b = index[i + 1], c = index[i + 2], ux = p(b, 0) - p(a, 0), uy = p(b, 1) - p(a, 1), uz = p(b, 2) - p(a, 2), vx = p(c, 0) - p(a, 0), vy = p(c, 1) - p(a, 1), vz = p(c, 2) - p(a, 2), x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { sum[q * 3] += x; sum[q * 3 + 1] += y; sum[q * 3 + 2] += z; } } for (let i = 0; i < n; i += 1) { const l = Math.hypot(sum[i * 3], sum[i * 3 + 1], sum[i * 3 + 2]) || 1; for (let k = 0; k < 3; k += 1) bend[i * 3 + k] += sign * sum[i * 3 + k] / l; } await rest(); }
  for (let i = 0; i < n; i += 1) { const x = nor[i * 3] / 127 + bend[i * 3], y = nor[i * 3 + 1] / 127 + bend[i * 3 + 1], z = nor[i * 3 + 2] / 127 + bend[i * 3 + 2], l = Math.hypot(x, y, z) || 1; nor2[i * 4] = x / l * 127; nor2[i * 4 + 1] = y / l * 127; nor2[i * 4 + 2] = z / l * 127; }
  return { ...info, B, at, cols, tracks, pos, way, nor2, nor: nor4, kind, bone, weight, group: group4, share: share4, index, hand: names.map((b) => /^(th[ABC]|[imrl]\d)/.test(b)) };
}

// ---- poses
/** The whole body at moment `t` of a movement: a turn (xyzw) and a place for every bone, and where the equipment is. */
function poseAt(data, track, t, bare, out, sway = 0) {
  const { B, cols, parent, rest, hand, tracks, at } = data, f = ((t % 1) + 1) % 1 * track.n, i = Math.min(track.n - 1, Math.floor(f)), j = (i + 1) % track.n, w = f - i, a = track.rows, open = tracks.standing.rows, ao = i * cols, bo = j * cols;
  for (let b = 0; b < B; b += 1) {
    const free = bare && hand[b], r = free ? open : a, p0 = (free ? 0 : ao) + b * 7, p1 = (free ? 0 : bo) + b * 7, m = (k) => r[p0 + k] + (r[p1 + k] - r[p0 + k]) * w; let x = m(0), y = m(1), z = m(2), q = m(3), px = m(4), py = m(5), pz = m(6); const l = Math.hypot(x, y, z, q) || 1; x /= l; y /= l; z /= l; q /= l; const o = b * 7, u = parent[b];
    if (sway && (b === at.L3 || b === at.L1)) { const k = sway, c = x, d = q; x = c + k * d; q = d - k * c; }
    if (u < 0) { out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = q; out[o + 4] = px; out[o + 5] = py; out[o + 6] = pz; continue; }
    const g = u * 7, ax = out[g], ay = out[g + 1], az = out[g + 2], aw = out[g + 3]; px += rest[b][0] - rest[u][0]; py += rest[b][1] - rest[u][1]; pz += rest[b][2] - rest[u][2];
    out[o] = aw * x + ax * q + ay * z - az * y; out[o + 1] = aw * y - ax * z + ay * q + az * x; out[o + 2] = aw * z + ax * y - ay * x + az * q; out[o + 3] = aw * q - ax * x - ay * y - az * z;
    const tx = 2 * (ay * pz - az * py), ty = 2 * (az * px - ax * pz), tz = 2 * (ax * py - ay * px); out[o + 4] = out[g + 4] + px + aw * tx + ay * tz - az * ty; out[o + 5] = out[g + 5] + py + aw * ty + az * tx - ax * tz; out[o + 6] = out[g + 6] + pz + aw * tz + ax * ty - ay * tx;
  }
  for (let k = 0; k < 24; k += 1) out[B * 7 + k] = a[ao + B * 7 + k] + (a[bo + B * 7 + k] - a[ao + B * 7 + k]) * w;
  return out;
}
/** Round shapes and boxes for the equipment. A profile is a list of [along, radius] turned round the x axis. */
function lathe(profile, n = 40) { const v = [], f = []; for (let s = 0; s + 1 < profile.length; s += 1) { const [x0, r0] = profile[s], [x1, r1] = profile[s + 1], l = Math.hypot(x1 - x0, r1 - r0) || 1, nx = -(r1 - r0) / l, nr = (x1 - x0) / l, o = v.length / 6; for (let k = 0; k <= n; k += 1) { const c = Math.cos(k / n * 2 * Math.PI), d = Math.sin(k / n * 2 * Math.PI); v.push(x0, r0 * c, r0 * d, nx, nr * c, nr * d, x1, r1 * c, r1 * d, nx, nr * c, nr * d); if (k < n) { const i = o + k * 2; f.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } } } return { v, f }; }
function pad(r = 0.32, n = 5) { const v = [], f = []; for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) { const o = v.length / 6, m = n * 2; for (let i = 0; i <= m; i += 1) for (let j = 0; j <= m; j += 1) { const g = (k) => { const x = k / m * 2 - 1; return Math.sign(x) * Math.abs(x) ** 0.6; }, c = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = g(i); c[(a + 2) % 3] = g(j); const core = c.map((x) => clamp(x, -(1 - r), 1 - r)), d = norm(c.map((x, k) => x - core[k])); v.push(...core.map((x, k) => x + d[k] * r), ...d); if (i < m && j < m) { const p = o + i * (m + 1) + j; f.push(p, p + 1, p + m + 1, p + 1, p + m + 2, p + m + 1); } } } return { v, f }; }

class Figure {
  constructor(data, canvas) {
    this.data = data; this.canvas = canvas; this.pose = new Float32Array(data.B * 7 + 24); this.palette = new Float32Array(data.B * 16); this.work = new Float32Array(128); this.fore = new Float32Array(12); this.swell = new Float32Array(6); this.hosts = new WeakMap(); this.boxes = new Map(); this.host = null; this.onTurn = null; this.onRep = null; this.paused = false; this.seen = true; this.lost = false; this.raf = 0; this.last = 0; this.slow = 0; this.sharp = 2;
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' }); canvas.className = 'hf-fig-live'; canvas.setAttribute('aria-hidden', 'true');
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; cancelAnimationFrame(this.raf); this.raf = 0; this.host?.el.classList.remove('is-live'); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.ready = false; inSteps(this.build()).then(() => { this.paint(); if (this.host) this.arrive(this.host); this.wake(); }, () => { this.lost = true; }); });
    this.gestures(); this.tick = this.tick.bind(this);
    this.watch = new IntersectionObserver((list) => { this.seen = list[list.length - 1].isIntersecting; if (this.seen) this.wake(); }); this.watch.observe(canvas);
    this.size = new ResizeObserver(() => { if (this.host) { this.paint(); this.wake(); } }); this.size.observe(canvas); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
  }

  // ---- WebGL. `build` and `draw` are lists of steps; a page may do other things between two of them.
  * build() {
    const gl = this.gl = this.canvas.getContext('webgl2', CONTEXT); if (!gl) throw new Error('No WebGL2'); const d = this.data; this.programs = {}; this.ready = false; const later = gl.getExtension('KHR_parallel_shader_compile'); yield;
    const attribute = (at, data, n, type, whole, scaled) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); if (whole) gl.vertexAttribIPointer(at, n, type, 0, 0); else gl.vertexAttribPointer(at, n, type, !!scaled, 0, 0); };
    this.body = gl.createVertexArray(); gl.bindVertexArray(this.body); attribute(0, d.pos, 3, gl.FLOAT); attribute(1, d.nor, 4, gl.BYTE, false, true); attribute(2, d.bone, 4, gl.UNSIGNED_BYTE, true); attribute(3, d.weight, 4, gl.UNSIGNED_BYTE, false, true); attribute(4, d.kind, 4, gl.FLOAT); attribute(5, d.group, 4, gl.UNSIGNED_BYTE, true); attribute(6, d.share, 4, gl.UNSIGNED_BYTE, false, true); attribute(7, d.way, 4, gl.BYTE); attribute(8, d.nor2, 4, gl.BYTE, false, true);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.index, gl.STATIC_DRAW);
    const mesh = ({ v, f }) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); for (const at of [0, 1]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 24, at * 12); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(f), gl.STATIC_DRAW); return { vao, n: f.length }; };
    this.parts = {
      rod: mesh(lathe([[-1, 0], [-1, 0.86], [-0.99, 1], [0.99, 1], [1, 0.86], [1, 0]], 24)),
      // An iron plate: a rounded rim, a sunk face and a raised middle.
      plate: mesh(lathe([[-0.72, 0], [-0.9, 0.19], [-0.9, 0.29], [-0.5, 0.33], [-0.5, 0.8], [-0.86, 0.84], [-1, 0.88], [-1, 0.94], [-0.75, 0.985], [-0.35, 1], [0.35, 1], [0.75, 0.985], [1, 0.94], [1, 0.88], [0.86, 0.84], [0.5, 0.8], [0.5, 0.33], [0.9, 0.29], [0.9, 0.19], [0.72, 0]], 64)),
      bell: mesh(lathe([[-1, 0], [-1, 0.62], [-0.9, 0.78], [-0.62, 0.96], [-0.45, 1], [0.45, 1], [0.62, 0.96], [0.9, 0.78], [1, 0.62], [1, 0]], 48)), grip: mesh(lathe([[-1, 0.82], [-0.6, 1], [0, 1.08], [0.6, 1], [1, 0.82]], 24)), pad: mesh(pad()), floor: mesh({ v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], f: [0, 1, 2, 0, 2, 3] }),
    };
    yield; const near = () => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
    this.bones = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.bones); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, d.B * 4, 1); near(); this.depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW); near();
    this.lamp = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.lamp); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
    // All shaders are handed over at once and only asked about when they are done; asking earlier would make the page wait.
    const making = []; for (const [id, v, f] of [['body', VS, FS], ['cast', VS, FS_NONE], ['part', VS_PART, FS_PART], ['partCast', VS_PART, FS_NONE], ['floor', VS_FLOOR, FS_FLOOR]]) { const p = gl.createProgram(), both = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([type, source]) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p); making.push({ id, p, both }); gl.flush(); yield; }
    for (const { id, p, both } of making) { for (let n = 0; later && n < 400 && !gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR); n += 1) yield true; if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(id + ': ' + (both.map((s) => gl.getShaderInfoLog(s) ?? '').join('') || gl.getProgramInfoLog(p))); const seen = {}; this.programs[id] = { p, u: (n) => (n in seen ? seen[n] : seen[n] = gl.getUniformLocation(p, n)) }; yield; }
    // Two pictures nobody sees. The first use of a shader is the slow one; the second tells how fast this device fills its pixels.
    if (!this.host) for (const size of [8, 320]) { this.canvas.width = this.canvas.height = size; const from = performance.now(); for (const part of this.draw({ ...DEFAULTS }, this.data.tracks['back-squat'], 0, 0.7, size, size, null)) { void part; const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); yield; for (let n = 0; n < 200 && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED; n += 1) yield true; gl.deleteSync(f); } if (size > 8 && performance.now() - from > 150) this.sharp = 1; }
    this.ready = true;
  }
  track(o) { return this.data.tracks[o.mode === 'rest' || !this.data.tracks[o.move] ? 'standing' : o.move]; }
  view(o) { return o.mode === 'rest' ? STANDING : (MOVES[o.move]?.view ?? STANDING); }

  /** The turn a picture starts with: the page's own choice, else a side from which the chosen or the working muscle shows. */
  start(o) { const side = o.muscles && o.mode !== 'rest' ? SIDES[o.move] : null; return o.yaw ?? side?.[o.focus]?.[0] ?? side?.first ?? this.view(o)[0]; }
  /** Brings the chosen muscle into sight, the short way round. Nothing turns when it shows already or while a finger holds the body. */
  toward(h) {
    const side = h.o.mode === 'rest' ? null : SIDES[h.o.move]?.[h.o.focus]; if (!side || this.held) return; const now = h.swing ? h.swing.to : h.goal ?? h.yaw, [best, from, to] = side, full = 2 * Math.PI, near = (x) => x + full * Math.round((now - x) / full), k = near((from + to) / 2) - (from + to) / 2;
    if (now >= from + k && now <= to + k) return; h.goal = null; h.spin = 0; h.swing = { from: h.yaw, to: near(best), t: 0 };
  }

  /** Everything the picture has to hold over the whole movement, as balls [x, y, z, radius, may leave at the sides]. */
  reach(track, bare) {
    const id = track.id + bare, hit = this.boxes.get(id); if (hit) return hit; const { at, B } = this.data, row = new Float32Array(this.pose.length), balls = [], every = Math.max(1, Math.round(track.n / 16));
    const spot = (n, off, r) => { const o = at[n] * 7, [x, y, z, w] = [row[o], row[o + 1], row[o + 2], row[o + 3]], t = [2 * (y * off[2] - z * off[1]), 2 * (z * off[0] - x * off[2]), 2 * (x * off[1] - y * off[0])]; balls.push([row[o + 4] + off[0] + w * t[0] + y * t[2] - z * t[1], row[o + 5] + off[1] + w * t[1] + z * t[0] - x * t[2], row[o + 6] + off[2] + w * t[2] + x * t[1] - y * t[0], r, 0]); };
    for (let i = 0; i < track.n; i += every) {
      poseAt(this.data, track, i / track.n, bare, row); spot('head', [0, 0.075, 0.02], 0.112); spot('pelvis', [0, 0, -0.02], 0.15); spot('thorax', [0, 0.14, 0], 0.17);
      for (const S of 'LR') { const s = S === 'L' ? 1 : -1; spot('hum' + S, [0, 0, 0], 0.075); spot('ulna' + S, [0, 0, 0], 0.055); spot('hand' + S, [0, -0.08, 0], 0.06); spot('tib' + S, [0, 0, 0.01], 0.075); spot('foot' + S, [0, -0.02, -0.015], 0.055); spot('toe' + S, [s * 0.012, 0.005, 0.045], 0.03); }
      const x = B * 7; if (!bare) { if (track.bar) for (const s of [-1, 1]) balls.push([s * BAR.plates, row[x + 1], row[x + 2], BAR.disc, 1]); for (let b = 0; b < track.bells; b += 1) for (const s of [-1, 1]) balls.push([0, 1, 2].map((k) => row[x + 3 + b * 3 + k] + s * 0.1 * row[x + 9 + b * 3 + k]).concat(0.065, 0)); }
    }
    if (track.bench && !bare) for (const z of [track.bench.from - 0.07, track.bench.to + 0.07]) for (const s of [-0.13, 0.13]) balls.push([s, track.bench.height - 0.03, z, 0.03, 0], [s, 0.03, z, 0.03, 0]);
    let y0 = 9, y1 = -9, z0 = 9, z1 = -9; for (const b of balls) { y0 = Math.min(y0, b[1]); y1 = Math.max(y1, b[1]); z0 = Math.min(z0, b[2]); z1 = Math.max(z1, b[2]); }
    const out = { balls, c: [0, (y0 + y1) / 2, (z0 + z1) / 2], y1: y1 + 0.17, z0: z0 - 0.12, z1: z1 + 0.12 }; this.boxes.set(id, out); return out;
  }
  /** The largest size at which the whole movement fits, and where that puts it: metres to pixels, and the middle of the picture. */
  fit(track, bare, yaw, pitch, W, H) {
    const { balls, c } = this.reach(track, bare), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), room = 1 / (2 * Math.tan(FOV / 2)), w = W * 0.93, h = H * 0.945; let D = 7, scale = 1, box = null;
    for (let turn = 0; turn < 4; turn += 1) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [bx, by, bz, r, wide] of balls) { const px = bx - c[0], py = by - c[1], pz = bz - c[2], X = px * cy - pz * sy, Y = -px * sy * sp + py * cp - pz * cy * sp, k = D / (D - (px * sy * cp + py * sp + pz * cy * cp)), R = r * k; if (!wide) { x0 = Math.min(x0, X * k - R); x1 = Math.max(x1, X * k + R); } y0 = Math.min(y0, Y * k - R); y1 = Math.max(y1, Y * k + R); }
      scale = Math.min(w / (x1 - x0), h / (y1 - y0)); D = H * room / scale; box = [x0, x1, y0, y1];
    }
    return { scale, box, c };
  }
  camera(o, track, yaw, W, H) {
    const [home, high, near] = this.view(o), pitch = o.pitch ?? high, f = this.fit(track, o.bare, yaw, pitch, W, H), most = o.yaw === null || o.yaw === undefined ? this.fit(track, o.bare, home, pitch, W, H).scale * 1.12 : Infinity, base = Math.min(f.scale, most), scale = base * near * (o.zoom || 1), D = H / (2 * Math.tan(FOV / 2) * scale), [x0, x1, y0, y1] = f.box;
    // The floor keeps its place near the bottom of the picture; a low movement in a tall picture is lifted a little.
    const free = H - (y1 - y0) * base, low = H * 0.032 + Math.max(0, free - H * 0.055) * 0.26, middle = low + (y1 - y0) * base / 2, shift = [-(x0 + x1) * scale / W, (middle / H) * 2 - 1 - (y0 + y1) * scale / H];
    const cp = Math.cos(pitch), eye = [f.c[0] + Math.sin(yaw) * cp * D, f.c[1] + Math.sin(pitch) * D, f.c[2] + Math.cos(yaw) * cp * D], t = 1 / Math.tan(FOV / 2), n = Math.max(0.1, D - 3.5), far = D + 3.5, back = 2 * far * n / (far - n), look = lookAt(eye, f.c), seen = (nearer) => mulM(new Float32Array([t * H / W, 0, 0, 0, 0, t, 0, 0, -shift[0], -shift[1], (far + n) / (n - far), -1, 0, 0, -back - nearer, 0]), look);
    return { eye, pixel: 1 / scale, back, vp: seen(0), over: seen(back * 0.08 / D) };
  }
  /** Bones for the shader, from the pose. */
  bonesOf(row) {
    const { bind, B, at } = this.data, P = this.palette;
    for (let n = 0; n < B; n += 1) {
      const o = n * 7, ax = row[o], ay = row[o + 1], az = row[o + 2], aw = row[o + 3], c = bind[n], bx = -c[3], by = -c[4], bz = -c[5], bw = c[6], q = n * 16, x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; P[q + 12] = x; P[q + 13] = y; P[q + 14] = z; P[q + 15] = w;
      for (let r = 0; r < 3; r += 1) { for (let k = 0; k < 3; k += 1) P[q + r * 4 + k] = m[r * 3 + k]; P[q + r * 4 + 3] = row[o + 4 + r] - (m[r * 3] * c[0] + m[r * 3 + 1] * c[1] + m[r * 3 + 2] * c[2]); }
    }
    ['ulnaL', 'handL', 'ulnaR', 'handR'].forEach((n, i) => { const o = at[n] * 7 + 4; this.fore.set([row[o], row[o + 1], row[o + 2]], i * 3); });
    const t = at.thorax * 7, [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]], up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];
    ['L', 'R'].forEach((S, i) => { const c = at['clav' + S], s = at['scap' + S], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]); this.swell.set(up.map((u) => u * 0.26 * Math.max(0, rise - 0.015)), i * 3); });
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.bones); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, B * 4, 1, gl.RGBA, gl.FLOAT, P);
  }
  /** Which muscles are coloured, how hard each works now, and how much it stands out. */
  muscles(track, o, t) {
    const { groups, levels } = this.data, W = this.work; W.fill(0); if (track.id === 'standing') return;
    groups.forEach((g, i) => { const { main: most, help: some } = MOVES[track.id], main = most.includes(NAME[g]), help = some.includes(NAME[g]); if (!main && !help) return; const row = track.timed.indexOf(g); let level = 0.75; if (row >= 0) { const x = ((t % 1) + 1) % 1 * levels, k = Math.floor(x), a = track.level[row * levels + k % levels], b = track.level[row * levels + (k + 1) % levels]; level = (a + (b - a) * (x - k)) / 255; } W.set([main ? 1 : 0, help ? 1 : 0, level, !o.focus || NAME[g] === o.focus ? 1 : 0.1], i * 4); });
  }

  /** Draws one picture into the bound frame buffer. */
  * draw(o, track, t, yaw, W, H, target, extra = {}) {
    const gl = this.gl, { data, programs } = this, look = LOOKS[o.look] ?? LOOKS.stone, deep = o.tone === 'deep' ? 1 : 0, row = poseAt(data, track, t, o.bare, this.pose, extra.sway ?? 0); this.bonesOf(row); this.muscles(track, o, t);
    const cam = this.camera(o, track, yaw, W, H), sy = Math.sin(yaw), cy = Math.cos(yaw), turn = (x, y, z) => norm([x * cy + z * sy, y, -x * sy + z * cy]), L = turn(-0.5, 0.82, 0.62), back = turn(0.75, 0.35, -0.62);
    // The lamp's view of the scene, fitted round everything that can cast a shadow.
    const box = this.reach(track, o.bare), wide = track.bar && !o.bare ? BAR.end : 0.62, c = [0, box.y1 / 2, (box.z0 + box.z1) / 2], view = lookAt([c[0] + L[0] * 4, c[1] + L[1] * 4, c[2] + L[2] * 4], c); let X = 0, Y = 0; for (const x of [-wide, wide]) for (const y of [0, box.y1]) for (const z of [box.z0, box.z1]) { X = Math.max(X, Math.abs(view[0] * x + view[4] * y + view[8] * z + view[12])); Y = Math.max(Y, Math.abs(view[1] * x + view[5] * y + view[9] * z + view[13])); }
    const svp = mulM(new Float32Array([1 / X, 0, 0, 0, 0, 1 / Y, 0, 0, 0, 0, -2 / 7, 0, 0, 0, -8 / 7, 1]), view);
    const person = (id, vp) => { const p = programs[id]; gl.useProgram(p.p); gl.uniform1i(p.u('uBones'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform3fv(p.u('uElbow'), data.bind[data.at.ulnaL].slice(0, 3)); gl.uniform3fv(p.u('uWrist'), data.bind[data.at.handL].slice(0, 3)); gl.uniform3fv(p.u('uFore'), this.fore); gl.uniform3fv(p.u('uSwell'), this.swell); gl.uniform4fv(p.u('uWork'), this.work); gl.uniform1f(p.u('uBreath'), extra.breath ?? 0); gl.uniform3fv(p.u('uBuild'), look.build); gl.uniform1f(p.u('uShape'), look.shape ?? 0); gl.uniform1f(p.u('uTuck'), id === 'body' ? cam.back : 0); gl.uniform1f(p.u('uSide'), track.side ? (track.side === 'L' ? 1 : -1) : 0); return p; };
    const lights = (p) => { gl.uniform3fv(p.u('uEye'), cam.eye); gl.uniform3fv(p.u('uL'), L); gl.uniform3fv(p.u('uBack'), back); gl.uniform1f(p.u('uDeep'), deep); gl.uniform1i(p.u('uSM'), 1); };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.lamp); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); person('cast', svp); gl.bindVertexArray(this.body); gl.drawElements(gl.TRIANGLES, look.shape ? data.corners : data.corners - data.extra, gl.UNSIGNED_SHORT, 0); this.equipment('partCast', track, row, o, svp, svp, null, cam.eye, W); yield;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.activeTexture(gl.TEXTURE0);
    { const p = programs.floor, feet = new Float32Array(16), mid = [0, 0, (box.z0 + box.z1) / 2]; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('uVP'), false, cam.vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); gl.uniform1i(p.u('uSM'), 1); gl.uniform3fv(p.u('uC'), mid); gl.uniform3fv(p.u('uInk'), deep ? [0.008, 0.035, 0.03] : [0.13, 0.16, 0.15]); gl.uniform1f(p.u('uDark'), deep ? 0.95 : 0.52); gl.uniform1f(p.u('uReach'), Math.max(1.1, (box.z1 - box.z0) / 2 + 0.55)); gl.uniform2f(p.u('uSize'), W, H);
      ['footL', 'toeL', 'footR', 'toeR'].forEach((n, i) => { const k = data.at[n] * 7 + 4, low = n[0] === 'f' ? 0.076 : 0.018; feet.set([row[k], row[k + 2] - mid[2], clamp(1 - (row[k + 1] - low) * 9), 0], i * 4); }); gl.uniform4fv(p.u('uFeet'), feet); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(this.parts.floor.vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); gl.depthMask(true); gl.disable(gl.BLEND); } yield;
    { const p = person('body', cam.vp); lights(p); for (const n of ['skin', 'lip', 'iris', 'hair', 'silver', 'shirt', 'shorts', 'sock', 'shoe', 'sole']) gl.uniform3fv(p.u('u' + n[0].toUpperCase() + n.slice(1)), linear(look[n])); gl.uniform3fv(p.u('uMain'), MUSCLE.main.flatMap(linear)); gl.uniform3fv(p.u('uHelp'), MUSCLE.help.flatMap(linear)); gl.uniform1f(p.u('uGrey'), look.grey); gl.uniform1f(p.u('uShow'), extra.show ?? (o.muscles ? 1 : 0)); gl.uniform1f(p.u('uPix'), cam.pixel); gl.bindVertexArray(this.body); gl.drawElements(gl.TRIANGLES, look.shape ? data.corners : data.corners - data.extra, gl.UNSIGNED_SHORT, 0); } yield;
    this.equipment('part', track, row, o, cam.vp, svp, lights, cam.eye, W, H, cam.over); gl.bindVertexArray(null);
  }
  picture(...a) { for (const part of this.draw(...a)) void part; }
  equipment(id, track, row, o, vp, svp, lights, eye, W, H = 1, vpOver = null) {
    if (o.bare || !(track.bar || track.bells || track.bench)) return; const gl = this.gl, p = this.programs[id], x = this.data.B * 7, M = this.parts; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniformMatrix4fv(p.u('uSVP'), false, svp); if (lights) { lights(p); gl.uniform2f(p.u('uSize'), W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    // Colour, how much of a mirror it is, strength and tightness of its highlight.
    const STEEL = [[0.42, 0.43, 0.44], 0.72, 0.5, 60], DARK = [[0.1, 0.105, 0.11], 0.5, 0.3, 40], IRON = [[0.028, 0.031, 0.033], 0.12, 0.16, 18], VINYL = [[0.035, 0.042, 0.044], 0.02, 0.12, 14];
    const put = (m, at, dir, s, [color, metal, shine, tight], alpha = 1) => { if (lights) { gl.uniform3fv(p.u('uColor'), color); gl.uniform4f(p.u('uMetal'), metal, shine, tight, alpha); } gl.uniformMatrix4fv(p.u('uM'), false, place(at, dir, s)); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }, late = [];
    if (track.bench) { const { height: h, from, to } = track.bench, c = (from + to) / 2, l = (to - from) / 2 + 0.09; put(M.pad, [0, h - 0.035, c], [1, 0, 0], [0.135, 0.035, l], VINYL); put(M.rod, [0, h - 0.085, c], [0, 0, 1], [l - 0.12, 0.022, 0.03], DARK); for (const z of [from + 0.1, to - 0.05]) { put(M.rod, [0, (h - 0.08) / 2, z], [0, 1, 0], [(h - 0.08) / 2, 0.02, 0.02], DARK); put(M.rod, [0, 0.022, z], [1, 0, 0], [0.24, 0.02, 0.02], DARK); } }
    if (track.bar) { const y = row[x + 1], z = row[x + 2], bend = row[x + 23] * 0.8, P = BAR.plates; put(M.rod, [0, y, z], [1, 0, 0], [P - 0.03, 0.0142, 0.0142], STEEL);
      // A bar held against the body rests on the cloth. Drawn as if a little nearer, it does not sink into a loose shirt.
      if (vpOver && /row|deadlift/.test(track.id)) { gl.uniformMatrix4fv(p.u('uVP'), false, vpOver); put(M.rod, [0, y, z], [1, 0, 0], [0.15, 0.0142, 0.0142], STEEL, 2); gl.uniformMatrix4fv(p.u('uVP'), false, vp); }
      const side = Math.abs(eye[0]) / (Math.hypot(eye[0], eye[1] - y, eye[2] - z) || 1), near = 1 - smooth(0.84, 0.95, side);
      for (const s of [-1, 1]) { const on = (a) => [s * a, y - bend, z], a = Math.sign(eye[0]) === s ? near : 1, big = lights ? 1 : Math.max(0.01, a); if (a < 0.02) continue; put(M.rod, on(P - 0.035), [s, 0, 0], [0.009, 0.03, 0.03], STEEL, a); put(M.rod, on((P + BAR.end) / 2), [s, 0, 0], [(BAR.end - P) / 2, 0.0245, 0.0245], STEEL, a); late.push([s, () => { put(M.plate, on(P), [s, 0, 0], [0.019, BAR.disc * big, BAR.disc * big], IRON, a); put(M.plate, on(P + 0.036), [s, 0, 0], [0.015, 0.115 * big, 0.115 * big], IRON, a); put(M.rod, on(P + 0.062), [s, 0, 0], [0.011, 0.036, 0.036], DARK, a); }]); } }
    for (let i = 0; i < track.bells; i += 1) { const at = [0, 1, 2].map((k) => row[x + 3 + i * 3 + k]), d = [0, 1, 2].map((k) => row[x + 9 + i * 3 + k]); put(M.grip, at, d, [0.07, 0.0142, 0.0142], STEEL); for (const s of [-1, 1]) { const on = (a) => at.map((v, k) => v + d[k] * s * a); put(M.bell, on(0.1), d, [0.034, 0.058, 0.058], IRON); put(M.rod, on(0.0665), d, [0.004, 0.022, 0.022], DARK); } }
    // The far plates first, so a see-through near one shows what is behind it.
    late.sort((a, b) => a[0] * eye[0] - b[0] * eye[0]).forEach(([, f]) => f()); gl.disable(gl.BLEND);
  }

  // ---- hosts
  attach(el, options = {}) {
    if (!el) return; if (this.host?.el === el) { this.set(options); return; }
    this.leave(true); let h = this.hosts.get(el); if (!h) { h = { el, o: { ...DEFAULTS }, t: 0, yaw: 0, goal: null, spin: 0, show: 0, air: 0 }; this.hosts.set(el, h); }
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    this.host = h; const o = h.o; Object.assign(o, options); h.yaw = this.start(o); h.goal = null; h.swing = null; h.spin = 0; h.t = o.mode === 'still' ? o.at ?? 0 : 0; h.show = o.muscles ? 1 : 0; h.clock = 0; h.count = 0; h.done = false; h.home = this.scene(o);
    const still = el.querySelector(':scope > .hf-fig-still'); el.append(this.canvas); this.hold(o); this.seen = true; this.watch.unobserve(this.canvas); this.watch.observe(this.canvas); h.still = still; h.drawn = false; this.paint(); this.arrive(h); this.wake();
  }
  set(options = {}) {
    const h = this.host; if (!h) return; const o = h.o, was = { ...o }, next = { ...o, ...options }; if (!this.data.tracks[next.move]) next.move = was.move;
    const now = this.scene(next), other = now !== h.home; if (!next.calm && (other || next.look !== was.look || next.bare !== was.bare)) this.fade(); Object.assign(o, next);
    if (other || o.reps !== was.reps || (o.mode === 'play' && was.mode !== 'play')) { h.count = 0; h.done = false; } if (other) { h.home = now; h.t = 0; h.yaw = this.start(o); h.goal = null; h.swing = null; h.spin = 0; } else if ('yaw' in options && options.yaw !== was.yaw) { h.goal = this.start(o); h.swing = null; } else if (o.muscles && o.focus && (o.focus !== was.focus || !was.muscles)) this.toward(h);
    if (o.mode === 'still' && ('at' in options || was.mode !== 'still' || other) && o.at !== null && o.at !== undefined) h.t = o.at; if (o.calm) { if (h.swing) { h.yaw = h.swing.to; h.swing = null; } if (h.goal !== null) { h.yaw = h.goal; h.goal = null; } h.show = o.muscles ? 1 : 0; }
    this.hold(o); this.paint(); this.wake();
  }
  /** Once the first picture is really on the screen, the page may take its poster away. */
  arrive(h) {
    const gl = this.gl, fence = h.drawn && !this.lost ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null; gl.flush(); let frames = 0;
    const look = () => { if (this.host !== h) { if (fence) gl.deleteSync(fence); return; } frames += 1; const done = h.drawn && !this.lost && (!fence || frames > 90 || gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED); if (!done || frames < 2) { requestAnimationFrame(look); return; } if (fence) gl.deleteSync(fence); h.el.classList.add('is-live'); h.still?.remove(); h.still = null; }; requestAnimationFrame(look);
  }
  scene(o) { return o.mode === 'rest' ? 'standing' : o.move; }
  hold(o) { Object.assign(this.canvas.style, { touchAction: o.turnable ? 'pan-y' : '', pointerEvents: o.turnable ? 'auto' : 'none', cursor: o.turnable ? 'grab' : '' }); }
  /** A copy of what the canvas shows now. */
  copy() { if (this.lost || !this.host || !this.paint(!this.host.moving)) return null; const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height; c.getContext('2d')?.drawImage(this.canvas, 0, 0); c.setAttribute('aria-hidden', 'true'); Object.assign(c.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }); return c; }
  /** The old picture fades out over the new one, so a change is soft and two poses are never mixed. */
  fade() { const h = this.host; this.fading?.remove(); this.fading = null; const c = h && !this.paused && this.seen && !document.hidden && this.copy(); if (!c) return; c.className = 'hf-fig-fade'; h.el.append(c); this.fading = c; const end = () => { c.remove(); if (this.fading === c) this.fading = null; }; c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out' }).finished.then(end, end); }
  leave(keep) {
    const h = this.host; if (!h) return; this.fading?.remove(); this.fading = null; let still = null; if (keep && h.el.isConnected) { still = this.copy(); if (still) { still.className = 'hf-fig-still'; h.el.querySelector(':scope > .hf-fig-still')?.remove(); h.el.append(still); } }
    this.canvas.remove(); if (!still) h.el.classList.remove('is-live'); this.host = null;
  }
  detach(el) { if (this.host?.el === el) this.leave(false); el?.querySelector?.(':scope > .hf-fig-still')?.remove(); el?.classList?.remove('is-live'); this.hosts.delete(el); }
  turn(by) { const h = this.host; if (!h) return; const to = (h.swing?.to ?? h.goal ?? h.yaw) + by; h.swing = null; if (h.o.calm) { h.yaw = to; h.goal = null; this.paint(); } else { h.goal = to; h.spin = 0; this.wake(); } }
  pause() { this.paused = true; if (this.host && !this.crisp) this.paint(true); }
  resume() { this.paused = false; this.wake(); }

  /** Draws the present moment, in full sharpness when asked. False when there is nothing to draw on. */
  paint(full) {
    const h = this.host; if (!h || this.lost || !this.ready || this.gl.isContextLost()) return false; const el = this.canvas, w = el.clientWidth, H = el.clientHeight; if (w < 2 || H < 2) return false;
    const seen = el.getBoundingClientRect().width / w || 1, scale = Math.min(full ? 2 : this.sharp, Math.max(2, (window.devicePixelRatio || 1) * clamp(seen, 1, 2))), W = Math.round(w * scale), T = Math.round(H * scale); if (el.width !== W || el.height !== T) { el.width = W; el.height = T; }
    const track = this.track(h.o); this.picture(h.o, track, h.t, h.yaw, W, T, null, { show: h.show, breath: h.breath, sway: h.sway }); h.drawn = true; this.crisp = full || this.sharp >= 2; return true;
  }
  wake() { if (!this.raf && this.host && !this.lost && !this.paused) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  tick(now) {
    this.raf = 0; const h = this.host; if (!h || this.paused || !this.seen || document.hidden || this.lost) return; const o = h.o, gap = this.last ? now - this.last : 16, dt = Math.min(100, gap) / 1000; this.last = now; let more = false, rep = false;
    if (o.mode === 'play' && !h.done) { const track = this.track(o); h.t += dt * (o.speed || 1) / track.seconds; if (h.t >= 1) { h.count += 1; h.done = o.reps > 0 && h.count >= o.reps; h.t = h.done ? 0 : h.t % 1; rep = true; } more = !h.done; }
    const resting = o.mode === 'rest' && !o.calm; if (resting) { h.clock += dt; more = true; } const x = h.clock / BREATH * 2 * Math.PI, want = resting ? 1 : 0; h.air += (want - h.air) * Math.min(1, dt * 3); if (h.air > 0.01 || resting) { h.breath = h.air * 0.0075 * (0.5 - 0.5 * Math.cos(x)); h.sway = h.air * -0.0022 * (0.5 - 0.5 * Math.cos(x)); if (!resting) more = true; } else { h.breath = 0; h.sway = 0; }
    if (h.swing) { const s = h.swing, x = Math.min(1, s.t += dt / 0.55); h.yaw = s.from + (s.to - s.from) * x * x * (3 - 2 * x); if (x === 1) h.swing = null; more = true; } else if (h.goal !== null) { const d = h.goal - h.yaw; if (Math.abs(d) < 0.002 || o.calm) { h.yaw = h.goal; h.goal = null; } else h.yaw += d * (1 - Math.exp(-dt * 8)); more = true; } else if (!this.held && Math.abs(h.spin) > 0.02 && !o.calm) { h.yaw += h.spin * dt; h.spin *= Math.exp(-dt * 4); more = true; }
    const show = o.muscles ? 1 : 0; if (h.show !== show) { h.show = o.calm ? show : clamp(h.show + Math.sign(show - h.show) * dt / 0.28); more = true; }
    h.moving = more; this.paint(); if (rep) this.onRep?.();
    // Fewer pixels before fewer frames.
    if (gap > 26 && gap < 400) this.slow += 1; else this.slow = Math.max(0, this.slow - 0.3); if (this.slow > 14 && this.sharp > 1) { this.sharp = Math.max(1, this.sharp - 0.25); this.slow = 0; }
    if (more && this.host) { if (!this.raf) this.raf = requestAnimationFrame(this.tick); } else { this.last = 0; if (!this.crisp) this.paint(true); }
  }
  /** One finger sideways turns the body. Up and down still scrolls the page. */
  gestures() {
    const el = this.canvas; let from = null;
    const end = (e) => { if (!from || e.pointerId !== from.id) return; if (this.host && performance.now() - from.when > 90) this.host.spin = 0; from = null; this.held = false; el.style.cursor = this.host?.o.turnable ? 'grab' : ''; this.wake(); };
    el.addEventListener('pointerdown', (e) => { if (!this.host?.o.turnable || from || e.button) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, when: performance.now() }; this.host.spin = 0; });
    el.addEventListener('pointermove', (e) => {
      const h = this.host; if (!from || e.pointerId !== from.id || !h?.o.turnable) return; const dx = e.clientX - from.x, now = performance.now(); if (!from.on) { if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(e.clientY - from.y)) return; from.on = true; this.held = true; h.goal = null; h.swing = null; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; }
      const by = -dx * TURN; h.yaw += by; h.spin = clamp(by / Math.max(0.008, (now - from.when) / 1000), -5, 5) * 0.6 + h.spin * 0.4; from.x = e.clientX; from.when = now; this.onTurn?.(h.yaw); if (this.paused || !this.raf) this.paint(); this.wake();
    });
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
  }

  /** The size in pixels of a picture that holds a movement closely: the longer side is `most`. */
  shape(options, most) {
    const o = { ...DEFAULTS, ...options }, track = this.track(o), yaw = this.start(o), pitch = this.view(o)[1]; let W = most, H = most; for (let i = 0; i < 3; i += 1) { const { box: [x0, x1, y0, y1] } = this.fit(track, o.bare, yaw, pitch, W, H), wide = Math.max((x1 - x0) / 0.93, track.bar && !o.bare ? (y1 - y0) * 0.72 : 0), k = wide / ((y1 - y0) / 0.945); [W, H] = k > 1 ? [most, most / k] : [most * k, most]; }
    return [Math.round(W), Math.round(H)];
  }
  /** One still picture on its own 2D canvas, with a clear background. It does not touch the live figure. */
  snapshot(options = {}, width = 300, height = 600, dpr = 1) {
    const out = document.createElement('canvas'), W = out.width = Math.max(2, Math.round(width * dpr)), H = out.height = Math.max(2, Math.round(height * dpr)); out.className = 'hf-fig-picture'; const gl = this.gl; if (this.lost || !this.ready || gl.isContextLost()) return out;
    const o = { ...DEFAULTS, mode: 'still', ...options }, big = Math.max(W, H) <= 1400 ? 2 : 1, w = W * big, h = H * big;
    const fbo = [gl.createFramebuffer(), gl.createFramebuffer()], store = [0, 1, 2].map(() => gl.createRenderbuffer()), samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), keep = (i, format, many) => { gl.bindRenderbuffer(gl.RENDERBUFFER, store[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, format, w, h); };
    keep(0, gl.RGBA8, samples); keep(1, gl.DEPTH_COMPONENT24, samples); keep(2, gl.RGBA8, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[0]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store[0]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, store[1]); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store[2]);
    this.picture(o, this.track(o), o.mode === 'still' ? o.at ?? 0 : 0, this.start(o), w, h, fbo[0]); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo[0]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo[1]); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    const px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1]); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); fbo.forEach((f) => gl.deleteFramebuffer(f)); store.forEach((r) => gl.deleteRenderbuffer(r));
    // Pixels come upside down and with their colour already multiplied by how solid they are.
    const picture = new ImageData(W, H), P = picture.data, n = big * big; for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { let r = 0, g = 0, b = 0, a = 0; for (let j = 0; j < big; j += 1) for (let i = 0; i < big; i += 1) { const k = ((h - 1 - y * big - j) * w + x * big + i) * 4; r += px[k]; g += px[k + 1]; b += px[k + 2]; a += px[k + 3]; } const q = (y * W + x) * 4; if (a) { P[q] = r / a * 255; P[q + 1] = g / a * 255; P[q + 2] = b / a * 255; P[q + 3] = a / n; } }
    out.getContext('2d')?.putImageData(picture, 0, 0); if (this.host) this.paint(); return out;
  }
}

let made = null;
/** The shared figure, made on first use. Null when this browser cannot draw it or the data did not arrive; ask again to retry the download. */
export function loadFigure() {
  made ??= (async () => {
    const canvas = document.createElement('canvas'); if (typeof DecompressionStream === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return null;
    const data = await readData(new URL('./hf-figure-data.txt', import.meta.url)); await rest(); if (!canvas.getContext('webgl2', CONTEXT)) return null; await rest();
    const figure = new Figure(data, canvas); await inSteps(figure.build()); return figure;
  })().catch((error) => { console.info('The 3D person is not available:', error?.message ?? error); made = null; return null; });
  return made;
}
