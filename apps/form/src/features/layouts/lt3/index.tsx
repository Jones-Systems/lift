// Today in the standard look, in ten arrangements: `?gallery=1&page=layouts-lt3&chrome=0&v=1` to `v=10`, with
// `&state=` planned, rest, missed, first, preview, progress, workout, snack or finish. Shows the app alone, no switcher.
import { useEffect, useMemo, type ComponentType } from 'react';
import { AccessibilityInfo, Platform, StatusBar, useWindowDimensions, View } from 'react-native';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCENARIOS, type Scenario } from './data';
import { EnvContext, type Env } from './kit';
import { c } from './look';
import { Elsewhere, Tabs } from './parts';
import { TodayContext, useTodayState, type State } from './state';
import { V1 } from './V1';
import { V2 } from './V2';
import { V3 } from './V3';
import { V4 } from './V4';
import { V5 } from './V5';
import { V6 } from './V6';
import { V7 } from './V7';
import { toneOf, V8 } from './V8';
import { V9 } from './V9';
import { V10 } from './V10';

export const VERSIONS: readonly { title: string; View: ComponentType; tabs?: (s: State) => string }[] = [
  { title: '1. Each day is a page', View: V1 }, { title: '2. Two halves, one grows', View: V2 }, { title: '3. Everything by your thumb', View: V3 }, { title: '4. The day by the hour', View: V4 }, { title: '5. The month on top', View: V5 },
  { title: '6. A conversation', View: V6 }, { title: '7. Days down the side', View: V7 }, { title: '8. Day pages, one calm tone', View: V8, tabs: toneOf }, { title: '9. Two halves, led by the figure', View: V9 }, { title: '10. Side rail, large lettering', View: V10 },
];
const TEXT: Record<string, number> = { standard: 1, large: 1.35, ax2: 1.94 };
const query = (name: string) => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
const announce = (screen: string) => { if (Platform.OS === 'web' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); };

function useCalmMotion(): boolean {
  const asked = query('motion'), [calm, setCalm] = useState(asked === 'reduced');
  useEffect(() => { if (asked) return undefined; let live = true; void AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (live) setCalm(v); }); const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm); return () => { live = false; sub.remove(); }; }, [asked]);
  return calm;
}
export function LT3({ v, scenario, scale = 1 }: { v: number; scenario: Scenario; scale?: number }) {
  const { title, View: Version, tabs } = VERSIONS[v - 1], today = useTodayState(scenario), { s } = today, inset = useSafeAreaInsets(), window = useWindowDimensions(), calm = useCalmMotion();
  const high = Math.min(window.height, 932), wide = Math.min(window.width, 440), web = Platform.OS === 'web';
  const env = useMemo<Env>(() => ({ scale, calm, big: scale > 1.3, short: high < 740, top: web ? (high < 740 ? 16 : 48) : inset.top, bottom: web ? (high < 740 ? 12 : 26) : inset.bottom }), [scale, calm, high, web, inset.top, inset.bottom]);
  // The gallery around this page names itself when it opens, so the version speaks a moment later, and on every change.
  useEffect(() => { announce(title); const id = setTimeout(() => announce(title), 60); return () => clearTimeout(id); }, [title, s.view, s.tab]);
  const bar = s.tab !== 'today' || s.view === 'today' || s.view === 'preview';
  return (
    <EnvContext.Provider value={env}><TodayContext.Provider value={today}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.wash }}>
        <StatusBar barStyle="dark-content" />
        <View testID={`lt3-v${v}`} style={{ width: wide, height: web ? high : '100%', backgroundColor: c.paper, overflow: 'hidden' }}>
          <View style={{ flex: 1 }}>{s.tab === 'today' ? <Version /> : <Elsewhere />}</View>
          {bar ? <Tabs bg={s.tab === 'today' ? tabs?.(s) : undefined} /> : null}
        </View>
      </View>
    </TodayContext.Provider></EnvContext.Provider>
  );
}
export function LayoutsLT3Page() {
  const v = Math.min(VERSIONS.length, Math.max(1, Number(query('v')) || 1)), state = query('state'), scenario = SCENARIOS.find((x) => x === state) ?? 'planned';
  return <LT3 v={v} scenario={scenario} scale={TEXT[query('text') ?? 'standard'] ?? 1} />;
}
