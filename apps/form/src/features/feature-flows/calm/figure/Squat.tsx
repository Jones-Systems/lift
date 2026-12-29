// Form's shared 3D person doing a back squat, rendered from the real body and the real solved movement. These are pictures, so the
// screens that use them don't have to load the 3D engine.
import { Image, StyleSheet, View } from 'react-native';
import { SQUAT_FRAMES, SQUAT_LOW_RATIO, SQUAT_RATIO } from './squat-tokens';

const spoken = (label?: string) => (label ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
  : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const });

/** One moment of the way down: 0 is standing, `SQUAT_FRAMES - 1` the lowest point. */
export function Squat({ frame, height, label }: { frame: number; height: number; label?: string }) {
  const at = Math.min(SQUAT_FRAMES - 1, Math.max(0, Math.round(frame)));
  const width = height * SQUAT_RATIO;
  return (
    <View {...spoken(label)} pointerEvents="none" style={[s.window, { width, height }]}>
      <Image source={require('./squat-strip.webp')} resizeMode="stretch" accessible={false} style={{ width: width * SQUAT_FRAMES, height, marginLeft: -at * width }} />
    </View>
  );
}

/** The low point seen from the front quarter, as large as its box allows. */
export function SquatStill({ width, height }: { width: number; height: number }) {
  const tall = Math.min(height, width / SQUAT_LOW_RATIO);
  return <Image source={require('./squat-low.webp')} resizeMode="contain" accessible={false} style={{ height: tall, width: tall * SQUAT_LOW_RATIO }} />;
}

const s = StyleSheet.create({ window: { overflow: 'hidden' } });
