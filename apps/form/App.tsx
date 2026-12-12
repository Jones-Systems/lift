import { useState, type ComponentProps } from 'react';
import { launchOptions, liveEdition } from './src/coreLab/launch';
import { Platform, StatusBar, StyleSheet, View } from 'react-native';
import type { FormAccountAppProps } from './src/features/contract';
import { MembershipHost, membershipConfiguration, renderMembership } from './src/membership/MembershipHost';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFormFonts } from './src/fonts';
import { GalleryShell } from './src/GalleryShell';
import { FormRuntime } from './src/FormRuntime';
import { SettingsSlot } from './src/settings';
import { TrainingSlot } from './src/features/training';
import { variantTheme } from './src/features/shared/tokens';

const rootFill = variantTheme?.surfaces.root.fill ?? '#FFFFFF';

const membership = Platform.OS === 'ios' ? membershipConfiguration(process.env.EXPO_PUBLIC_FORM_MEMBERSHIP) : null;
const wrapMembership: FormAccountAppProps['wrapMembership'] = (ctx, changed, children) => (
  <MembershipHost key={ctx.sessionGeneration} ctx={ctx} configuration={membership} onEntitlements={changed}>
    {children}
  </MembershipHost>
);

// Account editions share all service gates with the original runtime.
const accountOptions: ComponentProps<typeof FormRuntime> = {
  ...(membership ? { renderMembership, wrapMembership } : {}),
  guidedPhotos: Platform.OS === 'ios' && process.env.EXPO_PUBLIC_FORM_GUIDED_PHOTOS === '1',
  accountClosure: __DEV__ && process.env.EXPO_PUBLIC_FORM_ACCOUNT_CLOSURE === 'source-only' ? 'source-only' : undefined,
  renderSettings: ctx => <SettingsSlot {...ctx} />,
  renderHome: ctx => <TrainingSlot {...ctx} adaptiveCoach={process.env.EXPO_PUBLIC_FORM_ADAPTIVE_COACH === '1'}
    adaptiveChanges={process.env.EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES === '1'} />,
};

export default function App() {
  const fontsReady = useFormFonts();
  const web = Platform.OS === 'web' && typeof window !== 'undefined';
  const preview = web && window.location.href === 'about:srcdoc'
    ? document.getElementById('root')?.getAttribute('data-form-preview') : null;
  const query = Platform.OS === 'web' && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search) : null;
  const [exitPreview, setExitPreview] = useState(false);
  const launch = exitPreview ? null : launchOptions(preview ? new URLSearchParams(preview) : query);
  // Keep the studio out of ordinary launches, including the original numbered editions.
  const Studio = launch ? (require('./src/coreLab') as typeof import('./src/coreLab')).CoreLab : null;
  // Only an explicitly built loopback web preview may inspect the account components with fixtures.
  const inspect = web && !preview && launch && process.env.EXPO_PUBLIC_FORM_INSPECTION === '1'
    && ['127.0.0.1', 'localhost', '[::1]'].includes(window.location.hostname) ? query?.get('inspect') : null;
  const Inspection = inspect ? (require('./src/coreLab/inspection') as typeof import('./src/coreLab/inspection')).EditionInspection : null;
  const edition = liveEdition();
  const AccountEdition = edition && !launch ? (require('./src/coreLab/live') as typeof import('./src/coreLab/live')).EditionRuntime : null;
  const gallery = query?.get('gallery') === '1';
  const capture = query?.get('capture') === '3';
  const large = query?.get('device') === 'iphone-17-pro-max';
  const frame = (
    <SafeAreaProvider testID="form2-root-frame" style={[styles.fill,
      Platform.OS === 'web' && styles.webPhone,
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
      {fontsReady ? (launch && Inspection && inspect ? <Inspection edition={launch.edition} at={inspect} />
        : launch && Studio ? <Studio launch={launch} leave={preview ? undefined : () => setExitPreview(true)} /> : gallery ? <GalleryShell /> :
          edition && AccountEdition ? <AccountEdition edition={edition} options={accountOptions} /> : <FormRuntime {...accountOptions} />) : <View style={styles.fill} />}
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
  webPhone: { width: '100%', maxWidth: 402, maxHeight: 874 },
});
