// Everything above the hills: the day's light, the sun on its way across, the moon and stars, clouds and rain.
import { memo, useEffect, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { mix, type Palette } from '../paletteTokens';
import { easeOut, Group, Holder, Pools, span, Sprite, Wash, useIdle, usePresence } from './landscapeParts';
import { cumulus, dot, glint, hand } from './landscapeShapes';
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
const STARS = Array.from({ length: 74 }, () => ({ x: -120 + starHand() * 630, y: -430 + starHand() ** 0.8 * 340, r: 0.45 + starHand() ** 3 * 1.1 }));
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
const discBox = { x: -S.sun - 2, y: -S.sun - 2, w: S.sun * 2 + 4, h: S.sun * 2 + 4 };
const lowBox = { x: -300, y: -140, w: 600, h: 240 };
const bloom = (p: Palette) => <Bloom p={p} r={S.glow} strong={p.look === 'clear' ? 0.5 : 0.8} />;
const sunDisc = (p: Palette) => <><Circle cx={0} cy={0} r={S.sun + 1.8} fill={mix(p.sun, p.glow, 0.4)} opacity={0.45} /><Circle cx={0} cy={0} r={S.sun} fill={p.sun} /></>;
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
      <Circle cx={S.moonX} cy={S.moonY} r={S.moon} fill={p.sun} />
      <Path d={dot(S.moonX - 4, S.moonY - 3, 2.8) + dot(S.moonX + 4.4, S.moonY + 1.6, 2) + dot(S.moonX - 1.4, S.moonY + 5.6, 1.5) + dot(S.moonX + 2.6, S.moonY - 6.4, 1.2)} fill={mix(p.sun, p.glow, 0.5)} opacity={0.75} />
    </>
  );
}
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

type CloudSpec = { d: string; box: { x: number; y: number; w: number; h: number }; from: number; reach: number; speed: number; strong: number };
const cloud = (x: number, y: number, w: number, h: number, seed: number, reach: number, speed: number, strong: number): CloudSpec => ({
  d: `${cumulus(x, y, w, h, seed)}${cumulus(x + w * 0.3, y + h * 0.12, w * 0.62, h * 0.5, seed + 5)}`,
  box: { x: x - w * 0.64, y: y - h * 1.6, w: w * 1.42, h: h * 2 }, from: x, reach, speed, strong,
});
const CLOUDS: readonly CloudSpec[] = [
  cloud(268, -138, 70, 21, 3, 46, 1, 0.92), cloud(38, -146, 54, 16, 8, 38, 1.25, 0.8), cloud(356, -168, 52, 13, 21, 54, 0.8, 0.66),
];
const WISPS = [glint(90, -166, 120, 2.6), glint(140, -161, 84, 1.8), glint(300, -108, 130, 2.2), glint(236, -103, 80, 1.6), glint(20, -112, 110, 2)].join('');
const wispBox = { x: -60, y: -176, w: 480, h: 84 };
const wisps = (p: Palette) => <Path d={WISPS} fill={p.cloud} opacity={p.look === 'clear' ? 0.3 : 0.55} />;

const Cloud = memo(function Cloud({ spec }: { spec: CloudSpec }) {
  const { unit } = useStage();
  const idle = useIdle(T.drift / spec.speed);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (idle.value - 0.5) * spec.reach * unit }] }));
  return (
    <Sprite box={spec.box} style={style}>
      {(p) => <Wash d={spec.d} top={p.cloud} bottom={p.cloudShade} mid={[0.45, mix(p.cloud, p.cloudShade, 0.12)]} fadeBottom={0.3} opacity={spec.strong} />}
    </Sprite>
  );
});
export const Clouds = memo(function Clouds({ few }: { few: boolean }) {
  const { cam } = useStage();
  // On a small phone the words come down among the clouds, so the clouds thin out there.
  const thin = useAnimatedStyle(() => ({ opacity: 0.25 + 0.75 * span(cam.zoom.value, 0.76, 0.96) }));
  return <Group depth={0.14}><Holder style={thin}><Sprite box={wispBox}>{wisps}</Sprite>{(few ? CLOUDS.slice(0, 1) : CLOUDS).map((c) => <Cloud key={c.from} spec={c} />)}</Holder></Group>;
});

/* ---------------- rain ---------------- */

const rainClouds = {
  left: cumulus(30, -172, 300, 74, 14), leftBack: cumulus(-60, -196, 300, 62, 9),
  right: cumulus(356, -178, 300, 78, 31), rightBack: cumulus(430, -204, 300, 60, 12),
  low: cumulus(188, -156, 250, 42, 25),
};
/** Rain light: soft and pale by day, deep by evening, so words stay easy to read over it. */
const wetTone = (p: Palette) => mix(p.cloudShade, p.skyTop, p.lamp * 0.75);
const heap = (p: Palette, k: number) => mix(mix(p.cloud, p.cloudShade, 0.55), wetTone(p), k + p.lamp * 0.35);
const Bank = ({ p, d, k }: { p: Palette; d: string; k: number }) => <Wash d={d} top={heap(p, k)} mid={[0.5, heap(p, k + 0.2)]} bottom={wetTone(p)} fadeBottom={0} />;
const bankLeft = (p: Palette) => <><Bank p={p} d={rainClouds.leftBack} k={0.45} /><Bank p={p} d={rainClouds.left} k={0.1} /></>;
const bankRight = (p: Palette) => <><Bank p={p} d={rainClouds.rightBack} k={0.45} /><Bank p={p} d={rainClouds.right} k={0.1} /></>;
const bankLow = (p: Palette) => <Wash d={rainClouds.low} top={mix(heap(p, 0.2), p.hillFar, 0.2)} mid={[0.5, mix(wetTone(p), p.hillFar, 0.25)]} bottom={mix(wetTone(p), p.hillFar, 0.25)} fadeBottom={0} />;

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
        <Sprite box={{ x: -240, y: -270, w: 450, h: 116 }} style={left}>{bankLeft}</Sprite>
        <Sprite box={{ x: 180, y: -276, w: 430, h: 120 }} style={right}>{bankRight}</Sprite>
        <Sprite box={{ x: 46, y: -208, w: 284, h: 64 }} style={lowBank}>{bankLow}</Sprite>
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

const hushCloud = `${cumulus(226, -74, 210, 46, 6)}`;
const hushBox: Box = { x: 100, y: -146, w: 250, h: 84 };
const hushArt = (p: Palette) => <Wash d={hushCloud} top={mix(p.cloudShade, p.hillFar, 0.12)} mid={[0.55, mix(p.cloudShade, p.hillFar, 0.42)]} bottom={mix(p.cloudShade, p.hillFar, 0.4)} fadeBottom={0} />;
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
function Bow({ p }: { p: Palette }) {
  const id = `bow${useId36()}`;
  const tones = [p.coral, p.marigold, mix(p.sun, p.marigold, 0.35), p.leaf, p.teal, mix(p.teal, p.hillMid, 0.5)];
  return (
    <>
      <Defs>
        {tones.map((tone, i) => (
          <LinearGradient key={tone + i} id={`${id}${i}`} gradientUnits="userSpaceOnUse" x1="0" y1="24" x2="0" y2={-128 + i * 4}>
            <Stop offset="0" stopColor={tone} stopOpacity={0} /><Stop offset="0.5" stopColor={tone} stopOpacity={0.55} /><Stop offset="1" stopColor={tone} stopOpacity={0.8} />
          </LinearGradient>
        ))}
      </Defs>
      {tones.map((tone, i) => <Path key={tone + i} d={bow(150 - i * 3.6)} stroke={`url(#${id}${i})`} strokeWidth={3.8} fill="none" />)}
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
