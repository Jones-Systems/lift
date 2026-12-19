// The pill and a secondary text action, pinned at the thumb. The pill is Class B (`PressFeedback`); the label
// crossfades in place and an enabled-to-disabled change animates the fill over quick 160 (colour stays under
// Reduce Motion). The secondary action stacks under the pill at every size. Nothing here blocks input.
//
// A dimmed pill is never silent: its `reason` sits just above it (and is the pill's VoiceOver hint). Once the
// step is answered the line fades out but keeps its space until the step changes, so answering never shifts
// the page under the person's thumb.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from '../../../variants/a/primitives';
import { Icon, semanticIcon } from '../../shared/icons';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { fadeTiming, motionDuration, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { PressFeedback } from '../../shared/motionPrimitives';
import { PlainAction } from '../../shared/ui';
import { L, light, t, variantTheme } from '../../shared/tokens';
import { useDockReporter } from '../../shared/shellChrome';
import { surfaceStyle, SurfaceWash } from '../../shared/light';
import { PageLightStrip } from './Stage';

export type FooterAction = {
  label: string; onPress: () => void; testID: string; disabled?: boolean; busy?: boolean;
  /** Why the action is dimmed ("Pick at least one goal to continue."). Shown only while it is disabled. */
  reason?: string;
};

type ReasonSlot = { step: string | undefined; text: string };

/**
 * The line above a dimmed pill. It fades in and out on quick 160 (the short crossfade under Reduce Motion) and
 * holds its height for the rest of the step once it has appeared. Hidden from VoiceOver while faded out.
 */
function DisabledReason({ reason, step }: { reason?: string; step?: string }) {
  const reduce = useReduceMotion();
  const [slot, setSlot] = useState<ReasonSlot | null>(reason ? { step, text: reason } : null);
  // Derived from props during render, so the line never lags a frame behind the pill.
  if (reason && (slot?.text !== reason || slot.step !== step)) setSlot({ step, text: reason });
  else if (!reason && slot && slot.step !== step) setSlot(null);
  const visible = !!reason;
  const shown = useSharedValue(visible ? 1 : 0);
  useEffect(() => {
    shown.value = withTiming(visible ? 1 : 0, fadeTiming(reduce));
  }, [visible, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  if (!slot) return null;
  return (
    <Reanimated.View testID="a-footer-reason" pointerEvents="none" style={[s.reason, style]}
      accessible={visible} accessibilityLabel={visible ? slot.text : undefined} accessibilityLiveRegion={visible ? 'polite' : 'none'}
      accessibilityElementsHidden={!visible} importantForAccessibility={visible ? 'yes' : 'no-hide-descendants'}>
      <Icon name={semanticIcon.info} size="inline" color={t.color.secondary} />
      <Txt role="meta" tone="secondary" style={s.reasonText}>{slot.text}</Txt>
    </Reanimated.View>
  );
}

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

export function AnchoredFooter({ primary, secondary, onLayoutHeight, step }: {
  primary?: FooterAction; secondary?: FooterAction; onLayoutHeight?: (height: number) => void;
  /** The step this footer belongs to: a reason's reserved space is let go when it changes. */
  step?: string;
}) {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const { large } = useTextScale();
  // The shell's bottom toasts sit above this footer (its height above the safe area), so a toast never covers Continue.
  const reportDock = useDockReporter();
  const empty = !primary && !secondary;
  useEffect(() => { if (empty) reportDock(null); }, [empty, reportDock]);
  useEffect(() => () => reportDock(null), [reportDock]);
  const outline = useEssentialOutline();
  // Where the footer ends on the page, so the page light it redraws lines up with the light behind it.
  const [bottomEdge, setBottomEdge] = useState<number | null>(null);
  const enabled = useSharedValue(primary && !primary.disabled && !primary.busy ? 1 : 0);
  const inactive = !primary || !!primary.disabled || !!primary.busy;
  useEffect(() => {
    enabled.value = withTiming(inactive ? 0 : 1, timingConfig(motionDuration.quick, reduce, motionEasing.out, true));
  }, [inactive, reduce]);
  const fill = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(enabled.value, [0, 1], [t.color.disabledSurface, t.color.action]) }));
  const wash = useAnimatedStyle(() => ({ opacity: enabled.value }));
  const reason = primary?.disabled && !primary.busy ? primary.reason : undefined;
  if (!primary && !secondary) return null;
  return (
    <View testID="a-footer" onLayout={event => {
      const { y, height } = event.nativeEvent.layout;
      reportDock(Math.max(0, height - insets.bottom));
      onLayoutHeight?.(height);
      setBottomEdge(y + height);
    }}
      style={[s.footer, { paddingBottom: insets.bottom + L.footer.paddingBottom }]}>
      <PageLightStrip bottomEdge={bottomEdge} />
      {primary ? <DisabledReason reason={reason} step={step} /> : null}
      {primary ? (
        <PressFeedback kind="button" testID={primary.testID} disabled={inactive} onPress={primary.onPress}
          accessibilityLabel={primary.label} accessibilityHint={reason} accessibilityState={{ disabled: inactive, busy: !!primary.busy }}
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
  pillLarge: { minHeight: L.onboardingV3.rowMinHeight },
  variantActive: { borderColor: variantTheme?.color.actionBorder, borderWidth: variantTheme?.native.buttonBorderWidth, boxShadow: light.glow.action },
  variantInactive: { borderColor: t.color.controlBorder, borderWidth: variantTheme?.native.buttonBorderWidth },
  fill: { borderRadius: t.radius.button },
  labelBox: { alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
  reason: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.space.s8, paddingHorizontal: t.space.s8 },
  reasonText: { flexShrink: 1, textAlign: 'center' },
});
