// Small answers in the place: a clock that shows the warm-up, raindrops that linger, and leaves on a gust.
import { memo, useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import type { Place } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { Drawing, edge, placed, spanOf, useBuild } from './roomsKit';
import { useStage, type Box } from './stage';

/** Minutes of warming up and seconds of rest between sets. */
export type Times = { warmup: number; rest: number };

/* ---------------- the clock ---------------- */

type Dial = { x: number; y: number; r: number; flat: number };
/** A clock on the sill at home and on the wall at the gym. Outside it is a sundial, its face flattened by the view. */
const DIAL: Readonly<Record<Place, Dial>> = {
  home: { x: 292, y: -85, r: 17, flat: 1 }, outside: { x: 134, y: -53, r: 16, flat: 0.4 }, gym: { x: 346, y: -262, r: 16, flat: 1 },
};
const TICKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  const from = i % 3 ? 0.83 : 0.74;
  return `M${(Math.sin(a) * from).toFixed(3)} ${(-Math.cos(a) * from).toFixed(3)} L${(Math.sin(a) * 0.88).toFixed(3)} ${(-Math.cos(a) * 0.88).toFixed(3)}`;
}).join('');
/** A wedge of `deg` degrees from twelve o'clock is this half disc, turned, seen through the right half of the dial. */
const HALF = 'M0 -1 A1 1 0 0 1 0 1 Z';

const plate = (rim: string, dial: string, sundial: boolean) => (p: Palette) => (
  <>
    <Circle cx={0} cy={0} r={1.07} fill={rim} {...(p.look === 'clear' ? { stroke: mix(p.ink, p.wood, 0.25), strokeWidth: 0.07 } : {})} />
    <Circle cx={0} cy={0} r={0.96} fill={dial} />
    {sundial ? <Circle cx={0} cy={0} r={0.96} fill="none" stroke={p.stoneShade} strokeWidth={0.05} /> : null}
  </>
);

export const Clock = memo(function Clock({ which, times }: { which: Place; times: Times | null }) {
  const { unit, calm } = useStage();
  const { build } = useBuild();
  const { x, y, r, flat } = DIAL[which];
  const sundial = which === 'outside';
  const angle = times ? Math.max(6, Math.min(30, times.warmup)) * 6 : 0;
  // `at` is where the long hand stands, in degrees that only ever grow; the wedge is what it has passed since twelve.
  const at = useSharedValue(angle);
  const base = useSharedValue(0);
  const kept = useSharedValue(angle);
  const from = useSharedValue(angle);
  const last = useRef({ key: times ? `${times.warmup}/${times.rest}` : '', turns: 0, angle });
  const key = times ? `${times.warmup}/${times.rest}` : '';
  useEffect(() => {
    if (last.current.key === key) return;
    const turns = last.current.turns + 1;
    const before = last.current.angle;
    last.current = { key, turns, angle };
    cancelAnimation(at);
    if (calm) { base.value = turns * 360; at.value = turns * 360 + angle; return; }
    kept.value = before; from.value = at.value; base.value = turns * 360;
    at.value = withTiming(turns * 360 + angle, { duration: 1300, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [angle, at, base, calm, from, kept, key]);
  const come = useAnimatedStyle(() => {
    const t = spanOf(build.value, 0.72, 0.94);
    return { opacity: t, transform: [{ translateY: -10 * (1 - t) * (1 - t) * unit }, { scaleY: flat }] };
  });
  const wedge = useAnimatedStyle(() => {
    const now = at.value >= base.value ? at.value - base.value : Math.max(0, kept.value - (at.value - from.value) * 0.8);
    return { transform: [{ rotate: `${now - 180}deg` }] };
  });
  const long = useAnimatedStyle(() => ({ transform: [{ rotate: `${at.value}deg` }] }));
  const short = useAnimatedStyle(() => ({ transform: [{ rotate: `${304 + at.value / 12}deg` }] }));
  const k = 1.24;
  const face: Box = { x: x - r * k, y: y - r * k, w: r * k * 2, h: r * k * 2 };
  const unitBox: Box = { x: -k, y: -k, w: k * 2, h: k * 2 };
  const half = r * 0.94;
  return (
    <>
      {sundial ? <Stand /> : which === 'home' ? <Plinth /> : null}
      <Reanimated.View pointerEvents="none" style={[s.piece, placed(face, unit), come]}>
        <DrawingIn box={unitBox} size={face.w}>{(p) => plate(sundial ? p.stoneShade : which === 'home' ? mix(p.woodShade, p.shadow, 0.15) : mix(p.metalShade, p.shadow, 0.55), sundial ? mix(p.stone, p.wallLight, 0.45) : mix(p.wallLight, p.lakeShine, p.lamp * 0.72), sundial)(p)}</DrawingIn>
        <View style={[s.piece, s.clip, placed({ x: r * k, y: r * k - half, w: half, h: half * 2 }, unit)]}>
          <Reanimated.View style={[s.piece, placed({ x: -half, y: 0, w: half * 2, h: half * 2 }, unit), wedge]}>
            <DrawingIn box={{ x: -1, y: -1, w: 2, h: 2 }} size={half * 2}>{(p) => <Path d={HALF} fill={mix(p.marigold, p.wallLight, 0.22)} />}</DrawingIn>
          </Reanimated.View>
        </View>
        <View style={StyleSheet.absoluteFill}><DrawingIn box={unitBox} size={face.w}>{(p) => <Path d={TICKS} stroke={hand(p)} strokeWidth={0.045} strokeLinecap="round" />}</DrawingIn></View>
        {sundial ? null : <Reanimated.View style={[StyleSheet.absoluteFill, short]}><DrawingIn box={unitBox} size={face.w}>{(p) => <Path d="M0 0.1 V-0.46" stroke={hand(p)} strokeWidth={0.095} strokeLinecap="round" />}</DrawingIn></Reanimated.View>}
        <Reanimated.View style={[StyleSheet.absoluteFill, long]}>
          <DrawingIn box={unitBox} size={face.w}>{(p) => (sundial ? <Path d="M-0.05 0 L0 -0.86 L0.05 0 Z" fill={hand(p)} stroke={hand(p)} strokeWidth={0.05} strokeLinejoin="round" /> : <><Path d="M0 0.16 V-0.72" stroke={hand(p)} strokeWidth={0.065} strokeLinecap="round" /><Circle cx={0} cy={0} r={0.075} fill={hand(p)} /></>)}</DrawingIn>
        </Reanimated.View>
      </Reanimated.View>
      {sundial ? <Gnomon /> : null}
    </>
  );
});
/** The dial stays pale at night, so its hands are always the dark of the lines around it. */
const hand = (p: Palette) => (p.lamp > 0.6 ? mix(p.shadow, p.lakeShine, 0.08) : p.ink);

/** A drawing whose own box is stretched to `size` world units. */
function DrawingIn({ box, size, children }: { box: Box; size: number; children: (p: Palette) => ReactNode }) {
  const k = size / box.w;
  return <Drawing box={{ x: box.x * k, y: box.y * k, w: box.w * k, h: box.h * k }}>{(p) => <G transform={`scale(${k})`}>{children(p)}</G>}</Drawing>;
}

const STAND: Box = { x: 104, y: -56, w: 60, h: 66 };
/** The stone foot of the sundial. */
function Stand() {
  const { unit } = useStage();
  const { build } = useBuild();
  const style = useAnimatedStyle(() => { const t = spanOf(build.value, 0.6, 0.86); return { opacity: Math.min(1, t * 2), transform: [{ translateY: 14 * (1 - t) ** 3 * unit }] }; });
  return (
    <Reanimated.View pointerEvents="none" style={[s.piece, placed(STAND, unit), style]}>
      <Drawing box={STAND}>
        {(p) => {
          const e = edge(p, 1.5);
          return (
            <>
              <Ellipse cx={134} cy={4} rx={20} ry={4} fill={p.shadow} opacity={0.14} />
              <Path d="M129 -46 H139 C137.6 -34 137.6 -20 140 -5 H128 C130.4 -20 130.4 -34 129 -46 Z" fill={p.stone} {...e} />
              <Path d="M135.4 -46 H139 C137.6 -34 137.6 -20 140 -5 H136 C136.4 -20 136 -34 135.4 -46 Z" fill={p.stoneShade} opacity={0.5} />
              <Path d="M122 -5 H146 V-1 H122 Z M119 -1 H149 V3.4 H119 Z" fill={mix(p.stone, p.stoneShade, 0.3)} {...e} />
              <Path d="M116.8 -53 C117 -44.4 151 -44.4 151.2 -53 L148.6 -47.4 C144 -43.8 124 -43.8 119.4 -47.4 Z" fill={mix(p.stoneShade, p.shadow, 0.1)} />
            </>
          );
        }}
      </Drawing>
    </Reanimated.View>
  );
}
const PLINTH: Box = { x: 272, y: -72, w: 40, h: 13 };
/** The mantel clock stands in a low wooden cradle. */
function Plinth() {
  const { unit } = useStage();
  const { build } = useBuild();
  const style = useAnimatedStyle(() => { const t = spanOf(build.value, 0.72, 0.94); return { opacity: t, transform: [{ translateY: -10 * (1 - t) * (1 - t) * unit }] }; });
  return (
    <Reanimated.View pointerEvents="none" style={[s.piece, placed(PLINTH, unit), style]}>
      <Drawing box={PLINTH}>{(p) => <Path d="M279 -69 C284 -64.8 300 -64.8 305 -69 L308.6 -61 H275.4 Z" fill={mix(p.woodShade, p.shadow, 0.08)} strokeLinejoin="round" {...edge(p, 1.1)} />}</Drawing>
    </Reanimated.View>
  );
}
const PIN: Box = { x: 124, y: -72, w: 20, h: 24 };
function Gnomon() {
  const { unit } = useStage();
  const { build } = useBuild();
  const style = useAnimatedStyle(() => ({ opacity: spanOf(build.value, 0.84, 0.98) }));
  return (
    <Reanimated.View pointerEvents="none" style={[s.piece, placed(PIN, unit), style]}>
      <Drawing box={PIN}>{(p) => <><Path d="M132 -52.4 L139.6 -65 V-52.4 Z" fill={mix(p.trim, p.clay, 0.3)} strokeLinejoin="round" {...edge(p, 1)} /></>}</Drawing>
    </Reanimated.View>
  );
}

/* ---------------- after the rain ---------------- */

/** x, where the drop gathers, where it ends, when in the slow loop it goes, and whether it falls or runs down glass. */
type Run = readonly [x: number, from: number, to: number, when: number, falls?: true];
const RUNS: Readonly<Record<Place, readonly Run[]>> = {
  home: [[98, -284, -257, 0.1], [122, -276, -256, 0.55], [172, -292, -256, 0.8], [214, -286, -258, 0.32], [272, -288, -257, 0.7], [84, -245, -74, 0.44, true], [178, -245, -74, 0.92, true], [268, -245, -74, 0.2, true]],
  gym: [[84, -244, -160, 0.08], [122, -210, -104, 0.5], [97, -140, -72, 0.78], [172, -262, -168, 0.3], [216, -226, -118, 0.66], [204, -140, -74, 0.94], [264, -236, -158, 0.18], [303, -204, -96, 0.58], [276, -138, -70, 0.86]],
  outside: [[60, -226, 22, 0.12, true], [22, -214, 40, 0.62, true], [-60, -128, 30, 0.36, true], [330, -228, 26, 0.42, true], [364, -214, 44, 0.86, true], [452, -128, 34, 0.24, true], [118, -240, 60, 0.74, true]],
};
const BEAD: Box = { x: -2.6, y: -6, w: 5.2, h: 9 };
/** Clear water: a soft tint of the lake with one point of light in it. */
function bead(p: Palette) {
  const clear = p.look === 'clear';
  return (
    <>
      <Path d="M0 -5 C0.5 -2.4 1.7 -1 1.7 0.7 A1.7 1.7 0 0 1 -1.7 0.7 C-1.7 -1 -0.5 -2.4 0 -5 Z" fill={mix(p.lake, p.wallLight, clear ? 0.05 : 0.3)} opacity={clear ? 1 : 0.62} />
      <Circle cx={-0.5} cy={0.3} r={0.55} fill={p.wallLight} opacity={0.85} />
    </>
  );
}
function Drop({ run }: { run: Run }) {
  const { unit, calm } = useStage();
  const { build, air } = useBuild();
  const [x, from, to, when, falls] = run;
  const style = useAnimatedStyle(() => {
    const u = (air.value - when + 1) % 1;
    const there = spanOf(build.value, 0.9, 1);
    if (calm) return { opacity: there, transform: [{ translateY: 0 }, { scaleY: 1 }] };
    // Falling drops go in under a second; drops on glass hesitate, run, hesitate and run again.
    const go = falls ? spanOf(u, 0, 0.055) : spanOf(u, 0, 0.2);
    const down = falls ? go * go : go < 0.4 ? 0.3 * (go / 0.4) ** 2 : go < 0.6 ? 0.3 : 0.3 + 0.7 * ((go - 0.6) / 0.4) ** 1.6;
    const swell = falls ? spanOf(u, 0.86, 1) : spanOf(u, 0.4, 0.55);
    return {
      opacity: there * (u < 0.3 ? 1 - spanOf(go, 0.9, 1) : swell),
      transform: [{ translateY: (u < 0.3 ? down * (to - from) : 0) * unit }, { scaleY: falls && u < 0.3 ? 1 + 0.5 * go : 1 }],
    };
  });
  return <Reanimated.View pointerEvents="none" style={[s.piece, placed({ ...BEAD, x: x + BEAD.x, y: from + BEAD.y }, unit), style]}><Drawing box={BEAD}>{bead}</Drawing></Reanimated.View>;
}
export function Drops({ which }: { which: Place }) {
  return <>{RUNS[which].map((run) => <Drop key={`${run[0]}${run[1]}`} run={run} />)}</>;
}

/* ---------------- leaves on a gust ---------------- */

const LEAF: Box = { x: -8, y: -6, w: 16, h: 12 };
const BLOWN = [{ x: 30, y: -222, fall: 96, late: 0 }, { x: -10, y: -176, fall: 60, late: 0.1 }, { x: 58, y: -206, fall: 140, late: 0.16 }, { x: 14, y: -150, fall: 70, late: 0.24 }] as const;
function Blown({ leaf, index }: { leaf: (typeof BLOWN)[number]; index: number }) {
  const { unit } = useStage();
  const { puff } = useBuild();
  const style = useAnimatedStyle(() => {
    const t = spanOf(puff.value, leaf.late, leaf.late + 0.74);
    if (t <= 0 || t >= 1) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }, { scaleY: 1 }] };
    const go = 1 - (1 - t) ** 1.7;
    return {
      opacity: Math.min(1, t * 8) * Math.min(1, (1 - t) * 4),
      transform: [{ translateX: 330 * go * unit }, { translateY: (leaf.fall * t * t - 16 * Math.sin(t * Math.PI * 2)) * unit }, { rotate: `${t * 300 + index * 70}deg` }, { scaleY: 0.55 + 0.45 * Math.cos(t * 9 + index) }],
    };
  });
  return (
    <Reanimated.View pointerEvents="none" style={[s.piece, placed({ ...LEAF, x: leaf.x + LEAF.x, y: leaf.y + LEAF.y }, unit), style]}>
      <Drawing box={LEAF}>{(p) => <><Path d="M-7 1 C-4 -5 3 -5 7 0 C3 5 -4 5 -7 1 Z" fill={index % 2 ? p.leaf : p.leafDeep} {...edge(p, 0.8)} /><Path d="M-7 1 C-2 0 3 0 6 0" stroke={mix(p.leaf, p.sun, 0.5)} strokeWidth={0.8} fill="none" /></>}</Drawing>
    </Reanimated.View>
  );
}
/** A few leaves let go when a gust comes through, and are carried across. */
export function Leaves() {
  return <>{BLOWN.map((leaf, i) => <Blown key={leaf.x} leaf={leaf} index={i} />)}</>;
}

const s = StyleSheet.create({ piece: { position: 'absolute' }, clip: { overflow: 'hidden' } });
