// The sunrise behind the whole screen: a sky that warms, a small pale sun climbing over ranges of hills, thin cloud, and
// mist that burns off the valleys as the kettle heats. The headline sits over the top of it, so everything there stays pale.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { clearColor, color, motion } from '../tokens';
import { land } from './land';
import { decorative, Piece, useArtId, type Frame } from './Piece';
import { calm, mist, paint, SKY_BOX, sun } from './tokens';

export type SkyStage = 0 | 1 | 2 | 3;
export type SkyProps = { stage: SkyStage; width: number; height: number; still: boolean; plain?: boolean };

const NEVER = { reduceMotion: ReduceMotion.Never } as const;
/** One long, thin bank: its centre, half its length and half its depth. */
type Streak = readonly [number, number, number, number, number];
/** Each stage brings a little more high cloud. Kept thin and clear of the words. The numbers after the frame are x, y, half length, half depth and strength. */
const CLOUDS: { frame: Frame; from: SkyStage; streaks: Streak[] }[] = [
  { frame: [400, 300, 360, 76], from: 0, streaks: [[572, 340, 150, 8, 0.6], [610, 333, 86, 7, 0.55], [520, 345, 92, 4.5, 0.6]] },
  { frame: [40, 296, 300, 70], from: 0, streaks: [[180, 332, 104, 6, 0.55], [150, 326, 62, 5.5, 0.5]] },
  { frame: [110, 240, 300, 70], from: 1, streaks: [[226, 276, 96, 5.5, 0.5], [256, 281, 74, 3.6, 0.5]] },
  { frame: [440, 196, 330, 80], from: 2, streaks: [[604, 238, 124, 7, 0.55], [566, 243, 76, 4, 0.55], [640, 231, 66, 6, 0.5]] },
];
const VALLEY: { frame: Frame; streaks: Streak[] }[] = [
  { frame: [0, 390, 780, 70], streaks: [[250, 426, 200, 11, 0.85], [540, 420, 190, 10, 0.8], [400, 438, 230, 10, 0.7]] },
  { frame: [0, 430, 780, 80], streaks: [[330, 468, 190, 11, 0.8], [500, 476, 170, 10, 0.65], [150, 462, 150, 9, 0.6]] },
];

export function Sky({ stage, width, height, still, plain }: SkyProps) {
  if (plain) return <Calm width={width} height={height} />;
  return <Sunrise stage={stage} width={width} height={height} still={still} />;
}

/** The easier look keeps the morning, only quieter: one pale sun and one hill, both light enough for words to sit on. */
function Calm({ width, height }: { width: number; height: number }) {
  const top = height * calm.land;
  const scale = Math.max(width / SKY_BOX.width, height / SKY_BOX.height);
  const r = Math.min(width, height) * calm.sun;
  // In a band the words are on the left, so the sun goes over to the right and lower.
  const band = height < sun.bandBelow;
  return (
    <View {...decorative} style={[styles.sky, { width, height, backgroundColor: clearColor.sky }]}>
      <Svg width={width} height={height}>
        <Circle cx={width * (band ? sun.bandX : calm.x)} cy={top - r * (band ? calm.aboveBand : calm.above)} r={r} fill={clearColor.sun} />
        <Path d={land.calm} fill={clearColor.hill} transform={`translate(${(width - SKY_BOX.width * scale) / 2} ${top - calm.skyline * scale}) scale(${scale})`} />
      </Svg>
    </View>
  );
}

function Sunrise({ stage, width, height, still }: Omit<SkyProps, 'plain'>) {
  // A whole screen shows the whole drawing. A shallow band across the top of a page looks closer, at the horizon.
  const band = height < sun.bandBelow;
  const scale = Math.max(band ? Math.min((width / 390) * 0.82, (height / SKY_BOX.height) * 2.3) : height / SKY_BOX.height, width / SKY_BOX.width);
  const left = (width - SKY_BOX.width * scale) / 2;
  const top = band ? Math.max(height * sun.bandHorizon, sun.bandLeast) - sun.horizon * scale : (height - SKY_BOX.height * scale) / 2;
  const drift = useSharedValue(0);
  useEffect(() => {
    if (still) { drift.value = 0.5; return undefined; }
    drift.value = withRepeat(withTiming(1, { duration: mist.driftMs, easing: Easing.inOut(Easing.sin), ...NEVER }), -1, true);
    return () => cancelAnimation(drift);
  }, [still, drift]);
  const wind = useAnimatedStyle(() => ({ transform: [{ translateX: (drift.value - 0.5) * mist.drift * scale }] }));
  const x = band ? (width * sun.bandX - left) / scale : sun.x[stage];
  return (
    <View {...decorative} style={[styles.sky, { width, height }]}>
      {color.sky.map((_, index) => <Wash key={index} index={index as SkyStage} shown={index <= stage} width={width} height={height} still={still} />)}
      <View style={[styles.layer, { left, top, width: SKY_BOX.width * scale, height: SKY_BOX.height * scale }]}>
        <Sun x={x} y={band ? sun.bandY : sun.y[stage]} scale={scale} still={still} />
        <Reanimated.View style={[styles.layer, wind]}>
          {(band ? [] : CLOUDS).map((cloud, index) => <Cloud key={index} {...cloud} shown={stage >= cloud.from} order={index} scale={scale} still={still} />)}
        </Reanimated.View>
        <Piece frame={[0, 350, 780, 494]} scale={scale}><Ranges bare={band} /></Piece>
        <Mist {...VALLEY[0]} stage={stage} scale={scale} still={still} />
        <Piece frame={[0, 410, 780, 434]} scale={scale}><Wood /></Piece>
        <Mist {...VALLEY[1]} stage={stage} scale={scale} still={still} />
        <Piece frame={[0, 430, 780, 414]} scale={scale}><Slopes bare={band} /></Piece>
      </View>
    </View>
  );
}

/** One full sky. Later stages lie over earlier ones, so a change never dips through white. */
function Wash({ index, shown, width, height, still }: { index: SkyStage; shown: boolean; width: number; height: number; still: boolean }) {
  const id = useArtId('sky');
  const seen = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    seen.value = withTiming(shown ? 1 : 0, { duration: still ? motion.calmMs : motion.warmMs, ...NEVER });
  }, [shown, still, seen]);
  const style = useAnimatedStyle(() => ({ opacity: seen.value }));
  return (
    <Reanimated.View style={[styles.layer, { width, height }, style]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {color.sky[index].map((tone, stop) => <Stop key={stop} offset={paint.skyStops[stop]} stopColor={tone} />)}
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id})`} />
      </Svg>
    </Reanimated.View>
  );
}

/** A small pale disc in its own light. It climbs slowly and stops, with nothing springy about it. */
function Sun({ x, y, scale, still }: { x: number; y: number; scale: number; still: boolean }) {
  const id = useArtId('sun');
  const across = useSharedValue(x);
  const up = useSharedValue(still ? y : y + sun.enter);
  useEffect(() => {
    if (still) { across.value = x; up.value = y; return; }
    const climb = { duration: sun.riseMs, easing: Easing.out(Easing.cubic), ...NEVER };
    across.value = withTiming(x, climb);
    up.value = withTiming(y, climb);
  }, [x, y, still, across, up]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: across.value * scale }, { translateY: up.value * scale }] }));
  const R = sun.glow;
  return (
    <Reanimated.View style={[styles.layer, { left: -R * scale, top: -R * scale, width: R * 2 * scale, height: R * 2 * scale }, style]}>
      <Svg width={R * 2 * scale} height={R * 2 * scale} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`}>
        <Defs>
          <RadialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={R} fx="0" fy="0">
            <Stop offset="0" stopColor={paint.glowHot} stopOpacity={0.85} />
            <Stop offset="0.12" stopColor={paint.glowHot} stopOpacity={0.62} />
            <Stop offset="0.24" stopColor={paint.glowHot} stopOpacity={0.42} />
            <Stop offset="0.4" stopColor={paint.glow} stopOpacity={0.27} />
            <Stop offset="0.65" stopColor={paint.glow} stopOpacity={0.11} />
            <Stop offset="1" stopColor={paint.glow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}d`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={sun.radius} fx="0" fy="0">
            <Stop offset="0" stopColor={paint.disc} />
            <Stop offset="0.8" stopColor={paint.disc} />
            <Stop offset="1" stopColor={paint.discEdge} />
          </RadialGradient>
        </Defs>
        <Circle r={R} fill={`url(#${id})`} />
        <Circle r={sun.radius} fill={`url(#${id}d)`} />
      </Svg>
    </Reanimated.View>
  );
}

/** Soft-edged banks: a round fade pressed flat, which needs no blur. */
function Streaks({ streaks, tone, under }: { streaks: readonly Streak[]; tone: string; under?: string }) {
  const id = useArtId('bank');
  return (
    <G>
      <Defs>
        {[tone, under ?? tone].map((fill, index) => (
          <RadialGradient key={index} id={`${id}${index}`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100" fx="0" fy="0">
            <Stop offset="0" stopColor={fill} stopOpacity={1} />
            <Stop offset="0.45" stopColor={fill} stopOpacity={0.72} />
            <Stop offset="0.75" stopColor={fill} stopOpacity={0.24} />
            <Stop offset="1" stopColor={fill} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {under ? streaks.map(([x, y, w, h, o]) => <Circle key={x} r={100} fill={`url(#${id}1)`} opacity={o * 0.7} transform={`translate(${x + 8} ${y + h * 1.3}) scale(${(w * 1.1) / 100} ${(h * 2) / 100})`} />) : null}
      {streaks.map(([x, y, w, h, o]) => <Circle key={x} r={100} fill={`url(#${id}0)`} opacity={o} transform={`translate(${x} ${y}) scale(${w / 100} ${h / 100})`} />)}
    </G>
  );
}

/** A bank of cloud thins into sight and spreads a little along the wind. */
function Cloud({ frame, streaks, shown, order, scale, still }: (typeof CLOUDS)[number] & { shown: boolean; order: number; scale: number; still: boolean }) {
  const here = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    here.value = still ? withTiming(shown ? 1 : 0, { duration: motion.calmMs, ...NEVER })
      : withDelay(shown ? order * 160 : 0, withTiming(shown ? 1 : 0, { duration: motion.warmMs * 2, easing: Easing.out(Easing.quad), ...NEVER }));
    return () => cancelAnimation(here);
  }, [shown, still, order, here]);
  const style = useAnimatedStyle(() => ({ opacity: here.value, transform: [{ scaleX: 0.86 + 0.14 * here.value }] }));
  return <Piece frame={frame} scale={scale} style={style}><Streaks streaks={streaks} tone={paint.cloud} under={paint.cloudWarm} /></Piece>;
}

function Mist({ frame, streaks, stage, scale, still }: (typeof VALLEY)[number] & { stage: SkyStage; scale: number; still: boolean }) {
  const thick = useSharedValue<number>(mist.shown[stage]);
  useEffect(() => {
    thick.value = withTiming(mist.shown[stage], { duration: still ? motion.calmMs : sun.riseMs, ...NEVER });
    return () => cancelAnimation(thick);
  }, [stage, still, thick]);
  const style = useAnimatedStyle(() => ({ opacity: thick.value, transform: [{ scaleX: 1.12 - 0.12 * thick.value }] }));
  return <Piece frame={frame} scale={scale} style={style}><Streaks streaks={streaks} tone={paint.mist} /></Piece>;
}

/** One slope, clear at its skyline and lost in the air toward its foot. */
function Slope({ d, tones: [crest, foot], from, to }: { d: string; tones: readonly [string, string]; from: number; to: number }) {
  const id = useArtId('slope');
  return (
    <G>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1={from} x2="0" y2={to}>
          <Stop offset="0" stopColor={crest} />
          <Stop offset="1" stopColor={foot} />
        </LinearGradient>
      </Defs>
      <Path d={d} fill={`url(#${id})`} />
    </G>
  );
}

function Shade({ d, tone, from, to }: { d: string; tone: string; from: number; to: number }) {
  const id = useArtId('shade');
  return (
    <G>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1={from} x2="0" y2={to}>
          <Stop offset="0" stopColor={tone} stopOpacity={0.62} />
          <Stop offset="1" stopColor={tone} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={d} fill={`url(#${id})`} />
    </G>
  );
}

/** `bare` leaves out what is darker than the slopes: there, words sit right over the hills. */
const Ranges = ({ bare }: { bare: boolean }) => (
  <G>
    <Slope d={land.far} tones={paint.far} from={368} to={428} />
    {bare ? null : <Shade d={land.farShade} tone={paint.farShade} from={368} to={416} />}
    <Slope d={land.second} tones={paint.second} from={404} to={452} />
    {bare ? null : <Shade d={land.secondShade} tone={paint.secondShade} from={404} to={438} />}
  </G>
);

const Wood = () => (
  <G>
    <Path d={land.wood} fill={paint.wood} />
    <Slope d={land.mid} tones={paint.mid} from={430} to={482} />
  </G>
);

const Slopes = ({ bare }: { bare: boolean }) => (
  <G>
    {bare ? null : <Path d={land.trees} fill={paint.trees} />}
    <Slope d={land.near} tones={paint.near} from={464} to={520} />
    <Slope d={land.front} tones={paint.front} from={506} to={590} />
    <Slope d={land.fold} tones={paint.fold} from={566} to={650} />
    <Slope d={land.foldNear} tones={paint.foldNear} from={628} to={760} />
  </G>
);

const styles = StyleSheet.create({
  sky: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, top: 0 },
});
