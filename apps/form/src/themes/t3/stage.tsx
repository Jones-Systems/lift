// The studio's page, sheet and tab strip. Screens import `Page` and `useSheet`; App.tsx mounts the rest.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useNow, useRoom } from '../t3t4-core/app';
import { clock, elapsedSeconds, exerciseOf, restLeft, sessionWorkout, type Screen } from '../t3t4-core/model';
import { RevealArea, useRevealHub } from '../t3t4-core/reveal';
import { Icon, Paper, Press, RoundButton, Txt, type IconName } from './kit';
import { c, motion, size, sp } from './tokens';

/* ---------------- page ---------------- */

/** The page's scroll view and where it is, so something opened inside can be brought into view on a phone too. */
type Scroller = { list: RefObject<ScrollView | null>; frame: RefObject<View | null>; y: RefObject<number> };
const ScrollerContext = createContext<Scroller | null>(null);
export const useScroller = () => useContext(ScrollerContext);

/** One scrolling screen. `backdrop` sits behind the content and scrolls with it; `footer` stays above the tab strip. */
export function Page({ id, children, backdrop, footer }: { id: string; children: ReactNode; backdrop?: ReactNode; footer?: ReactNode }) {
  const hub = useRevealHub();
  const list = useRef<ScrollView>(null); const frame = useRef<View>(null); const y = useRef(0);
  const scroller = useMemo(() => ({ list, frame, y }), []);
  return (
    <ScrollerContext.Provider value={scroller}>
    <View testID={`t3-${id}`} ref={frame} collapsable={false} style={s.fill}>
      <RevealArea hub={hub}>
        <ScrollView ref={list} style={s.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={(event) => { y.current = event.nativeEvent.contentOffset.y; hub.notify(); }}>
          {backdrop ? <View pointerEvents="none" style={s.backdrop}>{backdrop}</View> : null}
          {children}
        </ScrollView>
      </RevealArea>
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </View>
    </ScrollerContext.Provider>
  );
}

/* ---------------- sheet ---------------- */

type SheetApi = { open: (title: string, content: ReactNode) => void; close: () => void };
const SheetContext = createContext<SheetApi>({ open: () => undefined, close: () => undefined });
/** `open(title, content)` lays a sheet over the screen; content reads live state through `useDemo`. */
export const useSheet = () => useContext(SheetContext);

export function SheetHost({ children, bottom }: { children: ReactNode; bottom: number }) {
  const [sheet, setSheet] = useState<{ title: string; content: ReactNode; key: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const count = useRef(0);
  const opener = useRef<HTMLElement | null>(null);
  const open = useCallback((title: string, content: ReactNode) => {
    if (Platform.OS === 'web') opener.current = document.activeElement as HTMLElement | null;
    count.current += 1; setLeaving(false); setSheet({ title, content, key: count.current });
  }, []);
  const gone = useCallback(() => { setSheet(null); setLeaving(false); opener.current?.focus?.(); }, []);
  const close = useCallback(() => setLeaving(true), []);
  const api = useMemo(() => ({ open, close }), [open, close]);
  return (
    <SheetContext.Provider value={api}>
      {children}
      {sheet ? <SheetView key={sheet.key} title={sheet.title} leaving={leaving} onLeave={close} onGone={gone} bottom={bottom}>{sheet.content}</SheetView> : null}
    </SheetContext.Provider>
  );
}
function SheetView({ title, leaving, onLeave, onGone, bottom, children }: { title: string; leaving: boolean; onLeave: () => void; onGone: () => void; bottom: number; children: ReactNode }) {
  const { reduceMotion } = useDemo();
  const { height, tall } = useRoom();
  const insets = useSafeAreaInsets();
  // The dimming reaches up behind the clock, past the shell's own top space.
  const above = Platform.OS === 'web' ? (tall ? size.topTall : size.topShort) : insets.top;
  const up = useSharedValue(reduceMotion ? 1 : 0);
  const drag = useSharedValue(0);
  useEffect(() => { up.value = reduceMotion ? 1 : withSpring(1, motion.lay); }, [reduceMotion, up]);
  useEffect(() => {
    if (!leaving) return undefined;
    up.value = withTiming(0, { duration: reduceMotion ? 0 : 190 });
    const timer = setTimeout(onGone, reduceMotion ? 0 : 190);
    return () => clearTimeout(timer);
  }, [leaving, reduceMotion, up, onGone]);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onLeave(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onLeave]);
  const pan = useMemo(() => Gesture.Pan().activeOffsetY(8).onUpdate((event) => { drag.value = Math.max(0, event.translationY); })
    .onEnd((event) => { if (event.translationY > 90 || event.velocityY > 700) runOnJS(onLeave)(); else drag.value = withSpring(0, motion.lay); }), [drag, onLeave]);
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.9 + drag.value }, { rotate: `${(1 - up.value) * 4}deg` }] }), [height]);
  const scrim = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value) }));
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal aria-modal role="dialog" aria-label={title}>
      <Reanimated.View style={[StyleSheet.absoluteFill, s.scrim, { top: -above }, scrim]}><Pressable accessibilityLabel="Close" style={s.fill} onPress={onLeave} /></Reanimated.View>
      <Reanimated.View style={[s.sheet, sheet]}>
        <Paper color={c.table} seed={9} r={34} wander={4} style={s.sheetPaper}>
          <GestureDetector gesture={pan}>
            <View style={s.sheetHead}>
              <Txt role="title" accessibilityRole="header" style={s.sheetTitle}>{title}</Txt>
              <RoundButton icon="x" label="Close" onPress={onLeave} color={c.cream} />
            </View>
          </GestureDetector>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[s.sheetBody, { paddingBottom: bottom + sp[40] }]}>{children}</ScrollView>
        </Paper>
      </Reanimated.View>
    </View>
  );
}

/* ---------------- tabs ---------------- */

const TABS: readonly { id: Screen; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
/** The tab strip: a torn strip of paper with one painted pebble that rolls to the tab you choose. */
export function TabStrip({ bottom }: { bottom: number }) {
  const { state, go, reduceMotion } = useDemo();
  const { width } = useRoom();
  const cell = width / TABS.length;
  const index = Math.max(0, TABS.findIndex((tab) => tab.id === (state.screen === 'history' ? 'progress' : state.screen)));
  const at = useSharedValue(index);
  useEffect(() => { at.value = reduceMotion ? index : withSpring(index, motion.lay); }, [index, at, reduceMotion]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * cell }, { rotate: `${at.value * 72}deg` }] }), [cell]);
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { paddingBottom: bottom }]}>
      <Reanimated.View pointerEvents="none" style={[s.marker, { left: cell / 2 - 25 }, roll]}><Paper pebble color={c.blush} seed={4} lift={false} style={s.markerPaper} /></Reanimated.View>
      {TABS.map((tab, i) => {
        const on = i === index;
        return (
          <Press key={tab.id} role="tab" label={tab.label} selected={on} onPress={() => go(tab.id)} tip={4} testID={`t3-tab-${tab.id}`} style={s.fill}>
            <View style={s.tab}><Icon name={tab.icon} size={24} color={on ? c.terracotta : c.soft} /><Txt role="tab" color={on ? c.terracotta : c.soft} numberOfLines={1}>{tab.label}</Txt></View>
          </Press>
        );
      })}
    </View>
  );
}

/** While a workout is running and you are elsewhere, a scrap of paper above the tabs carries you back. */
export function LiveStrip() {
  const { state, go } = useDemo();
  const { fontScale } = useRoom();
  const { session } = state;
  const live = !!session && session.phase !== 'finished' && state.screen !== 'workout' && state.screen !== 'today';
  const now = useNow(live && session?.pausedAt === null, 1000);
  if (!live || !session) return null;
  const workout = sessionWorkout(state);
  const row = workout.items[session.item];
  const what = session.pausedAt !== null ? 'Paused' : session.phase === 'resting' ? `Resting, ${restLeft(session, now)} s` : `Set ${session.set + 1} of ${row.sets.length}`;
  return (
    <Press onPress={() => go('workout')} label={`Back to your workout. ${exerciseOf(row.exerciseId).name}. ${what}`} style={s.live}>
      <Paper color={c.leaf} seed={12} r={24} style={s.livePaper}>
        <Icon name="circle-play" size={24} color={c.onDark} />
        <View style={s.fill}><Txt role="noteStrong" color={c.onDark} numberOfLines={1}>{fontScale > 1.4 ? exerciseOf(row.exerciseId).short : exerciseOf(row.exerciseId).name}</Txt><Txt role="note" color={c.onDark} numberOfLines={1}>{what}</Txt></View>
        <Txt role="strong" color={c.onDark}>{clock(elapsedSeconds(session, now))}</Txt>
      </Paper>
    </Press>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingHorizontal: size.gutter, paddingBottom: sp[40], minHeight: '100%' },
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0 },
  footer: { paddingHorizontal: size.gutter, paddingBottom: sp[10] },
  scrim: { backgroundColor: c.scrim },
  sheet: { position: 'absolute', left: -sp[6], right: -sp[6], bottom: -sp[24], maxHeight: size.sheetMax },
  sheetPaper: { flexShrink: 1 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: size.gutter + sp[6], paddingTop: sp[20], paddingBottom: sp[10] },
  sheetTitle: { flex: 1 },
  sheetBody: { paddingHorizontal: size.gutter + sp[6] },
  tabs: { flexDirection: 'row', backgroundColor: c.table },
  tab: { height: size.tabBar - sp[8], alignItems: 'center', justifyContent: 'center', gap: sp[4] },
  marker: { position: 'absolute', top: sp[6] },
  markerPaper: { width: size.markerW, height: size.markerH },
  live: { marginHorizontal: sp[12], marginBottom: sp[6] },
  livePaper: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[18], paddingVertical: sp[8], minHeight: size.button },
});
