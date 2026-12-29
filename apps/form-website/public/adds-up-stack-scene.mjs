/**
 * The stack, drawn with WebGL2. Every slab is one session and its thickness is its minutes,
 * so nothing is drawn that is not in the sum. The canvas is see-through: the page's own color is the floor.
 */
const MOST = 182;
const PLACES = [[0, 0, -.04], [1.01, -.07, .05], [2, .05, -.03], [3.02, -.05, .04]];
const STACKS = Array.from({length: 12}, (_, i) => { const [at, z, turn] = PLACES[i % 4]; return {at: at + 4 * Math.floor(i / 4), z, turn}; });
const APART = 1.24;
const WIDTH = 1, DEPTH = 0.66, CORNER = 0.05, PER_MINUTE = 0.08 / 30;
const hash = value => { const x = Math.sin(value * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (a, b, t) => a + (b - a) * t;
const settle = t => 1 - (1 - t) ** 3;
const glide = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

const VERTEX = `#version 300 es
layout(location=0) in vec4 a;      // plan x, plan z, height 0..1, bevel up/down
layout(location=1) in vec3 b;      // bevel inward x, z, is top cap
layout(location=2) in vec3 n;
layout(location=3) in vec4 i0;     // x, y, z, turn
layout(location=4) in vec4 i1;     // thickness, covered, spread, 0
layout(location=5) in vec3 color;
uniform mat4 view; uniform mat4 light;
out vec3 at; out vec3 normal; out vec3 tint; out vec4 lit; out vec3 local;
void main(){
  float bevel=min(.0065,i1.x*.3);
  vec3 p=vec3((a.x+b.x*bevel)*i1.z,a.z*i1.x+a.w*bevel,(a.y+b.y*bevel)*i1.z);
  float c=cos(i0.w),s=sin(i0.w);
  mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
  at=r*p+i0.xyz; normal=r*n; tint=color; local=vec3(a.z,b.z,i1.y);
  lit=light*vec4(at,1.); gl_Position=view*vec4(at,1.);
}`;
const SHADE = `
uniform sampler2D shade; uniform float reach;
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float shadowAt(vec4 lit,float bias){
  vec3 q=lit.xyz*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  float turn=grain(gl_FragCoord.xy)*6.2831853, gap=0., hits=0.;
  for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.),t=float(i)*2.3999632+turn;
    float d=texture(shade,q.xy+vec2(cos(t),sin(t))*r*.05/reach*2.).r; if(d<q.z-bias){gap+=q.z-d;hits+=1.;}}
  if(hits<1.) return 1.;
  float soft=clamp(gap/hits*reach*1.1,.006,.17)/reach*.8, sum=0.;
  for(int i=0;i<28;i++){float r=sqrt((float(i)+.5)/28.),t=float(i)*2.3999632+turn;
    sum+=texture(shade,q.xy+vec2(cos(t),sin(t))*r*soft).r<q.z-bias?0.:1.;}
  return sum/28.;
}`;
const SLAB = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 at; in vec3 normal; in vec3 tint; in vec4 lit; in vec3 local;
uniform vec3 sun; uniform vec3 eye; uniform vec3 key; uniform vec3 sky; uniform vec3 ground;
out vec4 result; ${SHADE}
float cell(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cell(i),cell(i+vec2(1,0)),f.x),mix(cell(i+vec2(0,1)),cell(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec3 n=normalize(normal), v=normalize(eye-at), h=normalize(sun+v);
  float facing=max(dot(n,sun),0.);
  float s=shadowAt(lit,.0016)*facing;
  float side=1.-smoothstep(.5,.9,abs(n.y));
  float seam=mix(1.,.52+.48*smoothstep(0.,.3,min(local.x,1.-local.x)+.02),side);
  float low=mix(1.,.62+.38*smoothstep(0.,.34,at.y),side);
  float under=mix(1.,.5,local.y*local.z);
  float open=seam*low*under;
  vec3 around=mix(ground,sky,n.y*.5+.5)*open;
  // A little unevenness, like pressed felt: fine flecks on top, faint lines along the edges.
  float fleck=noise(at.xz*46.)*.5+noise(at.xz*130.)*.5, line=noise(vec2(at.x*3.+at.z*3.,at.y*620.));
  vec3 c=tint*mix(.93+.14*fleck,.9+.2*line,side)*(around+key*s*mix(1.,seam,.5));
  c+=key*s*pow(max(dot(n,h),0.),14.)*.018;
  c=c*(1.+c*.12)/(1.+c*.55);
  result=vec4(pow(c,vec3(1./2.2)),1.);
}`;
const FLOOR_VERTEX = `#version 300 es
layout(location=0) in vec2 p; uniform mat4 view; uniform mat4 light; out vec3 at; out vec4 lit;
void main(){at=vec3(p.x,0.,p.y); lit=light*vec4(at,1.); gl_Position=view*vec4(at,1.);}`;
const FLOOR = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 at; in vec4 lit; uniform vec4 piles[12]; uniform vec4 floorShade; out vec4 result; ${SHADE}
void main(){
  float s=1.-shadowAt(lit,.0012), near=0.;
  for(int i=0;i<12;i++){ if(piles[i].w<=0.) continue;
    float c=cos(piles[i].z),k=sin(piles[i].z); vec2 q=at.xz-piles[i].xy; q=vec2(c*q.x-k*q.y,k*q.x+c*q.y);
    vec2 d=abs(q)-vec2(.5,.33); float away=length(max(d,0.))+min(max(d.x,d.y),0.);
    near=max(near,exp(-max(away,0.)/(.05+.16*min(piles[i].w,1.4)))*min(1.,piles[i].w*5.)*.5);}
  float dark=1.-(1.-s*.62)*(1.-near*.72);
  dark*=floorShade.a; result=vec4(floorShade.rgb*dark,dark);
}`;

function slabShape() {
  const outline = [], steps = 7;
  for (const [cx, cz, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let i = 0; i <= steps; i++) {
      const angle = (from + i / steps) * Math.PI / 2, nx = Math.cos(angle), nz = Math.sin(angle);
      outline.push({x: cx * (WIDTH / 2 - CORNER) + nx * CORNER, z: cz * (DEPTH / 2 - CORNER) + nz * CORNER, nx, nz});
    }
  }
  // Rings from the foot to the top: [height, bevel lift, bevel inward, normal lift, normal out]
  const r = Math.SQRT1_2, rings = [[0, 0, -1, -1, .15], [0, .3, -.3, -r, r], [0, 1, 0, 0, 1], [1, -1, 0, 0, 1], [1, -.3, -.3, r, r], [1, 0, -1, 1, .15]];
  const data = [], index = [], size = outline.length;
  for (const [y, lift, inward, up, out] of rings) for (const p of outline) {
    const length = Math.hypot(up, out);
    data.push(p.x, p.z, y, lift, p.nx * inward, p.nz * inward, 0, p.nx * out / length, up / length, p.nz * out / length);
  }
  for (let ring = 0; ring < rings.length - 1; ring++) for (let i = 0; i < size; i++) {
    const a = ring * size + i, b = ring * size + (i + 1) % size;
    index.push(a, a + size, b, b, a + size, b + size);
  }
  const start = data.length / 10;
  for (const p of outline) data.push(p.x, p.z, 1, 0, -p.nx, -p.nz, 1, 0, 1, 0);
  data.push(0, 0, 1, 0, 0, 0, 1, 0, 1, 0);
  for (let i = 0; i < size; i++) index.push(start + i, start + size, start + (i + 1) % size);
  return {data: new Float32Array(data), index: new Uint16Array(index)};
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const times = (a, b) => { const out = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return out; };
const lookFrom = (right, up, back, eye) => new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, -dot(right, eye), -dot(up, eye), -dot(back, eye), 1]);
const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

export function createScene(canvas, {tones, first, month, recent, key = [2.05, 1.88, 1.62], sky = [.5, .53, .53], ground = [.3, .27, .23], floor = [.09, .14, .12, .62], onDraw = () => {}, still = () => false}) {
  const gl = canvas.getContext('webgl2', {alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power'});
  if (!gl) return null;
  const compile = (vertex, fragment) => {
    const program = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind); gl.shaderSource(shader, text); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const at = {}; for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) { const name = gl.getActiveUniform(program, i).name; at[name.replace('[0]', '')] = gl.getUniformLocation(program, name); }
    return {program, at};
  };
  let slabs, floorDraw, cast;
  try {
    slabs = compile(VERTEX, SLAB); floorDraw = compile(FLOOR_VERTEX, FLOOR);
    cast = compile(VERTEX, '#version 300 es\nprecision mediump float; void main(){}');
  } catch (error) { console.warn(error); return null; }

  const shape = slabShape(), LIMIT = STACKS.length * MOST, buffer = new Float32Array(LIMIT * 11);
  const slabArray = gl.createVertexArray(); gl.bindVertexArray(slabArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, shape.data, gl.STATIC_DRAW);
  [[0, 4, 0], [1, 3, 16], [2, 3, 28]].forEach(([slot, size, from]) => { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 40, from); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.index, gl.STATIC_DRAW);
  const instances = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instances); gl.bufferData(gl.ARRAY_BUFFER, buffer.byteLength, gl.DYNAMIC_DRAW);
  [[3, 4, 0], [4, 4, 16], [5, 3, 32]].forEach(([slot, size, from]) => { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 44, from); gl.vertexAttribDivisor(slot, 1); });
  const floorArray = gl.createVertexArray(); gl.bindVertexArray(floorArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-16, -26, 40, -26, -16, 14, 40, 14]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const SHADOW = 2048, shadow = gl.createTexture(), shadowFrame = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, shadow);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW, SHADOW, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFrame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
  gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const colors = tones.map(linear), firstColor = linear(first), monthColor = linear(month), newColor = linear(recent);
  const sun = unit([-.62, 1.15, .72]);
  // Each slab remembers how far it has arrived (0 away, 1 at rest) and when it may start moving.
  const slab = STACKS.map(() => Array.from({length: MOST}, () => ({fresh: 0, p: 0, goal: 0, from: 0, start: 0, time: 1})));
  let counts = [], early = 0, piles = 0, fading = 0, thick = {now: 30, from: 30, to: 30, start: 0};
  const frame = {x: 0, w: 1.6, h: .7, apart: APART}; let camera = {from: frame, to: frame, now: frame, start: 0, time: 1};
  let area = {x: 0, y: 0, w: 1, h: 1}, wide = 1, high = 1, ticking = 0;

  const stackHeight = index => { let y = 0; for (const s of slab[index]) if (s.p > 0) y += settle(clamp(s.p * 2)) * thick.now * PER_MINUTE; return y; };

  /**
   * Show `counts` slabs in `stacks` piles at `minutes` thickness, framed for `period`.
   * `together` answers a changed plan: every pile moves at once and `keep` (a height) stays
   * inside the frame, so the old size can still be compared. With `gained`, new slabs arrive in
   * a paler tone and then settle. The first `month` slabs keep a warm tone of their own.
   */
  function show({counts: next, minutes, period, stacks, tallest, month: start = 0, keep = 0}, {instant = false, together = false, gained = false} = {}) {
    const now = performance.now(), quick = instant || still();
    let arriving = 0, leaving = 0;
    each((s, t, i) => { const goal = i < next[t]; if (goal && !s.goal) arriving++; if (!goal && s.goal) leaving++; });
    const gapIn = Math.min(130, (together ? 800 : 1900) / Math.max(arriving, 1)), gapOut = Math.min(40, 450 / Math.max(leaving, 1));
    const standing = piles; early = start; piles = stacks; clearTimeout(fading);
    if (gained && !quick) fading = setTimeout(() => { each(s => { s.freshGoal = 0; }); wake(); }, 3200);
    let inOrder = 0, outOrder = 0;
    for (let t = 0; t < STACKS.length; t++) {
      if (together) { inOrder = t * 1.5; outOrder = leaving * .75 + t; }
      for (let i = 0; i < MOST; i++) {
        const s = slab[t][i], goal = i < next[t] ? 1 : 0;
        s.freshGoal = gained && !quick && goal && (!s.goal || s.freshGoal) ? 1 : 0;
        if (quick) { Object.assign(s, {goal, p: goal, from: goal, start: 0, fresh: s.freshGoal}); continue; }
        if (goal === s.goal) continue;
        if (goal) s.fresh = s.freshGoal;
        Object.assign(s, {goal, from: s.p, time: goal ? 520 : 300, start: goal ? now + (together ? 40 : 120) + (together && t >= standing ? 380 : 0) + gapIn * inOrder++ : now + gapOut * Math.max(0, leaving - 1 - outOrder++)});
      }
    }
    counts = next;
    const pace = together ? 750 : 1500;
    thick = quick ? {now: minutes, from: minutes, to: minutes, start: 0} : {...thick, from: thick.now, to: minutes, start: now};
    const last = {one: 0, week: 0, month: 0, half: Math.max(0, stacks / 2 - 1), year: stacks - 1}[period], top = Math.max(tallest * minutes * PER_MINUTE, keep);
    const room = {one: .5, week: .5, month: .95, half: 2.05, year: {1: 1.35, 2: 1.8, 4: 2.05, 6: 2.05, 12: 2.05}[stacks]}[period];
    // Tall stacks stand further apart, so each one stays easy to read as the camera moves back.
    const apart = stacks > 6 ? APART : stacks > 4 ? Math.max(APART, Math.min(2.4, top * .22)) : Math.max(APART, Math.min(3.6, top * .3)), right = STACKS[last].at * apart + .5;
    // One or two piles are seen from nearly as far away as four, so a small year does not look like a big one.
    const least = period === 'year' && stacks < 4 ? (STACKS[3].at * APART + 1.2) * .86 : 0;
    const to = {x: (right - .5) / 2, w: Math.max(least, right + .5 + (last ? .2 : {one: 1.5, week: 1.2, month: .8}[period] ?? .55)), h: Math.max(room, top), apart};
    camera = quick ? {from: to, to, now: to, start: 0, time: 1} : {from: camera.now, to, now: camera.now, start: now, time: pace};
    wake();
  }
  const each = visit => { for (let t = 0; t < STACKS.length; t++) for (let i = 0; i < MOST; i++) visit(slab[t][i], t, i); };
  function advance(now) {
    let busy = false;
    const step = Math.min(.05, (now - (advance.last ?? now)) / 700); advance.last = now;
    each(s => { if (!s.freshGoal && s.fresh > 0) { s.fresh = Math.max(0, s.fresh - step); busy = true; } });
    for (const stack of slab) for (const s of stack) if (s.p !== s.goal) { const t = clamp((now - s.start) / s.time); s.p = t >= 1 ? s.goal : mix(s.from, s.goal, t); busy = true; }
    if (thick.now !== thick.to) { const t = clamp((now - thick.start) / 650); thick.now = t >= 1 ? thick.to : mix(thick.from, thick.to, glide(t)); busy = true; }
    if (camera.now !== camera.to) {
      const t = clamp((now - camera.start) / camera.time), e = glide(t);
      camera.now = t >= 1 ? camera.to : {x: mix(camera.from.x, camera.to.x, e), w: camera.from.w * (camera.to.w / camera.from.w) ** e, h: camera.from.h * (camera.to.h / camera.from.h) ** e, apart: mix(camera.from.apart, camera.to.apart, e)};
      busy = true;
    }
    return busy;
  }
  function draw() {
    // Slabs
    let amount = 0; const heights = STACKS.map(() => 0), xs = STACKS.map(s => s.at * camera.now.apart);
    for (let t = 0; t < STACKS.length; t++) {
      let y = 0;
      for (let i = 0; i < slab[t].length; i++) {
        const s = slab[t][i]; if (s.p <= 0) continue;
        const seed = t * 197 + i, grown = settle(clamp(s.p * 2.4)), h = thick.now * PER_MINUTE * grown, place = STACKS[t], firstOne = t === 0 && i === 0, warm = t === 0 && i < early;
        const nx = (hash(seed) - .5) * .05, nz = (hash(seed + 41) - .5) * .045, c = Math.cos(place.turn), k = Math.sin(place.turn);
        const next = slab[t][i + 1], own = firstOne ? firstColor : warm ? monthColor : colors[Math.floor(hash(seed + 7) * colors.length)], tone = s.fresh > 0 && !warm ? own.map((c, k) => mix(c, newColor[k], s.fresh * .8)) : own, light = firstOne ? 1 : (warm ? .9 : .94) + hash(seed + 3) * (warm ? .2 : .12);
        buffer.set([xs[t] + c * nx + k * nz, y + (1 - settle(s.p)) * (.16 + camera.now.h * .16), place.z - k * nx + c * nz, place.turn + (hash(seed + 19) - .5) * .085, Math.max(h, .0004), next ? settle(next.p) : 0, mix(.97, 1, grown), 0, tone[0] * light, tone[1] * light, tone[2] * light], amount++ * 11);
        y += h;
      }
      heights[t] = y;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, instances); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buffer, 0, amount * 11);

    // Light: straight rays from the upper left, just covering the stacks in view.
    const tallestNow = Math.max(...heights), f = {...camera.now, h: Math.max(camera.now.h, tallestNow)}, reach = Math.max(f.w * .5 + 1.1, f.h * .75 + .9), middle = [f.x, f.h * .4, 0];
    const lb = sun, lr = unit(cross([0, 1, 0], lb)), lu = cross(lb, lr), far = reach * 2.4, eyeL = middle.map((m, i) => m + lb[i] * far);
    const ortho = new Float32Array([1 / reach, 0, 0, 0, 0, 1 / reach, 0, 0, 0, 0, -1 / far, 0, 0, 0, -1, 1]);
    const light = times(ortho, lookFrom(lr, lu, lb, eyeL));

    // Camera: a long lens a little above the stacks, moved back until the frame fits its part of the page.
    const around = -.16, above = .25, back = [Math.sin(around) * Math.cos(above), Math.sin(above), Math.cos(around) * Math.cos(above)];
    const right = unit(cross([0, 1, 0], back)), up = cross(back, right), lens = Math.tan(.2);
    const tx = lens * area.w / high, ty = lens * area.h / high, aim = [f.x, f.h * .5, -.04];
    let distance = 1, tall = 1;
    for (const x of [-f.w / 2, f.w / 2]) for (const y of [-f.h / 2 - .03, f.h / 2 + .02]) for (const z of [-.42, .42]) {
      const p = [x, y, z], depth = dot(p, back);
      tall = Math.max(tall, Math.abs(dot(p, up)) / ty + depth); distance = Math.max(distance, tall, Math.abs(dot(p, right)) / tx + depth);
    }
    const eye = aim.map((a, i) => a + back[i] * distance), near = Math.max(.1, distance - 16), end = distance + 26, aspect = wide / high;
    const shiftX = (area.x + area.w / 2) / wide * 2 - 1, shiftY = 1 - (area.y + area.h / 2) / high * 2 - (1 - tall / distance) * area.h / high * .6; // a wide row stands low, near its key
    const lensMatrix = new Float32Array([1 / (lens * aspect), 0, 0, 0, 0, 1 / lens, 0, 0, -shiftX, -shiftY, -(end + near) / (end - near), -1, 0, 0, -2 * end * near / (end - near), 0]);
    const view = times(lensMatrix, lookFrom(right, up, back, eye));

    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFrame); gl.viewport(0, 0, SHADOW, SHADOW); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(cast.program); gl.uniformMatrix4fv(cast.at.view, false, light);
    gl.bindVertexArray(slabArray); gl.drawElementsInstanced(gl.TRIANGLES, shape.index.length, gl.UNSIGNED_SHORT, 0, amount);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadow);
    gl.useProgram(floorDraw.program); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(floorDraw.at.view, false, view); gl.uniformMatrix4fv(floorDraw.at.light, false, light);
    gl.uniform1i(floorDraw.at.shade, 0); gl.uniform1f(floorDraw.at.reach, reach); gl.uniform4fv(floorDraw.at.floorShade, floor);
    gl.uniform4fv(floorDraw.at.piles, STACKS.flatMap((s, i) => [xs[i], s.z, s.turn, heights[i]]));
    gl.bindVertexArray(floorArray); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.useProgram(slabs.program);
    gl.uniformMatrix4fv(slabs.at.view, false, view); gl.uniformMatrix4fv(slabs.at.light, false, light);
    gl.uniform1i(slabs.at.shade, 0); gl.uniform1f(slabs.at.reach, reach); gl.uniform3fv(slabs.at.sun, sun); gl.uniform3fv(slabs.at.eye, eye);
    gl.uniform3fv(slabs.at.key, key); gl.uniform3fv(slabs.at.sky, sky); gl.uniform3fv(slabs.at.ground, ground);
    gl.bindVertexArray(slabArray); gl.drawElementsInstanced(gl.TRIANGLES, shape.index.length, gl.UNSIGNED_SHORT, 0, amount);
    gl.bindVertexArray(null);

    const project = (x, y, z) => { const p = [x, y, z, 1], o = [0, 0, 0, 0]; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[r] += view[c * 4 + r] * p[c]; return {x: (o[0] / o[3] * .5 + .5) * wide, y: (.5 - o[1] / o[3] * .5) * high}; };
    onDraw({
      stacks: STACKS.map((s, i) => ({top: project(xs[i], heights[i], s.z - DEPTH / 2), foot: project(xs[i] + .02, 0, s.z + DEPTH / 2), height: heights[i], amount: counts[i] ?? 0, ready: counts[i] > 0 && slab[i][counts[i] - 1].p === 1})),
      // Along the back edge of the tops, so the line and its words stay clear of every stack.
      level: h => [project(xs[0] - .62, h, -DEPTH / 2 - .1), project(xs[0] + .62 + (f.w - 1.2), h, -DEPTH / 2 - .1)],
    });
  }
  function tick(now) { const busy = advance(now); draw(); ticking = busy ? requestAnimationFrame(tick) : 0; }
  function wake() { if (!ticking) ticking = requestAnimationFrame(tick); }
  return {
    show,
    get busy() { return ticking !== 0; },
    /** `box` is the part of the canvas, in CSS pixels, that the stacks should fill. */
    resize(width, height, box) {
      const ratio = Math.min(2, devicePixelRatio || 1); wide = width; high = height; area = box;
      const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (!ticking) draw();
    },
  };
}
