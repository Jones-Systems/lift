// Form's shared 3D person doing a back squat, rendered from the real body and the real solved movement. These are pictures, so the
// screens that use them don't have to load the 3D engine.
import { Image, StyleSheet, View } from 'react-native';
import { typeStyles } from '../../../../variants/a/theme';
import { TextCap } from '../../kit';
import { W } from '../controls';
import { calm } from '../tokens';
import { SQUAT_FRAMES, SQUAT_LOW_RATIO, SQUAT_RATIO } from './squat-tokens';

const spoken = (label?: string) => (label ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
  : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const });

/** The credit the shared person carries. It belongs on every page that shows them. */
export const FIGURE_CREDIT = 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International';
export function FigureCredit() {
  return <TextCap.Provider value={calm.pictureText}><W role="caption" shade="soft" style={s.credit} testID="figure-credit">{FIGURE_CREDIT}</W></TextCap.Provider>;
}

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

const s = StyleSheet.create({ credit: { textAlign: 'center', fontFamily: typeStyles.body.fontFamily, fontWeight: typeStyles.body.fontWeight }, window: { overflow: 'hidden' } });
