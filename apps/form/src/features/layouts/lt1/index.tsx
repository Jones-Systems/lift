// Ten layouts of Today in the clinical style, over one state. `?gallery=1&page=layouts-lt1&chrome=0&v=1` opens the first;
// `&state=` opens a main state and `&text=large` the larger text. All data is invented and nothing is kept or sent.
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { Platform, StatusBar, StyleSheet, View } from 'react-native';
import { SimulatedChrome } from '../../../variants/a/frame';
import { L, TextScaleOverride, useAccessibilityPrefs, useTextScale } from '../../../variants/a/theme';
import { AppContext, type App } from './kit';
import { clinical, LookContext, type Look } from './look';
import { initial, reduce, STATE_NAMES, type Action, type State, type StateName } from './model';
import { DoneView, Sheets, SnackView } from './parts';
import { VERSIONS } from './versions';

export type Version = { title: string; Today: ComponentType; Work: ComponentType; look?: Look };
const query = (name: string): string | null => { if (Platform.OS !== 'web' || typeof window === 'undefined') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
const announce = (screen: string) => { if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); };

export function LayoutsLt1Page() {
  const v = Math.min(VERSIONS.length, Math.max(1, Number(query('v')) || 1)), asked = query('state') as StateName | null, text = query('text');
  return <TextScaleOverride fontScale={text === 'large' ? 1.94 : null}><TodayApp version={v} state={asked && STATE_NAMES.includes(asked) ? asked : 'ready'} still={query('motion') === 'reduced'} /></TextScaleOverride>;
}

export function TodayApp({ version, state: name = 'ready', still }: { version: number; state?: StateName; still?: boolean }) {
  const { title, Today, Work, look = clinical } = VERSIONS[version - 1], prefs = useAccessibilityPrefs(), { fontScale } = useTextScale();
  const [s, set] = useState<State>(() => initial(name, Date.now())), [now, setNow] = useState(() => Date.now()), [size, setSize] = useState<{ width: number; height: number }>({ width: L.viewport.width, height: L.viewport.height });
  const act = useCallback((a: Action) => { setNow(Date.now()); set((was) => reduce(was, a)); }, []);
  const ticking = (s.phase === 'work' && s.pausedAt === null) || (s.phase === 'snack' && s.snack?.left === null), ends = s.rest?.ends ?? null;
  useEffect(() => { if (!ticking) return undefined; const id = setInterval(() => { const at = Date.now(); setNow(at); if (ends !== null && at >= ends) act({ type: 'end-rest' }); }, 250); return () => clearInterval(id); }, [ticking, ends, act]);
  // The gallery names its page once on load, so this speaks right after it.
  const seen = useRef(''); const at = `${s.phase}:${s.sheet}`;
  useEffect(() => { if (seen.current === at) return undefined; const id = setTimeout(() => { seen.current = at; announce(title); }, 0); return () => clearTimeout(id); }, [at, title]);
  const tall = size.height >= 780, web = Platform.OS === 'web', app: App = { s, act, now, size, low: size.height < 740, big: fontScale > 1.35, calm: still || prefs.reduceMotion, top: tall || !web ? L.viewport.safeTop + 4 : 14, bottom: tall || !web ? L.viewport.safeBottom : 8 };
  return (
    <View style={[st.stage, { backgroundColor: look.page }]}>
      <View testID="lt1-app" style={st.phone} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((was) => (was.width === width && was.height === height ? was : { width, height })); }}>
        <StatusBar barStyle="dark-content" />
        <LookContext.Provider value={look}><AppContext.Provider value={app}>
          {s.phase === 'work' ? <Work /> : s.phase === 'done' ? <DoneView /> : s.phase === 'snack' ? <SnackView /> : <Today />}
          <Sheets />
        </AppContext.Provider></LookContext.Provider>
        {tall ? <SimulatedChrome /> : null}
      </View>
    </View>
  );
}
const st = StyleSheet.create({ stage: { flex: 1, alignItems: 'center', justifyContent: 'center' }, phone: { width: '100%', maxWidth: 440, height: '100%', maxHeight: 956, overflow: 'hidden' } });
