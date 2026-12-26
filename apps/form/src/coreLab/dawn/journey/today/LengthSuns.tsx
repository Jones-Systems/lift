import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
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
  const rays = useAnimatedStyle(() => ({ transform: [{ scale: 0.7 + up.value * 0.3 }, { rotate: `${(up.value - 1) * 24}deg` }] }));
  return (
    <View style={{ width: size * 1.3, height: size * 1.3, marginBottom: -size * 0.65 }}>
      <Animated.View style={[StyleSheet.absoluteFill, rays]}>
        <Svg width="100%" height="100%" viewBox="-65 -65 130 130">
          {on && [-75, -50, -25, 0, 25, 50, 75].map(turn => (
            <G key={turn} transform={`rotate(${turn})`}><Path d="M-5 -50L-2.4 -64H2.4L5 -50Z" fill={light.goldDeep} /></G>
          ))}
        </Svg>
      </Animated.View>
      <Svg width="100%" height="100%" viewBox="-65 -65 130 130" style={StyleSheet.absoluteFill}>
        <Path d="M-46 0C-46 -27 -25 -46 0 -46C26 -46 46 -26 46 0V20H-46Z" fill={on ? light.sun : light.unlit} />
        <Path d="M-46 0Q0 8 45 -11L46 20H-46Z" fill={on ? light.sunDeep : light.glow} />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  item: { flexGrow: 1, flexShrink: 1, flexBasis: g.length, alignItems: 'center' },
  art: { height: g.length * 0.62, overflow: 'hidden', justifyContent: 'flex-end', alignItems: 'center' },
  line: { alignSelf: 'stretch', height: d.gap.xs, backgroundColor: light.leaf, borderRadius: d.gap.xs, marginBottom: d.gap.sm },
  lineOn: { backgroundColor: theme.action },
});
