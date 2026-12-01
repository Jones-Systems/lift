// The header row of a tab root. Today shows the wordmark at the leading edge; other roots show their title in
// the same slot. The date and a round avatar trail it. The avatar is the way into the account and mode sheet,
// so with `onAvatarPress` it is a real target (44 pt, 56 at Large) with a spoken name; without one it is a plain
// disc that assistive tech skips, never an enabled button that does nothing. The row scrolls away with the page.
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useFormTheme } from '../theme';
import { elevation, highlight, pressedTint } from '../tokens';
import { PressSurface } from '../press';
import { SystemText } from './Text';
import { Wordmark } from './Wordmark';

export type AppHeaderProps = {
  /** A non-Today root's title. Omit it on Today to show the wordmark. */
  title?: string;
  /** Short date text shown before the avatar ("Wed, Oct 7"). */
  date?: string;
  /** The letter in the avatar (the first letter of the person's name). */
  initial: string;
  onAvatarPress?: () => void;
  avatarLabel?: string;
  /** Extra trailing content between the date and the avatar. */
  trailing?: ReactNode;
  testID?: string;
};

export function AppHeader({ title, date, initial, onAvatarPress, avatarLabel = 'Account and settings', trailing, testID = 'system-app-header' }: AppHeaderProps) {
  const { color, density, radius } = useFormTheme();
  const disc: ViewStyle = {
    width: density.avatar, height: density.avatar, borderRadius: radius.capsule, alignItems: 'center', justifyContent: 'center',
    backgroundColor: color.surface, boxShadow: `${highlight.surface}, ${elevation.e1}`,
  };
  const initialText = <SystemText role="bodyStrong" tone="ink" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{initial}</SystemText>;
  return (
    <View testID={testID} style={[styles.row, { minHeight: density.navHeight, paddingHorizontal: density.gutter, gap: density.stackGap }]}>
      <View style={styles.lead}>
        {title ? <SystemText role="sectionTitle" accessibilityRole="header" testID={`${testID}-title`}>{title}</SystemText> : <Wordmark />}
      </View>
      {date ? <SystemText role="meta" tone="secondary" numberOfLines={1} testID={`${testID}-date`}>{date}</SystemText> : null}
      {trailing}
      {onAvatarPress ? (
        <PressSurface
          kind="button"
          tint={pressedTint(color.surface)}
          radius={radius.capsule}
          style={disc}
          onPress={onAvatarPress}
          accessibilityLabel={avatarLabel}
          testID={`${testID}-avatar`}
        >
          {initialText}
        </PressSurface>
      ) : (
        <View testID={`${testID}-avatar`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={disc}>
          {initialText}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  lead: { flex: 1, minWidth: 0 },
});
