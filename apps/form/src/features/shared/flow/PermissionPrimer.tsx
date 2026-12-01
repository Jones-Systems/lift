// A plain screen shown before any system permission prompt. It says what is about to be asked and why, offers a
// way forward and a way out ("Not now"), and does nothing else: the caller requests the permission from
// `onAllow`, never before. A refusal here is not a refusal of the system permission, so nothing is spent and
// the caller can ask again later. Takes no flow-specific props.
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { PlainAction, PrimaryAction, Txt } from '../../../variants/a/primitives';
import { Icon, type IconName } from '../icons';
import { L, t } from '../tokens';

export type PermissionPrimerProps = {
  /** The question, as a short title: "Get a reminder on training days?". */
  title: string;
  /** What the system will ask for, in plain words: "Permission to send you notifications." */
  asking: string;
  /** Why this app wants it and what the person gets: "So a reminder reaches you when a session is due." */
  why: string;
  /** Optional reassurance under the two blocks: "You can change this any time in Settings." */
  note?: string;
  icon?: IconName;
  /** Defaults to "Continue". The system prompt follows this press. */
  allowLabel?: string;
  /** Defaults to "Not now". */
  notNowLabel?: string;
  onAllow: () => void;
  onNotNow: () => void;
  /** Shows busy on the primary action while the request is in flight. */
  busy?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

export function PermissionPrimer({
  title, asking, why, note, icon = 'shield-check', allowLabel = 'Continue', notNowLabel = 'Not now', onAllow, onNotNow, busy, testID, style,
}: PermissionPrimerProps) {
  const id = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  return (
    <View testID={testID} style={[s.fill, style]}>
      {/* The text scrolls; the two actions stay pinned beneath it so large text can never push them out of reach. */}
      <ScrollView testID={id('scroll')} style={s.fill} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.badge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon name={icon} size="large" color={t.color.action} />
        </View>
        <Txt role="pageTitle" accessibilityRole="header" testID={id('title')}>{title}</Txt>
        <View style={s.block} testID={id('asking')}>
          <Txt role="meta" tone="secondary">What we’ll ask for</Txt>
          <Txt role="body">{asking}</Txt>
        </View>
        <View style={s.block} testID={id('why')}>
          <Txt role="meta" tone="secondary">Why</Txt>
          <Txt role="body">{why}</Txt>
        </View>
        {note ? <Txt role="meta" tone="secondary" testID={id('note')}>{note}</Txt> : null}
      </ScrollView>
      <View style={s.actions}>
        <PrimaryAction label={allowLabel} captureId={id('allow')} onPress={onAllow} loading={busy} />
        <PlainAction label={notNowLabel} captureId={id('not-now')} onPress={onNotNow} disabled={busy} chevron={null} placement="centered" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s32, paddingBottom: t.space.s24, gap: t.space.s20 },
  badge: {
    width: t.space.s64, height: t.space.s64, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    borderWidth: t.stroke.divider, borderColor: t.color.line, alignItems: 'center', justifyContent: 'center',
  },
  block: { gap: t.space.s4 },
  actions: {
    paddingHorizontal: L.frame.gutter, paddingTop: t.space.s12, paddingBottom: t.space.s16, gap: L.footer.gap,
    borderTopWidth: t.stroke.divider, borderTopColor: t.color.line,
  },
});
