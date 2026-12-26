import { useEffect } from 'react';
import type { FormAccountAppProps } from './src/features/contract';
import { MembershipHost, membershipConfiguration, renderMembership } from './src/membership/MembershipHost';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFormFonts } from './src/fonts';
import { GalleryShell } from './src/GalleryShell';
import { FormRuntime } from './src/FormRuntime';
import { HealthAutoSync, renderHealth } from './src/health';
import { SettingsSlot } from './src/settings';
import { ActivityHomeEntry, createActivityRenderer } from './src/activity/presentation';
import { TrainingSlot } from './src/features/training';
import { ContextReviewScreen } from './src/features/training/context-review/ContextReviewScreen';
import { AccountSecurityScreen } from './src/features/credentials/account-security/AccountSecurityScreen';

const membership = Platform.OS === 'ios' ? membershipConfiguration(process.env.EXPO_PUBLIC_FORM_MEMBERSHIP) : null;
const wrapMembership: FormAccountAppProps['wrapMembership'] = (ctx, changed, children) => (
  <MembershipHost key={ctx.sessionGeneration} ctx={ctx} configuration={membership} onEntitlements={changed}>
    {children}
  </MembershipHost>
);
const renderActivity = createActivityRenderer();
const renderContextConfirmation: FormAccountAppProps['renderContextConfirmation'] = ctx =>
  <ContextReviewScreen key={ctx.sessionGeneration} ctx={ctx} />;

// The shell ends the visit when this identity changes, so it must stay stable across renders.
const renderAccountSecurity: FormAccountAppProps['renderAccountSecurity'] = ctx =>
  <AccountSecurityScreen key={ctx.sessionGeneration} {...ctx} />;

export default function App() {
  useEffect(() => {
    // An export that was being shared when Form closed must not stay on the phone.
    if (Platform.OS === 'ios') void import('./src/account-lifecycle/exportFile').then(files => files.clearExportFiles()).catch(() => {});
  }, []);
  const fontsReady = useFormFonts();
  const query = Platform.OS === 'web' && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search)
    : null;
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
      {fontsReady ? (gallery ? <GalleryShell /> : <FormRuntime
        {...(membership ? { renderMembership, wrapMembership } : {})}
        guidedPhotos={Platform.OS === 'ios' && process.env.EXPO_PUBLIC_FORM_GUIDED_PHOTOS === '1'}
        {...(process.env.EXPO_PUBLIC_FORM_APPLE_HEALTH === '1' ? { renderHealth } : {})}
        {...(process.env.EXPO_PUBLIC_FORM_ACTIVITY === '1' ? { renderActivity } : {})}
        renderSettings={ctx => <SettingsSlot {...ctx} />}
        {...(process.env.EXPO_PUBLIC_FORM_NEW_PLAN === '1' ? { renderContextConfirmation } : {})}
        renderAccountSecurity={renderAccountSecurity}
        renderHome={ctx => <>{process.env.EXPO_PUBLIC_FORM_APPLE_HEALTH === '1' ? <HealthAutoSync ctx={ctx} /> : null}<ActivityHomeEntry ctx={ctx} render={home => <TrainingSlot {...home}
          adaptiveCoach={process.env.EXPO_PUBLIC_FORM_ADAPTIVE_COACH === '1'}
          adaptiveChanges={process.env.EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES === '1'} />} /></>}
      />) : <View style={styles.fill} />}
    </SafeAreaProvider>
  );
  if (Platform.OS !== 'web' || capture) return <GestureHandlerRootView style={styles.fill}>{frame}</GestureHandlerRootView>;
  return (
    <GestureHandlerRootView style={styles.webStage}>{frame}</GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#FFFFFF' },
  webStage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  webPhone: { width: '100%', maxWidth: 402, maxHeight: 874 },
});
