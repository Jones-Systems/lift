import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Platform, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { useReduceMotion } from '../features/shared/motionProvider';
import type { Family, Nav, Overlay, Route, ScreenName } from './contract';
import type { Place } from './address';
import { savedPlace, useHistory } from './history';
import { DiscoverProvider, sameRoute, useLatest } from './nav';
import { families } from './paper/shapes';
import { isReading, Shell } from './Shell';
import { useSampleHost } from './store';
import { LookProvider } from './theme';
import { skins, type Skin } from './theme.tokens';
import { x } from './shell.tokens';

const screens: ScreenName[] = ['today', 'workout', 'progress', 'library', 'movement', 'learn', 'article', 'favourites', 'history', 'settings', 'session'];
const overlays: Overlay['kind'][] = ['more', 'add', 'coach', 'start', 'pause'];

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
  if (kind === 'pause') return { route: { screen: 'session', id: id ?? 'w1' }, overlay: { kind }, ask: null };
  if (kind === 'add') return { route: { screen: 'movement', id: id ?? 'goblet-squat' }, overlay: { kind, id: id ?? 'goblet-squat' }, ask: null };
  const screen = screens.find(s => s === wanted) ?? 'library';
  const fallback = screen === 'movement' ? 'goblet-squat' : screen === 'session' ? 'w1' : screen === 'article' ? 'a-movement-week-that-fits' : undefined;
  return { route: { screen, id: id ?? fallback, family }, overlay: null, ask: query.get('note') };
}

/** The preview page. A host app mounts DiscoverProvider and the screens it wants instead. */
export function DiscoverRoot({ query }: { query: URLSearchParams }) {
  const [fonts] = useFonts({ Literata400: require('../../assets/fonts/Literata400.ttf'), Literata500: require('../../assets/fonts/Literata500.ttf') });
  const [start] = useState(() => startFrom(query));
  const [place, setPlace] = useState<Place>(() => savedPlace() ?? ({ stack: [start.route], overlay: start.overlay }));
  const { stack, overlay } = place;
  const trail = useHistory(place, setPlace);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; undo?: () => void; n: number } | null>(null);
  const host = useSampleHost({
    ...(query.get('calm') === '1' && { calm: true }),
    ...(['1', '2'].includes(query.get('text') ?? '') && { textSize: Number(query.get('text')) as 1 | 2 }),
  }, query.get('keep') !== '0');
  const system = useReduceMotion();
  const skin: Skin = (skins[query.get('skin') as keyof typeof skins] ?? skins.paper).light;
  const look = useMemo(() => ({ skin, textSize: host.prefs.textSize, calm: host.prefs.calm || system }), [skin, host.prefs.textSize, host.prefs.calm, system]);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const say = useCallback((text: string, undo?: () => void) => {
    clearTimeout(timer.current);
    setMessage(m => ({ text, undo, n: (m?.n ?? 0) + 1 }));
    timer.current = setTimeout(() => setMessage(null), undo ? 6000 : 3400);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const now = useLatest(place);
  const go = useCallback((route: Route) => {
    // A menu or sheet is a step on the way, so the page it leads to takes its place.
    if (now.current.overlay) trail.replace();
    const root = route.screen === 'today' || route.screen === 'workout' || route.screen === 'progress';
    setPlace(({ stack: was }) => {
      if (root) return { stack: [route], overlay: null };
      const at = was.findIndex(r => sameRoute(r, route));
      return { stack: at >= 0 ? [...was.slice(0, at), route] : [...was, route], overlay: null };
    });
  }, []);
  const close = useCallback(() => { if (now.current.overlay) { trail.replace(); setPlace(p => ({ ...p, overlay: null })); } }, []);
  const open = useCallback((next: Overlay) => {
    if (now.current.overlay) trail.replace();
    setPlace(p => ({ ...p, overlay: next }));
  }, []);
  const back = useCallback(() => {
    if (now.current.overlay) { close(); return; }
    trail.replace();
    setPlace(({ stack: was }) => ({ overlay: null, stack: was.length > 1 ? was.slice(0, -1)
      : [{ screen: was[0].screen === 'session' ? 'workout' : was[0].screen === 'article' ? 'learn' : was[0].screen === 'movement' ? 'library' : 'today' }] }));
  }, [close]);
  const tuck = useRef(new Animated.Value(0)).current;
  const scroll = useRef({ y: 0, tucked: false });
  const scrolled = useCallback<Nav['scrolled']>(({ contentOffset, contentSize, layoutMeasurement }) => {
    const { y, tucked } = scroll.current;
    const step = contentOffset.y - y;
    if (Math.abs(step) < 6) return;
    // Out of the way while reading down. Back on the way up, and at the end where the page leaves room for it.
    const next = step > 0 && contentOffset.y > 24 && contentOffset.y + layoutMeasurement.height < contentSize.height - 40;
    scroll.current = { y: contentOffset.y, tucked: next };
    if (next !== tucked) Animated.timing(tuck, { toValue: next ? 1 : 0, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web', isInteraction: false }).start();
  }, [tuck]);
  const route = stack[stack.length - 1];
  useEffect(() => { scroll.current = { y: 0, tucked: false }; tuck.setValue(0); }, [route, tuck]);
  const nav: Nav = useMemo(() => ({ route, depth: stack.length, go, back, overlay, open, close, say, scrolled, busy: setBusy }), [route, stack.length, go, back, overlay, open, close, say, scrolled]);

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
  // Anything opened from there slides in beside it.
  const site = Platform.OS === 'web' && width >= 760 && stack.some(isReading);
  return <GestureHandlerRootView style={[x.stage, { backgroundColor: skin.page }]}>
    <SafeAreaProvider style={[x.phone, !site && x.narrow]}>
      <LookProvider value={look}>
        <DiscoverProvider value={{ host, nav }}>
          {fonts ? <Shell stack={stack} message={message} dismiss={() => setMessage(null)} site={site} note={start.ask} reset={host.reset} tuck={tuck} busy={busy} />
            : <View style={x.phone} />}
        </DiscoverProvider>
      </LookProvider>
    </SafeAreaProvider>
  </GestureHandlerRootView>;
}
