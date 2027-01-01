// Open Mat 3D (D): Open Mat with a lighter, livelier skin, where a live 3D body shows every movement. The same demo week
// and rules as Open Mat (variants/a), which stays as it is. Fixtures are fictional; nothing is sent or kept.
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FirstLaunch } from '../../features/onboarding-why/FirstLaunch';
import { firstAddress } from '../../features/onboarding-why/address';
import { haptic } from '../../features/shared/motion';
import type { ScreenId, VariantProps } from '../../types';
import { SheetLayer, SimulatedChrome, type SheetClose } from '../a/frame';
import { REST_TICK_MS } from '../a/model';
import { IS_WEB, L, PrefsContext, useAccessibilityPrefs } from '../a/theme';
import { ApiContext, type Api } from './app';
import { launchState, reducer, scrollIntent, type Action, type State } from './model';
import { MovesView } from './MovesView';
import { PartyView } from './Party';
import { CoachComposer, CoachScreen, PlanScreen, ProgressScreen, TodayScreen } from './screens';
import { sheetFor } from './sheets';
import { Showcase } from './Showcase';
import { skin } from './tokens';
import { CalmContext, Tabs } from './ui';
import { WorkoutScreen } from './Workout';

const SCREENS = { today: TodayScreen, plan: PlanScreen, coach: CoachScreen, progress: ProgressScreen } as const;
const SCROLL_EVENT_THROTTLE_MS = 32;

export default function OpenMat3D({ initialScreen = 'today', initialState, showcase = false, onScreenChange, onOverlayChange }: VariantProps) {
  const insets = useSafeAreaInsets(), prefs = useAccessibilityPrefs(), top = IS_WEB ? L.viewport.safeTop : insets.top, bottom = IS_WEB ? L.viewport.safeBottom : insets.bottom;
  const [state, setState] = useState<State>(() => launchState(initialScreen, initialState)), [now, setNow] = useState(() => Date.now()), [size, setSize] = useState<{ width: number; height: number }>({ width: L.viewport.width, height: L.viewport.height });
  const current = useRef(state), scroll = useRef<ScrollView | null>(null), offsets = useRef<Partial<Record<ScreenId, number>>>({}), restored = useRef<ScreenId | null>(null), closer = useRef<SheetClose | null>(null), calm = useRef(prefs.reduceMotion);
  calm.current = prefs.reduceMotion;
  const [first, setFirst] = useState(() => (showcase ? null : firstAddress()));

  const act = useCallback((action: Action) => {
    const prev = current.current, next = reducer(prev, action); if (next === prev) return;
    if (scrollIntent(prev, next, action) === 'top') { offsets.current[next.tab] = 0; if (next.tab === prev.tab) scroll.current?.scrollTo({ y: 0, animated: !calm.current }); }
    if (next.tab !== prev.tab) restored.current = null;
    current.current = next; setState(next);
    if (action.type === 'log-set' || action.type === 'apply-short') haptic('light'); else if (action.type === 'save') haptic('success'); else if (action.type === 'select-day' || action.type === 'select-week') haptic('selection');
    if (next.tab !== prev.tab) onScreenChange?.(next.tab);
  }, [onScreenChange]);
  const closeSheet = useCallback((after?: () => void) => { if (closer.current) closer.current(after); else { act({ type: 'close-sheet' }); after?.(); } }, [act]);

  // One clock for the workout time and the rest. The end of a rest only ends the rest; it never logs a set.
  const { session } = state, ends = session?.status === 'resting' && !session.pausedAt ? session.restEndsAt : null, ticking = !!session && !session.pausedAt && state.tab === 'workout';
  useEffect(() => {
    if (!ticking && ends === null) return undefined;
    const tick = () => { const time = Date.now(); setNow(time); if (ends !== null && time >= ends) act({ type: 'end-rest' }); };
    tick(); const id = setInterval(tick, REST_TICK_MS); return () => clearInterval(id);
  }, [ticking, ends, act]);

  const [firstPage, setFirstPage] = useState('Welcome');
  const overlay = showcase ? 'Design system' : first ? firstPage : state.party ? 'Finish' : state.moves ? 'Movements' : null;
  useEffect(() => { onOverlayChange?.(overlay); }, [overlay, onOverlayChange]);
  useEffect(() => { if (!state.sheet) closer.current = null; }, [state.sheet]);

  const api: Api = { state, act, closeSheet, now, size, top, bottom }, { tab } = state, Screen = tab === 'workout' ? null : SCREENS[tab], sheet = sheetFor(api);
  return (
    <PrefsContext.Provider value={prefs}><CalmContext.Provider value={prefs.reduceMotion}><ApiContext.Provider value={api}>
      <View testID="d-variant-root" style={s.root} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((was) => (was.width === width && was.height === height ? was : { width, height })); }}>
        <StatusBar barStyle="dark-content" />
        {showcase ? <Showcase /> : first ? <FirstLaunch {...first} top={top} bottom={bottom} onPage={setFirstPage} onAccount={() => setFirst(null)} onDone={() => { setFirst(null); }} /> : (
          <>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
              {Screen ? (
                <ScrollView key={tab} ref={scroll} testID="d-root-scroll" style={s.fill} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={SCROLL_EVENT_THROTTLE_MS}
                  onScroll={(e) => { offsets.current[tab] = e.nativeEvent.contentOffset.y; }}
                  onContentSizeChange={() => { if (restored.current === tab) return; restored.current = tab; const y = offsets.current[tab]; if (y) scroll.current?.scrollTo({ y, animated: false }); }}>
                  <Screen />
                </ScrollView>
              ) : <WorkoutScreen />}
              {tab === 'coach' ? <CoachComposer /> : null}
            </KeyboardAvoidingView>
            <Tabs current={tab} bottom={bottom} onSelect={(to) => act({ type: 'tab', to, now: Date.now() })} />
            {state.party ? <PartyView party={state.party} /> : null}
            {sheet ? <SheetLayer key={sheet.id} spec={sheet} topInset={top} bottomInset={bottom} reduceMotion={prefs.reduceMotion} onDismiss={() => act({ type: 'close-sheet' })} closeRef={closer} /> : null}
            {state.moves ? <MovesView move={state.moves} /> : null}
          </>
        )}
        <SimulatedChrome />
      </View>
    </ApiContext.Provider></CalmContext.Provider></PrefsContext.Provider>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: skin.panel, overflow: 'hidden' }, fill: { flex: 1 } });
