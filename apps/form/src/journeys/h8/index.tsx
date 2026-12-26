import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useFonts } from 'expo-font';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { AppContext, useApp, useTheme, useTight, type App, type Turn } from './app';
import { reduce } from './data/state';
import { Icon, type IconName } from './parts/Icon';
import { gradient, shadow } from './parts/paint';
import { T, Tap } from './parts/ui';
import { open, route as makeRoute, screenName, tabFor, type Route, type TabId } from './routes';
import { pages } from './screens';
import { base, part } from './theme.tokens';
import { Turner } from './Turn';

const faces = {
  EBGaramond500: require('../../../assets/journeys/h8/EBGaramond500.ttf'),
  EBGaramond600: require('../../../assets/journeys/h8/EBGaramond600.ttf'),
  EBGaramond500Italic: require('../../../assets/journeys/h8/EBGaramond500Italic.ttf'),
  Commissioner400: require('../../../assets/journeys/h8/Commissioner400.ttf'),
  Commissioner500: require('../../../assets/journeys/h8/Commissioner500.ttf'),
  Commissioner600: require('../../../assets/journeys/h8/Commissioner600.ttf'),
  H8Bricolage700: require('../../../assets/fonts/Bricolage700.ttf'),
  H8Atkinson400: require('../../../assets/fonts/AtkinsonNext400.ttf'),
  H8Atkinson600: require('../../../assets/fonts/AtkinsonNext600.ttf'),
  H8Atkinson700: require('../../../assets/fonts/AtkinsonNext700.ttf'),
};
const query = () => Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;

/** H8, The good notebook: Form's Composed version beside the Friendly one. */
export function GoodNotebook() {
  const [ready, failed] = useFonts(faces);
  const start = useMemo(() => open(query()), []);
  const [state, send] = useReducer(reduce, start.state);
  const [nav, setNav] = useState<{ stack: Route[]; turn: Turn }>({ stack: [start.route], turn: 'none' });
  const reduced = useReduceMotion();
  const scroll = useRef(new Map<string, number>()).current;
  const route = nav.stack[nav.stack.length - 1];
  const go = useCallback<App['go']>((screen, params, turn) => {
    const next = makeRoute(screen, params), tab = !!tabFor[screen] && screen !== 'entry' && screen !== 'history';
    setNav(now => ({ stack: tab ? [next] : [...now.stack, next], turn: turn ?? (tab ? 'slip' : 'turn') }));
  }, []);
  const back = useCallback(() => setNav(now => now.stack.length > 1
    ? { stack: now.stack.slice(0, -1), turn: 'back' } : { stack: [makeRoute('today')], turn: 'back' }), []);
  const { look } = state.settings;
  const flip = useCallback<App['flip']>(to => send({ type: 'settings', patch: { look: to ?? (look === 'composed' ? 'friendly' : 'composed') } }), [look]);
  const app = useMemo<App>(() => ({ state, send, route, go, back, canBack: nav.stack.length > 1, flip, scroll, turn: nav.turn, current: true,
    calm: reduced || state.settings.calm }), [state, route, go, back, nav.stack.length, flip, scroll, nav.turn, reduced]);

  const name = screenName(look, route.screen);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    // The address always names what is on screen, so any page can be opened again or shared.
    const q = new URLSearchParams(window.location.search);
    q.set('journey', 'h8'); q.set('look', look); q.set('screen', route.screen);
    for (const key of ['move', 'entry', 'workout', 'date'] as const) { const v = route.params?.[key]; if (v) q.set(key, v); else q.delete(key); }
    try { window.history.replaceState(null, '', '?' + q); } catch { /* A sandboxed frame may refuse; the page still works. */ }
    document.title = 'Form · ' + name;
    if (window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen: name }, '*');
  }, [name, look, route]);
  if (failed) throw failed;
  if (!ready) return <View style={styles.wait} />;
  return <GestureHandlerRootView style={styles.stage}>
    <SafeAreaProvider style={styles.phone}>
      <AppContext.Provider value={app}><Turner book id={look} kind={look === 'composed' ? 'turn' : 'back'}><Shell /></Turner></AppContext.Provider>
    </SafeAreaProvider>
  </GestureHandlerRootView>;
}
const styles = StyleSheet.create({
  wait: { flex: 1, },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  phone: { flex: 1, width: '100%', maxWidth: part.phone.maxWidth, maxHeight: part.phone.maxHeight, overflow: 'hidden' },
});

const Current = () => { const Screen = pages[useApp().route.screen]; return <Screen />; };
function Shell() {
  const { route, turn } = useApp();
  return <View style={base.fill}>
    <Turner id={route.key} kind={turn}><Current /></Turner>
    {tabFor[route.screen] && <Tabs on={tabFor[route.screen]!} />}
  </View>;
}

const tabs: { id: TabId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'today' }, { id: 'confirm', label: 'Workout', icon: 'workout' },
  { id: 'plan', label: 'Plan', icon: 'plan' }, { id: 'progress', label: 'Progress', icon: 'progress' },
];
/** Words under every mark. Workout opens a page to look over, never a running workout. */
function Tabs({ on }: { on: TabId }) {
  const { go, state: { live } } = useApp();
  const { c, composed } = useTheme();
  const insets = useSafeAreaInsets(), tight = useTight();
  return <View role="tablist" aria-label="Main" style={[part.tabs, { paddingBottom: insets.bottom + 7, backgroundColor: composed ? c.sunk : c.raised },
    composed ? gradient(`linear-gradient(180deg, ${c.sunk} 0%, #DDC8A3 100%)`) : null, shadow(composed ? '0 -1px 0 #FFF9EC66 inset, 0 -8px 22px #5A3A1A1A' : '0 -8px 26px #193D3814')]}>
    {tabs.map(tab => <View key={tab.id} style={base.fill}>
      <Tap role="tab" selected={on === tab.id} label={tab.label} testID={'tab-' + tab.id}
        onPress={() => go(tab.id === 'today' && live ? 'today-active' : tab.id, undefined, 'slip')} style={part.tab}>
        {on === tab.id && <View style={[part.tabMark, { backgroundColor: composed ? c.accent : c.action }]} />}
        <Icon name={tab.icon} color={on === tab.id ? c.action : c.soft} size={25} weight={on === tab.id ? 2.1 : 1.7} />
        <T role="note" cap={tight ? 0.98 : 1.08} color={on === tab.id ? c.action : c.soft} numberOfLines={1}>{tab.label}</T>
      </Tap>
    </View>)}
  </View>;
}
