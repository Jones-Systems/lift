// "Not feeling well today": ten working takes on one feature, at ?gallery=1&page=set-brc&chrome=0&v=1 to v=10, with
// &state=<name> for a version's main moments. Development gallery only; the data is invented and nothing is saved or sent.
import { useCallback, useMemo, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFonts } from 'expo-font';
import { useEffect } from 'react';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { Going, type Session } from './Going';
import { StageContext, type Stage } from './kit';
import { looks, sp, tint, type LookName } from './tokens';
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

export const versions: readonly { title: string; look: LookName; View: ComponentType<{ state: string }> }[] = [
  { title: '1. Standard: one word changes the workout', look: 'standard', View: V1 },
  { title: '2. Standard: four ways through today', look: 'standard', View: V2 },
  { title: '3. Standard: answered from the lock screen', look: 'standard', View: V3 },
  { title: '4. Standard: tell Coach once', look: 'standard', View: V4 },
  { title: '5. Refined: away until I say', look: 'refined', View: V5 },
  { title: '6. Refined: weeks have names', look: 'refined', View: V6 },
  { title: '7. Refined: settled the evening before', look: 'refined', View: V7 },
  { title: '8. Clinical: the facts, with switches', look: 'clinical', View: V8 },
  { title: '9. Clinical: a budget of sets', look: 'clinical', View: V9 },
  { title: '10. Clinical: the way back in steps', look: 'clinical', View: V10 },
];

const web = Platform.OS === 'web' && typeof window !== 'undefined';
function address() {
  const query = new URLSearchParams(web ? window.location.search : ''), v = Number(query.get('v'));
  const text = query.get('text');
  return { v: v >= 1 && v <= versions.length ? Math.floor(v) : 1, state: (query.get('state') ?? '').toLowerCase(), scale: text === 'ax2' || text === 'large' ? PREVIEW_TEXT_SCALE[text] : 1, motion: query.get('motion') };
}
function useCalmSetting(motion: string | null) {
  const [calm, setCalm] = useState(() => web && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false);
  useEffect(() => { let on = true; AccessibilityInfo.isReduceMotionEnabled().then((x) => { if (on) setCalm(x); }, () => undefined); return () => { on = false; }; }, []);
  return motion === 'reduced' ? true : motion === 'full' ? false : calm;
}

export function SetBrcGallery() {
  const [{ v, state, scale, motion }] = useState(address), { width, height } = useWindowDimensions(), calm = useCalmSetting(motion), version = versions[v - 1];
  const [ready] = useFonts({ BrcNewsreader400: require('./assets/Newsreader_400Regular.ttf'), BrcNewsreader500: require('./assets/Newsreader_500Medium.ttf') });
  // The frame round the preview hears the version first, then each screen inside it.
  const announce = useCallback((screen: string) => { if (web && window.parent && window.parent !== window) setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: version.title, detail: screen }, '*'), 0); }, [version]);
  const [session, setSession] = useState<Session | null>(null), begin = useCallback((next: Session) => setSession(next), []);
  const wide = width > 520, w = wide ? 402 : width, h = wide ? Math.min(874, height) : height, short = h < 740;
  const stage = useMemo<Stage>(() => ({ look: looks[version.look], scale, calm, width: w, height: h, short, top: short ? 14 : 62, bottom: short ? 8 : 34, announce, begin }), [version, scale, calm, w, h, short, announce, begin]);
  if (!ready) return <View style={st.fill} />;
  return (
    <View style={[st.fill, wide && st.wide]}>
      <View testID="set-brc" style={[wide ? [st.phone, { width: w, height: h }] : st.fill]}><StageContext.Provider value={stage}>
        {/* The version stays where it was underneath, out of reach, while a workout is open. */}
        <View style={session ? st.away : st.fill}><version.View state={state} /></View>
        {session ? <Going {...session} onClose={() => setSession(null)} /> : null}
      </StageContext.Provider></View>
    </View>
  );
}

const st = StyleSheet.create({ fill: { flex: 1 }, away: { display: 'none' }, wide: { alignItems: 'center', justifyContent: 'center', backgroundColor: tint.desk }, phone: { borderRadius: sp[44], overflow: 'hidden' } });
