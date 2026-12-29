// "Left and right, over time": ten working takes on one feature, at ?gallery=1&page=set-blr&chrome=0&v=1 to v=10, with
// &state=<name> for a version's main moments. Development gallery only; the data is invented and nothing is saved or sent.
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFonts } from 'expo-font';
import { PREVIEW_TEXT_SCALE } from '../../../gallery/GalleryPreview';
import { AwayPage, CarePage, looks, StageContext, type LookName, type Stage } from './kit';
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
import { sp, tint } from './tokens';

export const versions: readonly { title: string; look: LookName; View: ComponentType<{ state: string }> }[] = [
  { title: '1. Standard: start on the left today', look: 'standard', View: V1 },
  { title: '2. Standard: the screen is your two sides', look: 'standard', View: V2 },
  { title: '3. Standard: ask when you wonder', look: 'standard', View: V3 },
  { title: '4. Standard: the other hand, all week', look: 'standard', View: V4 },
  { title: '5. Refined: a note once a month', look: 'refined', View: V5 },
  { title: '6. Refined: one side is resting', look: 'refined', View: V6 },
  { title: '7. Refined: one sentence, then and now', look: 'refined', View: V7 },
  { title: '8. Clinical: two lines and a keypad', look: 'clinical', View: V8 },
  { title: '9. Clinical: four weeks, then it ends', look: 'clinical', View: V9 },
  { title: '10. Clinical: measured in the warm-up', look: 'clinical', View: V10 },
];

const web = Platform.OS === 'web' && typeof window !== 'undefined';
function address() {
  const query = new URLSearchParams(web ? window.location.search : ''), v = Number(query.get('v')), text = query.get('text');
  return { v: v >= 1 && v <= versions.length ? Math.floor(v) : 1, state: (query.get('state') ?? '').toLowerCase(), scale: text === 'ax2' || text === 'large' ? PREVIEW_TEXT_SCALE[text] : 1, motion: query.get('motion') };
}
function useCalmSetting(motion: string | null) {
  const [calm, setCalm] = useState(() => web && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false);
  useEffect(() => { let on = true; AccessibilityInfo.isReduceMotionEnabled().then((x) => { if (on) setCalm(x); }, () => undefined); return () => { on = false; }; }, []);
  return motion === 'reduced' ? true : motion === 'full' ? false : calm;
}

export function SetBlrGallery() {
  const [{ v, state, scale, motion }] = useState(address), { width, height } = useWindowDimensions(), calm = useCalmSetting(motion), version = versions[v - 1];
  const [ready] = useFonts({ BlrNewsreader400: require('./assets/Newsreader_400Regular.ttf'), BlrNewsreader500: require('./assets/Newsreader_500Medium.ttf') });
  // The frame round the preview hears the version first, then each screen inside it.
  const announce = useCallback((screen: string) => { if (web && window.parent && window.parent !== window) setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: version.title, detail: screen }, '*'), 0); }, [version]);
  const [over, setOver] = useState<'care' | 'away' | null>(state === 'care' ? 'care' : null), care = useCallback(() => setOver('care'), []);
  const wide = width > 520, w = wide ? 402 : width, h = wide ? Math.min(874, height) : height, short = h < 740;
  const stage = useMemo<Stage>(() => ({ look: looks[version.look], scale, calm, width: w, height: h, short, top: short ? 14 : 62, bottom: short ? 8 : 34, announce, care }), [version, scale, calm, w, h, short, announce, care]);
  if (!ready) return <View style={st.fill} />;
  return (
    <View style={[st.fill, wide && st.wide]}>
      <View testID="set-blr" style={[wide ? [st.phone, { width: w, height: h }] : st.fill]}><StageContext.Provider value={stage}>
        {/* The version stays where it was underneath, out of reach, while emergency help is open. */}
        <View style={over ? st.away : st.fill}><version.View state={state} /></View>
        {over === 'care' ? <CarePage onAway={() => setOver('away')} onMistake={() => setOver(null)} /> : over === 'away' ? <AwayPage onClear={() => setOver(null)} onBack={() => setOver('care')} /> : null}
      </StageContext.Provider></View>
    </View>
  );
}

const st = StyleSheet.create({ fill: { flex: 1 }, away: { display: 'none' }, wide: { alignItems: 'center', justifyContent: 'center', backgroundColor: tint.desk }, phone: { borderRadius: sp[44], overflow: 'hidden' } });
