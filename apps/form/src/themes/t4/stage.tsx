// The trail app's page, sheet and tab bar. Screens import `Page` and `useSheet`; App.tsx mounts the rest.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { interpolateColor, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useDemo, useNow, useRoom } from '../t3t4-core/app';
import { clock, elapsedSeconds, exerciseOf, restLeft, sessionWorkout, type Screen } from '../t3t4-core/model';
import { RevealArea, useRevealHub } from '../t3t4-core/reveal';
import { breeze, Hill, Icon, Press, RoundButton, Txt, type IconName } from './kit';
import { Landmark } from './land';
import { c, motion, size, sp } from './tokens';

/* ---------------- page ---------------- */

/** Space above every screen for the clock and signal icons. */
export function useTopInset(): number {
  const { tall } = useRoom();
  const insets = useSafeAreaInsets();
  return Platform.OS === 'web' ? (tall ? size.topTall : size.topShort) : insets.top;
}
/** Paints that space so scenery reaches the top edge. A screen without `Page` mounts it first, with its sky's top colour. */
export function StatusBand({ color }: { color: string }) {
  const top = useTopInset();
  return <View pointerEvents="none" style={[s.band, { top: -top, height: top + 1, backgroundColor: color }]} />;
}

/**
 * One scrolling screen. `sky` is full-bleed scenery at the top that scrolls at half speed, and
 * `skyTop` its top colour, carried up behind the status bar until the ground scrolls over it; `footer` stays above the tabs.
 */
export function Page({ id, children, sky, skyTop = c.dawn, color = c.day, footer, flush, scroller }: { id: string; children: ReactNode; sky?: ReactNode; skyTop?: string; color?: string; footer?: ReactNode; flush?: boolean; /** Lets a screen bring an opened item into view. */ scroller?: RefObject<ScrollView | null> }) {
  const hub = useRevealHub();
  const { reduceMotion } = useDemo();
  const y = useSharedValue(0);
  const slow = useAnimatedStyle(() => ({ transform: [{ translateY: reduceMotion ? 0 : y.value * 0.4 }] }), [reduceMotion]);
  const top = useTopInset();
  const above = sky ? skyTop : color;
  const band = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(y.value, [90, 220], [above, color]) }), [above, color]);
  return (
    <View testID={`t4-${id}`} style={[s.fill, { backgroundColor: color }]}>
      <Reanimated.View pointerEvents="none" style={[s.band, { top: -top, height: top + 1 }, band]} />
      <RevealArea hub={hub}>
        <ScrollView ref={scroller} style={s.fill} contentContainerStyle={[s.page, !flush && s.gutter]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={16}
          onScroll={(event) => { y.value = Math.max(0, event.nativeEvent.contentOffset.y); hub.notify(); }}>
          {sky ? <Reanimated.View pointerEvents="none" style={[s.sky, slow]}>{sky}</Reanimated.View> : null}
          {children}
        </ScrollView>
      </RevealArea>
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </View>
  );
}

/* ---------------- sheet ---------------- */

type SheetApi = { open: (title: string, content: ReactNode) => void; close: () => void };
const SheetContext = createContext<SheetApi>({ open: () => undefined, close: () => undefined });
/** `open(title, content)` raises a hillside over the screen; content reads live state through `useDemo`. */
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
  const { height } = useRoom();
  const up = useSharedValue(reduceMotion ? 1 : 0);
  const drag = useSharedValue(0);
  useEffect(() => { up.value = reduceMotion ? 1 : withTiming(1, { duration: 460, easing: breeze }); }, [reduceMotion, up]);
  useEffect(() => {
    if (!leaving) return undefined;
    up.value = withTiming(0, { duration: reduceMotion ? 0 : 240, easing: breeze });
    const timer = setTimeout(onGone, reduceMotion ? 0 : 240);
    return () => clearTimeout(timer);
  }, [leaving, reduceMotion, up, onGone]);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onLeave(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onLeave]);
  const pan = useMemo(() => Gesture.Pan().activeOffsetY(8).onUpdate((event) => { drag.value = Math.max(0, event.translationY); })
    .onEnd((event) => { if (event.translationY > 90 || event.velocityY > 700) runOnJS(onLeave)(); else drag.value = withTiming(0, { duration: 240 }); }), [drag, onLeave]);
  const hill = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.95 + drag.value }] }), [height]);
  // A second, farther hill arrives a beat behind the first, so the sheet has depth as it rises.
  const behind = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * height * 0.7 + drag.value * 0.7 }] }), [height]);
  const scrim = useAnimatedStyle(() => ({ opacity: up.value }));
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal aria-modal role="dialog" aria-label={title}>
      <Reanimated.View style={[StyleSheet.absoluteFill, s.scrim, scrim]}><Pressable accessibilityLabel="Close" style={s.fill} onPress={onLeave} /></Reanimated.View>
      <View pointerEvents="box-none" style={s.sheet}>
        <Reanimated.View pointerEvents="none" style={[s.behind, behind]}><Hill color={c.moss} seed={14} crest={34} flush style={s.behindHill} /></Reanimated.View>
        <Reanimated.View style={[s.sheetMove, hill]}>
          <Hill color={c.day} seed={21} crest={26} flush style={s.sheetHill}>
            <GestureDetector gesture={pan}>
              <View style={s.sheetHead}><Txt role="title" accessibilityRole="header" style={s.fill}>{title}</Txt><RoundButton icon="x" label="Close" onPress={onLeave} /></View>
            </GestureDetector>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[s.sheetBody, { paddingBottom: bottom + sp[24] }]}>{children}</ScrollView>
          </Hill>
        </Reanimated.View>
      </View>
    </View>
  );
}

/* ---------------- tabs ---------------- */

const TABS: readonly { id: Screen; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'sunrise' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'footprints' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'trending-up' },
];
/** The tab bar is the near ridge. A small sun, kept inside the bar so it never covers the page, sets behind it and rises again over the tab you choose. */
export function TabRidge({ bottom }: { bottom: number }) {
  const { state, go, reduceMotion } = useDemo();
  const { width } = useRoom();
  const cell = width / TABS.length;
  const index = Math.max(0, TABS.findIndex((tab) => tab.id === (state.screen === 'history' ? 'progress' : state.screen)));
  const at = useSharedValue(index);
  const dip = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current || reduceMotion) { first.current = false; at.value = index; return; }
    dip.value = withTiming(1, { duration: 130 }, () => { 'worklet'; at.value = index; dip.value = withTiming(0, { duration: 420 }); });
  }, [index, at, dip, reduceMotion]);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * cell }, { translateY: dip.value * 34 }] }), [cell]);
  const crest = Array.from({ length: TABS.length }, (_, i) => `C${cell * (i + 0.25)} ${i % 2 ? 15 : 19} ${cell * (i + 0.75)} ${i % 2 ? 9 : 13} ${cell * (i + 1)} ${i % 2 ? 17 : 13}`).join(' ');
  return (
    <View accessibilityRole="tablist" style={[s.horizon, { height: size.tabBar + bottom }]}>
      <Reanimated.View pointerEvents="none" style={[s.sunHolder, { left: cell / 2 - 19, top: 0 }, sun]}><View style={s.sun} /></Reanimated.View>
      <Svg pointerEvents="none" width={width} height={size.tabBar + bottom} style={StyleSheet.absoluteFill}><Path d={`M0 16 ${crest} L${width} ${size.tabBar + bottom} L0 ${size.tabBar + bottom} Z`} fill={c.forest} /></Svg>
      <View style={s.tabs}>
        {TABS.map((tab, i) => {
          const on = i === index;
          return (
            <Press key={tab.id} role="tab" label={tab.label} selected={on} onPress={() => go(tab.id)} testID={`t4-tab-${tab.id}`} style={s.fill}>
              <View style={s.tab}><Icon name={tab.icon} size={24} color={on ? c.sun : c.onForestSoft} /><Txt role="tab" color={on ? c.sun : c.onForestSoft} numberOfLines={1}>{tab.label}</Txt></View>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

/** While a workout is running and you are elsewhere, a signpost above the tabs leads back to the trail. */
export function LiveSign() {
  const { state, go } = useDemo();
  const { session } = state;
  const live = !!session && session.phase !== 'finished' && state.screen !== 'workout' && state.screen !== 'today';
  const now = useNow(live && session?.pausedAt === null, 1000);
  if (!live || !session) return null;
  const workout = sessionWorkout(state);
  const row = workout.items[session.item];
  const what = session.pausedAt !== null ? 'Paused' : session.phase === 'resting' ? `Resting, ${restLeft(session, now)} s` : `Set ${session.set + 1} of ${row.sets.length}`;
  return (
    <Press onPress={() => go('workout')} label={`Back to your workout. ${exerciseOf(row.exerciseId).name}. ${what}`} style={s.live}>
      <View style={s.liveRow}>
        <Landmark index={session.item} size={40} />
        <View style={s.fill}><Txt role="noteStrong" numberOfLines={1}>{exerciseOf(row.exerciseId).name}</Txt><Txt role="note" color={c.soft} numberOfLines={1}>{what}</Txt></View>
        <Txt role="strong">{clock(elapsedSeconds(session, now))}</Txt><Icon name="chevron-right" size={22} color={c.ink} />
      </View>
    </Press>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingBottom: sp[48], minHeight: '100%' }, gutter: { paddingHorizontal: size.gutter },
  band: { position: 'absolute', left: 0, right: 0, zIndex: 2 },
  sky: { position: 'absolute', left: 0, right: 0, top: 0 },
  footer: { paddingHorizontal: size.gutter, paddingBottom: sp[18] },
  scrim: { backgroundColor: c.scrim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end' },
  sheetMove: { maxHeight: size.sheetMax }, sheetHill: { flexShrink: 1 },
  behind: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '100%', opacity: 0 }, behindHill: { height: '100%' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: size.gutter, paddingTop: sp[32], paddingBottom: sp[10] },
  sheetBody: { paddingHorizontal: size.gutter },
  horizon: { backgroundColor: c.dawn, overflow: 'hidden' },
  tabs: { flexDirection: 'row', paddingTop: sp[18] }, tab: { height: size.tabBar - sp[20], alignItems: 'center', justifyContent: 'center', gap: sp[4] },
  sunHolder: { position: 'absolute' }, sun: { width: size.sun, height: size.sun, borderRadius: size.round, backgroundColor: c.sun },
  live: { backgroundColor: c.ochre }, liveRow: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: size.gutter, paddingTop: sp[8], paddingBottom: sp[20], minHeight: size.button },
});
