// A movement as the plan shows it: the ON4 person doing exactly the named version, as far as it goes, with whatever
// is used drawn in: a cushion on the seat, a counter, a wall behind, a band, a cable or a kettlebell.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedProps, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { Person } from '../person';
import type { FigureMove, PlanMove } from '../plan';
import { BONES, BOX, CLIPS, joint, poseAt } from '../poses';
import { person as c } from '../tokens';
import { softEase } from '../ui';
import { paint } from './later.tokens';

const AG = Reanimated.createAnimatedComponent(Path);

/** The near hand, solved the same way the person solves it, and the back of the shoulders. */
function hand(move: FigureMove, t: number): [number, number, number, number] {
  'worklet';
  const p = poseAt(CLIPS[move], t);
  const lean = (p[2] * Math.PI) / 180;
  const trunk = BONES.torso * (1 - Math.max(0, Math.min(1, Math.abs(p[2] - 3) / 36)) * 0.045);
  const sx = p[0] + Math.sin(lean) * trunk, sy = p[1] - Math.cos(lean) * trunk + 6;
  const j = joint(sx, sy, sx + p[4], sy - 6 + p[5], BONES.upper, BONES.fore, 1);
  return [j[2], j[3], sx - 16, sy + 12];
}
/** Where a band or a cable is fixed: a closed door, a pulley, or behind the person's own back when they press. */
const DOOR = 284, PULLEY: readonly [number, number] = [262, 116];

export function MoveFigure({ move, size, reduce, still = false, label }: { move: PlanMove; size: number; reduce: boolean; still?: boolean; label?: string }) {
  const [low, high] = move.range;
  const quiet = reduce || still;
  const rest = low + (high - low) * (move.figure === 'stand' ? 0.5 : 0.9);
  const t = useSharedValue(quiet ? rest : low);
  useEffect(() => {
    cancelAnimation(t);
    if (quiet) { t.value = rest; return undefined; }
    // A shorter path takes less time, and a slower version really is slower.
    const half = (CLIPS[move.figure].cycleMs / 2) * (0.55 + Math.abs(high - low) * 0.45);
    const go = (to: number, wait: number) => withDelay(wait, withTiming(to, { duration: half * 0.8, easing: softEase, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    t.value = low;
    t.value = withRepeat(withSequence(go(high, half * 0.25), go(low, half * 0.2)), -1, false, undefined, ReduceMotion.Never);
    return () => cancelAnimation(t);
  }, [t, quiet, rest, low, high, move.figure]);
  const press = move.range[0] > move.range[1];
  return (
    <Framed size={size} label={label} behind={<Behind move={move} />} front={<>
      {move.prop === 'band' || move.prop === 'cable' ? <Tether t={t} move={move.figure} back={press} to={move.prop === 'band' ? [DOOR, 116] : PULLEY} color={move.prop === 'band' ? paint.band : paint.cable} width={move.prop === 'band' ? 5.5 : 3} /> : null}
      {move.held === 'kettlebell' ? <Bell t={t} move={move.figure} /> : null}
    </>}>
      <Person move={move.figure} size={size} t={t} reduce={reduce} weight={move.held === 'dumbbell'} />
    </Framed>
  );
}
function Framed({ size, label, behind, front, children }: { size: number; label?: string; behind: ReactNode; front: ReactNode; children: ReactNode }) {
  const h = (BOX.h * size) / BOX.w;
  const svg = { width: size, height: h, viewBox: `0 0 ${BOX.w} ${BOX.h}`, style: StyleSheet.absoluteFill };
  return (
    <View style={{ width: size, height: h }} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}>
      <Svg {...svg}>{behind}</Svg>
      {children}
      <Svg {...svg}>{front}</Svg>
    </View>
  );
}
function Behind({ move }: { move: PlanMove }) {
  switch (move.prop) {
    case 'cushion': return <><Rect x={70} y={227} width={78} height={19} rx={7} fill={paint.cushion} /><Path d="M80 236.5H138" stroke={paint.cushionEdge} strokeWidth={2.5} strokeLinecap="round" /></>;
    // The hands rest on top of it; a march keeps one hand near it.
    case 'counter': return move.figure === 'march' ? <Counter x={176} y={154} w={100} /> : <Counter x={206} y={151} w={88} />;
    case 'wall': return <Rect x={98} y={20} width={15} height={284} rx={3} fill={paint.wall} />;
    case 'cable': return <><Rect x={272} y={54} width={15} height={250} rx={4} fill={paint.counter} /><Rect x={246} y={296} width={48} height={8} rx={3} fill={paint.counter} /><Circle cx={PULLEY[0] + 6} cy={PULLEY[1]} r={9} fill={paint.counterTop} stroke={paint.cable} strokeWidth={3} /></>;
    case 'band': return move.range[0] > move.range[1] ? null : <><Rect x={DOOR - 3} y={20} width={13} height={284} rx={2} fill={paint.post} /><Rect x={DOOR - 9} y={109} width={9} height={14} rx={3} fill={paint.cable} /></>;
    default: return null;
  }
}
function Counter({ x, y, w }: { x: number; y: number; w: number }) {
  return <><Rect x={x + 6} y={y + 8} width={w - 12} height={BOX.ground - y - 6} rx={4} fill={paint.counter} /><Path d={`M${x + w / 2} ${y + 24}V${BOX.ground - 10}`} stroke={paint.counterTop} strokeOpacity={0.5} strokeWidth={2} /><Rect x={x} y={y} width={w} height={10} rx={3} fill={paint.counterTop} stroke={paint.counter} strokeWidth={2} /></>;
}
function Tether({ t, move, to, back, color, width }: { t: SharedValue<number>; move: FigureMove; to: readonly [number, number]; back: boolean; color: string; width: number }) {
  const [tx, ty] = to;
  const props = useAnimatedProps(() => { const [x, y, bx, by] = hand(move, t.value); return { d: `M${x.toFixed(1)} ${y.toFixed(1)}L${(back ? bx : tx).toFixed(1)} ${(back ? by : ty).toFixed(1)}` }; }, [move, tx, ty, back]);
  return <AG animatedProps={props} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" />;
}
const bell = (x: number, y: number) => { 'worklet'; return `M${(x - 15).toFixed(1)} ${(y + 24).toFixed(1)}a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z`; };
const handle = (x: number, y: number) => { 'worklet'; return `M${(x - 9).toFixed(1)} ${(y + 15).toFixed(1)}L${(x - 8).toFixed(1)} ${(y + 1).toFixed(1)}H${(x + 8).toFixed(1)}L${(x + 9).toFixed(1)} ${(y + 15).toFixed(1)}`; };
function Bell({ t, move }: { t: SharedValue<number>; move: FigureMove }) {
  const body = useAnimatedProps(() => { const [x, y] = hand(move, t.value); return { d: bell(x, y) }; }, [move]);
  const grip = useAnimatedProps(() => { const [x, y] = hand(move, t.value); return { d: handle(x, y) }; }, [move]);
  return <><AG animatedProps={grip} stroke={c.iron} strokeWidth={6} strokeLinejoin="round" fill="none" /><AG animatedProps={body} fill={c.iron} /></>;
}

/** Each movement at the moment that can be nothing else: how far along it is, and which part of the picture to show. */
const MOMENT: Record<FigureMove, readonly [at: number, x: number, y: number, across: number]> = {
  stand: [0.52, 136, 194, 238], reach: [1, 148, 150, 292], hinge: [1, 162, 190, 236], push: [1, 160, 150, 250], row: [1, 168, 168, 236], calf: [1, 190, 206, 208],
  march: [1, 176, 176, 256], squat: [1, 172, 190, 236], pull: [1, 170, 126, 220], tiptoe: [1, 188, 206, 208], stretch: [1, 166, 118, 262],
};
/** A small round picture of a movement. What is held is drawn larger than life, so it can be told at a glance. */
export function MoveMark({ move, size }: { move: PlanMove; size: number }) {
  const [at, x, y, across] = MOMENT[move.figure];
  const [low, high] = move.range;
  // A band or a cable reads best long; everything else at the far end of the version that is asked for.
  const turn = move.prop === 'band' || move.prop === 'cable' ? 0.55 : move.range[0] > move.range[1] ? 0 : Math.max(low, Math.min(high, at));
  const t = useSharedValue(turn);
  useEffect(() => { t.value = turn; }, [t, turn]);
  const k = size / (move.prop === 'cable' || (move.prop === 'band' && low < high) ? 262 : across), wide = BOX.w * k;
  const [hx, hy, bx, by] = hand(move.figure, turn), big = 1.55;
  const cx = move.prop === 'cable' || (move.prop === 'band' && low < high) ? 190 : x;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: size / 2 - cx * k, top: size / 2 - y * k }}>
      <Framed size={wide} behind={<Behind move={move} />} front={<>
        {move.prop === 'band' || move.prop === 'cable' ? <Path d={low > high ? `M${hx} ${hy}L${bx} ${by}` : `M${hx} ${hy}L${move.prop === 'band' ? DOOR : PULLEY[0]} 116`} stroke={move.prop === 'band' ? paint.band : paint.cable} strokeWidth={move.prop === 'band' ? 9 : 6} strokeLinecap="round" /> : null}
        {move.held === 'dumbbell' ? <G transform={`translate(${hx} ${hy}) scale(${big})`}><Rect x={-10} y={-3} width={20} height={6} fill={c.iron} /><Rect x={-20} y={-11} width={11} height={22} rx={3.5} fill={c.iron} /><Rect x={9} y={-11} width={11} height={22} rx={3.5} fill={c.iron} /></G> : null}
        {move.held === 'kettlebell' ? <G transform={`translate(${hx} ${hy}) scale(${big}) translate(${-hx} ${-hy})`}><Path d={handle(hx, hy)} stroke={c.iron} strokeWidth={6} strokeLinejoin="round" fill="none" /><Path d={bell(hx, hy)} fill={c.iron} /></G> : null}
      </>}>
        <Person move={move.figure} size={wide} t={t} reduce playing={false} />
      </Framed>
    </View>
  );
}
