// A movement as the plan shows it: the ON4 person doing exactly the named version, as far as it goes, with whatever
// is used drawn in: a cushion on the seat, a counter to hold, a band, a cable or a kettlebell.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedProps, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { Person } from '../person';
import type { FigureMove, PlanMove } from '../plan';
import { BONES, BOX, CLIPS, joint, poseAt } from '../poses';
import { person as c } from '../tokens';
import { softEase } from '../ui';
import { paint } from './later.tokens';

const AG = Reanimated.createAnimatedComponent(Path);

/** The near hand, solved the same way the person solves it. */
function hand(move: FigureMove, t: number): [number, number] {
  'worklet';
  const p = poseAt(CLIPS[move], t);
  const lean = (p[2] * Math.PI) / 180;
  const trunk = BONES.torso * (1 - Math.max(0, Math.min(1, Math.abs(p[2] - 3) / 36)) * 0.045);
  const sx = p[0] + Math.sin(lean) * trunk, sy = p[1] - Math.cos(lean) * trunk + 6;
  const j = joint(sx, sy, sx + p[4], sy - 6 + p[5], BONES.upper, BONES.fore, 1);
  return [j[2], j[3]];
}
export function MoveFigure({ move, size, reduce, still = false, label }: { move: PlanMove; size: number; reduce: boolean; still?: boolean; label?: string }) {
  const [low, high] = move.range;
  const quiet = reduce || still;
  const rest = low + (high - low) * (move.figure === 'stand' ? 0.5 : 0.9);
  const t = useSharedValue(quiet ? rest : low);
  useEffect(() => {
    cancelAnimation(t);
    if (quiet) { t.value = rest; return undefined; }
    const half = (CLIPS[move.figure].cycleMs / 2) * (0.55 + (high - low) * 0.45);
    const go = (to: number, wait: number) => withDelay(wait, withTiming(to, { duration: half * 0.8, easing: softEase, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    t.value = low;
    t.value = withRepeat(withSequence(go(high, half * 0.25), go(low, half * 0.2)), -1, false, undefined, ReduceMotion.Never);
    return () => cancelAnimation(t);
  }, [t, quiet, rest, low, high, move.figure]);
  const h = (BOX.h * size) / BOX.w;
  const svg = { width: size, height: h, viewBox: `0 0 ${BOX.w} ${BOX.h}`, style: StyleSheet.absoluteFill };
  return (
    <View style={{ width: size, height: h }} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}>
      <Svg {...svg}>
        {move.prop === 'cushion' ? <><Rect x={70} y={227} width={78} height={19} rx={9} fill={paint.cushion} /><Path d="M80 236.5H138" stroke={paint.cushionEdge} strokeWidth={3} strokeLinecap="round" /></> : null}
        {move.prop === 'counter' ? <Counter x={176} y={154} w={100} /> : null}
        {move.prop === 'cable' ? <><Rect x={272} y={96} width={15} height={208} rx={7} fill={paint.counter} /><Circle cx={279} cy={236} r={13} fill={paint.counterTop} stroke={paint.cable} strokeWidth={4} /></> : null}
      </Svg>
      <Person move={move.figure} size={size} t={t} reduce={reduce} weight={move.held === 'dumbbell'} />
      <Svg {...svg}>
        {move.prop === 'band' || move.prop === 'cable' ? <Tether t={t} move={move.figure} to={move.prop === 'band' ? [168, 296] : [266, 236]} color={move.prop === 'band' ? paint.band : paint.cable} width={move.prop === 'band' ? 6 : 3.5} /> : null}
        {move.held === 'kettlebell' ? <Bell t={t} move={move.figure} /> : null}
      </Svg>
    </View>
  );
}
function Counter({ x, y, w }: { x: number; y: number; w: number }) {
  return <><Rect x={x + 6} y={y + 8} width={w - 12} height={BOX.ground - y - 6} rx={9} fill={paint.counter} /><Rect x={x} y={y} width={w} height={13} rx={6.5} fill={paint.counterTop} stroke={paint.counter} strokeWidth={2.5} /></>;
}
function Tether({ t, move, to, color, width }: { t: SharedValue<number>; move: FigureMove; to: readonly [number, number]; color: string; width: number }) {
  const [tx, ty] = to;
  const props = useAnimatedProps(() => { const [x, y] = hand(move, t.value); return { d: `M${x.toFixed(1)} ${y.toFixed(1)}L${tx} ${ty}` }; }, [move, tx, ty]);
  return <AG animatedProps={props} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" />;
}
function Bell({ t, move }: { t: SharedValue<number>; move: FigureMove }) {
  const body = useAnimatedProps(() => { const [x, y] = hand(move, t.value); return { d: `M${(x - 15).toFixed(1)} ${(y + 24).toFixed(1)}a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z` }; }, [move]);
  const grip = useAnimatedProps(() => { const [x, y] = hand(move, t.value); return { d: `M${(x - 9).toFixed(1)} ${(y + 15).toFixed(1)}L${(x - 8).toFixed(1)} ${(y + 1).toFixed(1)}H${(x + 8).toFixed(1)}L${(x + 9).toFixed(1)} ${(y + 15).toFixed(1)}` }; }, [move]);
  return <><AG animatedProps={grip} stroke={c.iron} strokeWidth={6} strokeLinejoin="round" fill="none" /><AG animatedProps={body} fill={c.iron} /></>;
}
