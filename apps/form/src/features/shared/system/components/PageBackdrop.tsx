// The page behind a screen: flat paper by default, or paper with the quiet key light. Which one is an open owner
// choice (flat paper with an optional paper sun, or a key light), so the light is an opt-in behind one switch:
// the `keyLight` prop here, or `keyLight` on `FormThemeProvider` for a whole page. Off means flat. Either way it
// fills its parent, sits behind the content (place it first), never takes touches and stays out of assistive tech.
import { StyleSheet, View } from 'react-native';
import { LightBackdrop } from '../../light';
import { useFormTheme } from '../theme';

export type PageBackdropProps = {
  /** Overrides the theme's `keyLight` for this backdrop. */
  keyLight?: boolean;
  testID?: string;
};

export function PageBackdrop({ keyLight, testID }: PageBackdropProps) {
  const theme = useFormTheme();
  if (keyLight ?? theme.keyLight) return <LightBackdrop testID={testID ?? 'system-key-light'} />;
  return (
    <View
      testID={testID ?? 'system-page-backdrop'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.color.canvas }]}
    />
  );
}
