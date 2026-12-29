// Starting weights and a strength check: ten takes on one feature. Opens at ?gallery=1&page=set-tsw&chrome=0&v=1 to v=10,
// with &state=<name> for a main state. Shows only the app; there is no switcher.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { KitProvider, SKINS, type Skin, type VersionProps } from './kit';
import { TITLES } from './titles';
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

const VERSIONS: readonly ComponentType<VersionProps>[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const skinOf = (v: number): Skin => (v <= 4 ? SKINS.standard : v <= 7 ? SKINS.refined : SKINS.clinical);
const ask = (name: string): string | null => { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

export function SetTswGallery() {
  const [ready] = useFonts({ TswSerif: require('./fonts/Newsreader-Medium.ttf') });
  const [v] = useState(() => Math.min(10, Math.max(1, Number(ask('v')) || 1))), [at] = useState(() => ask('state') ?? 'start');
  const [calm, setCalm] = useState(() => ask('motion') === 'reduced');
  useEffect(() => { if (ask('motion')) return undefined; AccessibilityInfo.isReduceMotionEnabled().then(setCalm, () => undefined); const s = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm); return () => s.remove(); }, []);
  const scale = PREVIEW_TEXT_SCALE[(ask('text') ?? 'standard') as PreviewText] ?? 1, skin = skinOf(v), title = TITLES[v - 1];
  const seen = useCallback(() => { if (Platform.OS === 'web' && typeof window !== 'undefined') window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'); }, [title]);
  const kit = useMemo(() => ({ skin, scale, calm }), [skin, scale, calm]), Version = VERSIONS[v - 1];
  return (
    <View style={[s.stage, { backgroundColor: skin.paper }]}>
      <View style={s.app} testID={`tsw-v${v}`}>{ready ? <KitProvider value={kit}><Version at={at} seen={seen} /></KitProvider> : null}</View>
    </View>
  );
}
const s = StyleSheet.create({ stage: { flex: 1, alignItems: 'center' }, app: { flex: 1, width: '100%', maxWidth: 430, maxHeight: 932, overflow: 'hidden' } });
