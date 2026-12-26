// The trail up the right-hand hill, and the walker who stands on it with a small flag.
import { memo, useEffect, useRef } from 'react';
import { cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { Circle, Path } from 'react-native-svg';
import type { Experience } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { Group, Holder, Sprite, spring, useIdle, usePresence } from './landscapeParts';
import { ribbon, walk, type Pt } from './landscapeShapes';
import { amount, time as T } from './landscapeTokens';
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
const figureBox: Box = { x: -14, y: -36, w: 34, h: 38 };
const legBox: Box = { x: -4, y: -10, w: 9, h: 12 };
const dark = (p: Palette) => mix(p.leafDeep, p.shadow, 0.55);
const skin = (p: Palette) => mix(p.wood, p.wallLight, 0.42);
const leg = (tone: (p: Palette) => string) => (p: Palette) => <Path d="M0 -9.4C0.4 -6 -0.2 -3.4 0 -0.8L2.3 -0.6" stroke={tone(p)} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
const nearLeg = leg(dark);
const farLeg = leg((p) => mix(dark(p), p.leaf, 0.3));
const body = (p: Palette) => (
  <>
    <Path d="M-6.6 -18.6C-8.4 -18.4 -8.2 -11 -6.6 -10.4C-4.8 -9.8 -3.2 -10.4 -3 -11.6L-2.4 -18.6Z" fill={mix(p.marigold, p.wood, 0.25)} />
    <Path d="M-3.6 -17.6C-3 -19.8 2.6 -19.9 3.2 -17.4C4 -14.4 3.8 -11 3.4 -8.6C1.4 -7.6 -1.6 -7.6 -3.2 -8.6C-3.9 -11.4 -4.2 -14.8 -3.6 -17.6Z" fill={p.coral} />
    <Path d="M0.6 -16.8C2.4 -13.6 4.4 -12.8 7.2 -13.4" stroke={mix(p.coral, p.clay, 0.45)} strokeWidth={2.3} strokeLinecap="round" fill="none" />
    <Circle cx={7.6} cy={-13.5} r={1.4} fill={skin(p)} />
    <Circle cx={0.5} cy={-22.8} r={3.3} fill={skin(p)} />
    <Path d="M-3.2 -23.2C-3.4 -27.4 3.6 -28 4 -23.9L6.2 -23.4C6.6 -22.9 6 -22.6 5.4 -22.7L-2.8 -23Z" fill={mix(p.teal, p.leafDeep, 0.25)} />
  </>
);
const POLE = 8.2;
const pole = (p: Palette) => <Path d={`M${POLE} -1.4V-34`} stroke={mix(p.woodShade, p.shadow, 0.2)} strokeWidth={1.1} strokeLinecap="round" />;
const flagBox: Box = { x: POLE, y: -35, w: 14, h: 10 };
const flag = (p: Palette) => <><Path d={`M${POLE} -34C11 -36 14 -32.6 20 -33.4C18.4 -31.6 18.2 -30.4 19.6 -28.2C15 -27.6 12 -30 ${POLE} -27.6Z`} fill={p.marigold} /><Path d={`M${POLE} -30.6C12 -32.4 14.6 -29.8 18.6 -30.6L19.6 -28.2C15 -27.6 12 -30 ${POLE} -27.6Z`} fill={mix(p.marigold, p.coral, 0.45)} opacity={0.7} /></>;
const underfoot = (p: Palette) => <Path d="M-8 0.2A8 1.9 0 0 1 8 0.2A8 1.9 0 0 1 -8 0.2Z" fill={p.shadow} opacity={0.2} />;

const standing = (p: Palette) => <>{pole(p)}{body(p)}</>;
const HIP = [0.45, 0.1] as const;
const MAST = [0, 0.5] as const;

export const Walker = memo(function Walker({ trail }: { trail: Experience | null }) {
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
    const step = Math.abs(Math.sin(w.value * 74)) * 1.5 * going.value;
    const size = interpolate(w.value, [0, 1], [1.08, 0.78]) * (0.3 + 0.7 * spring(t.value));
    // Standing still, the walker looks up the trail; on the way they face where they go.
    const turn = going.value > 0.05 ? facing.value : 1;
    return {
      opacity: Math.min(1, t.value * 3),
      transform: [
        { translateX: interpolate(w.value, AT, XS) * unit - 195 * unit }, { translateY: (interpolate(w.value, AT, YS) - step) * unit },
        { scale: size }, { scaleX: Math.abs(turn) < 0.12 ? (turn < 0 ? -0.12 : 0.12) : turn },
      ],
    };
  });
  if (!shown) return null;
  return <Group><Holder style={place}><WalkerArt w={w} going={going} /></Holder></Group>;
});

const WalkerArt = memo(function WalkerArt({ w, going }: { w: SharedValue<number>; going: SharedValue<number> }) {
  const wind = useIdle(T.glint * 0.55);
  const near = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(w.value * 74) * 26 * going.value - 5}deg` }] }));
  const far = useAnimatedStyle(() => ({ transform: [{ rotate: `${-Math.sin(w.value * 74) * 26 * going.value + 7}deg` }] }));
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
