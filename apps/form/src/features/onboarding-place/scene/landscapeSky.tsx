// Everything above the hills: the day's light, the sun on its way across, the moon and stars, clouds and rain.
import { memo, useEffect, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { easeOut, Group, Holder, Pools, span, Sprite, Wash, useIdle, usePresence } from './landscapeParts';
import { dot, glint, hand, stratus, type Band } from './landscapeShapes';
import { amount, BY_MOMENT, sky as S, SUN, time as T } from './landscapeTokens';
import { Timed, useStage, type Box } from './stage';

const useId36 = () => useId().replace(/[^a-zA-Z0-9]/g, '');

/* ---------------- the light itself ---------------- */

function Dome({ p }: { p: Palette }) {
  const id = `dome${useId36()}${p.skyTop.slice(1)}`;
  // Offsets are measured up from the horizon, so the warm band always hugs the hills.
  const up = (units: number) => 1 - units / S.sheet;
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 100 ${S.sheet}`} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={up(430)} stopColor={p.skyTop} />
          <Stop offset={up(250)} stopColor={mix(p.skyTop, p.skyMid, 0.62)} />
          <Stop offset={up(158)} stopColor={p.skyMid} />
          <Stop offset={up(72)} stopColor={p.skyLow} />
          <Stop offset={up(22)} stopColor={p.haze} />
        </LinearGradient>
      </Defs>
      <Rect width={100} height={S.sheet} fill={`url(#${id})`} />
    </Svg>
  );
}

export const Sky = memo(function Sky() {
  const { cam, unit } = useStage();
  const high = S.sheet * unit;
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: cam.horizon.value - high }] }));
  return (
    <>
      <Timed>{(p) => <View style={[StyleSheet.absoluteFill, { backgroundColor: p.meadow }]} />}</Timed>
      <Reanimated.View pointerEvents="none" style={[s.dome, { height: high }, style]}>
        <Timed>{(p) => <Dome p={p} />}</Timed>
      </Reanimated.View>
    </>
  );
});
const s = StyleSheet.create({ dome: { position: 'absolute', left: 0, right: 0, top: 0 } });

/* ---------------- stars ---------------- */

const starHand = hand(41);
const STARS = Array.from({ length: 74 }, () => ({ x: -120 + starHand() * 630, y: -430 + starHand() ** 0.8 * 300, r: 0.3 + starHand() ** 3 * 0.6 }));
const starPath = (from: number, step: number) => STARS.filter((_, i) => i % step === from).map((q) => dot(q.x, q.y, q.r)).join('');
const STEADY = starPath(0, 3) + starPath(1, 3);
const TWINKLE = starPath(2, 3);
const starBox = { x: -120, y: -440, w: 630, h: 360 };
const steadyStars = (p: Palette) => (p.stars > 0.01 ? <Path d={STEADY} fill={p.sun} opacity={p.stars * 0.75} /> : null);
const twinkleStars = (p: Palette) => (p.stars > 0.01 ? <Path d={TWINKLE} fill={p.sun} opacity={p.stars * amount.star} /> : null);
export const Stars = memo(function Stars({ on }: { on: boolean }) {
  const idle = useIdle(T.twinkle, { on, rest: 1 });
  const style = useAnimatedStyle(() => ({ opacity: 0.3 + idle.value * 0.7 }));
  return <Group depth={0.06}><Sprite box={starBox}>{steadyStars}</Sprite><Sprite box={starBox} style={style}>{twinkleStars}</Sprite></Group>;
});

/* ---------------- sun and moon ---------------- */

const SX = SUN.map((q) => q[0]);
const SY = SUN.map((q) => q[1]);
/** A smooth curve through the day's stations, so the sun swings along an arc rather than cutting corners. */
export function along(list: readonly number[], at: number): number {
  'worklet';
  const last = list.length - 1;
  const v = Math.max(0, Math.min(last, at));
  const i = Math.min(last - 1, Math.floor(v));
  const t = v - i;
  const a = list[Math.max(0, i - 1)];
  const b = list[i];
  const c = list[i + 1];
  const e = list[Math.min(last, i + 2)];
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t * t * t);
}
export function level(list: readonly number[], at: number): number {
  'worklet';
  const i = Math.max(0, Math.min(list.length - 2, Math.floor(at)));
  return list[i] + (list[i + 1] - list[i]) * Math.max(0, Math.min(1, at - i));
}

function Bloom({ p, r, strong }: { p: Palette; r: number; strong: number }) {
  const id = `bloom${useId36()}${p.glow.slice(1)}`;
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={mix(p.glow, p.sun, 0.55)} stopOpacity={strong} />
          <Stop offset="0.22" stopColor={mix(p.glow, p.sun, 0.25)} stopOpacity={strong * 0.62} />
          <Stop offset="0.55" stopColor={p.glow} stopOpacity={strong * 0.2} />
          <Stop offset="1" stopColor={p.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={0} cy={0} r={r} fill={`url(#${id})`} />
    </>
  );
}
function Low({ p }: { p: Palette }) {
  const id = `low${useId36()}${p.glow.slice(1)}`;
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={p.glow} stopOpacity={0.85} />
          <Stop offset="0.45" stopColor={p.glow} stopOpacity={0.36} />
          <Stop offset="1" stopColor={p.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={-300} y={-120} width={600} height={240} fill={`url(#${id})`} />
    </>
  );
}
const sunBox = { x: -S.glow, y: -S.glow, w: S.glow * 2, h: S.glow * 2 };
const CORE = S.sun * 1.9;
const discBox = { x: -CORE, y: -CORE, w: CORE * 2, h: CORE * 2 };
const lowBox = { x: -300, y: -140, w: 600, h: 240 };
const bloom = (p: Palette) => <Bloom p={p} r={S.glow} strong={p.look === 'clear' ? 0.5 : 0.8} />;
/** The sun is only the brightest part of the light: it has no edge. */
function Core({ p }: { p: Palette }) {
  const id = `core${useId36()}${p.sun.slice(1)}`;
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={p.sun} stopOpacity={1} />
          <Stop offset="0.36" stopColor={p.sun} stopOpacity={0.96} />
          <Stop offset="0.54" stopColor={mix(p.sun, p.glow, 0.3)} stopOpacity={0.62} />
          <Stop offset="0.76" stopColor={mix(p.sun, p.glow, 0.6)} stopOpacity={0.2} />
          <Stop offset="1" stopColor={p.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={0} cy={0} r={CORE} fill={`url(#${id})`} />
    </>
  );
}
const sunDisc = (p: Palette) => <Core p={p} />;
const lowLight = (p: Palette) => <G transform="translate(0 -20)"><Low p={p} /></G>;

export const Sun = memo(function Sun({ day }: { day: SharedValue<number> }) {
  const { unit } = useStage();
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: along(SX, day.value) * unit }, { translateY: along(SY, day.value) * unit }] }));
  const low = useAnimatedStyle(() => ({
    opacity: level(BY_MOMENT.low, day.value),
    transform: [{ translateX: along(SX, day.value) * unit }],
  }));
  return (
    <Group depth={0.1}>
      <Sprite box={lowBox} style={low}>{lowLight}</Sprite>
      <Sprite box={sunBox} style={place}>{bloom}</Sprite>
      <Sprite box={discBox} style={place}>{sunDisc}</Sprite>
    </Group>
  );
});

function MoonArt({ p }: { p: Palette }) {
  const id = `moon${useId36()}${p.sun.slice(1)}`;
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={p.glow} stopOpacity={0.6} />
          <Stop offset="0.35" stopColor={p.glow} stopOpacity={0.24} />
          <Stop offset="1" stopColor={p.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={S.moonX} cy={S.moonY} r={S.moonHalo} fill={`url(#${id})`} />
      <Circle cx={S.moonX} cy={S.moonY} r={S.moon} fill={mix(p.sun, p.glow, 0.15)} />
      <Pools at={MOON_SHADE} tone={mix(p.glow, p.cloudShade, 0.45)} strong={0.32} />
    </>
  );
}
const MOON_SHADE = [[S.moonX - 3, S.moonY - 2, 5.4, 4.6], [S.moonX + 3.4, S.moonY + 3.6, 4.4, 3.4]] as const;
const moonBox = { x: S.moonX - S.moonHalo, y: S.moonY - S.moonHalo, w: S.moonHalo * 2, h: S.moonHalo * 2 };
const moonArt = (p: Palette) => <MoonArt p={p} />;
export const Moon = memo(function Moon({ day }: { day: SharedValue<number> }) {
  const { unit } = useStage();
  const style = useAnimatedStyle(() => {
    const up = Math.max(0, Math.min(1, day.value - 10));
    return { opacity: up, transform: [{ translateX: (1 - up) * -26 * unit }, { translateY: (1 - up) * S.moonRise * unit }] };
  });
  return <Group depth={0.1}><Sprite box={moonBox} style={style}>{moonArt}</Sprite></Group>;
});

/* ---------------- clouds ---------------- */

type CloudSpec = { bands: Band[]; box: Box; from: number; reach: number; speed: number; strong: number };
const cloud = (x: number, y: number, w: number, h: number, seed: number, reach: number, speed: number, strong: number): CloudSpec => ({
  bands: stratus(x, y, w, h, seed), box: { x: x - w * 0.9, y: y - h * 1.3, w: w * 1.8, h: h * 2.6 }, from: x, reach, speed, strong,
});
/** Long, thin layers, each drifting at its own height and pace. */
const CLOUDS: readonly CloudSpec[] = [
  cloud(262, -134, 170, 13, 3, 40, 1, 0.8), cloud(60, -152, 190, 12, 8, 34, 1.25, 0.66), cloud(330, -172, 160, 9, 21, 48, 0.8, 0.5), cloud(120, -112, 130, 6, 37, 26, 0.9, 0.42),
];

const Cloud = memo(function Cloud({ spec }: { spec: CloudSpec }) {
  const { unit } = useStage();
  const idle = useIdle(T.drift / spec.speed);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (idle.value - 0.5) * spec.reach * unit }] }));
  return (
    <Sprite box={spec.box} style={style}>
      {(p) => (
        <>
          <Pools at={spec.bands.map(([x, y, rx, ry]) => [x + 5, y + ry * 0.7, rx * 0.92, ry] as const)} tone={mix(p.cloudShade, p.skyMid, 0.3)} strong={spec.strong * 0.6} />
          <Pools at={spec.bands} tone={mix(mix(p.cloud, p.sun, 0.12), p.glow, p.lamp * (1 - p.lamp) * 1.8)} strong={spec.strong} />
        </>
      )}
    </Sprite>
  );
});
export const Clouds = memo(function Clouds({ few }: { few: boolean }) {
  const { cam } = useStage();
  // On a small phone the words come down among the clouds, so the clouds thin out there.
  const thin = useAnimatedStyle(() => ({ opacity: 0.25 + 0.75 * span(cam.zoom.value, 0.76, 0.96) }));
  return <Group depth={0.14}><Holder style={thin}>{(few ? CLOUDS.slice(0, 2) : CLOUDS).map((c) => <Cloud key={c.from} spec={c} />)}</Holder></Group>;
});

/* ---------------- rain ---------------- */

const rainClouds = {
  left: stratus(20, -190, 420, 74, 14), leftBack: stratus(-60, -214, 420, 60, 9),
  right: stratus(370, -194, 420, 78, 31), rightBack: stratus(430, -218, 420, 60, 12),
  low: stratus(188, -162, 300, 34, 25),
};
/** Rain light: soft and pale by day, deep by evening, so words stay easy to read over it. */
const wetTone = (p: Palette) => mix(p.cloudShade, p.skyTop, p.lamp * 0.75);
const heap = (p: Palette, k: number) => mix(mix(p.cloud, p.cloudShade, 0.55), wetTone(p), k + p.lamp * 0.35);
/** Rain cloud comes in low, level sheets, one behind another. */
const thicken = (bands: readonly Band[]) => bands.map(([x, y, rx, ry]) => [x, y, rx, ry * 1.5] as const);
const bankLeft = (p: Palette) => <><Pools at={thicken(rainClouds.leftBack)} tone={heap(p, 0.5)} strong={0.8} /><Pools at={thicken(rainClouds.left)} tone={heap(p, 0.2)} strong={0.62} /></>;
const bankRight = (p: Palette) => <><Pools at={thicken(rainClouds.rightBack)} tone={heap(p, 0.5)} strong={0.8} /><Pools at={thicken(rainClouds.right)} tone={heap(p, 0.2)} strong={0.62} /></>;
const bankLow = (p: Palette) => <Pools at={thicken(rainClouds.low)} tone={mix(wetTone(p), p.hillFar, 0.28)} strong={0.7} />;

function Veil({ p }: { p: Palette }) {
  const id = `veil${useId36()}${p.cloudShade.slice(1)}`;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={wetTone(p)} stopOpacity={0.62} />
          <Stop offset="0.72" stopColor={mix(wetTone(p), p.haze, 0.2)} stopOpacity={0.74} />
          <Stop offset="1" stopColor={mix(wetTone(p), p.haze, 0.35)} stopOpacity={0.66} />
        </LinearGradient>
      </Defs>
      <Rect width={100} height={100} fill={`url(#${id})`} />
    </Svg>
  );
}
/** The part of the weather behind the hills: a veil over the sky and banks of cloud drawing in from both sides. */
export const RainSky = memo(function RainSky({ wet, on }: { wet: SharedValue<number>; on: boolean }) {
  const { cam, unit } = useStage();
  const high = S.sheet * unit;
  const veil = useAnimatedStyle(() => ({ opacity: wet.value, transform: [{ translateY: cam.horizon.value - high }] }));
  const left = useAnimatedStyle(() => ({ opacity: Math.min(1, wet.value * 1.6), transform: [{ translateX: (wet.value - 1) * 250 * unit }] }));
  const right = useAnimatedStyle(() => ({ opacity: Math.min(1, wet.value * 1.6), transform: [{ translateX: (1 - wet.value) * 250 * unit }] }));
  const lowBank = useAnimatedStyle(() => ({ opacity: Math.max(0, wet.value * 2 - 1), transform: [{ translateY: (wet.value - 1) * 40 * unit }] }));
  if (!on) return null;
  return (
    <>
      <Reanimated.View pointerEvents="none" style={[s.dome, { height: high }, veil]}><Timed>{(p) => <Veil p={p} />}</Timed></Reanimated.View>
      <Group depth={0.12}>
        <Sprite box={{ x: -330, y: -290, w: 640, h: 160 }} style={left}>{bankLeft}</Sprite>
        <Sprite box={{ x: 90, y: -296, w: 640, h: 170 }} style={right}>{bankRight}</Sprite>
        <Sprite box={{ x: -30, y: -202, w: 440, h: 80 }} style={lowBank}>{bankLow}</Sprite>
      </Group>
    </>
  );
});

const RAIN_H = 260;
const rainHand = hand(77);
function streaks(count: number, long: number, wide: number): string {
  let d = '';
  for (let i = 0; i < count; i += 1) {
    const x = ((i + rainHand() * 0.8) / count) * 520 - 60;
    const y = rainHand() * RAIN_H;
    const len = long * (0.7 + rainHand() * 0.6);
    for (const row of [0, RAIN_H]) d += `M${(x - 0).toFixed(1)} ${(y + row).toFixed(1)}l${(-len * 0.22).toFixed(1)} ${len.toFixed(1)}l${(-wide).toFixed(1)} 0l${(len * 0.22).toFixed(1)} ${(-len).toFixed(1)}Z`;
  }
  return d;
}
const FAR_RAIN = streaks(38, 17, 0.8);
const NEAR_RAIN = streaks(20, 30, 1.2);
const farRain = (p: Palette) => <Path d={FAR_RAIN} fill={mix(p.hillMid, p.lake, 0.4)} opacity={amount.rainFar} />;
const nearRain = (p: Palette) => <Path d={NEAR_RAIN} fill={mix(p.lakeShine, p.lake, 0.18)} opacity={amount.rainNear} />;
const rainBox = { x: -80, y: 0, w: 560, h: RAIN_H * 2 + 40 };

function Sheet({ wet, speed, near }: { wet: SharedValue<number>; speed: number; near: boolean }) {
  const { unit, calm } = useStage();
  const fall = useIdle(T.rain * speed, { there: false, rest: 0.4 });
  const style = useAnimatedStyle(() => ({
    opacity: calm ? wet.value * 0.8 : wet.value,
    transform: [{ translateX: -fall.value * RAIN_H * 0.22 * unit }, { translateY: (fall.value - 1) * RAIN_H * unit }],
  }));
  return <Sprite box={rainBox} style={style}>{near ? nearRain : farRain}</Sprite>;
}
function Damp({ p }: { p: Palette }) {
  const id = `damp${useId36()}${p.cloudShade.slice(1)}`;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={wetTone(p)} stopOpacity={0} /><Stop offset="0.45" stopColor={wetTone(p)} stopOpacity={0.4} />
          <Stop offset="0.72" stopColor={wetTone(p)} stopOpacity={0.34} /><Stop offset="1" stopColor={wetTone(p)} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width={100} height={100} fill={`url(#${id})`} />
    </Svg>
  );
}
/** The part of the weather in front: soft slanting rain between the clouds and the water. */
export const RainFall = memo(function RainFall({ wet, on }: { wet: SharedValue<number>; on: boolean }) {
  const { cam, unit, width } = useStage();
  const frame = useAnimatedStyle(() => ({ transform: [{ translateY: cam.horizon.value - 172 * unit }] }));
  const damp = useAnimatedStyle(() => ({ opacity: wet.value }));
  if (!on) return null;
  return (
    <Reanimated.View pointerEvents="none" style={[s.dome, r.window, { height: (RAIN_H - 24) * unit }, frame]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, damp]}><Timed>{(p) => <Damp p={p} />}</Timed></Reanimated.View>
      <View style={{ position: 'absolute', left: width / 2, top: 0 }}>
        <Sprite box={{ x: 195, y: 0, w: 1, h: 1 }}>{() => null}</Sprite>
        <Sheet wet={wet} speed={1.35} near={false} />
        <Sheet wet={wet} speed={0.8} near />
      </View>
    </Reanimated.View>
  );
});
const r = StyleSheet.create({ window: { overflow: 'hidden' } });

/* ---------------- while a careful question is open ---------------- */

const hushCloud = thicken(stratus(214, -84, 300, 40, 6));
const hushBox: Box = { x: -20, y: -130, w: 470, h: 92 };
const hushArt = (p: Palette) => <Pools at={hushCloud} tone={mix(p.cloudShade, p.hillFar, 0.38)} strong={0.7} />;
/** A single cloud slides in front of the light and the land goes a shade quieter. */
export const Passing = memo(function Passing({ on }: { on: boolean }) {
  const { unit } = useStage();
  const { t, shown } = usePresence(on, T.hush, T.leave);
  const slide = useAnimatedStyle(() => ({ opacity: easeOut(span(t.value, 0, 0.5)), transform: [{ translateX: (1 - easeOut(t.value)) * 190 * unit }] }));
  if (!shown) return null;
  return <Group depth={0.12}><Sprite box={hushBox} style={slide}>{hushArt}</Sprite></Group>;
});
export const Hushed = memo(function Hushed({ on }: { on: boolean }) {
  const { cam, unit } = useStage();
  const { t, shown } = usePresence(on, T.hush, T.leave);
  const style = useAnimatedStyle(() => ({ opacity: span(t.value, 0.25, 1) * 0.8, transform: [{ translateY: cam.horizon.value - 172 * unit }] }));
  if (!shown) return null;
  return <Reanimated.View pointerEvents="none" style={[s.dome, { height: (RAIN_H - 24) * unit }, style]}><Timed>{(p) => <Damp p={p} />}</Timed></Reanimated.View>;
});

const RAY_BOX: Box = { x: 140, y: -210, w: 200, h: 250 };
const RAY = ['M300 -210H336L238 24H150Z', 'M306 -210H331L224 24H164Z', 'M312 -210H326L211 24H178Z'];
const ray = (p: Palette) => {
  const tone = mix(p.sun, p.glow, 0.45);
  return <>{RAY.map((d, i) => <Wash key={d} d={d} top={tone} mid={[0.5, tone]} bottom={p.sun} fadeTop={0.4} fadeBottom={0.85} opacity={0.16 + i * 0.07} />)}<Pools at={LIT} tone={p.sun} strong={0.7} /></>;
};
const LIT = [[194, 22, 46, 10], [194, 22, 26, 5]] as const;
const dayBox: Box = { x: 150, y: -360, w: 380, h: 360 };
const opening = (p: Palette) => <Pools at={OPENING_LIGHT} tone={mix(p.glow, p.sun, 0.35)} strong={0.62} />;
const OPENING_LIGHT = [[340, -180, 188, 176]] as const;
/** The light opens and one soft ray comes down on the lake. */
export const Ray = memo(function Ray({ on }: { on: boolean }) {
  const { t, shown } = usePresence(on, T.hush, T.leave);
  const open = useAnimatedStyle(() => ({ opacity: easeOut(span(t.value, 0, 0.6)) }));
  const fall = useAnimatedStyle(() => ({ opacity: easeOut(span(t.value, 0.2, 1)), transform: [{ rotate: `${(1 - easeOut(span(t.value, 0.2, 1))) * -7}deg` }] }));
  if (!shown) return null;
  return <><Group depth={0.12}><Sprite box={dayBox} style={open}>{opening}</Sprite></Group><Group depth={0.6}><Sprite box={RAY_BOX} pivot={[0.9, 0]} style={fall}>{ray}</Sprite></Group></>;
});

/* ---------------- the light after rain ---------------- */

const bow = (radius: number) => `M${190 - radius} 24A${radius} ${radius} 0 0 1 ${190 + radius} 24`;
/** A real bow is faint and its colours run together: only its foot on the right is ever bright. */
function Bow({ p }: { p: Palette }) {
  const id = `bow${useId36()}`;
  const tones = [mix(p.coral, p.sun, 0.35), mix(p.marigold, p.sun, 0.3), mix(p.sun, p.marigold, 0.2), mix(p.leaf, p.sun, 0.45), mix(p.teal, p.cloud, 0.45)];
  return (
    <>
      <Defs>
        {tones.map((tone, i) => (
          <LinearGradient key={tone + i} id={`${id}${i}`} gradientUnits="userSpaceOnUse" x1="150" y1="-110" x2="336" y2="10">
            <Stop offset="0" stopColor={tone} stopOpacity={0} /><Stop offset="0.7" stopColor={tone} stopOpacity={0.4} /><Stop offset="1" stopColor={tone} stopOpacity={0} />
          </LinearGradient>
        ))}
      </Defs>
      {tones.map((tone, i) => <Path key={tone + i} d={bow(150 - i * 2)} stroke={`url(#${id}${i})`} strokeWidth={4.6} fill="none" />)}
    </>
  );
}
const bowArt = (p: Palette) => <Bow p={p} />;
/** When the rain stops, a faint rainbow stands over the lake for a moment. */
export const Rainbow = memo(function Rainbow({ rain }: { rain: boolean }) {
  const { calm } = useStage();
  const [wasWet, setWasWet] = useState(rain);
  const [showing, setShowing] = useState(false);
  const glow = useSharedValue(0);
  useEffect(() => {
    if (rain) { setWasWet(true); setShowing(false); glow.value = 0; return undefined; }
    if (!wasWet) return undefined;
    setWasWet(false);
    setShowing(true);
    const step = (to: number, duration: number) => withTiming(to, { duration: calm ? 1 : duration, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });
    glow.value = withDelay(calm ? 0 : T.rainOut * 0.4, withSequence(step(1, T.rainbowIn), withDelay(T.rainbowStay, step(0, T.rainbowOut), ReduceMotion.Never)), ReduceMotion.Never);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rain]);
  const style = useAnimatedStyle(() => ({ opacity: glow.value * amount.rainbow }));
  if (!showing) return null;
  return <Group depth={0.2}><Sprite box={{ x: 36, y: -132, w: 308, h: 160 }} style={style}>{bowArt}</Sprite></Group>;
});

/** 0 dry, 1 raining, moving at the weather's own pace. */
export function useWeather(rain: boolean): { wet: SharedValue<number>; shown: boolean } {
  const { t, shown } = usePresence(rain, T.rainIn, T.rainOut);
  return { wet: t, shown };
}
export { interpolate };
