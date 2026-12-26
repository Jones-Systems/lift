// One paper lantern for each chosen day. They hang unlit wherever the place has something to hang them from, and when
// everything is ready they are lit one after another and stay lit.
import { memo, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Place } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { motion as M } from '../tokens';
import { blow, Drawing, gust, placed, spanOf, useBuild } from './roomsKit';
import { useStage, type Box } from './stage';

/** The string of lights between the two trees outside; `t` runs from the left tree to the right one. */
export const cable = (t: number) => ({ x: 36 + 316 * t, y: -260 + 24 * 4 * t * (1 - t) });

type Hook = { x: number; y: number; drop: number };
const DROPS = [16, 8, 19, 9, 15, 8, 14] as const;
/**
 * Where each lantern hangs along the rail or the beam, by how many there are. They leave a gap left of the middle,
 * where a kite may be flying outside the window.
 */
const ALONG: Readonly<Record<'home' | 'gym', readonly (readonly number[])[]>> = {
  home: [[], [195], [160, 230], [70, 195, 320], [70, 160, 230, 320], [66, 156, 195, 234, 324], [66, 152, 186, 220, 254, 324], [60, 150, 184, 218, 252, 286, 330]],
  gym: [[], [195], [165, 225], [96, 195, 294], [96, 168, 222, 294], [96, 156, 195, 234, 294], [94, 152, 186, 220, 254, 294], [92, 146, 178, 210, 242, 270, 298]],
};
/** Where each lantern hangs: from the curtain rail, from the string of lights, or from the beam. */
function hooks(which: Place, count: number): Hook[] {
  const n = Math.min(7, count);
  if (which !== 'outside') return ALONG[which][n].map((x, i) => ({ x, y: which === 'home' ? -312 : -324, drop: DROPS[i] + (which === 'home' ? 0 : 5) }));
  return Array.from({ length: n }, (_, i) => ({ ...cable(n < 6 ? 0.5 + (i - (n - 1) / 2) * 0.2 : 0.1 + (0.8 * i) / (n - 1)), drop: 5 }));
}

const TALL = 32;
const RIBS = [5, 9.5, 14, 18.5, 23].map((y) => { const w = 13 * Math.sqrt(1 - ((y - 14) / 15.5) ** 2); return `M${-w.toFixed(1)} ${y} C${(-w * 0.5).toFixed(1)} ${y + 1} ${(w * 0.5).toFixed(1)} ${y + 1} ${w.toFixed(1)} ${y}`; }).join('');
/** A plain paper lantern: thin wire ribs, a slim rim above and below. */
function lantern(p: Palette, id: string, drop: number, on: boolean) {
  const rim = mix(p.woodShade, p.shadow, p.look === 'clear' ? 0.5 : 0.2);
  const paper = mix(mix(p.wallLight, p.path, 0.3), p.lakeShine, p.lamp * 0.35);
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}b`} cx={0.5} cy={0.55} r={0.62}><Stop offset={0} stopColor={mix(p.sun, p.wallLight, 0.15)} /><Stop offset={0.55} stopColor={mix(p.sun, p.marigold, 0.45)} /><Stop offset={1} stopColor={mix(p.marigold, p.clay, 0.3)} /></RadialGradient>
      </Defs>
      <Path d={`M0 0 V${drop + 1}`} stroke={rim} strokeWidth={0.9} />
      <G transform={`translate(0 ${drop})`}>
        <Path d="M-5 0.6 C-11 3 -13 8.6 -13 14 C-13 19.4 -11 25 -5 27.4 H5 C11 25 13 19.4 13 14 C13 8.6 11 3 5 0.6 Z" fill={on ? `url(#${id}b)` : paper} stroke={mix(on ? p.clay : p.wood, p.wallLight, on ? 0.2 : 0.42)} strokeWidth={p.look === 'clear' ? 1.6 : 0.8} strokeLinejoin="round" />
        <Path d={RIBS} stroke={mix(on ? p.clay : p.wood, p.wallLight, 0.4)} strokeWidth={0.6} opacity={0.65} fill="none" />
        <Path d="M-5.2 0.6 H5.2 M-5.2 27.4 H5.2" stroke={rim} strokeWidth={1.7} strokeLinecap="round" />
      </G>
    </>
  );
}

const HALO = 50;
function halo(p: Palette, id: string) {
  return (
    <>
      <Defs><RadialGradient id={`${id}h`}><Stop offset={0} stopColor={p.sun} stopOpacity={0.5} /><Stop offset={0.32} stopColor={p.marigold} stopOpacity={0.26} /><Stop offset={0.66} stopColor={p.marigold} stopOpacity={0.08} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient></Defs>
      <Circle cx={0} cy={0} r={HALO} fill={`url(#${id}h)`} />
    </>
  );
}

/** How long before the first lantern catches, and between one and the next. */
const FIRST = 260;
const NEXT = 270;

const Lantern = memo(function Lantern({ hook, index, lit }: { hook: Hook; index: number; lit: boolean }) {
  const { unit, calm } = useStage();
  const { build, air, puff } = useBuild();
  const light = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    const to = withTiming(lit ? 1 : 0, { duration: calm ? M.calm : lit ? 900 : 300, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never });
    light.value = lit && !calm ? withDelay(FIRST + index * NEXT, to, ReduceMotion.Never) : to;
  }, [calm, index, light, lit]);
  const phase = (hook.x - 60) / 280;
  const hang = useAnimatedStyle(() => {
    const t = spanOf(build.value, 0.62 + index * 0.04, 0.86 + index * 0.02);
    const down = 1 - (1 - t) ** 3;
    // The warm air inside gives a lantern the smallest of nudges as it catches.
    const nudge = Math.sin(light.value * Math.PI) * 0.8 * (index % 2 ? 1 : -1);
    const turn = 1.3 * gust(air.value, phase) + 6 * blow(puff.value, phase) + nudge + 3 * (1 - down) * (index % 2 ? 1 : -1);
    return { opacity: Math.min(1, t * 2.4), transform: [{ translateY: -20 * (1 - down) * unit }, { rotate: `${turn}deg` }] };
  });
  const glow = useAnimatedStyle(() => ({ opacity: light.value }));
  const spread = useAnimatedStyle(() => ({ opacity: light.value, transform: [{ scale: 0.7 + 0.3 * light.value }] }));
  const art: Box = { x: -15, y: 0, w: 30, h: hook.drop + TALL };
  const at: Box = { x: hook.x + art.x, y: hook.y, w: art.w, h: art.h };
  const round: Box = { x: -HALO, y: -HALO, w: HALO * 2, h: HALO * 2 };
  return (
    <Reanimated.View pointerEvents="none" style={[s.piece, placed(at, unit), s.hangs, hang]}>
      <Reanimated.View style={[s.piece, placed({ x: art.w / 2 - HALO, y: hook.drop + 14 - HALO, w: round.w, h: round.h }, unit), spread]}><Drawing box={round}>{halo}</Drawing></Reanimated.View>
      <Drawing box={art}>{(p, id) => lantern(p, id, hook.drop, false)}</Drawing>
      <Reanimated.View style={[StyleSheet.absoluteFill, glow]}><Drawing box={art}>{(p, id) => lantern(p, `${id}on`, hook.drop, true)}</Drawing></Reanimated.View>
    </Reanimated.View>
  );
});

const POOL: Box = { x: 5, y: -6, w: 380, h: 128 };
function pool(p: Palette, id: string) {
  return (
    <>
      <Defs><RadialGradient id={`${id}p`}><Stop offset={0} stopColor={p.sun} stopOpacity={0.34} /><Stop offset={0.55} stopColor={p.marigold} stopOpacity={0.16} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient></Defs>
      <Ellipse cx={195} cy={58} rx={190} ry={63} fill={`url(#${id}p)`} />
    </>
  );
}

/** Their light on the floor grows as more of them burn. */
function Pool({ count, lit }: { count: number; lit: boolean }) {
  const { unit, calm } = useStage();
  const light = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    const to = withTiming(lit ? 1 : 0, { duration: calm ? M.calm : lit ? 700 + count * NEXT : 300, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });
    light.value = lit && !calm ? withDelay(FIRST, to, ReduceMotion.Never) : to;
  }, [calm, count, light, lit]);
  const style = useAnimatedStyle(() => ({ opacity: light.value * Math.min(1, 0.4 + count * 0.12) }));
  return <Reanimated.View pointerEvents="none" style={[s.piece, placed(POOL, unit), style]}><Drawing box={POOL}>{pool}</Drawing></Reanimated.View>;
}

export const Lanterns = memo(function Lanterns({ which, count, lit }: { which: Place; count: number; lit: boolean }) {
  if (!count) return null;
  return (
    <>
      <Pool count={count} lit={lit} />
      {hooks(which, count).map((hook, i) => <Lantern key={`${count}-${i}`} hook={hook} index={i} lit={lit} />)}
    </>
  );
});

const s = StyleSheet.create({ piece: { position: 'absolute' }, hangs: { transformOrigin: '50% 0%' } });
