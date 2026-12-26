// The invitation: the whole phone is a garden at first light.
import { Pressable, StyleSheet, View } from 'react-native';
import { layout as L, space } from '../tokens';
import { ActButton, QuietButton, Txt, useGardenUi, WhyButton } from '../ui';
import type { StepProps, StepView } from './types';

function Sky({ why }: StepProps) {
  const { large } = useGardenUi();
  return (
    <View style={s.sky}>
      <Txt role="hero" accessibilityRole="header">Grow stronger, at your own pace.</Txt>
      <Txt>{large ? 'Seven short questions, then your first plan.' : 'Seven short questions shape your first plan, with sessions from 20 minutes. No account needed to begin.'}</Txt>
      <Pressable testID="garden-why-movement-open" accessibilityRole="button" accessibilityHint="Opens a short explanation" onPress={() => why('movement')} style={s.why}>
        <View pointerEvents="none"><WhyButton label="Why movement matters" onPress={() => why('movement')} /></View>
        <Txt role="label">Why movement matters</Txt>
      </Pressable>
    </View>
  );
}

function Footer({ next, go }: StepProps) {
  return (
    <View style={s.foot}>
      <ActButton label="Get started" icon="arrow-right" onPress={next} testID="garden-begin" />
      <QuietButton plain label="I already have an account" onPress={() => go('save')} testID="garden-sign-in" />
    </View>
  );
}

export const welcome: StepView = { Sky, Footer, window: 'fill' };

const s = StyleSheet.create({
  sky: { gap: space.s8 },
  why: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: L.target, alignSelf: 'flex-start' },
  foot: { gap: space.s2 },
});
