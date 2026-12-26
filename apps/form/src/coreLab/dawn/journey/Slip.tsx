import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { haptic } from '../../../features/shared/motion';
import { useSlipRise } from './plan/paper';
import { Button, d, IconButton, light, Txt, useGutter } from './ui';

/** Says what just changed, with the way back beside it. It waits for the person and never covers anything. */
export function Slip({ text, undo, close }: { text: string; undo(): void; close(): void }) {
  const gutter = useGutter();
  const motion = useSlipRise();
  return (
    <Animated.View accessibilityLiveRegion="polite" testID="dawn-slip" style={[s.slip, { marginHorizontal: gutter }, motion]}>
      <Txt style={s.words}>{text}</Txt>
      <Button kind="sun" icon="undo-2" label="Undo" onPress={() => { haptic('light'); undo(); }} />
      <IconButton label="Dismiss" icon="x" fillColor={light.butter} onPress={close} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  words: { flex: 1 },
  slip: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: d.gap.sm, padding: d.gap.sm, paddingLeft: d.gap.lg, marginVertical: d.gap.sm, backgroundColor: light.butter, ...d.cut.b },
});
