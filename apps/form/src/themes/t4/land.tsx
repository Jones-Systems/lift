// The country the day passes through: a layered landscape, and the trail that turns a workout into a walk.
import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import { lengthOf, smooth, type P } from '../t3t4-core/draw';
import { breeze, pinePath, ridgePath, skyline } from './kit';
import { c, motion } from './tokens';

const MotionPath = Reanimated.createAnimatedComponent(Path);

/** A line that draws itself from its first point to its last. `amount` 0–1 is how much of it shows. */
export function DrawnPath({ points, amount = 1, delay = 0, color, width, dash }: { points: readonly P[]; amount?: number; delay?: number; color: string; width: number; dash?: boolean }) {
  const { reduceMotion } = useDemo();
  const length = useMemo(() => lengthOf(points), [points]);
  const drawn = useSharedValue(reduceMotion ? amount : 0);
  useEffect(() => { drawn.value = reduceMotion ? amount : withDelay(delay, withTiming(amount, { duration: motion.trail, easing: breeze })); }, [amount, delay, drawn, reduceMotion]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value) }), [length]);
  const d = useMemo(() => smooth(points, false), [points]);
  if (dash) return <Path d={d} stroke={color} strokeWidth={width} strokeDasharray="1 9" strokeLinecap="round" fill="none" />;
  return <MotionPath d={d} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length}`} animatedProps={props} />;
}

export type SceneProps = {
  width: number; height: number; seed?: number;
  /** Where the sun stands: 0 is behind the left ridge, 0.5 is high, 1 is behind the right ridge. */
  sun?: number; mood?: 'dawn' | 'day' | 'dusk'; pines?: boolean; children?: ReactNode;
};
const SKY = { dawn: [c.dawn, c.day], day: [c.lakePale, c.glow], dusk: [c.clayPale, c.dawn] } as const;
/** Sky, sun and three ridges that slide into place at different depths when the screen opens. Children stand on the ground. */
export function Scene({ width, height, seed = 3, sun = 0.72, mood = 'dawn', pines = true, children }: SceneProps) {
  const [high, low] = SKY[mood];
  const ground = height * 0.82;
  const trees = useMemo(() => skyline(seed + 8, width, 1, 6).map(([x, y], i) => pinePath(x + (i % 3) * 7, height * 0.86 + (i % 2) * 6, height * (0.1 + y * 0.09))), [seed, width, height]);
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={width} height={height}>
          <Defs><LinearGradient id={`t4sky${seed}${mood}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={high} /><Stop offset="1" stopColor={low} /></LinearGradient></Defs>
          <Rect width={width} height={height} fill={`url(#t4sky${seed}${mood})`} />
          <Circle cx={width * sun} cy={height * (0.16 + Math.abs(sun - 0.5) * 0.5)} r={height * 0.17} fill={c.glow} opacity={0.7} />
          <Circle cx={width * sun} cy={height * (0.16 + Math.abs(sun - 0.5) * 0.5)} r={height * 0.1} fill={c.sun} />
        </Svg>
      </View>
      <Ridge depth={0} width={width} height={height}><Path d={ridgePath(seed, width * 1.2, height * 0.3, height, 4, 0.5)} fill={c.sage} transform={`translate(0 ${height * 0.34})`} /></Ridge>
      <Ridge depth={1} width={width} height={height}><Path d={ridgePath(seed + 3, width * 1.2, height * 0.24, height, 3, 0.8)} fill={c.moss} transform={`translate(0 ${height * 0.52})`} /></Ridge>
      <Ridge depth={2} width={width} height={height}>
        {pines ? trees.map((d, i) => <Path key={i} d={d} fill={i % 2 ? c.forest : c.fern} transform={`translate(${width * 0.05} 0)`} />) : null}
        <Path d={ridgePath(seed + 6, width * 1.2, height * 0.08, height, 2, 1)} fill={c.fern} transform={`translate(0 ${ground - height * 0.04})`} />
      </Ridge>
      {children}
    </View>
  );
}
function Ridge({ depth, width, height, children }: { depth: number; width: number; height: number; children: ReactNode }) {
  const { reduceMotion } = useDemo();
  const near = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { near.value = reduceMotion ? 1 : withTiming(1, { duration: motion.drift + depth * 260, easing: breeze }); }, [near, depth, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: -width * 0.1 + (1 - near.value) * (depth % 2 ? -1 : 1) * (14 + depth * 14) }, { translateY: (1 - near.value) * (10 + depth * 12) }] }), [width, depth]);
  return <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, moved]}><Svg width={width * 1.2} height={height}>{children}</Svg></Reanimated.View>;
}

/* ---------------- landmarks ---------------- */

/** What stands at each stop. A workout's exercises take these in order, so the third is always the same place. */
export const LANDMARKS = ['pine grove', 'creek', 'boulder', 'cabin', 'lookout', 'meadow', 'lake', 'ridge'] as const;
const GROUND = [c.fern, c.lake, c.stone, c.clay, c.ochre, c.moss, c.lake, c.forest] as const;
/** A round view of the landmark, `size` wide. `done` flies a small flag; `quiet` is somewhere you have not reached. */
export function Landmark({ index, size, done, quiet }: { index: number; size: number; done?: boolean; quiet?: boolean }) {
  const kind = index % LANDMARKS.length;
  const back = quiet ? c.mist : kind % 2 ? c.glow : c.lakePale;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, opacity: quiet ? 0.85 : 1 }}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs><LinearGradient id={`lm${kind}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={back} /><Stop offset="1" stopColor={c.glow} /></LinearGradient></Defs>
        <Circle cx={32} cy={32} r={31} fill={quiet ? c.mist : `url(#lm${kind})`} />
        <Path d="M2.5 42 C14 35 24 40 34 38 C46 35.5 54 38 61.5 42 A31 31 0 0 1 2.5 42 Z" fill={quiet ? c.sage : GROUND[kind]} />
        {kind === 0 ? <><Path d={pinePath(24, 48, 32)} fill={quiet ? c.moss : c.forest} /><Path d={pinePath(41, 50, 24)} fill={quiet ? c.moss : c.fern} /></> : null}
        {kind === 1 ? <><Path d="M26 38 C36 44 20 50 34 62 L46 60 C34 52 46 46 34 38 Z" fill={c.lakePale} /><Path d="M12 44 Q32 28 52 44" stroke={quiet ? c.moss : c.bark} strokeWidth={5} fill="none" strokeLinecap="round" /></> : null}
        {kind === 2 ? <Path d="M16 48 C14 34 24 24 35 26 C47 27 51 38 48 48 C38 52 26 52 16 48 Z" fill={quiet ? c.moss : c.soft} /> : null}
        {kind === 3 ? <><Path d="M18 48 L18 33 L46 33 L46 48 Z" fill={quiet ? c.moss : c.bark} /><Path d="M13 34 L32 19 L51 34 Z" fill={quiet ? c.fern : c.pine} /><Rect x={28} y={38} width={8} height={10} fill={c.sun} /></> : null}
        {kind === 4 ? <><Path d="M10 50 L30 20 L42 38 L48 31 L58 50 Z" fill={quiet ? c.moss : c.forest} /><Path d="M30 20 L36 29 L30 31 L25 28 Z" fill={c.day} /></> : null}
        {kind === 5 ? <><Path d="M20 50 L20 32 M32 52 L32 28 M44 50 L44 34" stroke={quiet ? c.moss : c.forest} strokeWidth={3} strokeLinecap="round" /><Circle cx={20} cy={30} r={6} fill={c.sun} /><Circle cx={32} cy={25} r={7} fill={c.clay} /><Circle cx={44} cy={32} r={6} fill={c.sun} /></> : null}
        {kind === 6 ? <><Path d="M10 48 C20 42 44 42 54 48 C44 56 20 56 10 48 Z" fill={c.lakePale} /><Path d={pinePath(46, 42, 22)} fill={quiet ? c.moss : c.forest} /></> : null}
        {kind === 7 ? <Path d="M6 48 L22 26 L30 36 L40 20 L58 48 Z" fill={quiet ? c.moss : c.pine} /> : null}
        {done ? <><Path d="M48 34 L48 8" stroke={c.pine} strokeWidth={2.6} strokeLinecap="round" /><Path d="M48 8 L63 13 L48 19 Z" fill={c.clay} /></> : null}
      </Svg>
    </View>
  );
}
/** One boot print, for a set: solid once walked. */
export function Footprint({ size, color, angle = 0 }: { size: number; color: string; angle?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 2 C16 2 17.5 6 16.8 10 C16.5 12 16 13 16 14.4 L8.4 14.4 C8.4 12.6 7 11 6.9 8 C6.8 4.6 9 2 12 2 Z M8.6 16.4 L15.8 16.4 C16.4 20 14.8 22 12.2 22 C9.6 22 8.2 19.8 8.6 16.4 Z" fill={color} transform={`rotate(${angle} 12 12)`} /></Svg>
  );
}
