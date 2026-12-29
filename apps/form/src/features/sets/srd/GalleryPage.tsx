// The gallery page of the set: `&v=1` to `&v=10` picks a version and `&state=<name>` opens it at a main state (see STARTS in
// each version). Only the app shows; there is no switcher here.
import { useFonts } from 'expo-font';
import { useCallback, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { VersionProps } from './model';
import { k, LOOKS, type LookId } from './tokens';
import { Elsewhere, LookProvider, TabProvider, type TabId } from './ui';
import { V01 } from './V01';
import { V02 } from './V02';
import { V03 } from './V03';
import { V04 } from './V04';
import { V05 } from './V05';
import { V06 } from './V06';
import { V07 } from './V07';
import { V08 } from './V08';
import { V09 } from './V09';
import { V10 } from './V10';

export const VERSIONS: readonly { title: string; look: LookId; /** The tab it lives under. */ home: TabId; Version: ComponentType<VersionProps> }[] = [
  { title: '1. Standard: notes beside today’s workout', look: 'standard', home: 'today', Version: V01 },
  { title: '2. Standard: one idea, read during your rests', look: 'standard', home: 'workout', Version: V02 },
  { title: '3. Standard: questions that narrow to your answer', look: 'standard', home: 'coach', Version: V03 },
  { title: '4. Standard: the 3D person follows each step', look: 'standard', home: 'plan', Version: V04 },
  { title: '5. Refined: one decision about your week, every Sunday', look: 'refined', home: 'today', Version: V05 },
  { title: '6. Refined: a sentence that opens as far as you like', look: 'refined', home: 'today', Version: V06 },
  { title: '7. Refined: read to you after training', look: 'refined', home: 'workout', Version: V07 },
  { title: '8. Clinical: a short course in three workouts', look: 'clinical', home: 'plan', Version: V08 },
  { title: '9. Clinical: change the numbers in the text', look: 'clinical', home: 'plan', Version: V09 },
  { title: '10. Clinical: your own handbook', look: 'clinical', home: 'progress', Version: V10 },
];
const fonts = {
  Newsreader400: require('./assets/Newsreader_400Regular.ttf'), Newsreader500: require('./assets/Newsreader_500Medium.ttf'),
};
const asked = (name: string) => (Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get(name) : null);

export function SetSrd() {
  const [ready] = useFonts(fonts), [n] = useState(() => { const v = Number(asked('v')); return Number.isInteger(v) && v >= 1 && v <= VERSIONS.length ? v - 1 : 0; }), [state] = useState(() => asked('state') ?? undefined);
  const { title, look, home, Version } = VERSIONS[n], [away, setAway] = useState<TabId | null>(null);
  // A moment later, so it follows the gallery's own name for the page.
  const onScreen = useCallback(() => { if (Platform.OS === 'web' && typeof window !== 'undefined') setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); }, [title]);
  return (
    <LookProvider look={look}>
      <View style={[s.page, { backgroundColor: LOOKS[look].color.paper }]}>
        {ready ? (
          <TabProvider value={(tab) => { setAway(tab === home ? null : tab); onScreen(); }}>
            <View style={[s.app, away && s.under]}><Version initial={state} onScreen={onScreen} /></View>
            {away ? <View style={s.app}><Elsewhere key={away} tab={away} /></View> : null}
          </TabProvider>
        ) : null}
      </View>
    </LookProvider>
  );
}
const s = StyleSheet.create({ page: { flex: 1, alignItems: 'center' }, app: { flex: 1, width: k.full, maxWidth: k.widest }, /** Still there, with everything as it was left. */ under: { display: 'none' } });
