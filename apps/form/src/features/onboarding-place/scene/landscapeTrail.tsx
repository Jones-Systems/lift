// The trail up the right-hand hill, and the walker who stands on it with a small flag.
import { memo, useEffect, useRef } from 'react';
import { cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { Circle, Ellipse, Path } from 'react-native-svg';
import type { Experience } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { easeOut, Group, Holder, Lamp, span, Sprite, useIdle, usePresence } from './landscapeParts';
import { ribbon, walk, type Pt } from './landscapeShapes';
import { amount, EVENING, time as T } from './landscapeTokens';
import { useStage, type Box } from './stage';

const TRAIL: Pt[] = [[226, 58], [240, 47], [268, 38], [302, 28], [322, 14], [304, 3], [284, -9], [288, -25], [314, -35], [338, -46], [343, -59], [327, -69], [323, -82], [336, -94], [350, -111]];
export const TRAIL_SHAPE = ribbon(TRAIL, 9, 2.6, 0.55);
export const TRAIL_EDGE = ribbon(TRAIL.map(([x, y]) => [x + 0.5, y + 0.9] as const), 10.6, 3.6, 0.6);

const line = walk(TRAIL, 8);
let total = 0;
const reach = line.map(([x, y], i) => { if (i) total += Math.hypot(x - line[i - 1][0], y - line[i - 1][1]); return total; });
const AT = reach.map((d) => d / total);
const XS = line.map((q) => q[0]);
const YS = line.map((q) => q[1]);
const STAND: Record<Experience, number> = { new: 0.1, returning: 0.5, regular: 0.94 };

/* The walker stands with both feet at 0, 0 and faces right. */
const figureBox: Box = { x: -12, y: -34, w: 32, h: 36 };
const legBox: Box = { x: -4, y: -12.6, w: 9, h: 14 };
const dark = (p: Palette) => mix(p.leafDeep, p.shadow, 0.55);
const skin = (p: Palette) => mix(p.wood, p.wallLight, 0.42);
const leg = (tone: (p: Palette) => string) => (p: Palette) => <Path d="M0 -11.6C0.4 -7.8 -0.2 -4 0 -0.8L1.9 -0.6" stroke={tone(p)} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
const nearLeg = leg(dark);
const farLeg = leg((p) => mix(dark(p), p.leaf, 0.3));
const body = (p: Palette) => (
  <>
    <Path d="M-5.4 -20.2C-6.9 -20 -6.8 -13.4 -5.4 -12.8C-4.2 -12.4 -3 -12.6 -2.7 -13.8L-2.2 -20.2Z" fill={mix(p.wood, p.marigold, 0.3)} />
    <Path d="M-2.9 -19.6C-2.4 -21.4 2 -21.5 2.6 -19.4C3.2 -16.6 3.1 -13 2.8 -10.6C1.2 -9.9 -1.3 -9.9 -2.7 -10.6C-3.2 -13.4 -3.4 -17 -2.9 -19.6Z" fill={mix(p.coral, p.clay, 0.25)} />
    <Path d="M0.5 -18.8C1.8 -15.8 3.8 -14.8 7 -15.2" stroke={mix(p.coral, p.clay, 0.65)} strokeWidth={1.9} strokeLinecap="round" fill="none" />
    <Circle cx={7.5} cy={-15.3} r={1.1} fill={skin(p)} />
    <Path d="M-0.3 -22.8H1.4V-20.6H-0.3Z" fill={skin(p)} /><Ellipse cx={0.7} cy={-24.1} rx={1.95} ry={2.25} fill={skin(p)} />
    <Path d="M-2.6 -24.9H4.2M-1.3 -25.1C-1.3 -27.7 2.6 -27.8 2.8 -25.1Z" stroke={mix(p.teal, p.leafDeep, 0.5)} strokeWidth={0.9} strokeLinecap="round" fill={mix(p.teal, p.leafDeep, 0.5)} />
  </>
);
const POLE = 8;
const pole = (p: Palette) => <Path d={`M${POLE} -0.8V-32`} stroke={mix(p.woodShade, p.shadow, 0.2)} strokeWidth={0.9} strokeLinecap="round" />;
const flagBox: Box = { x: POLE, y: -33, w: 12, h: 7 };
const flag = (p: Palette) => <Path d={`M${POLE} -32C11 -33 14 -30.6 19 -30.4C14.6 -29.4 11.4 -27.4 ${POLE} -26.8Z`} fill={p.marigold} />;
const underfoot = (p: Palette) => <Path d="M-7 0.2A7 1.6 0 0 1 7 0.2A7 1.6 0 0 1 -7 0.2Z" fill={p.shadow} opacity={0.2} />;
const lanternBox: Box = { x: -10, y: -34, w: 40, h: 40 };
const lantern = (p: Palette) => <><Path d={`M${POLE} -19.6H10.4V-18`} stroke={mix(p.woodShade, p.shadow, 0.2)} strokeWidth={0.7} fill="none" /><Path d="M8.8 -17.8H12L12.6 -12.6H8.2Z" fill={mix(p.woodShade, p.shadow, 0.35)} /><Lamp x={10.4} y={-15} r={18} p={p} /></>;
const standing = (p: Palette) => <>{pole(p)}{body(p)}</>;
const HIP = [0.45, 0.08] as const;
const MAST = [0, 0.5] as const;

export const Walker = memo(function Walker({ trail, dusk, evening }: { trail: Experience | null; dusk: SharedValue<number>; evening: boolean }) {
  const { calm, unit } = useStage();
  const { t, shown } = usePresence(trail !== null, T.greet);
  const to = trail ? STAND[trail] : null;
  const w = useSharedValue(to ?? 0.02);
  const going = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (to === null) return;
    cancelAnimation(w);
    cancelAnimation(going);
    if (calm) { w.value = to; going.value = 0; return; }
    // A newcomer to the scene sets off from the foot of the hill.
    if (t.value < 0.05) w.value = 0.015;
    const time = T.walk * (0.45 + Math.abs(to - w.value));
    w.value = withTiming(to, { duration: time, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });
    going.value = withSequence(withTiming(1, { duration: 160, reduceMotion: ReduceMotion.Never }), withDelay(time - 380, withTiming(0, { duration: 220, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, calm]);
  const facing = useDerivedValue(() => {
    const ahead = interpolate(Math.min(1, w.value + 0.012), AT, XS) - interpolate(Math.max(0, w.value - 0.012), AT, XS);
    return Math.max(-1, Math.min(1, ahead / 2.2));
  });
  const place = useAnimatedStyle(() => {
    const step = Math.abs(Math.sin(w.value * 74)) * 0.9 * going.value;
    const size = interpolate(w.value, [0, 1], [1.08, 0.78]) * (0.88 + 0.12 * easeOut(t.value));
    // Standing still, the walker looks up the trail; on the way they face where they go.
    const turn = going.value > 0.05 ? facing.value : 1;
    return {
      opacity: easeOut(t.value),
      transform: [
        { translateX: interpolate(w.value, AT, XS) * unit - 195 * unit }, { translateY: (interpolate(w.value, AT, YS) - step) * unit },
        { scale: size }, { scaleX: Math.abs(turn) < 0.12 ? (turn < 0 ? -0.12 : 0.12) : turn },
      ],
    };
  });
  if (!shown) return null;
  return <Group><Holder style={place}><WalkerArt w={w} going={going} />{evening ? <WalkerLight dusk={dusk} /> : null}</Holder></Group>;
});

const WalkerArt = memo(function WalkerArt({ w, going }: { w: SharedValue<number>; going: SharedValue<number> }) {
  const wind = useIdle(T.glint * 0.55);
  const near = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(w.value * 74) * 21 * going.value - 5}deg` }] }));
  const far = useAnimatedStyle(() => ({ transform: [{ rotate: `${-Math.sin(w.value * 74) * 21 * going.value + 7}deg` }] }));
  const wave = useAnimatedStyle(() => ({ transform: [{ skewY: `${(wind.value - 0.5) * 2 * amount.flag}deg` }, { scaleX: 0.92 + wind.value * 0.1 }] }));
  return (
    <>
      <Sprite local box={figureBox}>{underfoot}</Sprite>
      <Sprite local box={legBox} pivot={HIP} style={far}>{farLeg}</Sprite>
      <Sprite local box={legBox} pivot={HIP} style={near}>{nearLeg}</Sprite>
      <Sprite local box={figureBox}>{standing}</Sprite>
      <Sprite local box={flagBox} pivot={MAST} style={wave}>{flag}</Sprite>
    </>
  );
});
const WalkerLight = memo(function WalkerLight({ dusk }: { dusk: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: easeOut(span(dusk.value, EVENING.walker[0], EVENING.walker[1])) }));
  return <Sprite local box={lanternBox} style={style}>{lantern}</Sprite>;
});
