// The practice-set card: three rep dots, a progress bar, the rep button and the set chip. Practice is never
// saved. The bar is hidden from assistive tech: the rep button already says "n of 3". The card itself holds
// no animation state beyond its dots; the figure is driven from `reps` by the stage.
import { tokens as v3 } from '../../shared/editions.tokens';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { CheckMark } from '../../../variants/a/art';
import { Txt } from '../../../variants/a/primitives';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { motionScale, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { PressFeedback, ProgressBar } from '../../shared/motionPrimitives';
import { actionText, L, t } from '../../shared/tokens';
import { surfaceStyle } from '../../shared/light';
import { COPY } from './copy';

export type Reps = 0 | 1 | 2 | 3;

function RepDot({ filled }: { filled: boolean }) {
  const reduce = useReduceMotion();
  const scale = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (filled && !reduce) { scale.value = motionScale.pop; scale.value = withSpring(1, springConfig('snappy', reduce)); }
  }, [filled, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Reanimated.View style={[s.dot, filled ? s.dotOn : s.dotOff, style]} />;
}

export function TryCard({ reps, onRep }: { reps: Reps; onRep: () => void }) {
  const reduce = useReduceMotion();
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  const done = reps === 3;
  return (
    <View testID="a-try-card" style={[s.card, outline]}>
      <View style={s.top}>
        <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {[1, 2, 3].map(n => <RepDot key={n} filled={reps >= n} />)}
        </View>
        <Txt role="meta" tone="secondary">{COPY.try.value(reps)}</Txt>
      </View>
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
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: t.space.s8 },
  dot: { width: v3.size.pt20, height: v3.size.pt20, borderRadius: t.radius.capsule, borderWidth: t.stroke.selection },
  dotOn: { backgroundColor: actionText, borderColor: actionText },
  dotOff: { backgroundColor: t.color.surface, borderColor: t.color.controlBorder },
  chip: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: t.space.s8, minHeight: t.layout.frame.minimumTarget,
    paddingHorizontal: t.space.s12, borderRadius: t.radius.chip, borderWidth: t.stroke.selection, borderColor: t.color.line,
  },
  chipDone: { backgroundColor: t.color.selection, borderColor: actionText },
  chipRing: { width: L.icon.inline, height: L.icon.inline, borderRadius: t.radius.capsule, borderWidth: t.stroke.selection, borderColor: t.color.controlBorder },
  rep: { minHeight: L.button.minHeight, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.button, backgroundColor: t.color.action, paddingHorizontal: t.space.s24 },
  repLarge: { minHeight: v3.size.pt64 },
  repDone: { backgroundColor: t.color.disabledSurface },
});
