import type { FormAccountAppProps } from './src/features/contract';
import { MembershipHost, membershipConfiguration, renderMembership } from './src/membership/MembershipHost';
import { Platform, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFormFonts } from './src/fonts';
import { GalleryShell } from './src/GalleryShell';
import { FormRuntime } from './src/FormRuntime';
import { SettingsSlot } from './src/settings';
import { TrainingSlot } from './src/features/training';
import { L, variantTheme } from './src/features/shared/tokens';

const rootFill = variantTheme?.surfaces.root.fill ?? '#FFFFFF';

const membership = Platform.OS === 'ios' ? membershipConfiguration(process.env.EXPO_PUBLIC_FORM_MEMBERSHIP) : null;
const wrapMembership: FormAccountAppProps['wrapMembership'] = (ctx, changed, children) => (
  <MembershipHost key={ctx.sessionGeneration} ctx={ctx} configuration={membership} onEntitlements={changed}>
    {children}
  </MembershipHost>
);

export default function App() {
  const fontsReady = useFormFonts();
  const query = Platform.OS === 'web' && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search)
    : null;
  const gallery = query?.get('gallery') === '1';
  const capture = query?.get('capture') === '3';
  const large = query?.get('device') === 'iphone-17-pro-max';
  // Web: the app previews inside the reference phone frame; gallery routes get the whole window, so PreviewPage can put
  // its controls beside the device and a direction preview draws its own phone frame (GalleryShell).
  const frame = (
    <SafeAreaProvider testID="form2-root-frame" style={[styles.fill,
      Platform.OS === 'web' && (gallery ? styles.webFull : styles.webPhone),
      capture && {
        flex: 0,
        width: large ? 440 : 402,
        maxWidth: large ? 440 : 402,
        height: large ? 956 : 874,
        maxHeight: large ? 956 : 874,
        transform: [{ scale: 3 }],
        transformOrigin: 'left top',
        overflow: 'hidden',
      }]}>
      {variantTheme && Platform.OS !== 'web'
        ? <StatusBar barStyle={variantTheme.appearance === 'dark' ? 'light-content' : 'dark-content'} />
        : null}
      {fontsReady ? (gallery ? <GalleryShell /> : <FormRuntime
        {...(membership ? { renderMembership, wrapMembership } : {})}
        guidedPhotos={Platform.OS === 'ios' && process.env.EXPO_PUBLIC_FORM_GUIDED_PHOTOS === '1'}
        accountClosure={__DEV__ && process.env.EXPO_PUBLIC_FORM_ACCOUNT_CLOSURE === 'source-only' ? 'source-only' : undefined}
        renderSettings={ctx => <SettingsSlot {...ctx} />}
        renderHome={ctx => <TrainingSlot {...ctx} adaptiveCoach={process.env.EXPO_PUBLIC_FORM_ADAPTIVE_COACH === '1'}
          adaptiveChanges={process.env.EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES === '1'} />}
      />) : <View style={styles.fill} />}
    </SafeAreaProvider>
  );
  if (Platform.OS !== 'web' || capture) return <GestureHandlerRootView style={styles.fill}>{frame}</GestureHandlerRootView>;
  return (
    <GestureHandlerRootView style={styles.webStage}>{frame}</GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: rootFill },
  webStage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: rootFill },
  webPhone: { width: '100%', maxWidth: L.viewport.width, maxHeight: L.viewport.height },
  webFull: { width: '100%', alignSelf: 'stretch' },
});
