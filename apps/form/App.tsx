import type { FormAccountAppProps } from './src/features/contract';
import { MembershipHost, membershipConfiguration, renderMembership } from './src/membership/MembershipHost';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFormFonts } from './src/fonts';
import { journeyLaunch, type Launch } from './src/journeys/launch';
import { GalleryShell } from './src/GalleryShell';
import { FormRuntime } from './src/FormRuntime';
import { SettingsSlot } from './src/settings';
import { TrainingSlot } from './src/features/training';

const membership = Platform.OS === 'ios' ? membershipConfiguration(process.env.EXPO_PUBLIC_FORM_MEMBERSHIP) : null;
const wrapMembership: FormAccountAppProps['wrapMembership'] = (ctx, changed, children) => (
  <MembershipHost key={ctx.sessionGeneration} ctx={ctx} configuration={membership} onEntitlements={changed}>
    {children}
  </MembershipHost>
);

function JourneyRoot({ launch }: { launch: Launch }) {
  // Keep the optional renderer and sample storage out of ordinary startup.
  const { Journeys } = require('./src/journeys') as typeof import('./src/journeys');
  return <Journeys launch={launch} />;
}

// Kept out of ordinary startup, like the other journeys.
function GoodNotebookRoot() {
  const { GoodNotebook } = require('./src/journeys/h8') as typeof import('./src/journeys/h8');
  return <GoodNotebook />;
}

export default function App() {
  const query = Platform.OS === 'web' && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search)
    : null;
  if (query?.get('journey') === 'h8') return <GoodNotebookRoot />;
  const gallery = query?.get('gallery') === '1';
  const launch = journeyLaunch(query);
  const fontsReady = useFormFonts(!gallery && !!launch?.local);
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
      {fontsReady ? (gallery ? <GalleryShell /> : launch ? <JourneyRoot launch={launch} /> : <FormRuntime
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
  fill: { flex: 1, backgroundColor: '#FFFFFF' },
  webStage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  webPhone: { width: '100%', maxWidth: 402, maxHeight: 874 },
});
