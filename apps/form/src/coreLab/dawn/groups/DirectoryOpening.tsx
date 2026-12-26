// The way through a door: the page starts behind an arch, and the arch swings wide. The page itself is there, whole and
// pressable, from the first frame; only the paper around the arch moves out of the way.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { door } from './directory.tokens';
import { useRoom } from './DirectoryFrame';

const swing = { stiffness: 72, damping: 16, mass: 1 } as const;

let pressed = 0;
/** Says that a door in the directory was just pressed, so the page behind it can open the same way. */
export const walkIn = () => { pressed = Date.now(); };

/**
 * Lay it over a landscape that fills the width, below any words. Its hole has the size of the arch in the directory.
 * With `afterDoor` it plays only for someone who has just come through one, and is nothing at all for everyone else.
 */
export function DoorOpening({ theme, height, afterDoor = false }: { theme: Theme; height: number; afterDoor?: boolean }) {
  const reduced = useReduceMotion();
  const { width, gutter } = useRoom();
  const [play] = useState(() => !afterDoor || Date.now() - pressed < 600);
  const open = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    open.value = reduced ? 1 : withSpring(1, swing);
    return () => cancelAnimation(open);
  }, [reduced, open]);
  const style = useAnimatedStyle(() => ({
    opacity: open.value > 0.97 ? 0 : 1, transform: [{ scaleX: 1 + 0.5 * open.value }, { scaleY: 1 + 0.9 * open.value }],
  }));
  if (reduced || !play) return null;
  const radius = Math.min(door.arch.big, width / 2 - gutter);
  const foot = height + 2;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.arch, { height }, style]}>
        <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          <Path fill={theme.paper} fillRule="evenodd" d={`M-2 -2H${width + 2}V${foot}H-2Z
            M${gutter} ${foot}V${radius}A${radius} ${radius} 0 0 1 ${gutter + radius} 0H${width - gutter - radius}A${radius} ${radius} 0 0 1 ${width - gutter} ${radius}V${foot}Z`} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  arch: { width: '100%', transformOrigin: 'bottom' },
});
