// CMP-A01 NativeFrame pieces (tab bar, web-only simulated chrome) and CMP-A13 ReviewSheet shell.
// Installed dependencies include no native tab bar, glass or sheet module (see DGR A-RN-01/02):
// the tab bar is the package's opaque surface fallback (= Reduce Transparency appearance) and
// sheets are an in-tree modal layer with grabber, Close, scrim tap and swipe-down dismissal.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { Icon, StatusGlyph } from './art';
import type { IconName } from './assets/generatedicons';
import { focusElement, useCapture } from './capture';
import { Txt } from './primitives';
import { easeOut, L, t, TextScaleOverride, useTextScale } from './theme';
import { fadeTiming, haptic, motionDuration, springConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { light, variantTheme } from '../../features/shared/tokens';
import type { ScreenId } from '../../types';

/* ---------------- tab bar ---------------- */

export const TABS: readonly { id: ScreenId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' },
  { id: 'plan', label: 'Plan', icon: 'calendar-days' },
  { id: 'workout', label: 'Workout', icon: 'dumbbell' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' },
  { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
const tabSurface = variantTheme?.surfaces.tabBar;
const tabMarker = variantTheme?.native.tabMarker;
const hasMarker = !!tabMarker && tabMarker.width > 0 && tabMarker.height > 0;
const selectedTint = t.color.chrome.tabSelected;
const unselectedTint = variantTheme?.color.chrome.tabUnselected ?? t.color.ink;
const selectedLabel = variantTheme?.color.chrome.tabSelectedLabel ?? selectedTint;

/** A pressed tab's content shrinks this much, then springs back (a small, lively release; never under Reduce Motion). */
const PRESS_SCALE = 0.9;
/** Under Reduce Motion a pressed tab dims instead of shrinking (the chrome track opacity). */
const PRESSED_OPACITY = t.opacity.chromeTrack;
/** Labels never grow with Dynamic Type (DGR A-RN-03); a label that cannot fit its slot shrinks to at most this scale. */
const LABEL_MIN_SCALE = 0.8;
/** Beyond the display cap the text sizes are the accessibility sizes: a long press shows the large-content view. */
const LARGE_CONTENT_SCALE = t.accessibility.displayMaxMultiplier;

/** Left edge of the indicator pill centred in tab `index` of `slot` points. */
const pillLeft = (index: number, slot: number) => index * slot + (slot - L.tab.pillWidth) / 2;

/**
 * CMP-A01 tab bar. One indicator (the selected pill, and the theme's marker when it has one) slides between tabs: its
 * leading edge springs ahead and its trailing edge follows, so it stretches toward the destination and settles into the
 * pill. Each tab's tint follows the indicator, so the icon colour arrives with the pill. Pressing a tab shrinks it and
 * releases it with a light spring. Reduce Motion: the indicator moves without travel and fades in, a press dims, and
 * turning it on mid-flight lands every value at once. At the accessibility text sizes the labels keep their size (as on
 * iOS) and a long press shows a large-content view of the tab; lifting the finger selects it.
 *
 * `haptics` plays one selection tick when a tap changes the tab (never on the selected tab, never for programmatic
 * changes). Off by default: the signed-in shell's tab host (TrainingSlot) already plays that tick itself.
 */
export function TabBar({ current, bottomInset, onSelect, register = true, haptics = false }: {
  current: ScreenId; bottomInset: number; onSelect: (id: ScreenId) => void; register?: boolean; haptics?: boolean;
}) {
  const ref = useCapture(register ? 'a-tabbar' : undefined);
  const reduce = useReduceMotion();
  const { fontScale } = useTextScale();
  const largeContent = fontScale > LARGE_CONTENT_SCALE;
  const [slot, setSlot] = useState(0);
  const index = Math.max(0, TABS.findIndex((tab) => tab.id === current));
  const lead = useSharedValue(0);
  const trail = useSharedValue(0);
  const fade = useSharedValue(1);
  const shown = useRef<{ index: number; slot: number } | null>(null);
  const [peek, setPeek] = useState<ScreenId | null>(null);
  const peeking = useRef<ScreenId | null>(null);
  const latest = useRef({ current, onSelect, haptics });
  latest.current = { current, onSelect, haptics };

  // Runs for a new tab, a new width and a Reduce Motion change. Turning Reduce Motion on mid-slide lands the indicator
  // where it was going at once.
  useLayoutEffect(() => {
    if (slot <= 0) return;
    const previous = shown.current;
    shown.current = { index, slot };
    const left = pillLeft(index, slot);
    const right = left + L.tab.pillWidth;
    if (!previous || previous.slot !== slot || reduce) {
      // First measure, a new width, or Reduce Motion: the indicator lands without travel.
      cancelAnimation(lead); cancelAnimation(trail);
      lead.value = left; trail.value = right;
      if (previous && previous.index !== index && reduce) {
        fade.value = 0;
        fade.value = withTiming(1, fadeTiming(true));
      }
      return;
    }
    if (previous.index === index) return;
    const forward = index > previous.index;
    const ahead = springConfig('snappy', false);
    const behind = springConfig('page', false);
    cancelAnimation(fade);
    fade.value = 1;
    lead.value = withSpring(left, forward ? behind : ahead);
    trail.value = withSpring(right, forward ? ahead : behind);
  }, [index, slot, reduce, lead, trail, fade]);

  const select = useCallback((id: ScreenId) => {
    const { current: selected, onSelect: choose, haptics: tick } = latest.current;
    if (tick && id !== selected) haptic('selection');
    choose(id);
  }, []);
  const startPeek = useCallback((id: ScreenId) => { peeking.current = id; setPeek(id); }, []);
  const endPeek = useCallback((id: ScreenId) => {
    if (peeking.current !== id) return;
    peeking.current = null;
    setPeek(null);
    select(id);
  }, [select]);
  // Leaving the accessibility sizes closes any large-content view.
  useEffect(() => { if (!largeContent) { peeking.current = null; setPeek(null); } }, [largeContent]);

  const onLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setSlot((previous) => (width > 0 && Math.abs(width / TABS.length - previous) > 0.5 ? width / TABS.length : previous));
  };
  const peekTab = peek ? TABS.find((tab) => tab.id === peek) : undefined;
  return (
    <View ref={ref} testID={register ? 'a-tabbar' : undefined} accessibilityRole="tablist" onLayout={onLayout}
      style={[s.tabbar, { height: L.frame.tabHeight + bottomInset, paddingBottom: bottomInset }]}>
      {slot > 0 ? <TabIndicator lead={lead} trail={trail} fade={fade} /> : null}
      {TABS.map((tab, position) => (
        <TabItem key={tab.id} tab={tab} position={position} selected={tab.id === current} slot={slot} lead={lead} trail={trail}
          register={register} reduce={reduce} largeContent={largeContent} onSelect={select} onPeek={startPeek} onPeekEnd={endPeek} />
      ))}
      {peekTab ? <LargeContentView tab={peekTab} selected={peekTab.id === current} /> : null}
    </View>
  );
}

/** The sliding pill and marker. Decorative: hidden from assistive technology and touch-transparent. */
function TabIndicator({ lead, trail, fade }: { lead: SharedValue<number>; trail: SharedValue<number>; fade: SharedValue<number> }) {
  const pill = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateX: (lead.value + trail.value - L.tab.pillWidth) / 2 }, { scaleX: (trail.value - lead.value) / L.tab.pillWidth }],
  }));
  const marker = useAnimatedStyle(() => {
    const width = tabMarker?.width ?? L.tab.pillWidth;
    return {
      opacity: fade.value,
      transform: [{ translateX: (lead.value + trail.value - width) / 2 }, { scaleX: (trail.value - lead.value) / L.tab.pillWidth }],
    };
  });
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.indicatorLayer}>
      <Reanimated.View testID="a-tab-indicator" style={[s.indicatorPill, pill]} />
      {hasMarker ? <Reanimated.View style={[s.indicatorMarker, tabMarker?.top ? s.tabMarkerTop : s.indicatorMarkerBottom, marker]} /> : null}
    </View>
  );
}

function TabItem({ tab, position, selected, slot, lead, trail, register, reduce, largeContent, onSelect, onPeek, onPeekEnd }: {
  tab: (typeof TABS)[number]; position: number; selected: boolean; slot: number; lead: SharedValue<number>; trail: SharedValue<number>;
  register: boolean; reduce: boolean; largeContent: boolean;
  onSelect: (id: ScreenId) => void; onPeek: (id: ScreenId) => void; onPeekEnd: (id: ScreenId) => void;
}) {
  const id = register ? `a-tab-${tab.id}` : undefined;
  const ref = useCapture(id);
  const press = useSharedValue(0);
  const measured = slot > 0;
  // The selected tint follows the indicator: full on the tab under it, fading out over one slot of travel.
  const tint = useAnimatedStyle(() => {
    if (!measured) return { opacity: selected ? 1 : 0 };
    const centre = (lead.value + trail.value) / 2;
    return { opacity: Math.max(0, 1 - Math.abs(centre - (position + 0.5) * slot) / slot) };
  });
  const content = useAnimatedStyle(() => (reduce
    ? { opacity: 1 - press.value * (1 - PRESSED_OPACITY), transform: [{ scale: 1 }] }
    : { opacity: 1, transform: [{ scale: 1 - press.value * (1 - PRESS_SCALE) }] }));
  const pressIn = () => {
    press.value = reduce ? withTiming(1, fadeTiming(true, motionDuration.press)) : withSpring(1, springConfig('instant', false));
  };
  const pressOut = () => {
    press.value = reduce ? withTiming(0, fadeTiming(true, motionDuration.press)) : withSpring(0, springConfig('lively', false));
    onPeekEnd(tab.id);
  };
  return (
    <Pressable ref={ref} testID={id} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected }}
      onPress={() => onSelect(tab.id)} onPressIn={pressIn} onPressOut={pressOut}
      onLongPress={largeContent ? () => onPeek(tab.id) : undefined} style={s.tab}>
      {selected && !measured && hasMarker && tabMarker?.top ? <View pointerEvents="none" style={[s.tabMarker, s.tabMarkerTop]} /> : null}
      <Reanimated.View style={[s.tabContent, content]}>
        <View style={[s.tabPill, selected && !measured && s.tabPillSelected]}>
          <Icon name={tab.icon} size={L.icon.nav} color={unselectedTint} />
          <Reanimated.View pointerEvents="none" style={[s.tintLayer, tint]}>
            <Icon name={tab.icon} size={L.icon.nav} color={selectedTint} />
          </Reanimated.View>
        </View>
        <Txt role="tab" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={LABEL_MIN_SCALE}
          style={[s.tabLabel, { color: selected ? selectedLabel : unselectedTint }]}>{tab.label}</Txt>
      </Reanimated.View>
      {selected && !measured && hasMarker && !tabMarker?.top ? <View pointerEvents="none" style={[s.tabMarker, s.tabMarkerBottom]} /> : null}
    </Pressable>
  );
}

/**
 * The large-content view a long press opens at the accessibility text sizes (iOS shows the same for its tab bars): the
 * tab's icon and name, large, above the bar. Visual only; VoiceOver reads the tab itself.
 */
function LargeContentView({ tab, selected }: { tab: (typeof TABS)[number]; selected: boolean }) {
  const color = selected ? selectedTint : t.color.ink;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.largeContentRow}>
      <View testID="a-tab-large-content" style={s.largeContent}>
        <Icon name={tab.icon} size={L.icon.target} color={color} />
        <Txt role="sectionTitle" numberOfLines={1} style={{ color }}>{tab.label}</Txt>
      </View>
    </View>
  );
}

/* ---------------- web-only simulated chrome (reference frame) ---------------- */

/** The mockup's simulated status bar, island and home indicator, drawn only on web; the OS draws the real ones. */
export function SimulatedChrome({ over }: { /** The color of its words, over a deep page. */ over?: string } = {}) {
  if (Platform.OS !== 'web') return null;
  const ink = over ?? t.color.chrome.statusInk;
  return (
    <>
      <View testID="chrome-status" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.status}>
        <View style={s.statusRow}>
          {/* The system status bar never follows Dynamic Type; a fixed scale keeps the clock clear of the island at AX2. */}
          <TextScaleOverride fontScale={1}>
            <View style={s.statusTime}><Txt role="bodyStrong" numberOfLines={1} style={{ color: ink }}>9:41</Txt></View>
          </TextScaleOverride>
          {/* Reserves the island's width so a narrow frame (320 pt) shrinks the ears instead of sliding icons under it. */}
          <View style={s.statusIsland} />
          <View style={s.statusIcons}>
            <StatusGlyph name="signal" color={ink} />
            <StatusGlyph name="wifi" color={ink} />
            <StatusGlyph name="battery" color={ink} />
          </View>
        </View>
        <View style={s.islandRow}><View style={s.island} /></View>
      </View>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.homeRow}>
        <View style={s.homeIndicator} />
      </View>
    </>
  );
}

/* ---------------- CMP-A13 sheet ---------------- */

export type SheetSpec = {
  id: string;
  title: string;
  closeId: string;
  large?: boolean;
  label?: string;
  body: ReactNode;
};

/** Close request with the reason it was dismissed; `after` runs once the exit motion ends. */
export type SheetClose = (after?: () => void) => void;

/**
 * Modal sheet layer. Enters over motion.sheet with motion.easeOut (Reduce Motion: opacity over
 * motion.reduced); every dismissal (Close, scrim, swipe, Escape, VoiceOver escape) reverses it
 * before its effect is dispatched. Focus moves to the title and returns to the opener on close.
 */
export function SheetLayer({ spec, topInset, bottomInset, reduceMotion, onDismiss, closeRef }: {
  spec: SheetSpec; topInset: number; bottomInset: number; reduceMotion: boolean;
  onDismiss: () => void; closeRef: { current: SheetClose | null };
}) {
  const { height: windowHeight } = useWindowDimensions();
  const sheetHeight = useSharedValue<number>(windowHeight);
  const progress = useSharedValue<number>(0);
  const drag = useSharedValue<number>(0);
  const closing = useRef(false);
  const titleId = `${spec.id}-title`;
  const ref = useCapture(spec.id);
  const duration = reduceMotion ? t.motion.reduced : t.motion.sheet;

  useEffect(() => {
    progress.value = withTiming(1, { duration, easing: easeOut });
    const frame = requestAnimationFrame(() => focusElement(titleId));
    return () => cancelAnimationFrame(frame);
    // Presentation runs once per mounted sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback<SheetClose>((after) => {
    if (closing.current) return;
    closing.current = true;
    const finish = () => { onDismiss(); after?.(); };
    progress.value = withTiming(0, { duration, easing: easeOut }, (done) => { if (done) runOnJS(finish)(); });
  }, [duration, onDismiss, progress]);
  closeRef.current = close;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [close]);

  // Swipe down on the grabber/header: follows the finger; dismisses past a quarter of the sheet's
  // measured height or on a downward fling faster than one sheet height per second (DGR A-RN-02).
  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY(t.space.s8)
    .onUpdate((e) => { drag.value = Math.max(0, e.translationY); })
    .onEnd((e) => {
      if (drag.value > sheetHeight.value / 4 || e.velocityY > sheetHeight.value) close();
      else drag.value = withTiming(0, { duration, easing: easeOut });
    });

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => (reduceMotion
    ? { opacity: progress.value, transform: [{ translateY: drag.value }] }
    : { transform: [{ translateY: (1 - progress.value) * sheetHeight.value + drag.value }] }));

  const largeTop = topInset + L.sheet.largeTop - L.viewport.safeTop;
  return (
    <View style={s.layer} accessibilityViewIsModal onAccessibilityEscape={() => close()}>
      <Reanimated.View style={[s.scrim, scrimStyle]}>
        <Pressable style={s.fill} onPress={() => close()} accessible={false} importantForAccessibility="no" />
      </Reanimated.View>
      <Reanimated.View
        onLayout={(e) => { sheetHeight.value = e.nativeEvent.layout.height; }}
        style={[s.sheetMotion, spec.large ? { top: largeTop } : { maxHeight: windowHeight - largeTop }, sheetStyle]}
      >
        <View ref={ref} testID={spec.id} accessibilityLabel={spec.label}
          style={[s.sheet, spec.large ? s.fill : s.bodyAuto, { paddingBottom: Math.max(L.sheet.paddingBottom, bottomInset) }]}>
          <GestureDetector gesture={pan}>
            <View>
              <View style={s.handle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
              <SheetHead title={spec.title} titleId={titleId} closeId={spec.closeId} onClose={() => close()} />
            </View>
          </GestureDetector>
          <ScrollView style={spec.large ? s.fill : s.bodyAuto} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {spec.body}
          </ScrollView>
        </View>
      </Reanimated.View>
    </View>
  );
}

/** Sheet head: Bricolage title and a labelled 44 pt Close circle. Also used by showcase specimens. */
export function SheetHead({ title, titleId, closeId, onClose }: { title: string; titleId?: string; closeId?: string; onClose?: () => void }) {
  const ref = useCapture(closeId);
  return (
    <View style={s.head}>
      <Txt role="sectionTitle" accessibilityRole="header" captureId={titleId} style={s.headTitle}>{title}</Txt>
      <Pressable ref={ref} testID={closeId} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose}
        style={({ pressed }) => [s.close, pressed && s.closePressed]}>
        <Icon name="x" size={L.icon.standard} color={t.color.ink} />
      </Pressable>
    </View>
  );
}

/** Static sheet anatomy for the showcase (same head, handle and surface, no modal layer). */
export function SheetSpecimen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={s.specimen}>
      <View style={s.handle} />
      <SheetHead title={title} />
      {children}
    </View>
  );
}

export function SheetSection({ children }: { children: ReactNode }) {
  return <View style={s.section}>{children}</View>;
}

export function SheetActions({ children }: { children: ReactNode }) {
  return <View style={s.actions}>{children}</View>;
}

/** Label/value row inside a sheet (min 44, divider between rows). */
export function SheetRow({ left, right, last }: { left: ReactNode; right: ReactNode; last?: boolean }) {
  return <View style={[s.row, last && s.rowLast]}>{left}{right}</View>;
}

/** Vertical before/after block ("Current" then "Proposed"); never side-by-side. */
export function Compare({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.compare}>
      <Txt role="meta" tone="secondary">{label}</Txt>
      <Txt role="bodyStrong">{value}</Txt>
    </View>
  );
}

/* ---------------- styles ---------------- */

const C = L.chrome;

const s = StyleSheet.create({
  fill: { flex: 1 },
  tabbar: {
    flexDirection: 'row', backgroundColor: tabSurface?.fill ?? t.color.chrome.tabBar,
    borderTopWidth: tabSurface?.borderWidth ?? t.stroke.divider, borderTopColor: tabSurface?.borderColor ?? t.color.line,
    ...(tabSurface ? { borderRadius: tabSurface.radius, boxShadow: tabSurface.boxShadow } : null), overflow: 'visible',
  },
  tab: {
    flex: 1, height: L.frame.tabHeight, paddingTop: L.tab.paddingTop, alignItems: 'center',
    justifyContent: 'flex-start',
  },
  tabContent: { alignSelf: 'stretch', alignItems: 'center', gap: L.tab.iconLabelGap },
  tabPill: {
    width: L.tab.pillWidth, height: L.tab.pillHeight, borderRadius: t.radius.tabPill, borderCurve: 'continuous',
    alignItems: 'center', justifyContent: 'center',
  },
  tabPillSelected: { backgroundColor: t.color.chrome.tabPill },
  tintLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  // Two points of leading over the 11 pt type role, so descenders (the g in Progress) clear in every theme's face.
  tabLabel: { lineHeight: t.type.tab.lineHeight + t.space.s2, paddingHorizontal: t.space.s4, textAlign: 'center', maxWidth: '100%' },
  tabMarker: {
    position: 'absolute', alignSelf: 'center', width: tabMarker?.width, height: tabMarker?.height,
    backgroundColor: variantTheme?.color.chrome.tabMarker,
  },
  tabMarkerTop: { top: 0 },
  tabMarkerBottom: { bottom: 0 },
  indicatorLayer: { position: 'absolute', top: 0, left: 0, right: 0, height: L.frame.tabHeight },
  indicatorPill: {
    position: 'absolute', left: 0, top: L.tab.paddingTop, width: L.tab.pillWidth, height: L.tab.pillHeight,
    borderRadius: t.radius.tabPill, borderCurve: 'continuous', backgroundColor: t.color.chrome.tabPill,
  },
  indicatorMarker: {
    position: 'absolute', left: 0, width: tabMarker?.width, height: tabMarker?.height, backgroundColor: variantTheme?.color.chrome.tabMarker,
  },
  indicatorMarkerBottom: { top: L.frame.tabHeight - (tabMarker?.height ?? t.space.s0) },
  largeContentRow: { position: 'absolute', left: 0, right: 0, bottom: '100%', alignItems: 'center', paddingBottom: t.space.s16 },
  largeContent: {
    alignItems: 'center', gap: t.space.s8, paddingVertical: t.space.s16, paddingHorizontal: t.space.s24,
    minWidth: L.tab.pillWidth * TABS.length / 2, borderRadius: t.radius.sheet, borderCurve: 'continuous',
    backgroundColor: t.color.surface, borderWidth: t.stroke.divider, borderColor: t.color.line, boxShadow: light.elevation.e3,
  },
  // No fill of its own: the band sits on the page light, and page content is clipped below it by the scroll view.
  status: { position: 'absolute', top: 0, left: 0, right: 0, height: L.viewport.safeTop },
  statusRow: {
    position: 'absolute', top: 0, left: 0, right: 0, height: C.statusBarHeight, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: C.statusSideInset,
  },
  statusTime: { flex: 1, maxWidth: C.statusTimeWidth, alignItems: 'center' },
  statusIsland: { width: C.islandWidth + t.space.s8 },
  statusIcons: { flex: 1, maxWidth: C.statusTimeWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: C.statusIconGap },
  islandRow: { position: 'absolute', top: C.islandTop, left: 0, right: 0, alignItems: 'center' },
  island: { width: C.islandWidth, height: C.islandHeight, borderRadius: t.radius.capsule, backgroundColor: t.color.chrome.island },
  homeRow: { position: 'absolute', bottom: C.homeIndicatorBottom, left: 0, right: 0, alignItems: 'center' },
  homeIndicator: { width: C.homeIndicatorWidth, height: C.homeIndicatorHeight, borderRadius: t.radius.capsule, backgroundColor: t.color.chrome.homeIndicator },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.color.scrim },
  sheetMotion: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: {
    backgroundColor: t.color.surface,
    borderTopLeftRadius: L.sheet.topRadius, borderTopRightRadius: L.sheet.topRadius, borderCurve: 'continuous',
    paddingTop: L.sheet.paddingTop, paddingHorizontal: L.sheet.paddingX,
  },
  bodyAuto: { flexGrow: 0, flexShrink: 1 },
  handle: {
    width: L.sheet.handleWidth, height: L.sheet.handleHeight, borderRadius: t.radius.capsule,
    backgroundColor: t.color.line, alignSelf: 'center',
  },
  head: { marginTop: L.sheet.handleGap, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: t.space.s12 },
  headTitle: { paddingTop: t.space.s8, flexShrink: 1 },
  close: {
    width: L.sheet.closeTarget, height: L.sheet.closeTarget, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    alignItems: 'center', justifyContent: 'center',
  },
  closePressed: { backgroundColor: t.color.line },
  specimen: {
    backgroundColor: t.color.surface, borderTopLeftRadius: L.sheet.topRadius, borderTopRightRadius: L.sheet.topRadius,
    borderCurve: 'continuous', paddingTop: L.sheet.paddingTop, paddingHorizontal: L.sheet.paddingX,
    paddingBottom: L.sheet.paddingX, borderWidth: t.stroke.divider, borderColor: t.color.line,
  },
  section: { marginTop: L.sheet.sectionGap },
  actions: { marginTop: L.sheet.sectionGap, gap: L.sheet.actionGap },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: t.space.s12,
    minHeight: L.frame.minimumTarget, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  rowLast: { borderBottomWidth: 0 },
  compare: {
    gap: t.space.s4, paddingVertical: t.space.s12, paddingHorizontal: t.space.s0,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
});
