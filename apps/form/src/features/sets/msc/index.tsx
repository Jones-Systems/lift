// Cues read aloud: ten takes on one feature (?gallery=1&page=set-msc&chrome=0&v=1 to v=10).
// `&state=` opens a named moment, `&text=ax2|large` tries larger text and `&motion=reduced` stills the page. Everything is
// invented sample data. The browser's own voice reads the cues, only after a tap and never when a page opens. No microphone,
// music or headphones are read or changed, and nothing is sent or kept.
import { useFonts } from 'expo-font';
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { PREVIEW_TEXT_SCALE, type PreviewText } from '../../../gallery/GalleryPreview';
import { Env, type VersionProps } from './kit';
import { LOOKS, z } from './tokens';
import V1 from './v1';
import V10 from './v10';
import V2 from './v2';
import V3 from './v3';
import V4 from './v4';
import V5 from './v5';
import V6 from './v6';
import V7 from './v7';
import V8 from './v8';
import V9 from './v9';
import { versions } from './versions';

const SCREENS: readonly ComponentType<VersionProps>[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const web = Platform.OS === 'web' && typeof window !== 'undefined';
/** Tells the page that frames the preview which version shows: its title and nothing else. */
const announce = (title: string) => { if (web) setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); };

export function CuesAloudSet() {
  const [fonts] = useFonts({ Newsreader400: require('./assets/Newsreader400.ttf'), Newsreader500: require('./assets/Newsreader500.ttf') }), size = useWindowDimensions();
  const [query] = useState(() => new URLSearchParams(web ? window.location.search : '')), [calm, setCalm] = useState(query.get('motion') === 'reduced');
  const version = versions.find((v) => String(v.n) === query.get('v')) ?? versions[0], Screen = SCREENS[version.n - 1], asked = query.get('state') ?? '', look = LOOKS[version.look], scale = PREVIEW_TEXT_SCALE[(query.get('text') ?? 'standard') as PreviewText] ?? 1;
  const width = Math.min(z.phone, size.width), height = Math.min(z.phoneHigh, size.height), env = useMemo(() => ({ look, scale, calm, short: height < z.short, large: scale > z.largeFrom, width, height }), [look, scale, calm, width, height]);
  useEffect(() => {
    if (query.has('motion')) return undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then(setCalm);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm); return () => sub.remove();
  }, [query]);
  // The gallery shell names the page once when it mounts, so the version's own title follows it, and again after each tap.
  useEffect(() => {
    announce(version.title); if (!web) return undefined;
    const tell = () => announce(version.title); window.addEventListener('click', tell); return () => window.removeEventListener('click', tell);
  }, [version.title]);
  return (
    <View style={[s.out, { backgroundColor: look.quiet }]}><View testID="set-msc" style={[s.phone, { backgroundColor: look.paper }]}>
      {fonts ? <Env.Provider value={env}><Screen start={version.states.includes(asked) ? asked : version.states[0]} /></Env.Provider> : null}
    </View></View>
  );
}
const s = StyleSheet.create({ out: { flex: 1, alignItems: 'center', justifyContent: 'center' }, phone: { flex: 1, width: '100%', maxWidth: z.phone, maxHeight: z.phoneHigh, overflow: 'hidden' } });
