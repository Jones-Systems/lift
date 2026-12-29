// The gallery page for this set. `v` picks one of the ten, `state` opens one moment of it; `text` and `motion` follow the gallery.
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { FONTS, SettingProvider, SKINS, type Setting, type SkinId, type VersionProps } from './ui';
import { V1 } from './v1';
import { V2 } from './v2';
import { V3 } from './v3';
import { V4 } from './v4';
import { V5 } from './v5';
import { V6 } from './v6';
import { V7 } from './v7';
import { V8 } from './v8';
import { V9 } from './v9';
import { V10 } from './v10';

const VERSIONS: readonly { title: string; skin: SkinId; View: ComponentType<VersionProps> }[] = [
  { title: '1. Standard: take it with you', skin: 'standard', View: V1 },
  { title: '2. Standard: every set shows where it is', skin: 'standard', View: V2 },
  { title: '3. Standard: a shelf for what is waiting', skin: 'standard', View: V3 },
  { title: '4. Standard: one honest number', skin: 'standard', View: V4 },
  { title: '5. Refined: a bookmark at your last set', skin: 'refined', View: V5 },
  { title: '6. Refined: read back at the end', skin: 'refined', View: V6 },
  { title: '7. Refined: an example your numbers replace', skin: 'refined', View: V7 },
  { title: '8. Clinical: two devices on one clock', skin: 'clinical', View: V8 },
  { title: '9. Clinical: your phone answers first', skin: 'clinical', View: V9 },
  { title: '10. Clinical: a range that narrows', skin: 'clinical', View: V10 },
];
const asked = (name: string): string | null => { try { return typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search ?? '').get(name); } catch { return null; } };
const tell = (screen: string) => { if (Platform.OS === 'web' && typeof window !== 'undefined') window.parent?.postMessage({ type: 'form-preview:screen', screen }, '*'); };

export function SetAofGallery() {
  const at = Math.min(VERSIONS.length, Math.max(1, Number.parseInt(asked('v') ?? '1', 10) || 1)) - 1, version = VERSIONS[at];
  const [ready] = useFonts(FONTS), window = useWindowDimensions(), inset = useSafeAreaInsets();
  const text = asked('text'), motion = asked('motion'), [system, setSystem] = useState(false);
  useEffect(() => {
    let on = true; void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (on) setSystem(value); });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystem); return () => { on = false; sub?.remove(); };
  }, []);
  // A short wait lets the gallery name its page first, so the version's own title is the last word.
  const said = useCallback(() => { setTimeout(() => tell(version.title), 30); }, [version]);
  const setting = useMemo<Setting>(() => ({
    k: SKINS[version.skin], text: text === 'ax2' || text === 'large' ? PREVIEW_TEXT_SCALE[text] : 1, calm: motion === 'reduced' || (motion !== 'full' && system),
    low: window.height < 720, top: inset.top, bottom: inset.bottom, said,
  }), [version, text, motion, system, window.height, inset.top, inset.bottom, said]);
  return (
    <View style={[styles.stage, { backgroundColor: setting.k.quiet }]}>
      <View style={[styles.phone, { backgroundColor: setting.k.paper }]} testID={`aof-v${at + 1}`}>
        {ready ? <SettingProvider value={setting}><version.View state={asked('state')} /></SettingProvider> : null}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({ stage: { flex: 1, alignItems: 'center', justifyContent: 'center' }, phone: { flex: 1, width: '100%', maxWidth: 440, maxHeight: 956, overflow: 'hidden' } });
