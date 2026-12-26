import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { useReduceMotion } from '../features/shared/motionProvider';
import type { Family, Nav, Overlay, Route, ScreenName } from './contract';
import { DiscoverProvider, sameRoute, useLatest } from './nav';
import { families } from './paper/shapes';
import { Shell } from './Shell';
import { useSampleHost } from './store';
import { LookProvider } from './theme';
import { skins, type Skin } from './theme.tokens';
import { x } from './shell.tokens';

const screens: ScreenName[] = ['today', 'workout', 'progress', 'library', 'movement', 'learn', 'article', 'favourites', 'history', 'settings'];
const overlays: Overlay['kind'][] = ['more', 'add', 'coach', 'start'];

type Start = { route: Route; overlay: Overlay | null; ask: string | null };
/** `?design=lb1&screen=movement&id=goblet-squat`, plus `more`, `add`, `coach`, `start` and `note` for the things that open over a screen. */
function startFrom(query: URLSearchParams): Start {
  const wanted = query.get('screen') ?? 'library';
  const id = query.get('id') ?? undefined;
  const family = families.find(f => f === query.get('family')) as Family | undefined;
  const kind = overlays.find(o => o === wanted);
  if (kind === 'more') return { route: { screen: 'today' }, overlay: { kind }, ask: null };
  if (kind === 'coach') return { route: { screen: 'today' }, overlay: { kind }, ask: null };
  if (kind === 'start') return { route: { screen: 'workout' }, overlay: { kind, workoutId: id ?? 'w1' }, ask: null };
  if (kind === 'add') return { route: { screen: 'movement', id: id ?? 'goblet-squat' }, overlay: { kind, id: id ?? 'goblet-squat' }, ask: null };
  const screen = screens.find(s => s === wanted) ?? 'library';
  const fallback = screen === 'movement' ? 'goblet-squat' : screen === 'article' ? 'a-movement-week-that-fits' : undefined;
  return { route: { screen, id: id ?? fallback, family }, overlay: null, ask: query.get('note') };
}

/** The preview page. A host app mounts DiscoverProvider and the screens it wants instead. */
export function DiscoverRoot({ query }: { query: URLSearchParams }) {
  const [fonts] = useFonts({ Bricolage700: require('../../assets/fonts/Bricolage700.ttf') });
  const [start] = useState(() => startFrom(query));
  const [stack, setStack] = useState<Route[]>(() => [start.route]);
  const [overlay, open] = useState<Overlay | null>(start.overlay);
  const [message, setMessage] = useState<{ text: string; undo?: () => void; n: number } | null>(null);
  const host = useSampleHost({
    ...(query.get('calm') === '1' && { calm: true }),
    ...(['1', '2'].includes(query.get('text') ?? '') && { textSize: Number(query.get('text')) as 1 | 2 }),
  }, query.get('keep') !== '0');
  const system = useReduceMotion();
  const skin: Skin = skins[query.get('skin') as keyof typeof skins] ?? skins.paper;
  const look = useMemo(() => ({ skin, textSize: host.prefs.textSize, calm: host.prefs.calm || system }), [skin, host.prefs.textSize, host.prefs.calm, system]);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const say = useCallback((text: string, undo?: () => void) => {
    clearTimeout(timer.current);
    setMessage(m => ({ text, undo, n: (m?.n ?? 0) + 1 }));
    timer.current = setTimeout(() => setMessage(null), undo ? 6000 : 3400);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const go = useCallback((route: Route) => {
    open(null);
    const root = route.screen === 'today' || route.screen === 'workout' || route.screen === 'progress';
    setStack(now => {
      if (root) return [route];
      const at = now.findIndex(r => sameRoute(r, route));
      return at >= 0 ? [...now.slice(0, at), { ...now[at], ...route }] : [...now, route];
    });
  }, []);
  const back = useCallback(() => {
    if (overlay) { open(null); return; }
    setStack(now => now.length > 1 ? now.slice(0, -1) : [{ screen: now[0].screen === 'article' ? 'learn' : now[0].screen === 'movement' ? 'library' : 'today' }]);
  }, [overlay]);
  const close = useCallback(() => open(null), []);
  const route = stack[stack.length - 1];
  const nav: Nav = useMemo(() => ({ route, depth: stack.length, go, back, overlay, open, close, say }), [route, stack.length, go, back, overlay, close, say]);

  const latest = useLatest(nav);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (latest.current.route.screen === 'today' && !latest.current.overlay) return false;
      latest.current.back();
      return true;
    });
    return () => listener.remove();
  }, [latest]);
  // The owner's review page shows this design in a frame and labels the screen it is on.
  const name = overlay ? overlay.kind : route.id ? `${route.screen}: ${route.id}` : route.screen;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    window.parent?.postMessage({ type: 'form-preview:screen', screen: name }, '*');
  }, [name]);

  const { width } = useWindowDimensions();
  // The learning center is also the website: on a wide window it lays itself out as a page.
  const site = Platform.OS === 'web' && width >= 760 && (route.screen === 'article' || route.screen === 'learn');
  return <GestureHandlerRootView style={[x.stage, { backgroundColor: skin.page }]}>
    <SafeAreaProvider style={[x.phone, !site && x.narrow]}>
      <LookProvider value={look}>
        <DiscoverProvider value={{ host, nav }}>
          {fonts ? <Shell stack={stack} message={message} dismiss={() => setMessage(null)} site={site} note={start.ask} reset={host.reset} />
            : <View style={x.phone} />}
        </DiscoverProvider>
      </LookProvider>
    </SafeAreaProvider>
  </GestureHandlerRootView>;
}
