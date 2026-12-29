// One body, one hidden WebGL canvas, any number of pictures. Each place that shows the person has a plain canvas of its own;
// the studio draws the person for it, copies the picture over and lays the guide lines on top. It only works while something changes.
import anatomy from '../../../../../assets/figure/anatomy.json';
import figureHeader from '../../../../../assets/figure/figure.json';
import { readFigure, type Figure, type FigureHeader } from '../../../../variants/d/body/asset';
import type { Look as BodyLook, Show } from '../../../../variants/d/body/looks';
import { FormRenderer, type View as Camera } from '../../../../variants/d/body/renderer';
import { createBody, type AnatomyHeader, type Body } from '../../../shared/figure3d/body';
import type { PlayerFrame } from '../../../shared/figure3d/player';
import { compileTrack, sampleTrack, STRIDE, type Track } from '../../../shared/figure3d/track';
import { POSES, type PoseId, type Stance } from './poses';
import type { Crop, Guide, Look, PersonProps, Points, Spot } from './types';

/** Middle and height, in metres, of what each crop shows. */
const CROPS: Record<Crop, readonly [middle: number, tall: number]> = {
  full: [0.835, 1.84], tall: [0.96, 2.3], upper: [1.255, 0.97], head: [1.45, 0.58], hips: [0.8, 0.95], feet: [0.2, 0.62],
};
/** Where a close-up fades into the page instead of being cut off: at its top, at its foot. */
const FADES: Record<Crop, readonly [top: number, foot: number]> = { full: [0, 0], tall: [0, 0], upper: [0, 16], head: [0, 16], hips: [16, 16], feet: [20, 0] };
/** The least width in metres each picture needs, so an arm is never cut off at its side. */
const wideOf = (w: Wish): number => (w.pose === 'blades' ? (w.crop === 'upper' ? 0.86 : 1.02) : w.crop === 'head' ? 0.44 : w.crop === 'upper' && (w.turn ?? 0) >= 60 ? 0.6 : 0.74);
const FOV = 0.27, RAD = Math.PI / 180, SHOW: Show = { id: 'plain', name: 'Plain', solid: 1, flat: true }, SHAPE = { definition: 0.62, mass: 0 };
/** The moment of each movement that shows it best when nothing plays. */
const STILL: Record<PoseId, number> = { stand: 0, head: 0.45, blades: 0.42, hip: 0.5, heels: 0.42 };
type Hold = Required<{ -readonly [K in keyof Stance]: number }>;
const HOLD: Hold = { head: 0, shoulder: 0, hips: 0, weight: 0 };
type Wish = Omit<PersonProps, 'style' | 'testID' | 'label'>;
type Cam = { turn: number; middle: number; tall: number; top: number; bottom: number };
export type Host = {
  el: HTMLElement; canvas: HTMLCanvasElement; wish: Wish; cam: Cam; stance: Hold; pose: PoseId; /** Where the movement is, 0 to 1. */ t: number; /** Repeats still to show. */ left: number;
  ask: number; held: number; size: ResizeObserver; dirty: boolean; fade: number; told: string;
};

// The shared renderer keeps its toy face and its backdrop in its shader text. These lines are swapped as they go to the graphics chip.
const SWAPS: readonly (readonly [string, string])[] = [
  ['*1.120,aExtra.w)', '*1.015,aExtra.w)'],
  ['base=mix(base,mix(uBlush,uFace,.45),into(smile));', 'base=mix(base,uBlush,into(smile)*.4);'],
  ['vec2(.0078,.0115)', 'vec2(.0052,.0042)'],
  ['col=vec4(c,uCover); }', 'col=vec4(0.); }'],
  ['*step(0.,past)*.5*uShade', '*0.'],
  // Eyes with whites instead of two dots with a gleam.
  ['float dotE=length(', 'base=mix(base,vec3(.84,.79,.75),into((length((q-vec2(0.,-.0008))/vec2(.0112,.0036))-1.)*.004)); float dotE=length('],
  ['base=mix(base,vec3(1.),into((length((vec2(p.x-sign(p.x)', 'base=mix(base,base,into((length((vec2(p.x-sign(p.x)'],
  // The shirt ends where the arm begins, and the hem of the shorts is the same cloth.
  ['dTop=trunk?tankAt(p):1., top=into(dTop)', 'dTop=tankAt(p), top=into(dTop)*(trunk?1.:0.)*(1.-smoothstep(.5,.72,vArm))'],
  ['base=mix(base,uTrim,shorts*into(', 'base=mix(base,uShorts*.88,shorts*into('],
  // The toes were melted into a shoe and some of that skin faces inward. It is lit as if it faced up, or it glitters.
  ['float d=smoothstep(-.55,.8,dot(N,uL))', 'N=normalize(mix(N,vec3(N.x,abs(N.y)+.5,N.z),shoe*.8)); float d=smoothstep(-.55,.8,dot(N,uL))'],
  ['c+=uRim*pow(f,3.)', 'c+=(1.-shoe)*uRim*pow(f,3.)'],
  ['c+=pow(max(dot(N,H),0.),14.)', 'c+=(1.-shoe)*pow(max(dot(N,H),0.),14.)'],
  // A marked muscle is a wash over skin or cloth, not a patch of paint. On the neck only the two slim bands from ear to collarbone.
  ['base=paint(base,(1.-worn)*mix(.97,.86,cloth));', 'float throat=smoothstep(1.35,1.38,p.y)*step(-.03,p.z)*step(abs(p.x),.085)*(1.-cloth), rise=clamp((p.y-1.385)/.1,0.,1.), slim=(1.-smoothstep(.008,.017,abs(abs(p.x)-mix(.014,.05,rise))))*smoothstep(1.375,1.4,p.y)*(1.-smoothstep(1.47,1.5,p.y)); base=paint(base,(1.-worn)*mix(.74,.66,cloth)*mix(1.,slim,throat));'],
  ['(1.-smoothstep(.0,.12+fwidth(vEdge),vEdge))*.16', '(1.-smoothstep(.0,.12+fwidth(vEdge),vEdge))*.1*(1.-throat)'],
  // Toes shadow each other in dark scribbles once the camera is near, and a thread of skin shows above the shoe.
  ['vec3 c=base*mix(uShade,vec3(1.05,1.035,1.01),lit);', 'lit=mix(lit,max(lit,.58+.22*N.y),shoe); vec3 c=base*mix(uShade,vec3(1.05,1.035,1.01),lit);'],
  ['*(1.-shoe);', ';'],
  // A shadow that stays by the feet.
  ['(1.-smoothstep(1.1,2.6,r))', '(1.-smoothstep(.1,.62,r))'],
];
function clearCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), real = canvas.getContext.bind(canvas) as (kind: string, options?: object) => unknown;
  let ready: WebGL2RenderingContext | null = null;
  canvas.getContext = ((kind: string, options?: object) => {
    if (ready) return ready;
    const gl = real(kind, { ...options, alpha: true, premultipliedAlpha: true }) as WebGL2RenderingContext | null;
    if (!gl) return null;
    const send = gl.shaderSource.bind(gl);
    gl.shaderSource = (shader, source) => { let text = source; for (const [from, to] of SWAPS) text = text.replaceAll(from, to); send(shader, text); };
    ready = gl;
    return gl;
  }) as typeof canvas.getContext;
  return canvas;
}

function dress(l: Look): BodyLook {
  const flat: BodyLook['main'] = [l.mark, l.mark, l.mark], white = '#ffffff';
  return {
    sky: [white, white], disc: l.rim, mat: white, matEdge: white, main: flat, help: flat, halo: [white, white], skin: l.skin, blush: l.skin, hair: l.hair, face: l.hair,
    top: l.top, trim: l.top, shorts: l.shorts, sock: l.shoe, shoe: l.shoe, sole: l.shoe, shadeTint: l.shade, shadow: l.shadow, shade: l.shadowStrength,
    steel: white, plate: white, plateInner: white, bench: white,
  };
}

const ARM = /^(scap|hum|ulna|rad|hand|th[ABC]|[imrl]\d|shoH|elbH)/, LEG = /^(fem|pat|tib|foot|toe|hipH|kneeH)/, FOOT = /^(foot|toe)/;

export class Studio {
  private readonly body: Body; private readonly renderer: FormRenderer; private readonly canvas = clearCanvas(); private readonly tracks = new Map<string, Track>();
  private readonly hosts = new Set<Host>(); private readonly bone: Record<string, number>; private readonly row: Float32Array; private readonly forward: Float32Array;
  private readonly frame: PlayerFrame; private raf = 0; private last = 0; private wide = 0; private high = 0; private readonly sharp = Math.min(2, window.devicePixelRatio || 1);

  constructor(private readonly figure: Figure) {
    this.body = createBody(anatomy as unknown as AnatomyHeader);
    this.bone = Object.fromEntries(this.body.names.map((n, i) => [n, i * STRIDE]));
    // The canvas is never on the page, so it is told its size.
    Object.defineProperty(this.canvas, 'clientWidth', { get: () => this.wide });
    Object.defineProperty(this.canvas, 'clientHeight', { get: () => this.high });
    const track = this.track('stand'), stand = new Float32Array(track.row);
    this.row = new Float32Array(track.row); this.forward = new Float32Array(track.row);
    sampleTrack(track, 0, stand); sampleTrack(this.track('headForward'), 0, this.forward);
    for (let i = 0; i < stand.length; i += 1) this.forward[i] -= stand[i];
    this.frame = { version: 0, row: this.row, t: 0, rep: 0, phase: 'start', depth: 0, track, opacity: 1 };
    this.renderer = new FormRenderer(this.canvas, figure, this.body, dress(PLAIN), SHAPE);
    this.renderer.show = SHOW; this.renderer.scale = this.sharp;
    (this.renderer as unknown as { matAt: () => void }).matAt = () => undefined;
    this.renderer.onRestored = () => { for (const h of this.hosts) h.dirty = true; this.wake(); };
    document.addEventListener('visibilitychange', () => this.wake());
  }
  private track(id: PoseId | 'headForward'): Track {
    let t = this.tracks.get(id);
    if (!t) { t = compileTrack(this.body, POSES[id]); this.tracks.set(id, t); }
    return t;
  }

  add(el: HTMLElement, wish: Wish): Host {
    const canvas = document.createElement('canvas');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
    el.append(canvas);
    const h: Host = {
      el, canvas, wish, cam: this.goal(wish), stance: { ...HOLD, ...wish.stance }, pose: wish.pose ?? 'stand', t: 0, left: wish.calm ? 0 : wish.reps ?? 0, ask: wish.ask ?? 0, held: wish.held ?? 0,
      dirty: true, fade: wish.calm ? 1 : 0, told: '', size: new ResizeObserver(() => { h.dirty = true; this.wake(); }),
    };
    this.settle(h); h.size.observe(el); this.hosts.add(h); this.wake();
    return h;
  }
  remove(h: Host): void { h.size.disconnect(); h.canvas.remove(); this.hosts.delete(h); }
  update(h: Host, wish: Wish): void {
    const before = h.wish, pose = wish.pose ?? 'stand', list = (x?: readonly string[]) => (x ?? []).join();
    h.wish = wish;
    if (pose !== h.pose) { h.pose = pose; h.t = 0; h.left = wish.calm ? 0 : wish.reps ?? 0; h.dirty = true; if (!wish.calm) h.fade = Math.min(h.fade, 0.25); this.settle(h); }
    // Someone who asks to see it gets to see it, whatever their motion setting.
    if ((wish.ask ?? 0) !== h.ask) { h.ask = wish.ask ?? 0; h.t = 0; h.left = Math.max(1, wish.reps ?? 1); }
    if (before.look !== wish.look || list(before.guides) !== list(wish.guides) || list(before.marks) !== list(wish.marks) || before.markSide !== wish.markSide || before.flip !== wish.flip || before.echo !== wish.echo || before.held !== wish.held) h.dirty = true;
    this.wake();
  }
  private settle(h: Host): void { if (!h.left) h.t = STILL[h.pose]; }
  private goal(w: Wish): Cam { const crop = w.crop ?? 'full', [middle, tall] = crop === 'full' && w.pose === 'heels' ? [0.87, 1.93] : CROPS[crop]; return { turn: w.turn ?? 0, middle, tall, top: w.top ?? 0, bottom: w.bottom ?? 0 }; }

  private wake(): void { if (!this.raf && !document.hidden) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private readonly tick = (now: number): void => {
    this.raf = 0;
    const dt = Math.min(60, this.last ? now - this.last : 16);
    let more = false;
    this.last = now;
    for (const h of this.hosts) { const moving = this.step(h, dt); if (moving || h.dirty) { h.dirty = false; this.paint(h); } more ||= moving; }
    if (more) this.raf = requestAnimationFrame(this.tick);
  };
  /** Moves one picture on. Everything eases to where it was asked to be and then stops. */
  private step(h: Host, dt: number): boolean {
    const w = h.wish, slow = w.calm ? 1 : 1 - Math.exp(-dt / 170), quick = w.calm ? 1 : 1 - Math.exp(-dt / 70);
    let moving = false;
    const ease = (now: Record<string, number>, to: Record<string, number>, by: number) => {
      for (const key of Object.keys(to)) { const d = to[key] - now[key]; if (d) { now[key] = Math.abs(d) > 0.004 ? now[key] + d * by : to[key]; moving = true; } }
    };
    ease(h.cam, this.goal(w), slow);
    ease(h.stance, { ...HOLD, ...w.stance }, quick);
    if (typeof w.held === 'number') {
      const d = w.held - h.held, { tempo } = POSES[h.pose];
      if (d) { h.held = Math.abs(d) > 0.004 ? h.held + d * quick : w.held; moving = true; }
      h.left = 0; h.t = (tempo.start + tempo.out * h.held) / this.track(h.pose).seconds;
    }
    if (h.fade < 1) { h.fade = Math.min(1, h.fade + dt / 420); moving = true; }
    if (h.left > 0) {
      const next = h.t + dt / 1000 / this.track(h.pose).seconds;
      moving = true;
      if (next >= 1) { h.left -= 1; h.t = h.left > 0 ? next % 1 : w.calm ? STILL[h.pose] : 0; } else h.t = next;
    }
    return moving;
  }

  private at(n: string): number[] { const o = this.bone[n] + 4; return [this.row[o], this.row[o + 1], this.row[o + 2]]; }
  /** Fits the solved pose to how someone stands: head forward, a shoulder or hip higher, weight to one side. */
  private lean(s: Hold): void {
    const r = this.row, { names } = this.body, n = names.length;
    if (Math.abs(s.head) > 0.002) for (let i = 0; i < n * STRIDE; i += 1) r[i] += this.forward[i] * s.head;
    const up = s.shoulder * 0.022, side = -s.weight * 0.045, hip = s.hips * 0.012;
    names.forEach((name) => {
      const o = this.bone[name], S = name.endsWith('R') ? 1 : -1;
      if (up && ARM.test(name)) r[o + 5] += up * S * 0.6 + Math.abs(up) * 0.1;
      if (up && /^clav/.test(name)) r[o + 5] += up * S * 0.2;
      if (hip && /^(fem|hipH)/.test(name)) r[o + 5] += hip * S;
      if (!side) return;
      if (!LEG.test(name)) { r[o + 4] += side; return; }
      if (FOOT.test(name)) return;
      // The legs lean from the ankles, so the feet stay where they are.
      const foot = this.bone['foot' + (S > 0 ? 'R' : 'L')] + 4, a = -side / 0.79, c = Math.cos(a), q = Math.sin(a), x = r[o + 4] - r[foot], y = r[o + 5] - r[foot + 1];
      r[o + 4] = r[foot] + x * c - y * q; r[o + 5] = r[foot + 1] + x * q + y * c;
      const [qx, qy, qz, qw] = [r[o], r[o + 1], r[o + 2], r[o + 3]], hz = Math.sin(a / 2), hw = Math.cos(a / 2);
      r[o] = hw * qx - hz * qy; r[o + 1] = hw * qy + hz * qx; r[o + 2] = hw * qz + hz * qw; r[o + 3] = hw * qw - hz * qz;
    });
    this.hands();
    for (let i = 0; i < n; i += 1) { const q = i * STRIDE, l = Math.hypot(r[q], r[q + 1], r[q + 2], r[q + 3]) || 1; for (let k = 0; k < 4; k += 1) r[q + k] /= l; }
  }

  /** The solver closes every hand round a bar. Nobody holds one here, so the fingers open to a loose, natural hand. */
  private hands(): void {
    const r = this.row, { names, parent, rest } = this.body, curl = 0.2;
    names.forEach((name, i) => {
      if (!/^(th[ABC]|[imrl]\d)[LR]$/.test(name)) return;
      const o = i * STRIDE, up = parent[i] * STRIDE, hand = this.bone['hand' + name.slice(-1)], a = rest[name], b = rest[names[parent[i]]], d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const same = r[o] * r[hand] + r[o + 1] * r[hand + 1] + r[o + 2] * r[hand + 2] + r[o + 3] * r[hand + 3] < 0 ? -1 : 1, q = [0, 1, 2, 3].map((k) => r[hand + k] + (r[o + k] * same - r[hand + k]) * curl), l = Math.hypot(...q) || 1;
      const [x, y, z, w] = [r[up], r[up + 1], r[up + 2], r[up + 3]], t = [2 * (y * d[2] - z * d[1]), 2 * (z * d[0] - x * d[2]), 2 * (x * d[1] - y * d[0])];
      r[o + 4] = r[up + 4] + d[0] + w * t[0] + y * t[2] - z * t[1]; r[o + 5] = r[up + 5] + d[1] + w * t[1] + z * t[0] - x * t[2]; r[o + 6] = r[up + 6] + d[2] + w * t[2] + x * t[1] - y * t[0];
      for (let k = 0; k < 4; k += 1) r[o + k] = q[k] / l;
    });
  }

  private paint(h: Host): void {
    const W = h.el.clientWidth, H = h.el.clientHeight, { wish: w, cam } = h, r = this.renderer;
    if (W < 4 || H < 4 || !r.ready) return;
    r.look = dress(w.look); r.level.fill(-1);
    if (w.marks) this.figure.labels.forEach((l, i) => { if (i && (w.marks!.includes(l.group) || (l.over && w.marks!.includes(l.over))) && (!w.markSide || l.side === (w.markSide === 'left' ? 'L' : 'R'))) r.level[i] = 1; });
    // The person is as tall as the room allows, and never wider than it.
    const room = Math.max(40, H - cam.top - cam.bottom), middle = cam.top + room / 2, tall = Math.max(cam.tall, wideOf(w) * room / W), turn = cam.turn * RAD;
    const view: Camera = { x: 0, y: 0, w: W, h: H, yaw: turn, pitch: 0.035, zoom: 1, focus: [0, cam.middle, w.crop === 'head' ? 0.125 : 0.09], distance: tall / 2 / Math.tan(FOV / 2) * H / room, rise: 0.5 - middle / H };
    this.wide = Math.max(this.wide, W); this.high = Math.max(this.high, H);
    const draw = (t: number) => { sampleTrack(this.track(h.pose), t, this.row); this.lean(h.stance); this.frame.version += 1; r.render(this.frame, [view]); };
    const s = this.sharp, pw = Math.round(W * s), ph = Math.round(H * s), c = h.canvas.getContext('2d');
    if (!c) return;
    if (h.canvas.width !== pw || h.canvas.height !== ph) { h.canvas.width = pw; h.canvas.height = ph; }
    // The picture is a mirror: your left is on the left.
    const over = !!w.flip;
    if (over) c.setTransform(1, 0, 0, 1, 0, 0); else c.setTransform(-1, 0, 0, 1, pw, 0);
    c.clearRect(0, 0, pw, ph);
    if (w.echo && h.pose !== 'stand') { draw(0); c.globalAlpha = h.fade * 0.26; c.drawImage(this.canvas, 0, 0, pw, ph, 0, 0, pw, ph); }
    draw(h.t); c.globalAlpha = h.fade; c.drawImage(this.canvas, 0, 0, pw, ph, 0, 0, pw, ph); c.setTransform(s, 0, 0, s, 0, 0);
    const { vp } = r.camera(view), put = (p: number[]): Spot => { const [x, y, q] = [0, 1, 3].map((i) => vp[i] * p[0] + vp[i + 4] * p[1] + vp[i + 8] * p[2] + vp[i + 12]); return [(over ? 0.5 + x / q * 0.5 : 0.5 - x / q * 0.5) * W, (0.5 - y / q * 0.5) * H]; };
    const [top, foot] = FADES[w.crop ?? 'full'], mask = top || foot ? `linear-gradient(to bottom, transparent ${cam.top}px, #000 calc(${cam.top}px + ${top}%), #000 ${100 - foot}%, transparent)` : '';
    if (h.canvas.style.maskImage !== mask) h.canvas.style.maskImage = mask;
    const spots = this.spots(put);
    this.lines(c, w.guides ?? [], spots, w.look.guide, W, H);
    if (w.onPoints) { const told = Object.values(spots).flat().map((v) => Math.round(v)).join(); if (told !== h.told) { h.told = told; w.onPoints(spots); } }
  }
  private spots(put: (p: number[]) => Spot): Points {
    const head = this.at('head');
    return {
      head: put([head[0], head[1] + 0.05, head[2]]), ear: put([0, head[1] + 0.028, head[2] - 0.006]), shoulderL: put(this.at('humL')), shoulderR: put(this.at('humR')), hipL: put(this.at('femL')), hipR: put(this.at('femR')),
      kneeL: put(this.at('tibL')), kneeR: put(this.at('tibR')), footL: put(this.at('footL')), footR: put(this.at('footR')),
    };
  }
  private lines(c: CanvasRenderingContext2D, guides: readonly Guide[], p: Points, ink: string, W: number, H: number): void {
    c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 1.5; c.lineCap = 'round';
    const dot = ([x, y]: Spot) => { c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); };
    const mid = (a: Spot, b: Spot): Spot => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const g of guides) {
      if (g === 'plumb') {
        const x = (p.footL[0] + p.footR[0]) / 2;
        c.beginPath(); c.moveTo(x, Math.max(8, p.head[1] - H * 0.09)); c.lineTo(x, p.footL[1] + 8); c.stroke();
        [p.ear, mid(p.shoulderL, p.shoulderR), mid(p.hipL, p.hipR)].forEach(dot);
        continue;
      }
      const [a, b] = g === 'shoulders' ? [p.shoulderL, p.shoulderR] : g === 'hips' ? [p.hipL, p.hipR] : g === 'knees' ? [p.kneeL, p.kneeR] : [p.footL, p.footR];
      const far = Math.min(W * 0.15, 46), dx = b[0] - a[0], sign = Math.sign(dx);
      if (Math.abs(dx) < 8) continue;
      const rise = (b[1] - a[1]) / dx * far * sign;
      c.beginPath(); c.moveTo(a[0] - sign * far, a[1] - rise); c.lineTo(b[0] + sign * far, b[1] + rise); c.stroke(); dot(a); dot(b);
    }
  }
}
const PLAIN: Look = {
  skin: '#c39275', hair: '#4b403b', top: '#cfd3cc', shorts: '#5d747a', shoe: '#7c8a8c', shade: '#8f8f94', rim: '#d8dedd', shadow: '#12302c', shadowStrength: 0.26, mark: '#2f6b57', guide: '#2f6b57',
};

let made: Promise<Studio> | null = null;
/** The one studio, made on first use. A failure is not kept, so the next picture may try again. */
export function studio(url: string): Promise<Studio> {
  made ??= (async () => {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('This browser cannot draw 3D');
    const res = await fetch(url);
    if (!res.ok) throw new Error('The figure did not download');
    return new Studio(readFigure(figureHeader as unknown as FigureHeader, await res.arrayBuffer()));
  })();
  made.catch(() => { made = null; });
  return made;
}
