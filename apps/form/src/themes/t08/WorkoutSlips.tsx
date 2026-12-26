// The sets of one exercise as loose slips of paper, side by side: pencilled until done, then written in ink and stamped.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { loadText, repsText, setText } from '../core/library';
import type { SessionItem, SessionSet } from '../core/model';
import { areaColor, areaPaint, blot, c, Doodle, jitter, PaperCard, PencilCircle, Reveal, sp, Stamp, Tap, Txt, useBox, useMotion } from './kit';
import { stroke } from './ease';
import { WRITE_MS } from './WorkoutParts';

const SLIP = sp[96];

export function Slips({ item, at, compact, onPick }: { item: SessionItem; /** The set being done, or null while resting. */ at: number | null; compact: boolean; onPick: (set: number) => void }) {
  const row = useRef<ScrollView | null>(null);
  const { reduceMotion } = useMotion();
  const [wide, setWide] = useState(0);
  /** Middle of each slip along the row, once laid out. */
  const [middles, setMiddles] = useState<readonly number[]>([]);
  const first = useRef(true);
  const middle = at === null ? undefined : middles[at];
  // The chosen slip is always wholly in view, in the middle of the row where there is more to see on either side.
  useEffect(() => {
    if (middle === undefined || !wide) return;
    row.current?.scrollTo({ x: Math.max(0, middle - wide / 2), animated: !first.current && !reduceMotion });
    first.current = false;
  }, [middle, wide, reduceMotion]);
  return (
    <ScrollView ref={row} horizontal onLayout={(event) => setWide(event.nativeEvent.layout.width)} showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={[styles.row, compact ? styles.rowShort : null]}>
      {item.sets.map((set, n) => (
        <View key={n} onLayout={(event) => { const { x, width } = event.nativeEvent.layout; setMiddles((old) => (Math.abs((old[n] ?? 0) - x - width / 2) < 1 ? old : Object.assign([...old], { [n]: x + width / 2 }))); }}>
          <Reveal index={n} tilt={n % 2 ? -3 : 3} rise={sp[10]}>
            <Slip item={item} set={set} n={n} here={n === at} compact={compact} onPress={() => onPick(n)} />
          </Reveal>
        </View>
      ))}
    </ScrollView>
  );
}

function Slip({ item, set, n, here, compact, onPress }: { item: SessionItem; set: SessionSet; n: number; here: boolean; compact: boolean; onPress: () => void }) {
  const { reduceMotion } = useMotion();
  const [box, onLayout] = useBox();
  const color = areaColor(item.exerciseId);
  const { done } = set;
  const pen = useSharedValue(1);
  const knock = useSharedValue(0);
  const was = useRef(done);
  const [stamped, setStamped] = useState(done);
  useEffect(() => {
    const fresh = done && !was.current;
    was.current = done;
    if (!fresh || reduceMotion) { pen.value = 1; setStamped(done); return undefined; }
    pen.value = 0;
    pen.value = withTiming(1, { duration: WRITE_MS, easing: stroke });
    knock.value = withDelay(WRITE_MS + 120, withSequence(withTiming(1, { duration: 40 }), withTiming(-0.6, { duration: 60 }), withTiming(0, { duration: 90 })));
    const stamp = setTimeout(() => setStamped(true), WRITE_MS);
    return () => clearTimeout(stamp);
  }, [done, reduceMotion, pen, knock]);
  const width = box.w;
  // A window that slides over the ink while the ink holds still: the words appear as if written.
  const pane = useAnimatedStyle(() => ({ transform: [{ translateX: (pen.value - 1) * width }] }));
  const held = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - pen.value) * width }] }));
  const nib = useAnimatedStyle(() => ({ opacity: pen.value > 0 && pen.value < 1 ? 1 : 0, transform: [{ translateX: pen.value * (width - 16) }, { translateY: Math.sin(pen.value * 22) * 5 }, { rotate: `${Math.sin(pen.value * 22) * 6}deg` }] }));
  const thud = useAnimatedStyle(() => ({ transform: [{ translateY: knock.value * 2 }, { rotate: `${knock.value * 0.9}deg` }] }));
  const words = (ink: string, quiet: string) => (
    <View style={[styles.words, compact ? styles.wordsShort : null]}>
      <Txt role="hand" color={ink} align="center">{repsText(item.exerciseId, set.reps)}</Txt>
      <Txt role="smallStrong" color={quiet} align="center">{loadText(item.exerciseId, set.kg)}</Txt>
    </View>
  );
  return (
    <Tap accessibilityLabel={`Set ${n + 1}, ${setText(item.exerciseId, set)}${done ? ', done' : ''}`} accessibilityState={{ selected: here }} onPress={onPress} style={styles.slip}>
      <Reanimated.View style={thud}>
        <PencilCircle on={here} seed={n + 5} spread={3} width={2.4}>
          <PaperCard seed={n * 4 + 3} tilt={jitter(n + 2, 4) * 1.6} tone={done ? areaPaint(item.exerciseId) : undefined} flat={!here && !done} rough={2}>
            <View onLayout={onLayout}>
              {words(done ? c.pencil : here ? c.ink : c.pencil, done ? c.pencil : here ? c.ink : c.pencil)}
              {done ? (
                <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.clip]}>
                  <Reanimated.View style={[StyleSheet.absoluteFill, styles.clip, pane]}><Reanimated.View style={held}><View style={styles.fresh}>{words(c.ink, color.deep)}</View></Reanimated.View></Reanimated.View>
                </View>
              ) : null}
            </View>
          </PaperCard>
        </PencilCircle>
        {done ? <Reanimated.View pointerEvents="none" style={[styles.nib, nib]}><Doodle name="pencil" size={28} tint="honey" /></Reanimated.View> : null}
      </Reanimated.View>
      <View pointerEvents="none" style={styles.stamp}>
        <Stamp on={done && stamped} tilt={-10 + n * 7} ring={color.mid}>
          <Svg width={30} height={30} viewBox="-1 -1 30 30">
            <Path d={blot(28, 28, n + 4, 0.08, 12)} fill={color.mid} stroke={color.deep} strokeWidth={1.4} />
            <Path d="M8 14.6C10.4 16.4 12 18.4 13 20.6C15.4 14.6 17.8 11 21.4 8" fill="none" stroke={c.ink} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Stamp>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  /** Reaches up over the picture's lower edge, so a stamp can hang off its slip without being cut. */
  bleed: { marginHorizontal: -sp[20], marginTop: -sp[8], flexGrow: 0 },
  row: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: sp[14], paddingHorizontal: sp[20], paddingTop: sp[20], paddingBottom: sp[12] },
  rowShort: { paddingTop: sp[18], paddingBottom: sp[8] },
  slip: { minWidth: SLIP, justifyContent: 'center' },
  words: { minWidth: SLIP, paddingHorizontal: sp[10], paddingVertical: sp[8] },
  wordsShort: { paddingVertical: sp[3] },
  clip: { overflow: 'hidden' },
  fresh: { alignSelf: 'stretch' },
  nib: { position: 'absolute', left: 0, top: sp[2] },
  /** Off the outer corner, clear of the last letter. */
  stamp: { position: 'absolute', top: -sp[16], right: -sp[14] },
});
