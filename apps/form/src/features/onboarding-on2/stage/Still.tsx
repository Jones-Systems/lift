// The room and the host as a still picture: shown while the 3D figure loads, and in its place where 3D is not available.
// Every measure here is the live stage's own (Stage.web.tsx decides how large the host is, FS_ROOM in renderer.ts paints the
// room), so the living figure steps into the very same place. Where the picture stays, it lands softly on each new pose.
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../shared/motionProvider';
import { MOVES, type MoveId } from '../moves';
import { motion } from '../tokens';
import { LIGHTS, type LightId } from './looks';
import { BACK, BACK_MARKS, FRAME, FRONT_MARKS, SHADOW_FRAME, STILLS } from './stills';
import type { SpotId } from './types';

type Rgb = readonly number[];
/** Pictures are laid out at this many pixels a metre and scaled from there. */
const METRE = 240, TILT = Math.sin(7 * Math.PI / 180), RING = 0.56;
/** How round a circle on the floor looks. The host is small in a tall page, so the lens is farther away and sees it flatter. */
const roundness = (page: number): number => TILT + 0.241 / page;
const native = Platform.OS !== 'web';
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const css = (c: Rgb): string => `rgb(${c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255)).join(',')})`;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((x, i) => x + (b[i] - x) * t);
const soft = (t: number): number => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const n = (x: number): string => x.toFixed(1);

/** One bough of the window shadow: a curved stem with a pair of leaves at every joint, as in the live room. */
function bough(at: readonly [number, number], angle: number, size: number, bend: number, time: number, grow: number, put: (x: number, y: number) => string): string {
  let d = '', [x, y] = at;
  const leaf = (px: number, py: number, a: number, l: number) => {
    const edge = (side: 1 | -1) => (i: number): string => { const u = (i / 7 * 2 - 1) * side, half = (0.3 * Math.sqrt(1 - u * u) * (1 - 0.32 * u) + grow) * side, along = (u + 1) / 2; return put(px + l * (Math.cos(a) * along - Math.sin(a) * half), py + l * (Math.sin(a) * along + Math.cos(a) * half)); };
    const all = [0, 1, 2, 3, 4, 5, 6, 7]; d += `M${[...all.map(edge(1)), ...all.map(edge(-1))].join('L')}Z`;
  };
  for (let i = 0; i < 9; i += 1) {
    const k = i / 8, dir = angle + bend * k + 0.05 * Math.sin(time * 0.6 + k * 1.7) * k, side = i % 2 ? -1 : 1, l = size * 0.3 * (1 - 0.35 * k) * (i ? 1 : 0.7), nx = x + size / 8 * Math.cos(dir), ny = y + size / 8 * Math.sin(dir), w = 0.006;
    d += `M${put(x - w * Math.sin(dir), y + w * Math.cos(dir))}L${put(nx - w * Math.sin(dir), ny + w * Math.cos(dir))}L${put(nx + w * Math.sin(dir), ny - w * Math.cos(dir))}L${put(x + w * Math.sin(dir), y - w * Math.cos(dir))}Z`;
    leaf(nx, ny, dir + side * (0.85 - 0.25 * k) + 0.09 * Math.sin(time * 0.8 + i * 1.9), l); if (i > 1) leaf(nx, ny, dir - side * (1 - 0.3 * k) + 0.08 * Math.sin(time * 0.7 + i), l * 0.72);
    x = nx; y = ny;
  }
  return d;
}

const RayPath = Animated.createAnimatedComponent(Path), RayRing = Animated.createAnimatedComponent(Circle);
/** Something finished: the sun's rays open out from its rim, long and short in turn, behind one soft ring of light. */
function Rays({ x, y, sun, unit, tint, live }: { x: number; y: number; sun: number; unit: number; tint: string; live: boolean }) {
  const open = useRef(new Animated.Value(live ? 0 : 1)).current;
  useEffect(() => { if (!live) return undefined; const run = Animated.timing(open, { toValue: 1, duration: 1500, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [live, open]);
  const spokes = (odd: number, length: number) => Array.from({ length: 16 }, (_, i) => (2 * i + odd + 0.5) / 16 * Math.PI).map((a) => [1.07, 1.07 + length].map((r) => `${n(x + Math.cos(a) * sun * r)} ${n(y - Math.sin(a) * sun * r)}`).join('L')).map((d) => `M${d}`).join('');
  return (
    <G fill="none">
      {([[1, 0.34], [0, 0.2]] as const).map(([odd, length]) => <RayPath key={odd} d={spokes(odd, length)} stroke={tint} strokeWidth={4.6 * unit} strokeDasharray={[length * sun, length * sun]} strokeDashoffset={live ? open.interpolate({ inputRange: [0, 1], outputRange: [length * sun, 0] }) : 0} />)}
      {live ? <RayRing cx={x} cy={y} r={open.interpolate({ inputRange: [0, 1], outputRange: [sun, sun * 2.5] })} stroke="#fffbed" strokeWidth={26 * unit} strokeOpacity={open.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] })} /> : null}
    </G>
  );
}

type RoomProps = { width: number; height: number; /** Where the feet stand and the middle of the host. */ floor: number; mid: number; metre: number; light: LightId; glow: boolean; live: boolean };
/** The warm wall that curves into the floor, a low sun, and window light with a bough across it. */
const Room = memo(function Room({ width: W, height: H, floor, mid, metre, light, glow, live }: RoomProps) {
  const id = useId().replace(/\W/g, ''), l = LIGHTS[light], unit = W / 390, line = floor - metre * 1.5 * TILT, bend = 26 * unit;
  const paint = useMemo(() => {
    const wall = l.wall.map(rgb), ground = l.floor.map(rgb), at = [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1];
    const put = (x: number, y: number) => `${n(W / 2 + (x - 0.42 * y) * W)} ${n(line - y * W)}`;
    // The panes in the window's own measure: two across, three down, each step a little smaller for a soft edge.
    const panes = [0.33, 0.5, 1].map((opacity, i) => {
      const o = 1.005 - 0.015 * i, b = 0.032 + 0.008 * i, xs = [[-o, -b], [b, o]], ys = [[-o, -0.33 - b], [b - 0.33, 0.33 - b], [0.33 + b, o]], p = (x: number, y: number) => put(x * 0.4 - 0.02, y * 0.44 + 0.62);
      return { opacity, d: xs.flatMap(([a, c]) => ys.map(([e, f]) => `M${p(a, e)}L${p(c, e)}L${p(c, f)}L${p(a, f)}Z`)).join('') };
    });
    const leaves = [0.04, -0.03].map((grow) => bough([-0.66, 1.12], -0.55, 0.66, 0.35, 3, grow, put) + bough([0.62, 1.02], -2.75, 0.5, -0.5, 5, grow, put));
    const beam = (x: number, y: number) => `${n(W * 0.62 + (x - 1.25 * y) * W)} ${n(line + y * W)}`, lay = [[0.42, 0.02], [0.36, 0.035], [0.3, 0.05]].map(([o, i]) => [[-o, -i], [i, o]].map(([a, c]) => `M${beam(a, 0)}L${beam(c, 0)}L${beam(c, 0.62)}L${beam(a, 0.62)}Z`).join(''));
    const shades = at.map((t) => ({ t, wall: mix(wall[0], wall[1], 1 - soft(1 - t)) }));
    return {
      panes, leaves, lay, shades: shades.map((s) => ({ t: s.t, wall: css(s.wall), lit: css(mix(s.wall, [1, 0.975, 0.905], 0.74 * l.window)) })),
      beam: css(ground[0].map((c, i) => c + 2 * l.window * [0.1, 0.085, 0.05][i])),
      ground: [0, 0.25, 0.5, 0.75, 1].map((t) => ({ y: line - bend + t * 46 * unit, on: soft(t) })).concat([0.2, 0.4, 0.6, 0.8, 1].map((t) => ({ y: line + 20 * unit + (H - line - 20 * unit) * t, on: 1 }))).map((s) => ({ ...s, tint: css(mix(ground[0], ground[1], soft((s.y - line) / Math.max(1, H - line) / 0.8))) })),
    };
  }, [W, H, line, bend, unit, l]);
  const sun = Math.min(W * 0.4, metre * 0.72), reach = sun + 285 * unit, from = line - bend, tall = Math.max(1, H - from);
  return (
    <Svg width={W} height={H} style={s.fill}>
      <Defs>
        {(['wall', 'lit'] as const).map((k) => <LinearGradient key={k} id={`${id}${k}`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={line}>{paint.shades.map((x) => <Stop key={x.t} offset={x.t} stopColor={x[k]} />)}</LinearGradient>)}
        <LinearGradient id={`${id}floor`} gradientUnits="userSpaceOnUse" x1={0} y1={from} x2={0} y2={H}>{paint.ground.map((x) => <Stop key={x.y} offset={(x.y - from) / tall} stopColor={x.tint} stopOpacity={x.on} />)}</LinearGradient>
        <LinearGradient id={`${id}lay`} gradientUnits="userSpaceOnUse" x1={0} y1={line} x2={0} y2={line + 0.62 * W}>{[[0, 0], [0.09, 1], [0.35, 1], [0.7, 0.4], [1, 0]].map(([at, on]) => <Stop key={at} offset={at} stopColor={paint.beam} stopOpacity={on * 0.21} />)}</LinearGradient>
        <RadialGradient id={`${id}sun`} gradientUnits="userSpaceOnUse" cx={mid} cy={floor - metre * 1.12} r={reach}>{[[0, 0.92], [sun - 1.5 * unit, 0.92], [sun + 2 * unit, 0.54], [sun + 30 * unit, 0.4], [sun + 66 * unit, 0.27], [sun + 95 * unit, 0.2], [sun + 160 * unit, 0.1], [reach, 0]].map(([r, on]) => <Stop key={r} offset={r / reach} stopColor={l.sun} stopOpacity={on} />)}</RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={W} height={Math.max(1, line + bend)} fill={`url(#${id}wall)`} />
      {l.window ? <>
        {paint.panes.map((p) => <Path key={p.opacity} d={p.d} fill={`url(#${id}lit)`} fillOpacity={p.opacity} />)}
        {paint.leaves.map((d, i) => <Path key={i} d={d} fill={`url(#${id}wall)`} fillOpacity={i ? 0.7 : 0.5} />)}
      </> : null}
      <Circle cx={mid} cy={floor - metre * 1.12} r={reach} fill={`url(#${id}sun)`} />
      {glow ? <Rays x={mid} y={floor - metre * 1.12} sun={sun} unit={unit} tint={css(mix(rgb(l.sun).map((c, i) => c * [1, 0.93, 0.72][i]), [0.93, 0.6, 0.24], 0.35))} live={live} /> : null}
      {l.window ? <><Path d={paint.panes[1].d} fill={`url(#${id}lit)`} fillOpacity={0.3} /><Path d={paint.leaves[0]} fill="#000000" fillOpacity={0.035 * l.window} /></> : null}
      <Rect x={0} y={from} width={W} height={tall} fill={`url(#${id}floor)`} />
      {l.window ? paint.lay.map((d) => <Path key={d} d={d} fill={`url(#${id}lay)`} />) : null}
    </Svg>
  );
});

/** Follows a number with a small bounce, or simply is that number. */
function useGlide(to: number, live: boolean): Animated.Value {
  const v = useRef(new Animated.Value(to)).current;
  useLayoutEffect(() => {
    if (!live) { v.setValue(to); return undefined; }
    const run = Animated.spring(v, { toValue: to, ...motion.step, useNativeDriver: native }); run.start(); return () => run.stop();
  }, [to, live, v]);
  return v;
}

/** The 24 marks round the ring on the floor: the four quarters, then the rest. */
const ticks = (flat: number) => [true, false].map((quarter) => Array.from({ length: 24 }, (_, i) => i).filter((i) => (i % 6 === 0) === quarter).map((i) => { const a = i / 12 * Math.PI, [x, y] = [Math.sin(a) * METRE, Math.cos(a) * METRE * flat]; return `M${n(x * (RING + 0.016))} ${n(y * (RING + 0.016))}L${n(x * (RING + 0.059))} ${n(y * (RING + 0.059))}`; }).join(''));
const at = (left: number, right: number, up: number, down: number) => ({ position: 'absolute' as const, left: (left + FRAME.exercise) * METRE, top: (FRAME.up - up) * METRE, width: (right - left) * METRE, height: (up + down) * METRE });
const AROUND = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];

export type StillProps = {
  act: MoveId; /** Change it to make the host land again on the same pose. */ cue?: number;
  top: number; bottom: number; side?: number; light: LightId;
  /** One firm dark line round the host. */ easy?: boolean;
  /** The sun opens out behind the host, once, for something finished. */ glow?: boolean;
  /** Sore spots, which show on the body while it stands easy. */ spots?: readonly SpotId[];
  /** Degrees, only to tell front from back: past a quarter turn the standing host shows its back. */ yaw?: number;
};
export function Still({ act, cue, top, bottom, side = 0, light, easy, spots, yaw = 0, glow = false }: StillProps) {
  const window = useWindowDimensions(), [box, setBox] = useState<{ width: number; height: number } | null>(null), { width: W, height: H } = box ?? window;
  const id = useId().replace(/\W/g, ''), live = !useReduceMotion() && native, l = LIGHTS[light], behind = act === 'rest' && Math.abs(yaw) > 90, still = behind ? BACK : STILLS[act];
  const metre = Math.min(Math.max(120, H - top - bottom) / Math.max(1.8, still.tall), W * 0.47 / Math.max(0.5, still.wide)), floor = H - bottom, mid = W * (0.5 + side);
  const flat = roundness(H / metre), marksRound = useMemo(() => ticks(flat), [flat]), lie = flat / roundness(4.4);
  const y = useGlide(floor - FRAME.up * METRE, live), k = useGlide(metre / METRE, live), land = useRef(new Animated.Value(1)).current, was = useRef(`${act}${cue}`);
  useLayoutEffect(() => {
    const now = `${act}${cue}`; if (was.current === now) return undefined; was.current = now; if (!live) return undefined;
    land.setValue(0); const run = Animated.spring(land, { toValue: 1, ...motion.pop, useNativeDriver: native }); run.start(); return () => { run.stop(); land.setValue(1); };
  }, [act, cue, live, land]);
  const half = FRAME[MOVES[act].kind], place = at(-half, half, FRAME.up, FRAME.down), line = 0.0065 * METRE;
  // Only the poses that stand easy keep their joints where the marks are; there the right arm may be busy.
  const marks = (['rest', 'heart', 'think'].includes(act) ? spots ?? [] : []).flatMap((spot) => ((behind ? BACK_MARKS : FRONT_MARKS)[spot] ?? []).filter(([x]) => act === 'rest' || spot !== 'elbow-wrist' || x > 0));
  return (
    <View style={s.fill} pointerEvents="none" onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width > 1 && height > 1) setBox((b) => (b?.width === width && b.height === height ? b : { width, height })); }}>
      <Room width={W} height={H} floor={floor} mid={mid} metre={metre} light={light} glow={glow} live={live} />
      <Animated.View style={[s.host, { left: mid - FRAME.exercise * METRE, transform: [{ translateY: y }, { scale: k }] }]}>
        <Svg style={at(-0.7, 0.7, 0.15, 0.15)} viewBox={`${-0.7 * METRE} ${-0.15 * METRE} ${1.4 * METRE} ${0.3 * METRE}`}>
          <G fill="none" stroke="#fffaf0"><Ellipse cx={0} cy={0} rx={RING * METRE} ry={RING * METRE * flat} strokeWidth={1.7} strokeOpacity={0.8} /><Path d={marksRound[0]} strokeWidth={2.4} /><Path d={marksRound[1]} strokeWidth={2.4} strokeOpacity={0.5} /></G>
        </Svg>
        <Image source={still.shadow} tintColor={l.shade} fadeDuration={0} resizeMode="stretch" style={[at(SHADOW_FRAME.left, SHADOW_FRAME.right, SHADOW_FRAME.up * lie, SHADOW_FRAME.down * lie), { opacity: l.dim }]} accessibilityIgnoresInvertColors />
        <Animated.View style={[s.host, s.body, { transform: [{ translateY: land.interpolate({ inputRange: [0, 1], outputRange: [-motion.hop, 0] }) }, { scaleY: land.interpolate({ inputRange: [0, 1], outputRange: [1 + motion.squash, 1] }) }] }]}>
          {easy ? AROUND.map(([dx, dy]) => <Image key={`${dx}${dy}`} source={still.picture} tintColor={l.shade} fadeDuration={0} resizeMode="stretch" style={[place, { left: place.left + dx * line, top: place.top + dy * line }]} accessibilityIgnoresInvertColors />) : null}
          <Image source={still.picture} fadeDuration={0} resizeMode="stretch" style={place} accessibilityIgnoresInvertColors testID="on2-still" />
          {marks.length ? (
            <Svg style={at(-FRAME.gesture, FRAME.gesture, FRAME.up, FRAME.down)} viewBox={`${-FRAME.gesture} ${-FRAME.up} ${FRAME.gesture * 2} ${FRAME.up + FRAME.down}`} testID="on2-still-marks">
              <Defs><RadialGradient id={`${id}care`}>{[[0, 0.74], [0.4, 0.7], [0.65, 0.4], [0.88, 0.08], [1, 0]].map(([r, on]) => <Stop key={r} offset={r} stopColor={l.care} stopOpacity={on} />)}</RadialGradient></Defs>
              {marks.map(([x, up, r]) => <Circle key={`${x}${up}`} cx={x} cy={-up} r={r * 0.72} fill={`url(#${id}care)`} />)}
            </Svg>
          ) : null}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  // Both turn and grow about the point on the floor between the feet.
  host: { position: 'absolute', top: 0, width: 2 * FRAME.exercise * METRE, height: (FRAME.up + FRAME.down) * METRE, transformOrigin: `50% ${FRAME.up / (FRAME.up + FRAME.down) * 100}%` }, body: { left: 0 },
});
