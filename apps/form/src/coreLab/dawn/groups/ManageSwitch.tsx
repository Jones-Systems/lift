// A choice that is on or off. The knob travels like a small sun: it slides across, lights up and settles.
import { useEffect, useId, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { s } from '../../groups/ui';
import { Type } from '../../kit';
import { door } from './directory.tokens';
import { Glyph, type GlyphName } from './DirectoryGlyph';
import { lift } from './motion';

function Track({ theme, on }: { theme: Theme; on: boolean }) {
  const reduced = useReduceMotion();
  const at = useSharedValue(on ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current || reduced) { at.value = on ? 1 : 0; first.current = false; return; }
    at.value = withSpring(on ? 1 : 0, lift);
    return () => cancelAnimation(at);
  }, [on, reduced, at]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(at.value, [0, 1], [door.trackOff, theme.action]) }));
  const knob = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(at.value, [0, 1], [door.knob, door.knobLit]),
    // A shallow arc over the track, the way a sun crosses.
    transform: [{ translateX: at.value * door.toggle.travel }, { translateY: -6 * Math.sin(Math.PI * Math.max(0, Math.min(1, at.value))) }],
  }));
  return (
    <Animated.View style={[styles.track, track]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.knob, knob]}>{on && <Icon name="check" size={17} color={theme.ink} />}</Animated.View>
    </Animated.View>
  );
}

export function Switch({ theme, label, detail, icon, on, change }: {
  theme: Theme; label: string; detail: string; icon?: GlyphName; on: boolean; change(on: boolean): void;
}) {
  const description = useId();
  return (
    <PressFeedback kind="row" haptic="selection" accessibilityLabel={label} accessibilityHint={detail}
      {...choiceProps('checkbox', on, () => change(!on))}
      {...(Platform.OS === 'web' ? { 'aria-describedby': description } : {})} style={styles.row}>
      {icon && <View style={styles.icon}><Glyph name={icon} size={22} color={theme.action} /></View>}
      <View style={s.fill}>
        <Type theme={theme} role="strong">{label}</Type>
        <View nativeID={description}><Type theme={theme} role="caption" color={theme.muted}>{detail}</Type></View>
      </View>
      <Track theme={theme} on={on} />
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: v3.size.pt56, paddingVertical: v3.space.s6 },
  icon: { width: v3.size.pt24, alignItems: 'center' },
  track: { width: door.toggle.width, height: door.toggle.height, borderRadius: door.toggle.height, padding: door.toggle.inset },
  knob: { width: door.toggle.knob, height: door.toggle.knob, borderRadius: door.toggle.knob, alignItems: 'center', justifyContent: 'center' },
});
