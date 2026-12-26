// The moving views. Each drawn piece is one small still picture in its own view; a frame only moves, turns and
// (for a band, a cable or the shadow) stretches those views.
import { memo, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import type { InjuryArea } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { EDGE, outlined, type Art, type Box, type Tones } from './bodyArt';
import { glowSize, shadowBox, timing } from './figureTokens';
import { LINE, type GearArt } from './gearArt';
import { BOARD, PIVOTS, ROW } from './solve';

const cleanId = (id: string) => id.replace(/[^a-zA-Z0-9]/g, '');

/** A piece that rides on one row of the frame. `box` is in the row's rest-pose coordinates. */
const Riding = memo(function Riding({ frame, row, box, unit, children }: { frame: SharedValue<number[]>; row: number; box: Box; unit: number; children: ReactNode }) {
  const [x, y, w, h] = box;
  const ox = x + w / 2 - PIVOTS[row][0];
  const oy = y + h / 2 - PIVOTS[row][1];
  const at = row * 3;
  const style = useAnimatedStyle(() => {
    const f = frame.value;
    const turned = f[at + 2];
    const c = Math.cos((turned * Math.PI) / 180);
    const s = Math.sin((turned * Math.PI) / 180);
    return { transform: [
      { translateX: (f[at] + ox * c - oy * s - w / 2) * unit }, { translateY: (f[at + 1] + ox * s + oy * c - h / 2) * unit }, { rotate: `${turned}deg` },
    ] };
  });
  return <Reanimated.View style={[s.piece, { width: w * unit, height: h * unit }, style]}>{children}</Reanimated.View>;
});

const Picture = memo(function Picture({ box, unit, children }: { box: Box; unit: number; children: ReactNode }) {
  return <Svg width={box[2] * unit} height={box[3] * unit} viewBox={box.join(' ')}>{children}</Svg>;
});

export const Limb = memo(function Limb({ frame, row, art, tones, unit }: { frame: SharedValue<number[]>; row: number; art: Art; tones: Tones; unit: number }) {
  const id = `b${cleanId(useId())}${tones.top.base.slice(1)}`;
  return <Riding frame={frame} row={row} box={art.box} unit={unit}><Picture box={art.box} unit={unit}>{art.draw(tones, id)}</Picture></Riding>;
});

/** The clear look's firm edge: a body piece's silhouette, drawn behind its whole arm, leg or trunk so joints stay clean. */
export const Edge = memo(function Edge({ frame, row, art, color, unit }: { frame: SharedValue<number[]>; row: number; art: Art; color: string; unit: number }) {
  const box = outlined(art.box);
  return <Riding frame={frame} row={row} box={box} unit={unit}><Picture box={box} unit={unit}><Path d={art.shape} fill={color} stroke={color} strokeWidth={EDGE * 2} strokeLinejoin="round" /></Picture></Riding>;
});

export const Held = memo(function Held({ frame, row, art, palette, unit }: { frame: SharedValue<number[]>; row: number; art: GearArt; palette: Palette; unit: number }) {
  const id = `h${cleanId(useId())}${palette.skyTop.slice(1)}`;
  return <Riding frame={frame} row={row} box={art.box} unit={unit}><Picture box={art.box} unit={unit}>{art.draw(palette, id)}</Picture></Riding>;
});

/** A band or cable between its fixed point and a hand. */
export const Line = memo(function Line({ frame, away, art, palette, unit }: { frame: SharedValue<number[]>; away: boolean; art: GearArt; palette: Palette; unit: number }) {
  const row = away ? ROW.lineF : ROW.lineN;
  const lengthAt = ROW.lengths * 3 + (away ? 1 : 0);
  const [, , w, h] = art.box;
  const style = useAnimatedStyle(() => {
    const f = frame.value;
    const length = f[lengthAt];
    const angle = (f[row * 3 + 2] * Math.PI) / 180;
    return { transform: [
      { translateX: (f[row * 3] + (Math.cos(angle) * length) / 2 - w / 2) * unit }, { translateY: (f[row * 3 + 1] + (Math.sin(angle) * length) / 2 - h / 2) * unit },
      { rotate: `${f[row * 3 + 2]}deg` }, { scaleX: length / LINE },
    ] };
  });
  return <Reanimated.View style={[s.piece, { width: w * unit, height: h * unit }, style]}><Picture box={art.box} unit={unit}>{art.draw(palette, 'line')}</Picture></Reanimated.View>;
});

export const Station = memo(function Station({ art, x, palette, unit }: { art: GearArt; x: number; palette: Palette; unit: number }) {
  const id = `s${cleanId(useId())}${palette.skyTop.slice(1)}`;
  const [bx, by, w, h] = art.box;
  return <View style={[s.piece, { left: (x + bx) * unit, top: (BOARD.floor + by) * unit, width: w * unit, height: h * unit }]}><Picture box={art.box} unit={unit}>{art.draw(palette, id)}</Picture></View>;
});

export const Shadow = memo(function Shadow({ frame, palette, unit }: { frame: SharedValue<number[]>; palette: Palette; unit: number }) {
  const id = `f${cleanId(useId())}${palette.skyTop.slice(1)}`;
  const { w, h } = shadowBox;
  const at = ROW.shadow * 3;
  const style = useAnimatedStyle(() => {
    const f = frame.value;
    return { opacity: f[at + 2], transform: [{ translateX: (f[at] - w / 2) * unit }, { translateY: (BOARD.floor - h / 2) * unit }, { scaleX: f[at + 1] / 100 }] };
  });
  return (
    <Reanimated.View style={[s.piece, { width: w * unit, height: h * unit }, style]}>
      <Svg width={w * unit} height={h * unit} viewBox={`0 0 ${w} ${h}`}>
        <Defs><RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={palette.shadow} stopOpacity={0.42} /><Stop offset="0.55" stopColor={palette.shadow} stopOpacity={0.24} /><Stop offset="1" stopColor={palette.shadow} stopOpacity={0} />
        </RadialGradient></Defs>
        <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={`url(#${id})`} />
      </Svg>
    </Reanimated.View>
  );
});

/* ---------------- coming and going ---------------- */

/** Keeps the previous thing for a moment so it can leave while the next one arrives. */
export function useLinger<T extends { key: string }>(item: T | null, ms: number): { item: T; leaving: boolean }[] {
  const [gone, setGone] = useState<T[]>([]);
  const last = useRef(item);
  useEffect(() => {
    const before = last.current;
    last.current = item;
    if (!before || before.key === item?.key) return undefined;
    setGone((g) => [...g.filter((o) => o.key !== before.key), before]);
    const id = setTimeout(() => setGone((g) => g.filter((o) => o !== before)), ms);
    return () => { clearTimeout(id); setGone((g) => g.filter((o) => o !== before)); };
  }, [item, ms]);
  return [...gone.filter((o) => o.key !== item?.key).map((o) => ({ item: o, leaving: true })), ...(item ? [{ item, leaving: false }] : [])];
}

/** Fades in on arrival and out on leaving; `lift` lets it rise into place. */
export function Coming({ leaving, calm, first, lift = 0, children }: { leaving: boolean; calm: boolean; first: boolean; lift?: number; children: ReactNode }) {
  const seen = useSharedValue(first ? 1 : 0);
  useEffect(() => {
    seen.value = withTiming(leaving ? 0 : 1, { duration: calm ? timing.calm : leaving ? timing.leave : timing.arrive, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never });
  }, [leaving, calm, seen]);
  const style = useAnimatedStyle(() => ({ opacity: seen.value, transform: [{ translateY: calm ? 0 : (1 - seen.value) * lift }] }));
  return <Reanimated.View style={[StyleSheet.absoluteFill, style]}>{children}</Reanimated.View>;
}

/* ---------------- glow ---------------- */

type Spot = { row: number; at: readonly [number, number]; r: number };
/** Where each area sits on the body, in the rest-pose coordinates of the piece it rides on. */
const SPOTS: Readonly<Record<Exclude<InjuryArea, 'other'>, Spot>> = {
  neck: { row: 2, at: [-1.5, -63], r: 14 },
  shoulder: { row: 3, at: [0.5, -46], r: 18 },
  'upper-back': { row: 1, at: [-8, -44], r: 22 },
  'lower-back': { row: 1, at: [-8, -12], r: 21 },
  'elbow-wrist': { row: 4, at: [0, -10], r: 19 },
  hip: { row: 0, at: [-1, 8], r: 20 },
  knee: { row: 10, at: [2, 48], r: 20 },
  'ankle-foot': { row: 11, at: [4, 92], r: 20 },
};

const Warmth = memo(function Warmth({ frame, area, on, palette, unit, calm }: { frame: SharedValue<number[]>; area: InjuryArea; on: boolean; palette: Palette; unit: number; calm: boolean }) {
  const id = `g${cleanId(useId())}${palette.skyTop.slice(1)}`;
  const whole = area === 'other';
  const spot: Spot = whole ? { row: 1, at: [0, -20], r: 100 } : SPOTS[area];
  const seen = useSharedValue(0);
  const breath = useSharedValue(0);
  useEffect(() => {
    seen.value = withTiming(on ? 1 : 0, { duration: calm ? timing.calm : on ? timing.glowIn : timing.glowOut, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
    cancelAnimation(breath);
    breath.value = calm || !on ? 0 : withRepeat(withTiming(1, { duration: timing.breath, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never }), -1, true, undefined, ReduceMotion.Never);
    return () => cancelAnimation(breath);
  }, [on, calm, seen, breath]);
  const style = useAnimatedStyle(() => ({
    opacity: seen.value * (1 - 0.22 * breath.value),
    transform: [{ scale: (calm ? 1 : glowSize.from + (1 - glowSize.from) * seen.value) * (1 + glowSize.breath * breath.value) }],
  }));
  const { r } = spot;
  const box: Box = [spot.at[0] - r, spot.at[1] - r, r * 2, r * 2];
  return (
    <Riding frame={frame} row={spot.row} box={box} unit={unit}>
      <Reanimated.View style={style}>
        <Svg width={r * 2 * unit} height={r * 2 * unit} viewBox="0 0 100 100">
          <Defs><RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={mix(palette.sun, palette.marigold, 0.16)} stopOpacity={whole ? 0.7 : 1} /><Stop offset="0.32" stopColor={mix(palette.marigold, palette.sun, 0.35)} stopOpacity={whole ? 0.5 : 0.9} />
            <Stop offset="0.66" stopColor={palette.marigold} stopOpacity={whole ? 0.24 : 0.42} /><Stop offset="1" stopColor={palette.marigold} stopOpacity={0} />
          </RadialGradient></Defs>
          <Ellipse cx={50} cy={50} rx={50} ry={50} fill={`url(#${id})`} />
        </Svg>
      </Reanimated.View>
    </Riding>
  );
});

/** Soft warm light on the chosen areas. "Something else" is a gentle light round the whole person, drawn behind. */
export function Glow({ frame, areas, layer, palette, unit, calm }: { frame: SharedValue<number[]>; areas: readonly InjuryArea[]; layer: 'behind' | 'body'; palette: Palette; unit: number; calm: boolean }) {
  // An area stays mounted once it has been lit, so it can fade away when it is taken off.
  const [lit, setLit] = useState<readonly InjuryArea[]>(areas);
  if (areas.some((a) => !lit.includes(a))) setLit([...lit, ...areas.filter((a) => !lit.includes(a))]);
  return <>{lit.filter((a) => (a === 'other') === (layer === 'behind')).map((a) => <Warmth key={a} frame={frame} area={a} on={areas.includes(a)} palette={palette} unit={unit} calm={calm} />)}</>;
}

/* ---------------- a blink now and then ---------------- */

export const Blink = memo(function Blink({ frame, tones, unit, calm }: { frame: SharedValue<number[]>; tones: Tones; unit: number; calm: boolean }) {
  const shut = useSharedValue(0);
  useEffect(() => {
    if (calm) { shut.value = 0; return undefined; }
    const quick = { duration: timing.blink, reduceMotion: ReduceMotion.Never } as const;
    shut.value = withRepeat(withSequence(withDelay(timing.blinkEvery, withTiming(1, quick), ReduceMotion.Never), withDelay(timing.blink, withTiming(0, quick), ReduceMotion.Never)), -1, false, undefined, ReduceMotion.Never);
    return () => cancelAnimation(shut);
  }, [calm, shut]);
  const style = useAnimatedStyle(() => ({ opacity: shut.value }));
  const box: Box = [6.6, -77, 4.4, 4.6];
  return (
    <Riding frame={frame} row={2} box={box} unit={unit}>
      <Reanimated.View style={style}><Svg width={box[2] * unit} height={box[3] * unit} viewBox={box.join(' ')}>
        <Ellipse cx={8.8} cy={-74.9} rx={2.1} ry={2} fill={tones.skin.base} />
        <Ellipse cx={8.8} cy={-74.3} rx={1.7} ry={0.45} fill={tones.face} />
      </Svg></Reanimated.View>
    </Riding>
  );
});

const s = StyleSheet.create({ piece: { position: 'absolute', left: 0, top: 0 } });
