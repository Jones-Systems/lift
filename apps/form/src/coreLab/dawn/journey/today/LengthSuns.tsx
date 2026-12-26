import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '../../../../features/shared/motion';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { webChoice } from '../../../../features/shared/webChoice';
import type { Profile } from '../../../contract';
import { hop, Tap } from '../motion';
import { d, light, theme, Txt } from '../ui';

const lengths: readonly Profile['minutes'][] = [10, 20, 35];
const g = d.schedule;

/** A longer workout is a bigger sun on the same horizon. */
export function LengthSuns({ value, onChange }: { value: Profile['minutes']; onChange(value: Profile['minutes']): void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="How long" style={s.row}>
      {lengths.map(minutes => {
        const checked = minutes === value;
        return (
          <Tap key={minutes} accessibilityRole="radio" accessibilityLabel={`${minutes} minutes`} accessibilityState={{ checked }} {...webChoice('radio', { checked })}
            onPress={() => { if (!checked) { haptic('selection'); onChange(minutes); } }} style={s.item}>
            <View style={s.art}><LengthSun size={g.lengths[minutes]} on={checked} /></View>
            <View style={[s.line, checked && s.lineOn]} />
            <Txt role={checked ? 'strong' : 'body'} tone={checked ? 'ink' : 'muted'} center>{`${minutes} min`}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}

function LengthSun({ size, on }: { size: number; on: boolean }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(Number(on));
  useEffect(() => {
    up.value = reduced ? Number(on) : withSpring(Number(on), hop);
    return () => cancelAnimation(up);
  }, [on, reduced, up]);
  // The others wait low behind the line. The chosen one comes all the way up.
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * size * 0.16 }] }));
  return (
    <Animated.View style={[{ width: size, height: size, marginBottom: -size * 0.5 }, rise]}>
      <Svg width="100%" height="100%" viewBox="-46 -46 92 92">
        <Path d="M-46 0C-46 -27 -25 -46 0 -46C26 -46 46 -26 46 0V46H-46Z" fill={on ? light.sun : light.unlit} />
        <Path d="M-46 0Q0 8 45 -11L46 46H-46Z" fill={on ? light.sunDeep : light.glow} />
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  item: { flexGrow: 1, flexShrink: 1, flexBasis: g.length, alignItems: 'center' },
  art: { height: g.length * 0.62, overflow: 'hidden', justifyContent: 'flex-end', alignItems: 'center' },
  line: { alignSelf: 'stretch', height: d.gap.xs, backgroundColor: light.leaf, borderRadius: d.gap.xs, marginBottom: d.gap.sm },
  lineOn: { backgroundColor: theme.action },
});
