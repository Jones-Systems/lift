// Cards: white paper on the warm page, separated by an ink-tinted shadow and a one-pixel lit top edge. A plain
// card is a container; a pressable card is a navigation target (class B press: colour plus the card press, which
// is scale 0.98 or settle, an open owner choice; colour only under Reduce Motion). A card never carries a glow or
// a gradient.
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { PressSurface } from '../press';
import { useFormTheme } from '../theme';
import { elevation, highlight, pressedTint, stroke, type ElevationStep } from '../tokens';

export type CardProps = {
  children?: ReactNode;
  /** Makes the card a button. Without it the card is a plain container. */
  onPress?: () => void;
  /** `tint` is the pale green note card; `plain` is white. */
  tone?: 'plain' | 'tint';
  /** Shadow step. Resting cards use e1; a layer above the page uses e2 or e3. */
  elevation?: ElevationStep;
  /** Set to false when the content brings its own padding (a list of rows). */
  padded?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Card({
  children, onPress, tone = 'plain', elevation: step = 'e1', padded = true, accessibilityLabel, accessibilityHint, style, testID,
}: CardProps) {
  const { color, density, radius, increaseContrast } = useFormTheme();
  const fill = tone === 'tint' ? color.surfaceTint : color.surface;
  const surface: ViewStyle = {
    backgroundColor: fill,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    padding: padded ? density.cardPadding : 0,
    boxShadow: `${highlight.surface}, ${elevation[step]}`,
    // A card is found by its shadow, so Increase Contrast adds a real outline.
    ...(increaseContrast ? { borderWidth: stroke.control, borderColor: color.controlBorder } : null),
  };
  if (!onPress) return <View testID={testID} style={[surface, style]}>{children}</View>;
  return (
    <PressSurface kind="card" elevation={step} tint={pressedTint(fill)} radius={radius.card} style={[surface, style]} onPress={onPress}
      accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} testID={testID}>
      {children}
    </PressSurface>
  );
}
