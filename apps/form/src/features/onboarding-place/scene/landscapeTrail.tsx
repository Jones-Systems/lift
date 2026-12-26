// The trail up the right-hand hill, and the walker on it.
import { memo, useEffect, useRef } from 'react';
import { cancelAnimation, Easing, interpolate, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import type { Experience } from '../model';
import { mix, type Palette } from '../paletteTokens';
import { easeOut, Group, Holder, Lamp, span, Sprite, Unroll, usePresence } from './landscapeParts';
import { Person, STRIDE } from './landscapePeople';
import { ribbon, walk, type Pt } from './landscapeShapes';
import { EVENING, time as T } from './landscapeTokens';
import { useStage, type Box } from './stage';

const TRAIL: Pt[] = [[226, 58], [243, 48.4], [267, 41], [296, 34], [319, 25], [313, 14], [290, 6], [277, -5], [288, -15.5], [314, -23], [337, -32], [341, -43], [327, -53], [330, -65], [346, -76], [360, -89]];
export const TRAIL_SHAPE = ribbon(TRAIL, 6.6, 1.5, 0.55);
export const TRAIL_EDGE = ribbon(TRAIL.map(([x, y]) => [x + 0.4, y + 0.6] as const), 7.8, 2.2, 0.6);

const line = walk(TRAIL, 8);
let total = 0;
const reach = line.map(([x, y], i) => { if (i) total += Math.hypot(x - line[i - 1][0], y - line[i - 1][1]); return total; });
const AT = reach.map((d) => d / total);
const XS = line.map((q) => q[0]);
const YS = line.map((q) => q[1]);
const STAND: Record<Experience, number> = { new: 0.1, returning: 0.5, regular: 0.94 };

const lanternBox: Box = { x: -13, y: -30, w: 34, h: 34 };
const lantern = (p: Palette) => <><Path d="M3.1 -13.6V-12.4M2.3 -12.4H4L4.4 -9.2H1.9Z" stroke={mix(p.metalShade, p.shadow, 0.6)} strokeWidth={0.4} fill={mix(p.metalShade, p.shadow, 0.6)} /><Lamp x={3.2} y={-10.8} r={14} p={p} /></>;
/** One full stride along the trail, in radians for each unit of `w`. */
const BEAT = (total / (STRIDE * 0.95)) * Math.PI * 2;

/** The part of the trail already walked lies in a warmer light. The trail only ever climbs, so it can be uncovered from below; it stops where the meadow grass begins. */
const walkedBox: Box = { x: 214, y: -91, w: 154, h: 137.6 };
const walkedWay = (p: Palette) => <Path d={TRAIL_SHAPE} fill={mix(p.path, p.marigold, 0.34 - p.lamp * 0.1)} />;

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
    // A newcomer is first seen a little way below the place they are heading for.
    if (t.value < 0.05) w.value = Math.max(0.015, to - 0.24);
    const time = T.walk * (0.22 + Math.abs(to - w.value));
    w.value = withTiming(to, { duration: time, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });
    going.value = withSequence(withTiming(1, { duration: 260, reduceMotion: ReduceMotion.Never }), withDelay(Math.max(0, time - 720), withTiming(0, { duration: 420, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, calm]);
  const facing = useDerivedValue(() => {
    const ahead = interpolate(Math.min(1, w.value + 0.012), AT, XS) - interpolate(Math.max(0, w.value - 0.012), AT, XS);
    return Math.max(-1, Math.min(1, ahead / 2.2));
  });
  const place = useAnimatedStyle(() => {
    const step = Math.abs(Math.cos(w.value * BEAT)) * 0.4 * going.value;
    const size = interpolate(w.value, [0, 1], [1.12, 0.84]);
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
  const beat = useDerivedValue(() => w.value * BEAT);
  const covered = useDerivedValue(() => Math.max(0, (walkedBox.y + walkedBox.h - interpolate(w.value, AT, YS)) / walkedBox.h));
  const warm = useAnimatedStyle(() => ({ opacity: easeOut(t.value) }));
  if (!shown) return null;
  return <Group><Holder style={warm}><Unroll box={walkedBox} u={covered}>{walkedWay}</Unroll></Holder><Holder style={place}><Person who="walker" beat={beat} going={going} />{evening ? <WalkerLight dusk={dusk} /> : null}</Holder></Group>;
});

const WalkerLight = memo(function WalkerLight({ dusk }: { dusk: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: easeOut(span(dusk.value, EVENING.walker[0], EVENING.walker[1])) }));
  return <Sprite local box={lanternBox} style={style}>{lantern}</Sprite>;
});
