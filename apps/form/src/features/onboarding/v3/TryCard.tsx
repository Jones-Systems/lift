// The practice-set card: three rep dots, a progress bar, the rep button and the set chip. Practice is never
// saved. The bar is hidden from assistive tech: the rep button already says "n of 3". The card itself holds
// no animation state beyond its dots; the figure is driven from `reps` by the stage.
//
// The rhythm of one rep, all at the tap: the dot pops 0.6 to 1 on `snappy` and sends a ring out (base 240), the
// count ticks up 6 pt, the bar fills on `gentle`, and the container fires `light` (or `success` on the third).
// The third rep also washes the dots `success` once and draws the chip's check. Reduce Motion: colour and fades
// only, no pop, no ring, no travel.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { CheckMark } from '../../../variants/a/art';
import { Txt } from '../../../variants/a/primitives';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { motionDistance, motionDuration, motionScale, springConfig, timingConfig } from '../../shared/motion';
import { Highlight } from '../../shared/motionFeedback';
import { useReduceMotion } from '../../shared/motionProvider';
import { Entrance, PressFeedback, ProgressBar } from '../../shared/motionPrimitives';
import { actionText, L, t } from '../../shared/tokens';
import { surfaceStyle } from '../../shared/light';
import { COPY } from './copy';
import { REP_RING_SCALE } from './motionLocal';

export type Reps = 0 | 1 | 2 | 3;

function RepDot({ filled }: { filled: boolean }) {
  const reduce = useReduceMotion();
  const scale = useSharedValue(1);
  // 0 to 1 as the ring leaves the dot; at rest (1) it is invisible.
  const ring = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!filled || reduce) { ring.value = 1; return; }
    scale.value = motionScale.pop;
    scale.value = withSpring(1, springConfig('snappy', reduce));
    ring.value = 0;
    ring.value = withTiming(1, timingConfig(motionDuration.base, reduce));
  }, [filled, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 1 - ring.value,
    transform: [{ scale: 1 + (REP_RING_SCALE - 1) * ring.value }],
  }));
  return (
    <View style={s.dotBox}>
      <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.ring, ringStyle]} />
      <Reanimated.View style={[s.dot, filled ? s.dotOn : s.dotOff, style]} />
    </View>
  );
}

export function TryCard({ reps, onRep }: { reps: Reps; onRep: () => void }) {
  const reduce = useReduceMotion();
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  const done = reps === 3;
  // Counts completions while mounted, so the success wash plays on the third rep only, never on a reset.
  const [completions, setCompletions] = useState(0);
  const [seenDone, setSeenDone] = useState(done);
  if (seenDone !== done) {
    setSeenDone(done);
    if (done) setCompletions(count => count + 1);
  }
  return (
    <View testID="a-try-card" style={[s.card, outline]}>
      <Highlight trigger={completions} tone="success" style={s.wash} testID="a-try-wash">
        <View style={s.top}>
          <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {[1, 2, 3].map(n => <RepDot key={n} filled={reps >= n} />)}
          </View>
          <Entrance key={reps} from="up" distance={motionDistance.valueTick} play={reps > 0}>
            <Txt role="meta" tone="secondary" testID="a-try-count">{COPY.try.value(reps)}</Txt>
          </Entrance>
        </View>
      </Highlight>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ProgressBar progress={reps / 3} testID="a-try-progress" />
      </View>
      <View testID="a-practice-set" style={[s.chip, done && s.chipDone]} accessible accessibilityLabel={done ? `${COPY.try.chip}, done` : COPY.try.chip}>
        {done ? <CheckMark size={L.icon.inline} color={actionText} draw reduceMotion={reduce} /> : <View style={s.chipRing} />}
        <Txt role="bodyStrong">{COPY.try.chip}</Txt>
      </View>
      <PressFeedback kind="button" testID="a-rep" disabled={done} onPress={onRep}
        accessibilityLabel={COPY.try.rep} accessibilityValue={{ text: COPY.try.value(reps) }}
        style={[s.rep, large && s.repLarge, done && s.repDone]}>
        <Txt role="button" tone={done ? 'secondary' : 'onAction'}>{done ? COPY.try.done : COPY.try.rep}</Txt>
      </PressFeedback>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: t.color.surface, borderRadius: t.radius.field, borderWidth: t.stroke.control, borderColor: t.color.line, padding: t.space.s16, gap: t.space.s12, ...surfaceStyle('card') },
  wash: { borderRadius: t.radius.small, marginHorizontal: -t.space.s8, paddingHorizontal: t.space.s8, paddingVertical: t.space.s4 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: t.space.s8 },
  dots: { flexDirection: 'row', gap: t.space.s12 },
  dotBox: { width: t.space.s20, height: t.space.s20 },
  dot: { width: t.space.s20, height: t.space.s20, borderRadius: t.radius.capsule, borderWidth: t.stroke.selection },
  ring: { borderRadius: t.radius.capsule, borderWidth: t.stroke.selection, borderColor: actionText },
  dotOn: { backgroundColor: actionText, borderColor: actionText },
  dotOff: { backgroundColor: t.color.surface, borderColor: t.color.controlBorder },
  chip: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: t.space.s8, minHeight: t.layout.frame.minimumTarget,
    paddingHorizontal: t.space.s12, borderRadius: t.radius.chip, borderWidth: t.stroke.selection, borderColor: t.color.line,
  },
  chipDone: { backgroundColor: t.color.selection, borderColor: actionText },
  chipRing: { width: L.icon.inline, height: L.icon.inline, borderRadius: t.radius.capsule, borderWidth: t.stroke.selection, borderColor: t.color.controlBorder },
  rep: { minHeight: L.button.minHeight, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.button, backgroundColor: t.color.action, paddingHorizontal: t.space.s24 },
  repLarge: { minHeight: L.onboardingV3.rowMinHeight },
  repDone: { backgroundColor: t.color.disabledSurface },
});
