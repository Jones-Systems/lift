// One paper lantern for each chosen day. They hang unlit wherever the place has something to hang them from, and when
// everything is ready they are lit one after another and stay lit.
import { memo, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Place } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { motion as M } from '../tokens';
import { blow, Drawing, edge, gust, placed, spanOf, useBuild } from './roomsKit';
import { useStage, type Box } from './stage';

/** The string of lights between the two trees outside; `t` runs from the left tree to the right one. */
export const cable = (t: number) => ({ x: 36 + 316 * t, y: -260 + 24 * 4 * t * (1 - t) });

type Hook = { x: number; y: number; drop: number };
const DROPS = [9, 18, 12, 20, 10, 17, 9] as const;
/** Where each lantern hangs: from the curtain rail, from the string of lights, or from the beam. */
function hooks(which: Place, count: number): Hook[] {
  const n = Math.min(7, count);
  return Array.from({ length: n }, (_, i) => {
    if (which === 'outside') { const at = cable(n === 1 ? 0.5 : n < 6 ? 0.5 + (i - (n - 1) / 2) * 0.2 : 0.1 + (0.8 * i) / (n - 1)); return { x: at.x, y: at.y, drop: 5 }; }
    const step = n > 1 ? Math.min(64, 178 / (n - 1)) : 0;
    return { x: 195 + (i - (n - 1) / 2) * step, y: which === 'home' ? -312 : -324, drop: DROPS[i] + (which === 'home' ? 0 : 5) };
  });
}

const TALL = 43;
const BODY = 'M9 13 C2 20 2 36 9 43 H31 C38 36 38 20 31 13 Z';
function lantern(p: Palette, id: string, drop: number, on: boolean) {
  const line = on ? mix(p.clay, p.marigold, 0.25) : mix(p.stoneShade, p.woodShade, 0.25);
  const cap = p.look === 'clear' ? mix(p.woodShade, p.ink, 0.35) : p.woodShade;
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}b`} cx={0.5} cy={0.56} r={0.62}><Stop offset={0} stopColor={p.sun} /><Stop offset={0.5} stopColor={mix(p.sun, p.marigold, 0.55)} /><Stop offset={1} stopColor={mix(p.marigold, p.coral, 0.32)} /></RadialGradient>
      </Defs>
      <Path d={`M0 0 V${drop + 1}`} stroke={cap} strokeWidth={1.5} />
      <G transform={`translate(-16.2 ${drop}) scale(0.81)`}>
        <Path d={BODY} fill={on ? `url(#${id}b)` : mix(p.wallLight, p.stone, 0.42)} stroke={line} strokeWidth={p.look === 'clear' ? 2.4 : 1.5} strokeLinejoin="round" />
        <Path d="M6.4 18 H33.6 M4.4 24 H35.6 M4 30 H36 M5.4 36 H34.6" stroke={line} strokeWidth={1} opacity={0.6} fill="none" />
        <Path d="M12.5 13 C8.5 22 8.5 34 12.5 43 M27.5 13 C31.5 22 31.5 34 27.5 43 M20 13 V43" stroke={line} strokeWidth={1} opacity={0.45} fill="none" />
        <Path d="M13 7 H27 V13 H13 Z M14 43 H26 V47 H14 Z" fill={cap} />
        <Path d="M20 47 V52" stroke={p.coral} strokeWidth={2.4} strokeLinecap="round" />
      </G>
    </>
  );
}

const HALO = 58;
function halo(p: Palette, id: string) {
  return (
    <>
      <Defs><RadialGradient id={`${id}h`}><Stop offset={0} stopColor={p.sun} stopOpacity={0.62} /><Stop offset={0.32} stopColor={p.marigold} stopOpacity={0.34} /><Stop offset={0.66} stopColor={p.marigold} stopOpacity={0.1} /><Stop offset={1} stopColor={p.marigold} stopOpacity={0} /></RadialGradient></Defs>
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
    const nudge = Math.sin(light.value * Math.PI) * 1.6 * (index % 2 ? 1 : -1);
    const turn = 1.3 * gust(air.value, phase) + 8 * blow(puff.value, phase) + nudge + 5 * (1 - down) * (index % 2 ? 1 : -1);
    return { opacity: Math.min(1, t * 2.4), transform: [{ translateY: -20 * (1 - down) * unit }, { rotate: `${turn}deg` }] };
  });
  const glow = useAnimatedStyle(() => ({ opacity: light.value }));
  const spread = useAnimatedStyle(() => ({ opacity: light.value, transform: [{ scale: 0.7 + 0.3 * light.value }] }));
  const art: Box = { x: -18, y: 0, w: 36, h: hook.drop + TALL };
  const at: Box = { x: hook.x + art.x, y: hook.y, w: art.w, h: art.h };
  const round: Box = { x: -HALO, y: -HALO, w: HALO * 2, h: HALO * 2 };
  return (
    <Reanimated.View pointerEvents="none" style={[s.piece, placed(at, unit), s.hangs, hang]}>
      <Reanimated.View style={[s.piece, placed({ x: art.w / 2 - HALO, y: hook.drop + 23 - HALO, w: round.w, h: round.h }, unit), spread]}><Drawing box={round}>{halo}</Drawing></Reanimated.View>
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
