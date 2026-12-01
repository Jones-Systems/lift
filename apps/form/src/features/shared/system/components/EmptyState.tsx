// An empty or offline screen: a flat mat with a round badge, a title, one plain sentence and at most two
// actions. The default art is just the mat and an icon; pass `art` (a paper figure, for example) to replace it.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../icons';
import { useFormTheme } from '../theme';
import { elevation, highlight } from '../tokens';
import { Button } from './Button';
import { SystemText } from './Text';

export type EmptyStateProps = {
  title: string;
  body?: string;
  /** Icon in the default art. Ignored when `art` is given. */
  icon?: IconName;
  art?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  testID?: string;
};

export function EmptyState({ title, body, icon = 'dumbbell', art, actionLabel, onAction, secondaryLabel, onSecondary, testID }: EmptyStateProps) {
  const { color, density } = useFormTheme();
  const matWidth = density.heroArt * 0.72;
  const artHeight = density.heroArt * 0.5;
  const matHeight = density.heroArt * 0.26;
  const badgeSize = density.hitMin + 12;
  // The badge sits on the mat: about two thirds of it overlaps the mat's upper edge.
  const badgeTop = artHeight - matHeight - badgeSize * 0.35;
  return (
    <View testID={testID} style={[styles.root, { gap: density.targetGap, paddingVertical: density.sectionGap }]}>
      {art ?? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.art, { height: artHeight, width: matWidth * 1.2 }]}>
          <View style={[styles.mat, { width: matWidth * 1.2, height: matHeight, backgroundColor: color.mat }]} />
          <View style={[styles.badge, { top: badgeTop, width: badgeSize, height: badgeSize, borderRadius: badgeSize / 2, backgroundColor: color.surface, boxShadow: `${highlight.surface}, ${elevation.e2}` }]}>
            <Icon name={icon} size={density.icon + 2} color={color.ink} />
          </View>
        </View>
      )}
      <SystemText role="sectionTitle" accessibilityRole="header" style={styles.center}>{title}</SystemText>
      {body ? <SystemText tone="secondary" style={styles.center}>{body}</SystemText> : null}
      {actionLabel || secondaryLabel ? (
        <View style={[styles.actions, { gap: density.targetGap, marginTop: density.targetGap }]}>
          {actionLabel ? <Button label={actionLabel} onPress={onAction} testID={testID ? `${testID}-action` : undefined} /> : null}
          {secondaryLabel ? <Button label={secondaryLabel} variant="tertiary" onPress={onSecondary} testID={testID ? `${testID}-secondary` : undefined} fullWidth /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', alignSelf: 'stretch' },
  art: { alignItems: 'center', justifyContent: 'flex-end' },
  mat: { borderRadius: 999 },
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  actions: { alignSelf: 'stretch' },
});
