// Small answers in the place: a clock that shows the warm-up, raindrops that linger, and leaves on a gust.
import { memo, useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Circle, Ellipse, G, Path } from 'react-native-svg';
import type { Place } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { Drawing, edge, placed, soft, spanOf, useBuild } from './roomsKit';
import { useStage, type Box } from './stage';

/** Minutes of warming up and seconds of rest between sets. */
export type Times = { warmup: number; rest: number };

/* ---------------- the clock ---------------- */

type Dial = { x: number; y: number; r: number; flat: number };
/** On the wall indoors. Outside it is a sundial, seen from the side, so its face is flattened. */
const DIAL: Readonly<Record<Place, Dial>> = {
  home: { x: 371, y: -277, r: 18, flat: 1 }, outside: { x: 134, y: -52, r: 19, flat: 0.44 }, gym: { x: 372, y: -297, r: 18, flat: 1 },
};
const TICKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  const from = i % 3 ? 0.8 : 0.72;
  return `M${(Math.sin(a) * from).toFixed(3)} ${(-Math.cos(a) * from).toFixed(3)} L${(Math.sin(a) * 0.88).toFixed(3)} ${(-Math.cos(a) * 0.88).toFixed(3)}`;
}).join('');
/** A wedge of `deg` degrees from twelve o'clock is this half disc, turned, seen through the right half of the dial. */
const HALF = 'M0 -1 A1 1 0 0 1 0 1 Z';

const plate = (rim: string, dial: string, sundial: boolean) => (p: Palette) => (
  <>
    <Circle cx={0} cy={0} r={1.16} fill={rim} {...(p.look === 'clear' ? { stroke: mix(p.ink, p.wood, 0.25), strokeWidth: 0.1 } : {})} />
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
      {sundial ? <Stand /> : null}
      <Reanimated.View pointerEvents="none" style={[s.piece, placed(face, unit), come]}>
        <DrawingIn box={unitBox} size={face.w}>{(p) => plate(sundial ? p.stoneShade : p.wood, sundial ? mix(p.stone, p.wallLight, 0.45) : p.wallLight, sundial)(p)}</DrawingIn>
        <View style={[s.piece, s.clip, placed({ x: r * k, y: r * k - half, w: half, h: half * 2 }, unit)]}>
          <Reanimated.View style={[s.piece, placed({ x: -half, y: 0, w: half * 2, h: half * 2 }, unit), wedge]}>
            <DrawingIn box={{ x: -1, y: -1, w: 2, h: 2 }} size={half * 2}>{(p) => <Path d={HALF} fill={mix(p.marigold, p.sun, 0.12)} />}</DrawingIn>
          </Reanimated.View>
        </View>
        <View style={StyleSheet.absoluteFill}><DrawingIn box={unitBox} size={face.w}>{(p) => <Path d={TICKS} stroke={mix(p.ink, p.wallLight, p.lamp > 0.6 ? 0 : 0.2)} strokeWidth={0.075} strokeLinecap="round" />}</DrawingIn></View>
        {sundial ? null : <Reanimated.View style={[StyleSheet.absoluteFill, short]}><DrawingIn box={unitBox} size={face.w}>{(p) => <Path d="M0 0.1 V-0.46" stroke={hand(p)} strokeWidth={0.14} strokeLinecap="round" />}</DrawingIn></Reanimated.View>}
        <Reanimated.View style={[StyleSheet.absoluteFill, long]}>
          <DrawingIn box={unitBox} size={face.w}>{(p) => (sundial ? <Path d="M-0.05 0 L0 -0.86 L0.05 0 Z" fill={hand(p)} stroke={hand(p)} strokeWidth={0.05} strokeLinejoin="round" /> : <><Path d="M0 0.16 V-0.7" stroke={hand(p)} strokeWidth={0.1} strokeLinecap="round" /><Circle cx={0} cy={0} r={0.12} fill={p.coral} /></>)}</DrawingIn>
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
              <Ellipse cx={134} cy={4} rx={24} ry={5} fill={p.shadow} opacity={0.16} />
              <Path d="M126 -46 H142 C140 -34 140 -20 144 -4 H124 C128 -20 128 -34 126 -46 Z" fill={p.stone} {...e} />
              <Path d="M136 -46 H142 C140 -34 140 -20 144 -4 H137 C138 -20 138 -34 136 -46 Z" fill={p.stoneShade} opacity={0.55} />
              <Path d="M118 -5 H150 a2 2 0 0 1 2 2 V2 a2 2 0 0 1 -2 2 H118 a2 2 0 0 1 -2 -2 V-3 a2 2 0 0 1 2 -2 Z" fill={mix(p.stone, p.stoneShade, 0.35)} {...e} />
              <Path d="M112 -52 C112 -41 156 -41 156 -52 L154 -45 C150 -40 118 -40 114 -45 Z" fill={mix(p.stoneShade, p.shadow, 0.12)} />
              {soft(p) ? <Path d="M118 3 q-7 -8 -3 -14 q3 4 4 9 q2 -7 6 -9 q2 7 -3 14 Z" fill={p.leaf} /> : null}
            </>
          );
        }}
      </Drawing>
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
      <Drawing box={PIN}>{(p) => <><Path d="M131 -51 L140 -68 V-51 Z" fill={p.trim} strokeLinejoin="round" {...edge(p, 1.2)} /><Path d="M140 -67 V-51" stroke={mix(p.trim, p.marigold, 0.5)} strokeWidth={1.6} strokeLinecap="round" /></>}</Drawing>
    </Reanimated.View>
  );
}

/* ---------------- after the rain ---------------- */

/** x, where the drop gathers, where it ends, when in the slow loop it goes, and whether it falls or runs down glass. */
type Run = readonly [x: number, from: number, to: number, when: number, falls?: true];
const RUNS: Readonly<Record<Place, readonly Run[]>> = {
  home: [[70, -190, -118, 0.1], [79, -164, -76, 0.55], [84, -200, -150, 0.8], [308, -196, -112, 0.32], [316, -160, -92, 0.7], [323, -188, -140, 0.02], [172, -210, -74, 0.44, true], [222, -210, -74, 0.92, true]],
  gym: [[84, -244, -160, 0.08], [122, -210, -104, 0.5], [97, -140, -72, 0.78], [172, -262, -168, 0.3], [216, -226, -118, 0.66], [204, -140, -74, 0.94], [264, -236, -158, 0.18], [303, -204, -96, 0.58], [276, -138, -70, 0.86]],
  outside: [[60, -226, 22, 0.12, true], [22, -214, 40, 0.62, true], [-60, -128, 30, 0.36, true], [330, -228, 26, 0.42, true], [364, -214, 44, 0.86, true], [452, -128, 34, 0.24, true], [118, -240, 60, 0.74, true]],
};
const BEAD: Box = { x: -3.4, y: -7, w: 6.8, h: 12 };
function bead(p: Palette) {
  const water = p.lamp > 0.6 ? mix(p.lake, p.lakeShine, 0.45) : mix(p.lake, p.lakeShine, 0.35);
  return (
    <>
      <Path d="M0 -6 C1 -3 2.8 -1.4 2.8 1 A2.8 2.8 0 0 1 -2.8 1 C-2.8 -1.4 -1 -3 0 -6 Z" fill={water} stroke={mix(p.lake, p.shadow, 0.35)} strokeWidth={p.look === 'clear' ? 1 : 0.5} strokeOpacity={0.7} />
      <Circle cx={-0.9} cy={1} r={0.8} fill={p.lakeShine} />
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
