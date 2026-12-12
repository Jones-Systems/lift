// Tactile support toggle: the capsule fills with the action colour, the glyph pops once on the `lively` spring and the
// supporter count rolls to its new value. One light haptic fires from the press that actually sends a change; nothing
// fires while a change is already in flight. Reduce Motion: no pop or travel, the fill crossfades and the count jumps.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Txt } from '../../variants/a/primitives';
import { tabular } from '../../variants/a/theme';
import { Icon } from '../shared/icons';
import { fadeTiming, motionDuration, motionEasing, springConfig, timingConfig } from '../shared/motion';
import { AnimatedNumber, PressFeedback } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { FB } from './copy';

/** Peak scale of the one-shot glyph pop (lively spring settles it back to 1). */
const POP_SCALE = 1.22;

export function VoteToggle({ supported, count, busy, disabled, onToggle, size = 'regular', testID = 'board-vote' }: {
  supported: boolean;
  count: number;
  /** A change is in flight: the toggle shows the intended state and ignores presses. */
  busy?: boolean;
  disabled?: boolean;
  onToggle: (next: boolean) => void;
  size?: 'regular' | 'compact';
  testID?: string;
}) {
  const reduce = useReduceMotion();
  const fill = useSharedValue(supported ? 1 : 0);
  const pop = useSharedValue(1);
  const shown = useRef(supported);

  useEffect(() => {
    if (shown.current === supported) return;
    shown.current = supported;
    fill.value = withTiming(supported ? 1 : 0, fadeTiming(reduce, motionDuration.quick));
    if (reduce || !supported) { pop.value = 1; return; }
    pop.value = withSequence(withTiming(POP_SCALE, timingConfig(motionDuration.press, reduce, motionEasing.out)), withSpring(1, springConfig('lively', reduce)));
  }, [supported, reduce, fill, pop]);

  const capsule = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(fill.value, [0, 1], [t.color.surface, t.color.action]),
    borderColor: interpolateColor(fill.value, [0, 1], [t.color.controlBorder, t.color.action]),
  }));
  const glyph = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const ink = supported ? t.color.onAction : t.color.ink;
  const inactive = !!busy || !!disabled;

  return (
    <PressFeedback testID={testID} kind="button" haptic={inactive ? undefined : 'light'} disabled={inactive}
      accessibilityRole="togglebutton" accessibilityLabel={supported ? FB.supported : FB.support}
      accessibilityValue={{ text: FB.supporters(count) }} accessibilityHint={FB.supportHint}
      accessibilityState={{ checked: supported, busy: !!busy, disabled: inactive }}
      onPress={() => onToggle(!supported)} style={size === 'compact' ? s.hostCompact : s.host}>
      <Reanimated.View style={[s.capsule, size === 'compact' && s.capsuleCompact, capsule]}>
        <Reanimated.View style={glyph}>
          <Icon name="chevrons-up" size="inline" color={ink} />
        </Reanimated.View>
        <AnimatedNumber value={count} role="button" style={[tabular, { color: ink }]} testID={`${testID}-count`} />
        {size === 'regular' ? (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Txt role="button" style={{ color: ink }}>{supported ? FB.supported : FB.support}</Txt>
          </View>
        ) : null}
      </Reanimated.View>
    </PressFeedback>
  );
}

const s = StyleSheet.create({
  host: { alignSelf: 'flex-start' },
  hostCompact: { alignSelf: 'flex-start' },
  capsule: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.frame.minimumTarget,
    paddingHorizontal: t.space.s16, borderRadius: t.radius.capsule, borderWidth: t.stroke.control, borderCurve: 'continuous',
  },
  capsuleCompact: { paddingHorizontal: t.space.s12, gap: t.space.s4 },
});
