// Shared pieces of the plan: things that unfold like leaves, sets that sprout in order, and the vine they grow on.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { PlannedSet } from '../model';
import { space } from '../tokens';
import { Txt, useGardenUi } from '../ui';
import { plan as P, planMotion as M } from './plantokens';

/** Corners in the order top left, top right, bottom right, bottom left. */
export function corners([tl, tr, br, bl]: readonly number[]): ViewStyle {
  return { borderTopLeftRadius: tl, borderTopRightRadius: tr, borderBottomRightRadius: br, borderBottomLeftRadius: bl };
}

/** Opens from where it is attached, like a leaf from its stem. Readable and tappable from the first frame. */
export function Unfold({ children, from = 'left top', turn = -5, delay = 0, style }: { children: ReactNode; from?: string; turn?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useGardenUi();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    at.value = reduceMotion ? 1 : withDelay(delay, withSpring(1, { ...M.unfold, reduceMotion: ReduceMotion.Never }));
  }, [at, delay, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - at.value) * turn}deg` }, { scaleX: 0.8 + 0.2 * at.value }, { scaleY: 0.62 + 0.38 * at.value }] }));
  return <Reanimated.View style={[{ transformOrigin: from }, style, moved]}>{children}</Reanimated.View>;
}

/** Slips below a leaf that has just opened are pushed along the vine, one after another, and settle. */
export function Pushed({ by, order, children, style }: { by: number; order: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useGardenUi();
  const y = useSharedValue(0);
  const seen = useRef(by);
  useEffect(() => {
    if (seen.current === by) return;
    seen.current = by;
    if (reduceMotion || order <= 0) { y.value = 0; return; }
    y.value = P.row.push;
    y.value = withDelay(order * P.row.pushStep, withSpring(0, { ...M.push, reduceMotion: ReduceMotion.Never }));
  }, [by, order, reduceMotion, y]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Reanimated.View style={[style, moved]}>{children}</Reanimated.View>;
}

/** Every set, side by side: leaves on one stem, each a touch bigger than the last. The numbers are there at once. */
export function SetSteps({ sets }: { sets: readonly PlannedSet[] }) {
  return (
    <View style={s.sets} accessibilityRole="list" accessibilityLabel="Sets">
      {sets.map((set, i) => <SetLeaf key={i} set={set} index={i} />)}
    </View>
  );
}

function SetLeaf({ set, index }: { set: PlannedSet; index: number }) {
  const { color, clear, reduceMotion } = useGardenUi();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    at.value = reduceMotion ? 1 : withDelay(index * P.set.step, withSpring(1, { ...M.sprout, reduceMotion: ReduceMotion.Never }));
  }, [at, index, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: 0.7 + 0.3 * at.value }, { rotate: `${(1 - at.value) * -9}deg` }] }));
  const flip = index % 2 === 1;
  return (
    <Reanimated.View accessible accessibilityLabel={`Set ${index + 1}: ${set.reps}, ${set.load}`}
      style={[s.set, corners(flip ? [P.set.tight, P.set.round, P.set.tight, P.set.round] : [P.set.round, P.set.tight, P.set.round, P.set.tight]), {
        backgroundColor: color.chosen, borderColor: clear ? color.chosenEdge : 'transparent', paddingVertical: P.set.padY + index * P.set.grow / 2, transformOrigin: 'left bottom',
      }, moved]}>
      <Txt role="small" tone="soft">{`Set ${index + 1}`}</Txt>
      <Txt role="strong">{set.reps}</Txt>
      <Txt role="small">{set.load}</Txt>
    </Reanimated.View>
  );
}

const LEAF = 'M4 22 C5 9 17 2 40 4 C41 24 31 38 16 38 C8 38 3 31 4 22 Z';
const VEIN = 'M8 33 C14 24 22 16 33 10 M16 25 L15 15 M20 21 L29 23';

/** A leaf on the vine. Turned leaves face the other way so no two neighbours match. */
export function VineLeaf({ size, flip, on }: { size: number; flip?: boolean; on?: boolean }) {
  const { color, clear } = useGardenUi();
  return (
    <Svg width={size} height={size} viewBox="0 0 44 42">
      <Path d={LEAF} fill={on ? color.leaf : color.leafLight} transform={flip ? 'translate(44 0) scale(-1 1)' : undefined} />
      {clear ? null : <Path d={VEIN} stroke={on ? color.leafVein : color.leaf} strokeWidth={2} strokeLinecap="round" fill="none" transform={flip ? 'translate(44 0) scale(-1 1)' : undefined} />}
    </Svg>
  );
}

/** One stretch of vine, as long as the slip beside it. */
export function VineStem({ height, width, sway, weight = P.row.stem, x = 0.5 }: { height: number; width: number; sway: number; weight?: number; x?: number }) {
  const { color } = useGardenUi();
  if (height < 2) return null;
  const c = width * x;
  const d = `M${c} 0 C${c + sway} ${height * 0.3} ${c - sway} ${height * 0.7} ${c} ${height}`;
  return <Svg width={width} height={height} style={s.over} pointerEvents="none"><Path d={d} stroke={color.stem} strokeWidth={weight} strokeLinecap="butt" fill="none" /></Svg>;
}

const s = StyleSheet.create({
  over: { position: 'absolute', left: 0, top: 0 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: space.s6 },
  set: { minWidth: P.set.minW, flexGrow: 1, flexShrink: 1, paddingHorizontal: P.set.padX, borderWidth: P.hair },
});
