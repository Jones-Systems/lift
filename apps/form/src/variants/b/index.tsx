// Club Circuit (B) variant root: one local fixture state shared by five tab roots,
// a persistent tab bar, an optional action dock and presented sheets.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, View,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { VariantProps } from '../../types';
import { HomeChrome, StatusChrome } from './chrome';
import { Dock, TabBar } from './components';
import { SheetHost } from './sheet';
import { PAGES, type Api } from './screens';
import { Showcase } from './showcase';
import { EnvProvider, t, useClubEnvironment } from './theme';
import { focusElement, installCaptureHook, setCaptureRoot } from './capture';
import { launchState, reducer, sets, type Action, type PageId, type State } from './model';

const IS_WEB = Platform.OS === 'web';
const TOP = 0;
/** One scroll event per frame keeps each tab's remembered offset current without extra work. */
const SCROLL_EVENT_MS = 16;

function successHaptic() {
  // Package: one light success haptic on Finish, Apply and Move commits only.
  if (Platform.OS === 'ios') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

/** Announcements and commit haptics, derived from an actual state transition (no-ops never fire). */
function feedback(prev: State, next: State, action: Action) {
  if (action.type === 'confirm-set' && next.workout.justRecordedId && next.workout.justRecordedId !== prev.workout.justRecordedId) {
    AccessibilityInfo.announceForAccessibility(`Set ${next.workout.setNumber} recorded.`);
  }
  if (action.type === 'apply-plan' && next.planKey === 'short' && prev.planKey !== 'short') {
    AccessibilityInfo.announceForAccessibility('20-minute plan applied.');
    successHaptic();
  }
  if (action.type === 'finish-keep' && next.finished && !prev.finished) {
    AccessibilityInfo.announceForAccessibility(`${next.finished.status === 'partial' ? 'Partial workout recorded. ' : 'Workout recorded. '}${sets(next.finished.confirmedSets.length)}.`);
    successHaptic();
  }
  if ((action.type === 'confirm-move' || action.type === 'move-here') && next.pendingDate !== prev.pendingDate) successHaptic();
}

export default function VariantApp({ initialScreen = 'today', initialState, showcase = false, onScreenChange }: VariantProps) {
  const env = useClubEnvironment();
  const insets = useSafeAreaInsets();
  // Web previews simulate the reference device's safe areas; native uses the device's real insets.
  const top = IS_WEB ? t.layout.screen.safeTop : insets.top;
  const bottom = IS_WEB ? t.layout.screen.safeBottom : insets.bottom;
  const [state, setState] = useState<State>(() => launchState(initialScreen, initialState));
  const current = useRef(state);
  const trigger = useRef<string | null>(null);
  const root = useRef<View | null>(null);

  useEffect(() => installCaptureHook(), []);

  const act = useCallback((action: Action, triggerId?: string) => {
    const prev = current.current;
    const next = reducer(prev, action);
    if (next === prev) return;
    if (!prev.sheet && next.sheet) trigger.current = triggerId ?? null;
    current.current = next;
    setState(next);
    feedback(prev, next, action);
  }, []);
  const go = useCallback((to: PageId) => {
    act({ type: 'nav', to });
    onScreenChange?.(to);
  }, [act, onScreenChange]);
  const api: Api = { act, go };
  const closeSheet = useCallback(() => act({ type: 'close-sheet' }), [act]);

  // One persistent page scroll view (tab roots never remount): each tab keeps its own offset, which is
  // restored before paint when the tab returns instead of jumping to the top.
  const scroller = useRef<ScrollView | null>(null);
  const offsets = useRef<Partial<Record<PageId, number>>>({});
  const scrolledPage = useRef<PageId>(state.screen);
  const remember = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offsets.current[scrolledPage.current] = e.nativeEvent.contentOffset.y;
  }, []);
  useLayoutEffect(() => {
    if (scrolledPage.current === state.screen) return;
    scrolledPage.current = state.screen;
    scroller.current?.scrollTo({ y: offsets.current[state.screen] ?? TOP, animated: false });
  }, [state.screen]);
  // Selecting the tab you are on returns its page to the top (native tab convention).
  const reduceMotion = env.reduceMotion;
  const selectTab = useCallback((to: PageId) => {
    if (to === current.current.screen) {
      offsets.current[to] = TOP;
      scroller.current?.scrollTo({ y: TOP, animated: !reduceMotion });
    }
    go(to);
  }, [go, reduceMotion]);

  // Focus returns to the control that opened a sheet once it is dismissed.
  const hadSheet = useRef(!!state.sheet);
  useEffect(() => {
    if (hadSheet.current && !state.sheet && trigger.current) {
      const id = trigger.current;
      trigger.current = null;
      requestAnimationFrame(() => focusElement(id));
    }
    hadSheet.current = !!state.sheet;
  }, [state.sheet]);

  const page = PAGES[state.screen](state, api);
  return (
    <EnvProvider value={env}>
      <View
        ref={root}
        testID={showcase ? 'b.showcase' : `b.screen.${state.screen}`}
        onLayout={(e) => setCaptureRoot(root.current, e.nativeEvent.layout.width)}
        style={[s.root, { paddingTop: top }]}>
        <StatusBar barStyle="dark-content" />
        {showcase ? <Showcase bottomInset={bottom} /> : (
          <>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
              <ScrollView ref={scroller} testID="b.page-scroll" style={s.fill} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" scrollEventThrottle={SCROLL_EVENT_MS}
                onScroll={remember} onScrollEndDrag={remember} onMomentumScrollEnd={remember}>
                {page.scroll}
              </ScrollView>
              <Dock>{page.dock}</Dock>
            </KeyboardAvoidingView>
            <TabBar current={state.screen} bottomInset={bottom} onSelect={selectTab} />
            <SheetHost spec={page.sheet ?? null} topInset={top} bottomInset={bottom} onClose={closeSheet} />
          </>
        )}
        <StatusChrome />
        <HomeChrome />
      </View>
    </EnvProvider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: t.color.surface.canvas },
  fill: { flex: 1 },
  content: { paddingHorizontal: t.layout.screen.gutter, paddingBottom: t.layout.screen.bottomClearance },
});
