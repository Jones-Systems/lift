// The week as one piece of silk. Seven days share a single surface: a session lifts it, rest lets it lie, and
// whatever happens on one day ripples along to the others. A small sun rolls across it to show how far along you are.
// One frame loop moves everything (heights, slides, ripples, the scene and the sun) and goes quiet once it settles.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  Easing, runOnJS, useAnimatedProps, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { geo, motion as M, S, type Palette } from './weektokens';

const APath = Reanimated.createAnimatedComponent(Path);
const ACircle = Reanimated.createAnimatedComponent(Circle);
const AG = Reanimated.createAnimatedComponent(G);
const NODES = 29;
const BANDS = 5;

export type Scene = Readonly<{
  /** Where the page begins: the foot of every session. */
  base: number;
  /** Silk under a day at rest. */
  rest: number;
  /** Session heights in points, Monday first. */
  heights: readonly number[];
  sunX: number; sunR: number;
  /** Where the sun hangs in the sky, and whether it has come down to rest on the silk (1) or not (0). */
  sunY: number; ride: number;
  /** Slow swell on the first screen; 0 is still. */
  swell: number;
  /** The highest a ripple may rise, so it never washes over words. */
  loose: number;
}>;

/** The week keeps a small margin, so Monday and Sunday are whole hills. */
export const dayWidth = (width: number): number => { 'worklet'; return (width - geo.weekInset * 2) / 7; };
export const dayX = (day: number, width: number): number => { 'worklet'; return geo.weekInset + (day + 0.5) * dayWidth(width); };

type Frame = {
  time: number; base: number; rest: number; swell: number; sunX: number; sunR: number; sunY: number; ride: number; loose: number;
  h: number[]; dx: number[]; u: number[];
};
type Speed = { base: number; rest: number; sunX: number; sunR: number; sunY: number; h: number[]; dx: number[]; u: number[] };
export type Grip = { day: number; x: number; h: number };
export type SilkState = {
  frame: SharedValue<Frame>; speed: SharedValue<Speed>; target: SharedValue<Scene>; grip: SharedValue<Grip>;
  poke: SharedValue<{ on: boolean; x: number; y: number }>; awake: SharedValue<boolean>; width: number;
};

export function useSilk(scene: Scene, width: number, still: boolean): SilkState & { kick: (x: number, power?: number) => void; wave: () => void } {
  const zeros = () => Array.from({ length: 7 }, () => 0);
  const frame = useSharedValue<Frame>({
    time: 0, base: scene.base, rest: scene.rest, swell: scene.swell, sunX: scene.sunX, sunR: scene.sunR, sunY: scene.sunY, ride: scene.ride, loose: scene.loose,
    h: still ? [...scene.heights] : zeros(), dx: zeros(), u: Array.from({ length: NODES }, () => 0),
  });
  const speed = useSharedValue<Speed>({ base: 0, rest: 0, sunX: 0, sunR: 0, sunY: 0, h: zeros(), dx: zeros(), u: Array.from({ length: NODES }, () => 0) });
  const target = useSharedValue<Scene>(scene);
  const grip = useSharedValue<Grip>({ day: -1, x: 0, h: 0 });
  const poke = useSharedValue({ on: false, x: 0, y: 0 });
  const awake = useSharedValue(true);
  const calm = useSharedValue(still);

  const key = JSON.stringify([scene, width, still]);
    useEffect(() => {
    target.value = scene;
    calm.value = still;
    awake.value = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useFrameCallback((info) => {
    'worklet';
    const goal = target.value;
    if (!awake.value && (goal.swell === 0 || calm.value)) return;
    const f = frame.value;
    const v = speed.value;
    const g = grip.value;
    const p = poke.value;
    if (calm.value) {
      // Reduced motion: everything is simply where it belongs. A held session still follows the finger.
      frame.value = {
        ...f, base: goal.base, rest: goal.rest, swell: goal.swell, sunX: goal.sunX, sunR: goal.sunR, sunY: goal.sunY, ride: goal.ride, loose: goal.loose,
        h: goal.heights.map((h, i) => (i === g.day ? g.h : h)), dx: f.dx.map((_, i) => (i === g.day ? g.x : 0)), u: f.u.map(() => 0),
      };
      if (g.day === -1) awake.value = false;
      return;
    }
    const col = dayWidth(width);
    const total = Math.min(0.034, Math.max(0.001, (info.timeSincePreviousFrame ?? 16) / 1000));
    const steps = 3;
    const dt = total / steps;
    const h = [...f.h]; const dx = [...f.dx]; const u = [...f.u];
    const vh = [...v.h]; const vdx = [...v.dx]; const vu = [...v.u];
    let { base, rest, sunX, sunR, sunY } = f;
    let vb = v.base; let vr = v.rest; let vsx = v.sunX; let vsr = v.sunR; let vsy = v.sunY;
    let energy = 0;
    for (let s = 0; s < steps; s += 1) {
      vb += ((goal.base - base) * M.scene.k - vb * M.scene.c) * dt; base += vb * dt;
      vr += ((goal.rest - rest) * M.scene.k - vr * M.scene.c) * dt; rest += vr * dt;
      vsx += ((goal.sunX - sunX) * M.sun.k - vsx * M.sun.c) * dt; sunX += vsx * dt;
      vsr += ((goal.sunR - sunR) * M.scene.k - vsr * M.scene.c) * dt; sunR += vsr * dt;
      vsy += ((goal.sunY - sunY) * M.sun.k - vsy * M.sun.c) * dt; sunY += vsy * dt;
      for (let i = 0; i < 7; i += 1) {
        const held = i === g.day;
        const th = held ? g.h : goal.heights[i];
        const tx = held ? g.x : 0;
        const stiff = held ? 3 : 1;
        vh[i] += ((th - h[i]) * M.rise.k * stiff - vh[i] * M.rise.c * (held ? 2 : 1)) * dt; h[i] += vh[i] * dt;
        vdx[i] += ((tx - dx[i]) * M.slide.k * stiff - vdx[i] * M.slide.c * (held ? 1.7 : 1)) * dt; dx[i] += vdx[i] * dt;
        // A lift draws silk from its neighbours.
        const at = (dayX(i, width) + dx[i]) / width * (NODES - 1);
        for (let n = Math.max(0, Math.floor(at - 5)); n <= Math.min(NODES - 1, at + 5); n += 1) {
          const d = Math.abs(n - at);
          if (d > 1.6) vu[n] -= vh[i] * 1.5 * Math.exp(-(d - 1.6) * 0.8) * dt;
        }
      }
      for (let n = 0; n < NODES; n += 1) {
        const left = n === 0 ? u[1] : u[n - 1];
        const right = n === NODES - 1 ? u[NODES - 2] : u[n + 1];
        vu[n] += ((left - 2 * u[n] + right) * M.field.c2 - u[n] * M.field.k - vu[n] * M.field.d) * dt;
      }
      for (let n = 0; n < NODES; n += 1) {
        u[n] += vu[n] * dt;
        if (p.on) {
          const d = (n / (NODES - 1)) * width - p.x;
          const pull = Math.exp(-(d * d) / (2 * 42 * 42));
          const lift = Math.max(-46, Math.min(150, p.y));
          u[n] += (lift * pull - u[n]) * pull * Math.min(1, dt * 26);
          vu[n] *= 1 - pull * 0.12;
        }
        if (s === steps - 1) energy += Math.abs(vu[n]) + Math.abs(u[n]) * 0.6;
      }
    }
    for (let i = 0; i < 7; i += 1) energy += Math.abs(vh[i]) + Math.abs(goal.heights[i] - h[i]) + Math.abs(vdx[i]) + Math.abs(dx[i]);
    energy += Math.abs(vb) + Math.abs(vr) + Math.abs(vsx) + Math.abs(vsr) + Math.abs(goal.base - base) + Math.abs(goal.sunX - sunX) + Math.abs(goal.sunY - sunY) + Math.abs(goal.ride - f.ride) * 40;
    const time = f.time + total;
    const swell = f.swell + (goal.swell - f.swell) * Math.min(1, total * 2.2);
    speed.value = { base: vb, rest: vr, sunX: vsx, sunR: vsr, sunY: vsy, h: vh, dx: vdx, u: vu };
    const next: Frame = {
      time, base, rest, swell, sunX, sunR, sunY, h, dx, u,
      ride: f.ride + (goal.ride - f.ride) * Math.min(1, total * 3.4), loose: goal.loose,
    };
    frame.value = next;
    if (energy < 1.2 && g.day === -1 && !p.on) awake.value = false;
  });

  const kick = useCallback((x: number, power = 360) => {
    if (still) return;
    const v = speed.value;
    const at = (x / width) * (NODES - 1);
    speed.value = { ...v, u: v.u.map((value, n) => value + power * Math.exp(-((n - at) * (n - at)) / 3.2)) };
    awake.value = true;
  }, [awake, speed, still, width]);
  /** A swell that runs the length of the week: the cheer. */
  const wave = useCallback(() => {
    if (still) return;
    [0, 1, 2, 3, 4, 5, 6].forEach((i) => setTimeout(() => kick(dayX(i, width), 420), i * 85));
  }, [kick, still, width]);

  return { frame, speed, target, grip, poke, awake, width, kick, wave };
}

/* ---------------- the surface, in worklets ---------------- */

/** The shape of one session: a soft hill with a rounded top, wide enough at the shoulders for a row of sets. */
export function hill(days: number): number {
  'worklet';
  return Math.exp(-((Math.abs(days) / 0.53) ** 2.5));
}

function lift(f: Frame, x: number, col: number): number {
  'worklet';
  let sum = 0;
  for (let i = 0; i < 7; i += 1) {
    if (f.h[i] < 0.5 && f.h[i] > -0.5) continue;
    const d = (x - geo.weekInset - (i + 0.5) * col - f.dx[i]) / col;
    if (d < 1.3 && d > -1.3) sum += f.h[i] * hill(d);
  }
  return sum;
}

function field(f: Frame, x: number, width: number): number {
  'worklet';
  const at = Math.max(0, Math.min(NODES - 1.001, (x / width) * (NODES - 1)));
  const n = Math.floor(at);
  const r = at - n;
  const s = r * r * (3 - 2 * r);
  return f.u[n] * (1 - s) + f.u[n + 1] * s;
}

/** Height of band k at x (k = BANDS is the page itself). */
export function crestAt(f: Frame, x: number, k: number, width: number, flat?: boolean): number {
  'worklet';
  const col = dayWidth(width);
  const part = k / BANDS;
  const swell = f.swell * (Math.sin(x * 0.0135 + f.time * 0.62 + k * 0.92) * (1 - part * 0.55) + Math.sin(x * 0.026 - f.time * 0.41 + k * 1.7) * 0.42);
  const free = field(f, x - k * col * 0.12, width);
  const ripple = (free > 0 ? f.loose * Math.tanh(free / f.loose) : free) * (1 - part * 0.86);
  const hump = lift(f, x, col);
  // Silks nest a little closer near the top of a tall session, so each one shows.
  const nested = k === BANDS || flat ? 0 : hump * (1 - part * 0.3);
  return f.base - f.rest * (1 - part) - nested - ripple - swell;
}

/** A big sun sinks into the silk, a small one sits on it; in the sky it simply hangs where the day has got to. */
function sunAt(f: Frame, crest: number): number {
  'worklet';
  const seat = 0.94 - 0.52 * Math.max(0, Math.min(1, (f.sunR - 16) / 40));
  return (crest - f.sunR * seat) * f.ride + f.sunY * (1 - f.ride);
}

function crestPath(f: Frame, k: number, width: number, floor: number, flat?: boolean): string {
  'worklet';
  const n = 60;
  const step = (width + 24) / n;
  const r = (value: number) => Math.round(value * 10) / 10;
  let x0 = -12;
  let y0 = crestAt(f, x0, k, width, flat);
  let d = `M-12 ${r(floor)}L-12 ${r(y0)}`;
  for (let i = 1; i <= n; i += 1) {
    const x1 = -12 + i * step;
    const y1 = crestAt(f, x1, k, width, flat);
    d += `Q${r(x0)} ${r(y0)} ${r((x0 + x1) / 2)} ${r((y0 + y1) / 2)}`;
    x0 = x1; y0 = y1;
  }
  return `${d}L${r(x0)} ${r(y0)}L${r(x0)} ${r(floor)}Z`;
}

function Band({ state, k, fill, floor, edge, flat }: { state: SilkState; k: number; fill: string; floor: number; edge?: string; flat?: boolean }) {
  const { frame, width } = state;
  const props = useAnimatedProps(() => ({ d: crestPath(frame.value, k, width, floor, flat) }));
  return <APath animatedProps={props} fill={fill} stroke={edge ?? 'none'} strokeWidth={edge ? 2 : 0} />;
}

/* ---------------- the picture ---------------- */

export function SilkPicture({ state, height, bands, palette, sky, still, easier, fade, lined }: {
  state: SilkState; height: number; bands: readonly string[]; palette: Palette; sky: readonly string[]; still: boolean; easier: boolean;
  /** Change colour everywhere at once instead of soaking out from the sun. */
  fade?: boolean;
  /** Outline every fold in the easier look. */
  lined?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { frame, width } = state;
  const joined = bands.join();
  const [cloth, setCloth] = useState({ now: bands, before: null as readonly string[] | null });
  const dye = useSharedValue(1);
  useEffect(() => {
    setCloth((c) => (c.now.join() === joined ? c : { now: bands, before: still ? null : c.now }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined, still]);
  useEffect(() => {
    if (!cloth.before) return undefined;
    dye.value = 0;
    dye.value = withTiming(1, { duration: M.dye, easing: Easing.inOut(Easing.cubic) });
    const done = setTimeout(() => setCloth((c) => ({ ...c, before: null })), M.dye + 60);
    return () => clearTimeout(done);
  }, [cloth.before, cloth.now, dye]);

  // New colour soaks outwards from the sun.
  const soak = useAnimatedProps(() => ({ cx: frame.value.sunX, cy: frame.value.base, r: fade ? width * 3 : 10 + dye.value * width * 1.25 }));
  const arriving = useAnimatedProps(() => ({ opacity: Math.min(1, dye.value * (fade ? 1 : 3)) }));
  const sunProps = useAnimatedProps(() => {
    const f = frame.value;
    const top = Math.min(crestAt(f, f.sunX - f.sunR * 0.5, 0, width), crestAt(f, f.sunX, 0, width), crestAt(f, f.sunX + f.sunR * 0.5, 0, width));
    return { cx: f.sunX, cy: sunAt(f, top), r: Math.max(0.1, f.sunR) };
  });
  const glowProps = useAnimatedProps(() => {
    const f = frame.value;
    return { cx: f.sunX, cy: sunAt(f, crestAt(f, f.sunX, 0, width)), r: Math.max(0.1, f.sunR * (3.4 - (1 - f.ride) * 0.9)) };
  });
  // In the easier look only the outline is drawn, so no line ever runs through a mark. The first screen has no marks.
  const edgeOf = (k: number) => (easier && (k === 0 || lined) ? palette.ink : undefined);
  const flatOf = (k: number) => easier && !lined && k >= 3;
  return (
    <View style={S.abs} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky[0]} /><Stop offset="0.3" stopColor={sky[1]} /><Stop offset="0.6" stopColor={sky[2]} />
          </LinearGradient>
          <RadialGradient id={`${id}glow`}><Stop offset="0" stopColor={palette.sunCore} stopOpacity="0.85" /><Stop offset="1" stopColor={palette.sunCore} stopOpacity="0" /></RadialGradient>
          <RadialGradient id={`${id}sun`} cx="38%" cy="32%" r="75%"><Stop offset="0" stopColor={palette.sunCore} /><Stop offset="1" stopColor={palette.sun} /></RadialGradient>
          {cloth.before ? <ClipPath id={`${id}soak`}><ACircle animatedProps={soak} /></ClipPath> : null}
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id}sky)`} />
        {easier ? null : <ACircle animatedProps={glowProps} fill={`url(#${id}glow)`} />}
        <ACircle animatedProps={sunProps} fill={`url(#${id}sun)`} stroke={easier ? palette.ink : 'none'} strokeWidth={easier ? 2 : 0} />
        {cloth.before ? cloth.before.map((fill, k) => <Band key={`b${k}`} state={state} k={k} fill={fill} floor={height} edge={edgeOf(k)} flat={flatOf(k)} />) : null}
        <AG clipPath={cloth.before ? `url(#${id}soak)` : undefined} animatedProps={arriving}>
          {cloth.now.map((fill, k) => <Band key={k} state={state} k={k} fill={fill} floor={height} edge={edgeOf(k)} flat={flatOf(k)} />)}
        </AG>
        <Band state={state} k={BANDS} fill={palette.page} floor={height + 4} />
      </Svg>
    </View>
  );
}

/** Rides on a day: `lifted` sits above the crest and makes room for the sun; otherwise it hangs just below it. */
export function OnCrest({ state, day, offset, lifted, resting, full, children, wide = 0 }: { state: SilkState; day: number; offset: number; lifted?: boolean; resting?: boolean; full?: number; children: ReactNode; wide?: number }) {
  const { frame, width } = state;
  const col = dayWidth(width);
  const style = useAnimatedStyle(() => {
    const f = frame.value;
    const x = dayX(day, width) + f.dx[day];
    const near = (f.sunX - x) / 22;
    // The day's number rides on top of the sun while it is passing; a rest mark steps out of its way.
    const room = lifted ? f.ride * f.sunR * 1.9 * Math.exp(-near * near) : 0;
    return { opacity: resting ? Math.max(0, 1 - lift(f, x, col) / 16) : full ? Math.max(0, Math.min(1, (f.h[day] / full - 0.6) * 4)) : 1, transform: [{ translateX: f.dx[day] }, { translateY: crestAt(f, x, 0, width) + offset - room }] };
  });
  return <Reanimated.View pointerEvents="none" style={[S.sessionInk, { left: geo.weekInset + day * col - wide, width: col + wide * 2 }, style]}>{children}</Reanimated.View>;
}

/* ---------------- hands on the week ---------------- */

const MINUTE_SLOTS = [0, 20, 30, 45] as const;
/** The nearest of rest, 20, 30 and 45 minutes. Rest is easy to reach: anything near the ground counts. */
function slotFor(h: number, heights: readonly number[]): number {
  'worklet';
  if (h < heights[1] * 0.6) return 0;
  let slot = 1;
  for (let i = 2; i < 4; i += 1) if (Math.abs(heights[i] - h) < Math.abs(heights[slot] - h)) slot = i;
  return slot;
}

export function useWeekHands({ state, enabled, heightFor, onDrop, onHold }: {
  state: SilkState; enabled: boolean; heightFor: (minutes: number) => number;
  onDrop: (from: number, to: number, minutes: number) => void;
  /** Tells the page which day is held and, when pulling, what letting go now would give. */
  onHold: (day: number, minutes: number | null) => void;
}) {
  const { grip, awake, frame, speed, width, target } = state;
  const col = dayWidth(width);
  const start = useSharedValue({ day: -1, h: 0, axis: 0, slot: -1 });
  const heights = useSharedValue([0, heightFor(20), heightFor(30), heightFor(45)]);
  useEffect(() => { heights.value = [0, heightFor(20), heightFor(30), heightFor(45)]; }, [heightFor, heights]);
  /** True from the start of a drag until just after it, so letting go is never also a tap. */
  const busy = useRef(false);
  // The page redraws while a session is held; the gesture keeps going and always calls the latest version.
  const latest = useRef({ onDrop, onHold });
  latest.current = { onDrop, onHold };

  const drop = useCallback((from: number, to: number, slot: number) => { setTimeout(() => { busy.current = false; }, 60); latest.current.onDrop(from, to, MINUTE_SLOTS[slot]); }, []);
  const hold = useCallback((day: number, slot: number) => { busy.current = true; latest.current.onHold(day, slot < 0 ? null : MINUTE_SLOTS[slot]); }, []);

  const pan = useMemo(() => Gesture.Pan().enabled(enabled).minDistance(7)
    .onStart((e) => {
      'worklet';
      const day = Math.max(0, Math.min(6, Math.floor((e.x - e.translationX - geo.weekInset) / col)));
      start.value = { day, h: target.value.heights[day], axis: 0, slot: -1 };
      grip.value = { day, x: 0, h: target.value.heights[day] };
      awake.value = true;
      runOnJS(hold)(day, -1);
    })
    .onUpdate((e) => {
      'worklet';
      const s = start.value;
      if (s.day < 0) return;
      let axis = s.axis;
      if (axis === 0) {
        // Wait for a clear direction: up and down for length, sideways for another day.
        if (Math.abs(e.translationX) + Math.abs(e.translationY) < 5) return;
        axis = Math.abs(e.translationX) > Math.abs(e.translationY) * 1.1 && s.h > 1 ? 1 : 2;
        start.value = { ...s, axis };
      }
      const top = heights.value[3] * 1.12;
      if (axis === 2) {
        const slot = slotFor(Math.min(top, s.h - e.translationY), heights.value);
        if (slot !== start.value.slot) { start.value = { ...start.value, slot }; runOnJS(hold)(s.day, slot); }
      }
      grip.value = axis === 1
        ? { day: s.day, x: Math.max(-s.day * col, Math.min((6 - s.day) * col, e.translationX)), h: s.h + Math.max(-12, Math.min(18, -e.translationY * 0.25)) + 8 }
        : { day: s.day, x: Math.max(-10, Math.min(10, e.translationX * 0.12)), h: Math.max(-6, Math.min(top, s.h - e.translationY)) };
      awake.value = true;
    })
    .onFinalize(() => {
      'worklet';
      const s = start.value;
      if (s.day < 0) return;
      const g = grip.value;
      const to = s.axis === 1 ? Math.max(0, Math.min(6, Math.round(s.day + g.x / col))) : s.day;
      const slot = slotFor(s.axis === 1 ? s.h : g.h, heights.value);
      if (to !== s.day) {
        // Hand the held shape to its new day where it is, so it settles there instead of jumping.
        const f = frame.value; const v = speed.value;
        const nh = [...f.h]; const ndx = [...f.dx]; const vh = [...v.h]; const vdx = [...v.dx];
        nh[to] = f.h[s.day]; nh[s.day] = f.h[to]; ndx[to] = f.dx[s.day] - (to - s.day) * col; ndx[s.day] = f.h[to] > 1 ? f.dx[to] + (to - s.day) * col : 0;
        vh[to] = v.h[s.day]; vh[s.day] = v.h[to]; vdx[to] = v.dx[s.day]; vdx[s.day] = 0;
        frame.value = { ...f, h: nh, dx: ndx }; speed.value = { ...v, h: vh, dx: vdx };
        const swapped = [...target.value.heights]; swapped[to] = target.value.heights[s.day]; swapped[s.day] = target.value.heights[to];
        target.value = { ...target.value, heights: swapped };
      } else {
        const heightsNow = [...target.value.heights]; heightsNow[s.day] = heights.value[slot];
        target.value = { ...target.value, heights: heightsNow };
      }
      grip.value = { day: -1, x: 0, h: 0 };
      start.value = { day: -1, h: 0, axis: 0, slot: -1 };
      awake.value = true;
      runOnJS(drop)(s.day, to, slot);
    }), [enabled, col, awake, drop, frame, grip, heights, hold, speed, start, target]);
  return { pan, busy };
}

/** Everything under the silk travels with it, as if the page hung from its hem, so words and hills never cross. */
export function OnHem({ state, base, style, children }: { state: SilkState; base: number; style?: object; children: ReactNode }) {
  const { frame } = state;
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: frame.value.base - base }] }), [base]);
  return <Reanimated.View style={[style, moving]} pointerEvents="box-none">{children}</Reanimated.View>;
}

/** On the first screen the whole silk can be pulled and let go. */
export function usePlay(state: SilkState, enabled: boolean, onPlayed: () => void) {
  const { poke, awake, frame, width } = state;
  return useMemo(() => Gesture.Pan().enabled(enabled).minDistance(0)
    .onBegin((e) => { 'worklet'; poke.value = { on: true, x: e.x, y: crestAt(frame.value, e.x, 0, width) - e.y + 26 }; awake.value = true; })
    .onUpdate((e) => {
      'worklet';
      const f = frame.value;
      const flat = f.base - f.rest;
      poke.value = { on: true, x: e.x, y: flat - e.y };
      awake.value = true;
    })
    .onFinalize(() => { 'worklet'; poke.value = { on: false, x: 0, y: 0 }; awake.value = true; runOnJS(onPlayed)(); }),
  [enabled, awake, frame, onPlayed, poke, width]);
}

export function Hands({ gesture, style, children }: { gesture: ReturnType<typeof usePlay>; style: object; children: ReactNode }) {
  return <GestureDetector gesture={gesture} touchAction="none"><View style={style}>{children}</View></GestureDetector>;
}
export const silkRest = geo.rest;
