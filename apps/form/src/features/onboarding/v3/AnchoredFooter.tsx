// The pill and a secondary text action, pinned at the thumb. The pill is Class B (`PressFeedback`); the label
// crossfades in place and an enabled-to-disabled change animates the fill over quick 160 (colour stays under
// Reduce Motion). The secondary action stacks under the pill at every size. Nothing here blocks input.
import { tokens as v3 } from '../../shared/editions.tokens';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from '../../../variants/a/primitives';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { fadeTiming, motionDuration, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { PressFeedback } from '../../shared/motionPrimitives';
import { PlainAction } from '../../shared/ui';
import { L, light, t, variantTheme } from '../../shared/tokens';
import { surfaceStyle, SurfaceWash } from '../../shared/light';

export type FooterAction = { label: string; onPress: () => void; testID: string; disabled?: boolean; busy?: boolean };

/** The label of the pill, crossfading from the previous label whenever it changes. */
function PillLabel({ label, disabled }: { label: string; disabled: boolean }) {
  const reduce = useReduceMotion();
  const [previous, setPrevious] = useState<string | null>(null);
  const shown = useRef(label);
  const fadeIn = useSharedValue(1);
  const fadeOut = useSharedValue(0);
  useEffect(() => {
    if (shown.current === label) return undefined;
    setPrevious(shown.current);
    shown.current = label;
    fadeIn.value = 0;
    fadeIn.value = withTiming(1, fadeTiming(reduce));
    fadeOut.value = 1;
    fadeOut.value = withTiming(0, fadeTiming(reduce));
    const gone = setTimeout(() => setPrevious(null), motionDuration.quick + 40);
    return () => clearTimeout(gone);
  }, [label, reduce]);
  const inStyle = useAnimatedStyle(() => ({ opacity: fadeIn.value }));
  const outStyle = useAnimatedStyle(() => ({ opacity: fadeOut.value }));
  const tone = disabled ? 'secondary' : 'onAction';
  return (
    <View style={s.labelBox}>
      <Reanimated.View style={inStyle}><Txt role="button" tone={tone} style={s.label}>{label}</Txt></Reanimated.View>
      {previous !== null ? (
        <Reanimated.View style={[StyleSheet.absoluteFill, s.labelBox, outStyle]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Txt role="button" tone={tone} style={s.label}>{previous}</Txt>
        </Reanimated.View>
      ) : null}
    </View>
  );
}

export function AnchoredFooter({ primary, secondary, onLayoutHeight }: {
  primary?: FooterAction; secondary?: FooterAction; onLayoutHeight?: (height: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  const enabled = useSharedValue(primary && !primary.disabled && !primary.busy ? 1 : 0);
  const inactive = !primary || !!primary.disabled || !!primary.busy;
  useEffect(() => {
    enabled.value = withTiming(inactive ? 0 : 1, timingConfig(motionDuration.quick, reduce, motionEasing.out, true));
  }, [inactive, reduce]);
  const fill = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(enabled.value, [0, 1], [t.color.disabledSurface, t.color.action]) }));
  const wash = useAnimatedStyle(() => ({ opacity: enabled.value }));
  if (!primary && !secondary) return null;
  return (
    <View testID="a-footer" onLayout={event => onLayoutHeight?.(event.nativeEvent.layout.height)}
      style={[s.footer, { paddingBottom: insets.bottom + L.footer.paddingBottom }]}>
      {primary ? (
        <PressFeedback kind="button" testID={primary.testID} disabled={inactive} onPress={primary.onPress}
          accessibilityLabel={primary.label} accessibilityState={{ disabled: inactive, busy: !!primary.busy }}
          style={[s.pill, large && s.pillLarge, variantTheme && (inactive ? s.variantInactive : s.variantActive), outline]}>
          <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.fill, fill]} />
          {variantTheme ? (
            <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, wash]}>
              <SurfaceWash gradient={light.gradient.action} radius={Math.max(0, t.radius.button - variantTheme.native.buttonBorderWidth)} />
            </Reanimated.View>
          ) : null}
          <PillLabel label={primary.label} disabled={inactive} />
        </PressFeedback>
      ) : null}
      {secondary ? (
        <PlainAction label={secondary.label} captureId={secondary.testID} onPress={secondary.onPress} chevron={null} placement="centered" disabled={secondary.disabled} />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  footer: { paddingHorizontal: L.frame.gutter, paddingTop: L.footer.paddingTop, gap: L.footer.gap, backgroundColor: t.color.canvas, ...surfaceStyle('footer') },
  pill: { minHeight: L.button.minHeight, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.button, paddingHorizontal: L.button.paddingX, paddingVertical: t.space.s16 },
  pillLarge: { minHeight: v3.size.pt64 },
  variantActive: { borderColor: variantTheme?.color.actionBorder, borderWidth: variantTheme?.native.buttonBorderWidth, boxShadow: light.glow.action },
  variantInactive: { borderColor: t.color.controlBorder, borderWidth: variantTheme?.native.buttonBorderWidth },
  fill: { borderRadius: t.radius.button },
  labelBox: { alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
});
