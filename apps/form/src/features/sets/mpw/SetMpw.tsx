// The paywall, ten ways: ?gallery=1&page=set-mpw&chrome=0&v=1 to v=10, with &state= for the main moments (see store.ts).
// Also &text=large and &motion=reduced. Sample data only: nothing is bought, sent or kept.
import { useCallback, useEffect, useMemo, useReducer, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFonts } from 'expo-font';
import { SimulatedChrome } from '../../../variants/a/frame';
import type { InfoId } from './data';
import { SetContext, type SetApi, type TabId } from './kit';
import { AppleSheet, InfoSheet } from './sheets';
import { preset, reducer } from './store';
import { OtherTab } from './tabs';
import { LOOKS, MAX_WIDTH, u, type StyleId } from './tokens';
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

export type Version = { title: string; style: StyleId; home: TabId; View: ComponentType };
export const VERSIONS: readonly Version[] = [
  { title: '1. Standard: your own week, both ways', style: 'standard', home: 'plan', View: V1 },
  { title: '2. Standard: the free week, day by day', style: 'standard', home: 'today', View: V2 },
  { title: '3. Standard: Coach does one real thing first', style: 'standard', home: 'coach', View: V3 },
  { title: '4. Standard: asked only when you reach for it', style: 'standard', home: 'workout', View: V4 },
  { title: '5. Refined: a letter you answer', style: 'refined', home: 'today', View: V5 },
  { title: '6. Refined: one sentence, one price', style: 'refined', home: 'workout', View: V6 },
  { title: '7. Refined: for people who dislike paywalls', style: 'refined', home: 'you', View: V7 },
  { title: '8. Clinical: does it fit how you train', style: 'clinical', home: 'progress', View: V8 },
  { title: '9. Clinical: choose how you train next', style: 'clinical', home: 'plan', View: V9 },
  { title: '10. Clinical: one lent workout, itemised', style: 'clinical', home: 'workout', View: V10 },
];

const query = (name: string): string | null => { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
const TEXT: Record<string, number> = { standard: 1, ax2: 1.94, large: 2.35 };
const SETTLE_MS = 1100, TALL = 780, ISLAND = 62, HOME_BAR = 30;

export function SetMpwPage({ v, state }: { v?: number; state?: string }) {
  const index = Math.min(VERSIONS.length, Math.max(1, v ?? (Number(query('v')) || 1))) - 1;
  const [fonts] = useFonts({ Newsreader500: require('./fonts/Newsreader500.ttf'), Newsreader400: require('./fonts/Newsreader400.ttf') });
  return fonts || Platform.OS !== 'web' ? <SetApp key={index} version={VERSIONS[index]} start={state ?? query('state') ?? 'home'} /> : <View style={s.root} />;
}

function SetApp({ version, start }: { version: Version; start: string }) {
  const window_ = useWindowDimensions(), look = LOOKS[version.style], scale = TEXT[query('text') ?? 'standard'] ?? 1;
  const [state, send] = useReducer(reducer, start, preset), [tab, setTab] = useState<TabId>(version.home), [info, setInfo] = useState<InfoId | null>(null);
  const [calm, setCalm] = useState(() => query('motion') === 'reduced');
  useEffect(() => { if (query('motion')) return undefined; let live = true; void AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (live) setCalm(on); }, () => undefined); return () => { live = false; }; }, []);
  // Apple's answer comes back after a moment.
  useEffect(() => { if (state.status !== 'working' && state.status !== 'restoring') return undefined; const id = setTimeout(() => send({ type: 'settle' }), SETTLE_MS); return () => clearTimeout(id); }, [state.status]);
  // A page that frames the preview hears which version shows, on load and on every change of screen.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent) return undefined;
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: version.title }, '*'), 0); return () => clearTimeout(id);
  }, [version.title, state.view, state.access, tab]);
  const goTab = useCallback((to: TabId) => { setTab(to); send({ type: 'home' }); }, []);
  const tall = window_.height >= TALL && Platform.OS === 'web', size = useMemo(() => ({ width: Math.min(window_.width, MAX_WIDTH), height: window_.height }), [window_.width, window_.height]);
  const api = useMemo<SetApi>(() => ({ state, send, look, scale, big: scale > 1.3, calm, tab, goTab, openInfo: setInfo, start, size, top: tall ? ISLAND : u * 3, bottom: tall ? HOME_BAR : u * 2 }), [state, look, scale, calm, tab, goTab, start, size, tall]);
  const { View: Current } = version, away = tab !== version.home && state.view === 'home';
  return (
    <SetContext.Provider value={api}>
      <View testID="set-mpw-gallery" style={[s.root, { backgroundColor: look.paper }]}>
        <View style={s.phone}>
          {away ? <OtherTab id={tab} home={version.home} /> : null}
          {/* Kept while another tab shows, so a visit elsewhere loses nothing. */}
          <View style={[s.phone, away && s.away]}><Current /></View>
          {state.status === 'sheet' ? <AppleSheet /> : null}
          {info ? <InfoSheet id={info} onClose={() => setInfo(null)} /> : null}
          {tall ? <SimulatedChrome /> : null}
        </View>
      </View>
    </SetContext.Provider>
  );
}

const s = StyleSheet.create({ root: { flex: 1, alignItems: 'center' }, phone: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, overflow: 'hidden' }, away: { display: 'none' } });
