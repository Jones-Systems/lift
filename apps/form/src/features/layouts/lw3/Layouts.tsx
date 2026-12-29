// Ten layouts of one workout, opened at ?gallery=1&page=layouts-lw3&chrome=0&v=1 to v=10. `state` opens one part way:
// start, set, rest, swap, help, pause, left, bodyweight, last, done. `text=ax2` and `motion=reduced` try those settings.
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SimulatedChrome } from '../../../variants/a/frame';
import { TextScaleOverride, useAccessibilityPrefs, useTextScale } from '../../../variants/a/theme';
import { TITLES } from './data';
import { c } from './look';
import { ApiContext, launch, reducer, type Action, type Api, type State } from './state';
import { V1 } from './V1'; import { V2 } from './V2'; import { V3 } from './V3'; import { V4 } from './V4'; import { V5 } from './V5';
import { V6 } from './V6'; import { V7 } from './V7'; import { V8 } from './V8'; import { V9 } from './V9'; import { V10 } from './V10';

const VERSIONS: readonly ComponentType[] = [V1, V2, V3, V4, V5, V6, V7, V8, V9, V10];
const WEB = Platform.OS === 'web', PHONE = { width: 402, height: 874 }, SHORT = 780;
const ask = (name: string): string | null => { if (!WEB) return null; try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };
const TEXT: Record<string, number> = { ax2: 1.94, large: 2.35, plus: 1.4 };

export function Layouts() {
  const [v] = useState(() => Math.min(10, Math.max(1, Math.round(Number(ask('v')) || 1)))), scale = TEXT[ask('text') ?? ''] ?? null;
  return <TextScaleOverride fontScale={scale}><Phone v={v} /></TextScaleOverride>;
}
function Phone({ v }: { v: number }) {
  const window_ = useWindowDimensions(), insets = useSafeAreaInsets(), prefs = useAccessibilityPrefs(), { fontScale } = useTextScale();
  const width = WEB ? Math.min(window_.width, PHONE.width) : window_.width, height = WEB ? Math.min(window_.height, PHONE.height) : window_.height, tall = height >= SHORT;
  const [s, setS] = useState<State>(() => launch(ask('state'), Date.now())), [now, setNow] = useState(() => Date.now());
  const act = useCallback((a: Action) => { setNow(Date.now()); setS((was) => reducer(was, a)); }, []);
  const ticking = s.restEnds !== null && s.pausedAt === null;
  useEffect(() => { if (!ticking) return undefined; const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, [ticking]);
  const screen = `${s.phase}:${s.panel ?? ''}`;
  // After the gallery's own message, so the version's title is the one a framing page keeps.
  useEffect(() => { if (!WEB || window.parent === window) return undefined; const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: TITLES[v - 1] }, '*'), 0); return () => clearTimeout(id); }, [v, screen]);
  const calm = prefs.reduceMotion || ask('motion') === 'reduced', large = fontScale > 1.3;
  const api = useMemo<Api>(() => ({ s, act, now, calm, width, height, large, top: WEB ? (tall ? 62 : 14) : insets.top, bottom: WEB ? (tall ? 30 : 14) : insets.bottom }), [s, act, now, calm, width, height, large, tall, insets.top, insets.bottom]);
  const Version = VERSIONS[v - 1];
  return (
    <View style={p.room}>
      <View testID="lw3-root" style={[p.phone, { width, height }]}><ApiContext.Provider value={api}><Version /></ApiContext.Provider>{WEB && tall ? <SimulatedChrome /> : null}</View>
    </View>
  );
}
const p = StyleSheet.create({ room: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper }, phone: { overflow: 'hidden', backgroundColor: c.paper } });
