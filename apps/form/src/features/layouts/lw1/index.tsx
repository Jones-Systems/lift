// Opens one of ten arrangements of the workout screen: ?gallery=1&page=layouts-lw1&chrome=0&v=1 to v=10, with &state= for a
// named moment. The page shows the app alone. Everything is sample data in memory.
import { useEffect, useMemo, useReducer, useState, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { SimulatedChrome } from '../../../variants/a/frame';
import { L, TextScaleOverride } from '../../../variants/a/theme';
import { ApiContext, Panels, type Api, type Panel } from './kit';
import { launch, reduce } from './model';
import { steel, ThemeContext, type Theme } from './theme';
import { V1 } from './v1';
import { V2 } from './v2';
import { V3 } from './v3';
import { V4 } from './v4';
import { V5 } from './v5';
import { V6 } from './v6';
import { V7 } from './v7';
import { porcelain, V8 } from './v8';
import { slate, V9 } from './v9';
import { instrument, V10 } from './v10';
import { size } from './tokens';

export const VERSIONS: readonly { title: string; View: ComponentType; theme?: Theme }[] = [
  { title: '1. Numbers lead, one set at a time', View: V1 },
  { title: '2. Two lifts take turns', View: V2 },
  { title: '3. Cues lead, log below', View: V3 },
  { title: '4. The whole workout on a time rail', View: V4 },
  { title: '5. Every set in one chart', View: V5 },
  { title: '6. Log by talking with Coach', View: V6 },
  { title: '7. Movement stage, one-handed log', View: V7 },
  { title: '8. Porcelain: numbers in white light', View: V8, theme: porcelain },
  { title: '9. Steel field: cues in full color', View: V9, theme: slate },
  { title: '10. Instrument: fine scales over the movement', View: V10, theme: instrument },
];

const web = Platform.OS === 'web' && typeof window !== 'undefined';
const query = () => new URLSearchParams(web ? window.location.search : '');
function useCalmMotion(): boolean {
  const [calm, setCalm] = useState(() => web && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setCalm, () => {}); const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm); return () => sub?.remove(); }, []);
  return calm;
}

export function Lw1Page() {
  const [q] = useState(query), index = Math.min(10, Math.max(1, Math.round(Number(q.get('v')) || 1))) - 1;
  return <Lw1App index={index} name={q.get('state')} text={q.get('text')} />;
}
export function Lw1App({ index, name, text }: { index: number; name?: string | null; text?: string | null }) {
  const { title, View: Version, theme = steel } = VERSIONS[index], [s, act] = useReducer(reduce, null, () => launch(name, Date.now(), index === 1)), calm = useCalmMotion();
  const [panel, setPanel] = useState<Panel>(() => (name === 'swap' || name === 'list' || name === 'pause' ? name : name === 'help' ? 'coach' : null)), [now, setNow] = useState(Date.now), [size, setSize] = useState({ width: 0, height: 0 });
  const ticking = s.phase === 'set' || s.phase === 'rest';
  useEffect(() => { setNow(Date.now()); if (!ticking || s.pausedAt) return undefined; const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, [ticking, s.pausedAt, s.restFrom]);
  // After the gallery has named the page itself, name the version that is on it.
  useEffect(() => { if (!web) return undefined; const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0); return () => clearTimeout(id); }, [title, s.phase, panel]);
  const tall = size.height >= 800, top = tall ? L.viewport.safeTop : 14, bottom = tall ? L.viewport.safeBottom : 14;
  const api = useMemo<Api>(() => ({ s, act, now: Math.max(now, s.restFrom, s.startedAt), open: setPanel, calm, ...size, top, bottom }), [s, now, calm, size, top, bottom]);
  const scale = text === 'large' ? 1.5 : text === 'ax2' ? 1.94 : null;
  return (
    <ThemeContext.Provider value={theme}><ApiContext.Provider value={api}><TextScaleOverride fontScale={scale}>
      <View style={[st.desk, { backgroundColor: theme.sunken }]}>
        <View testID="lw1-root" style={[st.phone, { backgroundColor: theme.page }]} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((p) => (p.width === width && p.height === height ? p : { width, height })); }}>
          {size.width ? <Version /> : null}
          {panel ? <Panels key={panel} panel={panel} /> : null}
          {tall ? <SimulatedChrome /> : null}
        </View>
      </View>
    </TextScaleOverride></ApiContext.Provider></ThemeContext.Provider>
  );
}
const st = StyleSheet.create({ desk: { flex: 1, alignItems: 'center', justifyContent: 'center' }, phone: { flex: 1, width: '100%', maxWidth: size.s440, maxHeight: size.s956, overflow: 'hidden' } });
