// Shared pieces of the plan: things that unfold like leaves, sets that sprout in order, and the vine they grow on.
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { PlannedSet } from '../model';
import { layout as L, motion, space } from '../tokens';
import { Txt, useGardenUi } from '../ui';
import { plan as P, planMotion as M } from './plantokens';

/** Corners in the order top left, top right, bottom right, bottom left. */
export function corners([tl, tr, br, bl]: readonly number[]): ViewStyle {
  return { borderTopLeftRadius: tl, borderTopRightRadius: tr, borderBottomRightRadius: br, borderBottomLeftRadius: bl };
}

/** Opens from where it is attached, like a leaf from its stem. Readable and tappable from the first frame. */
export function Unfold({ children, from = 'left top', turn = 0, delay = 0, style }: { children: ReactNode; from?: string; turn?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useGardenUi();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    at.value = reduceMotion ? 1 : withDelay(delay, withSpring(1, { ...M.unfold, reduceMotion: ReduceMotion.Never }));
  }, [at, delay, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - at.value) * turn}deg` }, { scaleX: 0.92 + 0.08 * at.value }, { scaleY: 0.7 + 0.3 * at.value }] }));
  return <Reanimated.View style={[{ transformOrigin: from }, style, moved]}>{children}</Reanimated.View>;
}

/** Comes up out of the ground once the view has stopped moving, so nothing planted in it hangs in the air on the way. */
export function Planted({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useGardenUi();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    at.value = reduceMotion ? 1 : withDelay(motion.camera - M.planted.early, withTiming(1, { duration: M.planted.rise, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }));
  }, [at, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ opacity: at.value, transform: [{ translateY: (1 - at.value) * M.planted.depth }] }));
  return <Reanimated.View pointerEvents="box-none" style={[style, moved]}>{children}</Reanimated.View>;
}

/** What lies below something that has just opened is pushed along, one after another, and settles. `folding` settles upwards. */
export function Pushed({ by, order, folding, children, style }: { by: number; order: number; folding?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useGardenUi();
  const y = useSharedValue(0);
  const seen = useRef(by);
  useEffect(() => {
    if (seen.current === by) return;
    seen.current = by;
    if (reduceMotion || order <= 0) { y.value = 0; return; }
    y.value = folding ? -P.row.push : P.row.push;
    y.value = withDelay(order * P.row.pushStep, withSpring(0, { ...M.push, reduceMotion: ReduceMotion.Never }));
  }, [by, folding, order, reduceMotion, y]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Reanimated.View style={[style, moved]}>{children}</Reanimated.View>;
}

/** Every set, side by side: leaves in a row, each a touch taller than the last. The numbers are there at once. */
export function SetSteps({ sets }: { sets: readonly PlannedSet[] }) {
  const { large } = useGardenUi();
  const same = sets.every((set) => set.load === sets[0]?.load);
  // A long word such as Bodyweight is said once for all of them, so three sets always fit side by side.
  const once = same && !/\d/.test(sets[0]?.load ?? '');
  return (
    <View style={s.steps}>
      {once ? <Txt role="label" tone="soft">{`${sets[0]?.load}, every set`}</Txt> : null}
      <View style={[s.sets, large && s.wrap]} accessibilityRole="list" accessibilityLabel="Sets">
        {sets.map((set, i) => <SetLeaf key={i} set={set} index={i} load={!once} />)}
      </View>
    </View>
  );
}

function SetLeaf({ set, index, load }: { set: PlannedSet; index: number; load: boolean }) {
  const { color, clear, reduceMotion, large } = useGardenUi();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    at.value = reduceMotion ? 1 : withDelay(index * P.set.step, withSpring(1, { ...M.sprout, reduceMotion: ReduceMotion.Never }));
  }, [at, index, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: 0.84 + 0.16 * at.value }, { rotate: `${(1 - at.value) * -3}deg` }] }));
  const flip = index % 2 === 1;
  const [, number, unit] = /^(\d+)\s*(.*)$/.exec(set.reps) ?? ['', set.reps, ''];
  return (
    <Reanimated.View accessible accessibilityLabel={`Set ${index + 1}: ${set.reps}, ${set.load}`}
      style={[s.set, large && s.setWide, corners(flip ? [P.set.tight, P.set.round, P.set.tight, P.set.round] : [P.set.round, P.set.tight, P.set.round, P.set.tight]), {
        backgroundColor: color.chosen, borderColor: clear ? color.chosenEdge : 'transparent', paddingVertical: P.set.padY + index * P.set.grow, transformOrigin: 'left bottom',
      }, moved]}>
      <Txt role="small" tone="soft" align="center">{`Set ${index + 1}`}</Txt>
      <Txt role="heading" align="center">{number}</Txt>
      <Txt role="small" align="center">{unit}</Txt>
      {load ? <Txt role="label" align="center">{set.load}</Txt> : null}
    </Reanimated.View>
  );
}

/** A second choice in smaller letters. Its target is still full size. */
export function LinkButton({ label, onPress, outlined, testID, hint }: { label: string; onPress: () => void; outlined?: boolean; testID?: string; hint?: string }) {
  const { color } = useGardenUi();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} onPress={onPress}
      style={({ pressed }) => [s.link, outlined && s.linkOutlined, { borderColor: outlined ? color.onEarth : 'transparent', backgroundColor: pressed ? color.earthLight : 'transparent' }]}>
      <Txt role="label" tone="earth" align="center" style={outlined ? undefined : s.underline}>{label}</Txt>
    </Pressable>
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

const AnimatedPath = Reanimated.createAnimatedComponent(Path);

/** One stretch of vine, as long as the slip beside it. `grows` draws it from the ground down when the screen opens. */
export function VineStem({ height, width, sway, weight = P.row.stem, top = 0, grows }: { height: number; width: number; sway: number; weight?: number; top?: number; grows?: boolean }) {
  const { color, reduceMotion } = useGardenUi();
  const at = useSharedValue(grows && !reduceMotion ? 0 : 1);
  const ready = height > 2;
  useEffect(() => {
    if (!grows || !ready) return;
    at.value = reduceMotion ? 1 : withTiming(1, { duration: motion.stem, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [at, grows, ready, reduceMotion]);
  const length = height * 1.12;
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - at.value) }), [length]);
  if (!ready) return null;
  const c = width / 2;
  const d = `M${c} 0 C${c + sway} ${height * 0.3} ${c - sway} ${height * 0.7} ${c} ${height}`;
  return (
    <Svg width={width} height={height} style={[s.over, { top }]} pointerEvents="none">
      <AnimatedPath d={d} stroke={color.stem} strokeWidth={weight} fill="none" strokeDasharray={length} animatedProps={drawn} />
    </Svg>
  );
}

const s = StyleSheet.create({
  over: { position: 'absolute', left: 0, top: 0 },
  steps: { gap: space.s6 },
  sets: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s6 },
  wrap: { flexWrap: 'wrap' },
  set: { flex: 1, paddingHorizontal: P.set.padX, borderWidth: P.hair },
  setWide: { flex: 0, flexGrow: 1, minWidth: P.set.wide },
  link: { minHeight: L.target, paddingHorizontal: space.s4, paddingVertical: space.s8, borderRadius: P.link.radius, borderWidth: P.hair, alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
  linkOutlined: { paddingHorizontal: P.link.padX },
  underline: { textDecorationLine: 'underline' },
});
