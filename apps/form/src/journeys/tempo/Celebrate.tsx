import React, { useEffect, useId, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Icon } from './Icon';
import { Arrive } from './motion';
import { dawn, r, show } from './receipt.tokens';
import { deep, s } from './tokens';
import { T } from './ui';

/** The deep screen brightens once behind the total, then settles with a little of the light kept. Nothing is drawn in it. */
export function Celebrate() {
  const quiet = useReduceMotion();
  const id = 'dawn' + useId().replace(/[^a-z0-9]/gi, '');
  const at = useSharedValue<number>(quiet ? show.hold : 0);
  useEffect(() => {
    at.value = quiet ? show.hold : withSequence(withTiming(1, { duration: show.rise, easing: Easing.out(Easing.cubic) }),
      withTiming(show.hold, { duration: show.fall, easing: Easing.inOut(Easing.quad) }));
  }, [at, quiet]);
  const light = useAnimatedStyle(() => ({ opacity: at.value }));
  return <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[r.dawn, light]}>
    <Svg width="100%" height="100%">
      <Defs><RadialGradient id={id} cx={dawn.cx} cy={dawn.cy} r={dawn.r}>
        <Stop offset={0} stopColor={dawn.tint} stopOpacity={dawn.core} />
        <Stop offset={0.45} stopColor={dawn.tint} stopOpacity={dawn.mid} />
        <Stop offset={1} stopColor={dawn.tint} stopOpacity={0} />
      </RadialGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  </Animated.View>;
}

/** One thing worth knowing about this workout, in plain words. `better` marks something that improved. */
export function CelebrateLine({ index, label, better, children }: { index: number; label?: string; better?: boolean; children: ReactNode }) {
  return <Arrive index={index + 2} from="below">
    <View style={r.line} accessible={!!label} accessibilityLabel={label}>
      {better && <Icon name="up" size={18} tint={deep.honey} />}
      <T kind="label" style={s.shrink}>{children}</T>
    </View>
  </Arrive>;
}
