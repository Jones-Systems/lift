// CMP-18 review/detail sheet. Installed dependencies offer no native content-sized
// sheet detent (DGR B-RN-01), so this is an in-tree opaque paper sheet: one scrim,
// grabber, swipe-down dismiss, critically damped spring in and out, focus to title and back.
import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { IconButton } from './components';
import { t, Txt, useEnv } from './theme';
import { focusElement, useCapture } from './capture';

export type SheetSpec = { id: string; title: string; closeId: string; closeLabel?: string; body: ReactNode; actions?: ReactNode };

const L = t.layout;
const VISIBLE = t.motion.opacity.visible;
const HIDDEN = t.motion.opacity.hidden;
const REST = t.motion.travel.reduced;
const MS_PER_SECOND = 1000;
const spring = { dampingRatio: t.motion.spring.dampingRatio, duration: t.motion.spring.settleDuration };
const fade = { duration: t.motion.duration.reduced, easing: Easing.bezier(...t.motion.easing.linear) };

/**
 * Presence for the page's sheet. Pages derive their sheet from state, so Close, Cancel, a commit
 * (Move, Use this plan, Finish) or leaving the page clears it at once. The host keeps the last
 * presented sheet mounted, inert and hidden from assistive technology, while it springs out, then
 * unmounts it. The same sheet returning mid-exit reverses from where it is; a different sheet
 * replaces it immediately. Reduce Motion dismisses instantly.
 */
export function SheetHost({ spec, onClose, topInset, bottomInset }: {
  spec: SheetSpec | null; onClose: () => void; topInset: number; bottomInset: number;
}) {
  const [shown, setShown] = useState<SheetSpec | null>(spec);
  // Keep the latest live spec (derived each render) so an exit shows the sheet exactly as it was left.
  if (spec && spec !== shown) setShown(spec);
  const exited = useCallback((id: string) => setShown((current) => (current?.id === id ? null : current)), []);
  if (!shown) return null;
  return (
    <SheetLayer key={shown.id} spec={shown} presented={spec?.id === shown.id} onClose={onClose} onExited={exited}
      topInset={topInset} bottomInset={bottomInset} />
  );
}

function SheetLayer({ spec, presented, onClose, onExited, topInset, bottomInset }: {
  spec: SheetSpec; presented: boolean; onClose: () => void; onExited: (id: string) => void; topInset: number; bottomInset: number;
}) {
  const env = useEnv();
  const reduce = env.reduceMotion;
  const id = spec.id;
  const titleId = `${id}.title`;
  const height = useSharedValue<number>(REST);
  const progress = useSharedValue<number>(HIDDEN);
  const drag = useSharedValue<number>(REST);
  /** The measured sheet has started presenting; dismissing before that has nothing to animate. */
  const entered = useRef(false);
  /** Measured sheet height on the JS side, where the pan (runOnJS) decides and normalises velocity. */
  const measured = useRef<number>(REST);
  /** Current drag offset on the JS side (the pan runs on JS). */
  const dragged = useRef<number>(REST);
  /** Downward fling (pt/s) of a swipe dismissal, carried into the exit spring. */
  const release = useRef<number>(REST);
  const mounted = useRef(true);
  const live = useRef(presented);
  live.current = presented;
  const close = useRef(onClose);
  close.current = onClose;
  const dismiss = useCallback(() => { if (live.current) close.current(); }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelAnimation(progress);
      cancelAnimation(drag);
    };
  }, [progress, drag]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => focusElement(titleId));
    if (Platform.OS !== 'web' || typeof document === 'undefined') return () => cancelAnimationFrame(frame);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
    document.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('keydown', onKey); };
  }, [titleId, dismiss]);

  const present = (layoutHeight: number) => {
    measured.current = layoutHeight;
    height.value = layoutHeight;
    if (entered.current || !live.current) return;
    entered.current = true;
    progress.value = reduce ? withTiming(VISIBLE, fade) : withSpring(VISIBLE, spring);
  };

  useEffect(() => {
    if (presented) {
      // First presentation waits for the measured height (present above). After that, this runs when
      // the sheet returns mid-exit (spring back from where it is) or Reduce Motion turns on mid-flight
      // (settle at rest immediately).
      if (!entered.current) return;
      dragged.current = REST;
      if (reduce) {
        progress.value = VISIBLE;
        drag.value = REST;
      } else {
        progress.value = withSpring(VISIBLE, spring);
        drag.value = withSpring(REST, spring);
      }
      return;
    }
    const finish = () => { if (mounted.current && !live.current) onExited(id); };
    if (reduce || !entered.current) {
      // Reduce Motion (including when it turns on mid-exit): dismiss instantly.
      cancelAnimation(progress);
      cancelAnimation(drag);
      progress.value = HIDDEN;
      finish();
      return;
    }
    // Exit from wherever a swipe left the sheet: progress and drag settle on one critically damped curve,
    // so the sheet travels only its remaining distance and leaves at the finger's release speed.
    const from = Math.min(dragged.current, measured.current);
    const remaining = measured.current - from;
    const fling = release.current;
    release.current = REST;
    dragged.current = REST;
    if (from > REST && remaining <= REST) {
      // Already dragged fully off screen.
      progress.value = HIDDEN;
      finish();
      return;
    }
    // Spring velocity is in units of the animated value per second (progress: one unit is the remaining travel).
    const rate = fling > REST && remaining > REST ? -fling / remaining : REST;
    if (from > REST) drag.value = withSpring(REST, { ...spring, velocity: from * rate });
    progress.value = withSpring(HIDDEN, { ...spring, velocity: rate }, (finished) => { if (finished) scheduleOnRN(finish); });
  }, [presented, reduce, id, onExited, progress, drag]);

  const pan = Gesture.Pan()
    .withTestId(`${id}.pan`)
    .runOnJS(true)
    .enabled(presented)
    .activeOffsetY(t.space.sm)
    .onUpdate((e) => {
      dragged.current = Math.max(REST, e.translationY);
      drag.value = dragged.current;
    })
    .onEnd((e) => {
      const projected = dragged.current + (e.velocityY * t.motion.spring.settleDuration) / MS_PER_SECOND;
      if (projected > measured.current / 2) {
        release.current = Math.max(REST, e.velocityY);
        dismiss();
      } else {
        dragged.current = REST;
        drag.value = reduce ? REST : withSpring(REST, { ...spring, velocity: e.velocityY });
      }
    });

  // The scrim lightens as the sheet is dragged away, so a swipe reads as one continuous gesture.
  const scrim = useAnimatedStyle(() => {
    const lifted = height.value > REST ? Math.min(drag.value / height.value, VISIBLE) : HIDDEN;
    return { opacity: progress.value * (VISIBLE - lifted) };
  });
  const sheet = useAnimatedStyle(() => (reduce
    ? { opacity: progress.value, transform: [{ translateY: drag.value }] }
    : { opacity: height.value > REST ? VISIBLE : HIDDEN, transform: [{ translateY: (VISIBLE - progress.value) * height.value + drag.value }] }));

  return (
    <View testID={`${id}.layer`} pointerEvents={presented ? 'auto' : 'none'} accessibilityElementsHidden={!presented}
      importantForAccessibility={presented ? 'auto' : 'no-hide-descendants'} style={[s.layer, { paddingTop: topInset }]}>
      <Animated.View style={[s.scrim, scrim]}>
        <Pressable style={s.fill} onPress={dismiss} accessible={false} importantForAccessibility="no" />
      </Animated.View>
      <Animated.View style={[s.motion, sheet]}>
        <SheetPanel spec={spec} onClose={dismiss} bottomInset={bottomInset} gesture={pan} modal inert={!presented}
          onMeasure={present} />
      </Animated.View>
    </View>
  );
}

type PanGesture = ReturnType<typeof Gesture.Pan>;

/** The sheet's visual anatomy: grabber, title, 48 pt Close, scrollable body, primary then outline actions. */
export function SheetPanel({ spec, onClose, bottomInset, gesture, modal, inert, onMeasure }: {
  spec: SheetSpec; onClose: () => void; bottomInset: number; gesture?: PanGesture; modal?: boolean; inert?: boolean; onMeasure?: (height: number) => void;
}) {
  const capture = useCapture(modal ? spec.id : undefined);
  const head = (
    <View>
      <View style={s.grabberRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><View style={s.grabber} /></View>
      <View style={s.head}>
        <Txt type="sectionTitle" captureId={modal ? `${spec.id}.title` : undefined} accessibilityRole="header" style={s.title}>{spec.title}</Txt>
        <IconButton icon="close" label={spec.closeLabel ?? 'Close'} id={modal ? spec.closeId : undefined} onPress={onClose} />
      </View>
    </View>
  );
  return (
    <View ref={capture.ref} testID={modal ? spec.id : undefined} accessibilityViewIsModal={modal && !inert}
      onLayout={(e) => { capture.onLayout(); onMeasure?.(e.nativeEvent.layout.height); }}
      style={[s.sheet, { paddingBottom: bottomInset }]}>
      {gesture ? <GestureDetector gesture={gesture}>{head}</GestureDetector> : head}
      <ScrollView style={s.body} contentContainerStyle={s.bodyContent} showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">{spec.body}</ScrollView>
      <View style={s.actions}>{spec.actions}</View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end' },
  motion: { marginTop: L.sheet.viewportTopClearance, maxHeight: '100%', flexShrink: 1 },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.color.overlay.scrim },
  sheet: {
    flexShrink: 1, backgroundColor: t.color.surface.paper,
    borderTopLeftRadius: t.radius.sheet, borderTopRightRadius: t.radius.sheet, borderCurve: 'continuous',
    paddingTop: L.sheet.paddingTop, paddingHorizontal: L.sheet.paddingHorizontal,
  },
  grabberRow: { position: 'absolute', top: L.sheet.grabberTop - L.sheet.paddingTop, left: 0, right: 0, alignItems: 'center' },
  grabber: { width: L.sheet.grabberWidth, height: L.sheet.grabberHeight, borderRadius: L.deviceChrome.homeIndicatorRadius, backgroundColor: t.color.border.divider },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: L.sheet.titleGap },
  title: { flexGrow: 1, flexShrink: 1, paddingTop: t.space.md },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { paddingTop: L.sheet.titleGap, gap: L.sheet.sectionGap },
  actions: { gap: L.sheet.actionGap, paddingTop: L.sheet.sectionGap, paddingBottom: L.sheet.paddingBottom },
});
