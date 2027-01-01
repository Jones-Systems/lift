// Shared lane controls for voice coaching and Activity: a pill action whose unavailable state keeps its place,
// label and a stated reason (accessibility hint plus visible text) and never fires. Values come from tokens only.
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import { BusyIndicator } from '../../features/shared/inline';
import type { HapticIntent } from '../../features/shared/motion';
import { PressFeedback } from '../../features/shared/motionPrimitives';
import { actionText, L, t, variantTheme } from '../../features/shared/tokens';
import { Txt } from '../../features/shared/ui';

export type ActionKind = 'primary' | 'secondary' | 'plain';

/**
 * Pill action. `reason` makes it unavailable: it stays in place with its label, reads as disabled, exposes the
 * reason as its accessibility hint and shows it as visible text under the control, and never fires `onPress`.
 */
export function PillAction({ label, icon, kind = 'secondary', onPress, reason, busy, disabled, haptic, testID, style }: {
  label: string; icon?: IconName; kind?: ActionKind; onPress: () => void; reason?: string | null; busy?: boolean;
  /** Briefly blocked by a sibling action in flight; the busy sibling already says why. */
  disabled?: boolean;
  haptic?: HapticIntent; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const unavailable = !!reason;
  const inactive = unavailable || !!busy || !!disabled;
  const fg = inactive ? t.color.secondary : kind === 'primary' ? t.color.onAction : kind === 'plain' ? actionText : t.color.ink;
  return (
    <View style={[s.host, kind === 'primary' && s.hostFull, style]}>
      <PressFeedback testID={testID} kind="button" haptic={inactive ? undefined : haptic} disabled={inactive}
        accessibilityLabel={label} accessibilityHint={reason ?? undefined} accessibilityState={{ busy: !!busy }}
        onPress={() => { if (!inactive) onPress(); }}
        style={[s.pill, kind === 'primary' ? s.primary : kind === 'secondary' ? s.secondary : s.plain, inactive && kind !== 'plain' && s.inactive]}>
        {busy ? <BusyIndicator size="inline" color={fg} decorative /> : icon ? <Icon name={icon} size="inline" color={fg} /> : null}
        <Txt role={kind === 'primary' ? 'button' : 'bodyStrong'} style={{ color: fg }}>{label}</Txt>
      </PressFeedback>
      {reason ? (
        <Txt role="meta" tone="secondary" testID={testID ? `${testID}-reason` : undefined} style={s.reason}
          accessibilityElementsHidden importantForAccessibility="no">{reason}</Txt>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  host: { alignItems: 'flex-start', gap: t.space.s4 },
  hostFull: { alignSelf: 'stretch', alignItems: 'stretch' },
  pill: {
    minHeight: L.frame.minimumTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: L.button.iconGap, paddingHorizontal: t.space.s16, borderRadius: t.radius.capsule, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.transparent,
  },
  primary: {
    minHeight: L.button.minHeight, paddingHorizontal: L.button.paddingX, backgroundColor: t.color.action,
    borderColor: variantTheme?.color.actionBorder ?? t.color.action,
  },
  secondary: { backgroundColor: t.color.surface, borderColor: t.color.controlBorder },
  plain: { paddingHorizontal: L.plainAction.paddingX },
  inactive: { backgroundColor: t.color.disabledSurface, borderColor: t.color.line },
  reason: { paddingHorizontal: t.space.s4 },
});
