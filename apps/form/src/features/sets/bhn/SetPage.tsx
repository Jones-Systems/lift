// The gallery page of the set: `?gallery=1&page=set-bhn&chrome=0&v=1` to `v=10`, with `&state=<name>` for a main state.
import { useFonts } from 'expo-font';
import { useCallback, type ComponentType } from 'react';
import { Platform, View } from 'react-native';
import { framedGalleryPage } from '../../../gallery/FramedGalleryPage';
import type { VersionProps } from './shared';
import { skins, type Skin } from './tokens';
import { SkinProvider } from './ui';
import { V1 } from './V1';
import { V2 } from './V2';
import { V3 } from './V3';
import { V4 } from './V4';
import { V5 } from './V5';
import { V6 } from './V6';
import { V7 } from './V7';
import { V8 } from './V8';
import { V9 } from './V9';
import { V10 } from './V10';

export const VERSIONS: readonly { title: string; skin: Skin['id']; View: ComponentType<VersionProps> }[] = [
  { title: '1. Standard: one line under training', skin: 'standard', View: V1 },
  { title: '2. Standard: the week before a visit', skin: 'standard', View: V2 },
  { title: '3. Standard: written like a note', skin: 'standard', View: V3 },
  { title: '4. Standard: paper in, paper out', skin: 'standard', View: V4 },
  { title: '5. Refined: five quiet minutes', skin: 'refined', View: V5 },
  { title: '6. Refined: the letter that fills itself', skin: 'refined', View: V6 },
  { title: '7. Refined: ask, and it answers', skin: 'refined', View: V7 },
  { title: '8. Clinical: keypad first', skin: 'clinical', View: V8 },
  { title: '9. Clinical: a short list, pinned your way', skin: 'clinical', View: V9 },
  { title: '10. Clinical: check-up day', skin: 'clinical', View: V10 },
];

const asked = (name: string) => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

function Page() {
  const version = VERSIONS[Math.min(VERSIONS.length, Math.max(1, Number(asked('v')) || 1)) - 1];
  const [ready] = useFonts({ Newsreader400: require('./assets/Newsreader400.ttf'), Newsreader500: require('./assets/Newsreader500.ttf') });
  // Sent a moment late so that it follows the gallery's own page title.
  const onScreen = useCallback(() => { if (Platform.OS === 'web') setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: version.title }, '*'), 0); }, [version]);
  if (!ready) return <View />;
  return <SkinProvider value={skins[version.skin]}><version.View state={asked('state')} onScreen={onScreen} /></SkinProvider>;
}

export const HealthNumbersSetPage = framedGalleryPage({
  id: 'set-bhn', title: 'Health numbers you choose to keep: ten takes', subtitle: 'Ten different ideas for blood pressure and a few other numbers · sample data',
  captionLead: 'Health numbers', Page, limits: 'Invented numbers; nothing is saved, printed or called. A clinician must review the wording about blood pressure. This page doesn’t prove VoiceOver or native text sizes.',
});
