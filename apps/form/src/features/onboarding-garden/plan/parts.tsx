// Shared pieces of the plan: sheets that open from their top edge, sets side by side, and the stem that movements grow on.
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { PlannedSet } from '../model';
import { layout as L, motion, space } from '../tokens';
import { Txt, useGardenUi } from '../ui';
import { plan as P, planMotion as M } from './plantokens';

/** Opens downwards from the edge it hangs on. Readable and tappable from the first frame. */
export function Unfold({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useGardenUi();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    at.value = reduceMotion ? 1 : withTiming(1, { duration: M.unfold.duration, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
  }, [at, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ scaleY: M.unfold.from + (1 - M.unfold.from) * at.value }] }));
  return <Reanimated.View style={[s.hung, style, moved]}>{children}</Reanimated.View>;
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

/** What lies below something that has just opened moves along, one after another, and settles. `folding` settles upwards. */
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

/** Keeps room for the longest of several lines while showing one of them, so changing the words never moves the picture. */
export function Steady({ lines, shown, ...rest }: { lines: readonly string[]; shown: number } & Omit<ComponentProps<typeof Txt>, 'children'>) {
  return (
    <View style={s.steady} accessibilityLiveRegion="polite">
      {lines.map((line, i) => (
        <View key={line} style={[s.steadyLine, i !== shown && s.unseen]} aria-hidden={i !== shown} importantForAccessibility={i === shown ? 'auto' : 'no-hide-descendants'}>
          <Txt {...rest} testID={i === shown ? rest.testID : undefined}>{line}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Every set, side by side. The numbers are there at once. */
export function SetSteps({ sets }: { sets: readonly PlannedSet[] }) {
  const { large } = useGardenUi();
  const same = sets.every((set) => set.load === sets[0]?.load);
  // A long word such as Bodyweight is said once for all of them, so three sets always fit side by side.
  const once = same && !/\d/.test(sets[0]?.load ?? '');
  return (
    <View style={s.steps}>
      {once ? <Txt role="label" tone="soft">{`${sets[0]?.load}, every set`}</Txt> : null}
      <View style={[s.sets, large && s.wrap]} accessibilityRole="list" accessibilityLabel="Sets">
        {sets.map((set, i) => <SetStep key={i} set={set} index={i} load={!once} />)}
      </View>
    </View>
  );
}

function SetStep({ set, index, load }: { set: PlannedSet; index: number; load: boolean }) {
  const { color, clear, reduceMotion, large } = useGardenUi();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    at.value = reduceMotion ? 1 : withDelay(index * P.set.step, withTiming(1, { duration: M.sprout.duration, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }));
  }, [at, index, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * P.set.rise }] }));
  const [, number, unit] = /^(\d+)\s*(.*)$/.exec(set.reps) ?? ['', set.reps, ''];
  return (
    <Reanimated.View accessible accessibilityLabel={`Set ${index + 1}: ${set.reps}, ${set.load}`}
      style={[s.set, large && s.setWide, { backgroundColor: color.paper, borderColor: clear ? color.ink : color.seedEdge }, moved]}>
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

const LEAF = 'M2 40 C5 25 17 9 40 3 C38 23 24 37 2 40 Z';
const RIB = 'M3 39 C14 30 24 19 34 9';

/** A small, slender leaf whose stalk meets the stem. Turned leaves grow from the other side. */
export function VineLeaf({ size, flip, on }: { size: number; flip?: boolean; on?: boolean }) {
  const { color } = useGardenUi();
  return (
    <Svg width={size} height={size} viewBox="0 0 42 42">
      <Path d={LEAF} fill={on ? color.stem : color.leaf} transform={flip ? 'translate(42 0) scale(-1 1)' : undefined} />
      <Path d={RIB} stroke={color.leafVein} strokeWidth={1.8} strokeLinecap="round" fill="none" transform={flip ? 'translate(42 0) scale(-1 1)' : undefined} />
    </Svg>
  );
}

/** One line on the stem: a leaf beside its words. `last` ends the stem at its own leaf. */
export function StemRow({ children, order, first, last, on, bare, grows, minHeight = P.row.minHeight }: {
  children: ReactNode; order: number; first?: boolean; last: boolean; on?: boolean; bare?: boolean; grows?: boolean; minHeight?: number;
}) {
  const [height, setHeight] = useState(0);
  const { color } = useGardenUi();
  const flip = order % 2 === 1;
  const above = first ? P.slip.top : 0;
  return (
    <View style={s.row} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <View style={s.gutter}>
        <VineStem height={last ? minHeight / 2 : height + above} width={P.row.gutter} sway={P.row.sway * (flip ? 1 : -1)} top={-above} grows={grows} order={order} />
        <View style={[s.mark, { height: minHeight }]}>
          {bare ? <View style={[s.bud, { backgroundColor: color.stem }]} />
            : <View style={{ transform: [{ translateX: (flip ? -1 : 1) * P.row.leaf / 2 }, { translateY: -P.row.leaf / 2 }] }}><VineLeaf size={P.row.leaf} flip={flip} on={on} /></View>}
        </View>
      </View>
      <View style={s.fill}>{children}</View>
    </View>
  );
}

const AnimatedPath = Reanimated.createAnimatedComponent(Path);

/** One stretch of stem, as long as the words beside it. `grows` draws it when the screen opens, one stretch after another. */
function VineStem({ height, width, sway, top, grows, order }: { height: number; width: number; sway: number; top: number; grows?: boolean; order: number }) {
  const { color, reduceMotion } = useGardenUi();
  const at = useSharedValue(grows && !reduceMotion ? 0 : 1);
  const ready = height > 2;
  useEffect(() => {
    if (!grows || !ready) return;
    at.value = reduceMotion ? 1 : withDelay(order * M.sprout.duration / 2, withTiming(1, { duration: M.sprout.duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never }));
  }, [at, grows, order, ready, reduceMotion]);
  const length = height * 1.05;
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - at.value) }), [length]);
  if (!ready) return null;
  const c = width / 2;
  return (
    <Svg width={width} height={height} style={[s.over, { top }]} pointerEvents="none">
      <AnimatedPath d={`M${c} 0 C${c + sway} ${height * 0.33} ${c + sway} ${height * 0.67} ${c} ${height}`} stroke={color.stem} strokeWidth={P.row.stem} fill="none" strokeDasharray={length} animatedProps={drawn} />
    </Svg>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  hung: { transformOrigin: 'center top' },
  steady: { flexDirection: 'row', overflow: 'hidden' },
  /** Every line lies on the same spot, and the row is as tall as the tallest. */
  steadyLine: { width: P.steady.width, marginRight: P.steady.giveBack },
  unseen: { opacity: 0 },
  over: { position: 'absolute', left: 0, top: 0 },
  row: { flexDirection: 'row' },
  gutter: { width: P.row.gutter, marginLeft: -space.s6 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  bud: { width: P.cue.dot + space.s2, height: P.cue.dot + space.s2, borderRadius: P.cue.dot },
  steps: { gap: space.s6 },
  sets: { flexDirection: 'row', gap: space.s6 },
  wrap: { flexWrap: 'wrap' },
  set: { flex: 1, paddingHorizontal: P.set.padX, paddingVertical: P.set.padY, borderWidth: P.hair, borderRadius: P.set.radius },
  setWide: { flex: 0, flexGrow: 1, minWidth: P.set.wide },
  link: { minHeight: L.target, paddingHorizontal: space.s4, paddingVertical: space.s8, borderRadius: P.link.radius, borderWidth: P.hair, alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
  linkOutlined: { paddingHorizontal: P.link.padX },
  underline: { textDecorationLine: 'underline' },
});
