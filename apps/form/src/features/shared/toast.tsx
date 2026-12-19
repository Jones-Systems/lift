// Toast host and API: stacked, swipeable, announced feedback that never blocks input outside the cards.
// Queue rules and drag/keyboard geometry live in toastModel.ts; this file owns rendering, timers, gestures and
// motion. A bottom stack rides above the soft keyboard so a toast is never hidden behind it. Cards arrive on the
// zero-overshoot `reveal` spring and accelerate away on exit; a thrown card leaves at the speed it was thrown.
// Under Reduce Motion every entrance and exit is a short opacity fade, and Reduce Motion turning on mid-flight
// lands the stack at rest at once.
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions,
  type AccessibilityActionEvent, type KeyboardEvent,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Txt } from '../../variants/a/primitives';
import { Icon, semanticIcon, type IconName } from './icons';
import {
  fadeTiming, haptic as fireHaptic, motionDistance, motionDuration, motionEasing, motionScale, springConfig, timingConfig,
  type HapticIntent,
} from './motion';
import { useReduceMotion, useReduceMotionSettle } from './motionProvider';
import { actionText, L, light, t } from './tokens';
import { surfaceStyle } from './light';
import {
  findToastByKey, initialToastState, keyboardOverlap, newlyDismissed, renderedToasts, resolveSwipe, swipeExitDuration, toastDragY,
  toastKeyboardLift, toastReducer, TOAST_RESUME_MIN_MS,
  type SwipeResult, type ToastAction, type ToastDismissReason, type ToastEvent, type ToastInput, type ToastRecord, type ToastState,
  type ToastTone,
} from './toastModel';

export type { ToastAction, ToastDismissReason, ToastTone };

export type ToastOptions = {
  tone: ToastTone;
  title: string;
  body?: string;
  action?: ToastAction;
  /** Stay until acted on or dismissed. Default: error/warning toasts with an action. */
  persistent?: boolean;
  durationMs?: number;
  /** Same key updates the visible toast in place instead of stacking another. */
  key?: string;
  icon?: IconName;
  /** Fired once when the toast appears; leave unset when the triggering action already gave feedback. */
  haptic?: HapticIntent;
  testID?: string;
  onDismiss?: (id: string, reason: ToastDismissReason) => void;
};

export type ToastApi = {
  show(options: ToastOptions): string;
  update(id: string, patch: Partial<ToastOptions>): void;
  dismiss(id: string): void;
  clear(): void;
};

const ToastContext = createContext<ToastApi | null>(null);

const inertApi: ToastApi = { show: () => '', update: () => undefined, dismiss: () => undefined, clear: () => undefined };
let warnedOutsideProvider = false;

/** Toast API for the nearest ToastProvider. Outside one it is a no-op (warns once in development). */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (api) return api;
  if (__DEV__ && !warnedOutsideProvider) {
    warnedOutsideProvider = true;
    console.warn('useToast() was used outside a ToastProvider; toasts are ignored.');
  }
  return inertApi;
}

function toInput(id: string, o: ToastOptions): ToastInput {
  return {
    id, key: o.key, tone: o.tone, title: o.title, body: o.body, action: o.action, icon: o.icon, haptic: o.haptic,
    testID: o.testID, onDismiss: o.onDismiss, persistent: o.persistent, durationMs: o.durationMs,
  };
}

function notifyDismissed(record: ToastRecord, reason: ToastDismissReason) {
  try {
    record.onDismiss?.(record.id, reason);
  } catch (error) {
    if (__DEV__) console.warn('Toast onDismiss threw', error);
  }
}

/**
 * Mount once near the app root, inside the safe-area and motion providers and a full-screen container.
 * `bottomOffset` is the height of any bottom chrome (tab bar) the bottom placement must clear. A bottom stack
 * lifts above the soft keyboard while it is up.
 */
export function ToastProvider({ children, placement = 'top', bottomOffset = 0 }: {
  children: ReactNode; placement?: 'top' | 'bottom'; bottomOffset?: number;
}) {
  const [state, setState] = useState<ToastState>(initialToastState);
  const stateRef = useRef(state);
  const counter = useRef(0);

  const apply = useCallback((event: ToastEvent) => {
    const before = stateRef.current;
    const after = toastReducer(before, event);
    if (after === before) return;
    stateRef.current = after;
    setState(after);
    for (const { record, reason } of newlyDismissed(before, after)) notifyDismissed(record, reason);
  }, []);

  const api = useMemo<ToastApi>(() => ({
    show(options) {
      const existing = options.key === undefined ? undefined : findToastByKey(stateRef.current, options.key);
      const id = existing?.id ?? `toast-${++counter.current}`;
      apply({ type: 'show', toast: toInput(id, options) });
      return id;
    },
    update(id, patch) { apply({ type: 'update', id, patch: { ...patch } }); },
    dismiss(id) { apply({ type: 'dismiss', id, reason: 'programmatic' }); },
    clear() { apply({ type: 'clear', reason: 'programmatic' }); },
  }), [apply]);

  const requestDismiss = useCallback((id: string, reason: ToastDismissReason) => apply({ type: 'dismiss', id, reason }), [apply]);
  const remove = useCallback((id: string) => apply({ type: 'remove', id }), [apply]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastHost state={state} placement={placement} bottomOffset={bottomOffset} onRequestDismiss={requestDismiss} onRemoved={remove} />
    </ToastContext.Provider>
  );
}

/* ---------------- keyboard ---------------- */

type KeyboardState = Readonly<{ overlap: number; durationMs: number }>;

const keyboardDuration = (event?: KeyboardEvent | null) =>
  event && Number.isFinite(event.duration) && event.duration > 0 ? event.duration : motionDuration.keyboard;

function currentKeyboard(windowHeight: number): KeyboardState {
  const visible = typeof Keyboard.isVisible === 'function' && Keyboard.isVisible();
  const metrics = visible && typeof Keyboard.metrics === 'function' ? Keyboard.metrics() : undefined;
  return { overlap: keyboardOverlap(metrics, windowHeight), durationMs: motionDuration.keyboard };
}

/**
 * How far the soft keyboard covers the window from the bottom, and how long its own travel takes. iOS reports
 * the frame before the keyboard moves (`will` events), so content above it can move with it; Android reports it
 * once the keyboard is up.
 */
function useKeyboardOverlap(): KeyboardState {
  const { height } = useWindowDimensions();
  const windowHeight = useRef(height);
  windowHeight.current = height;
  const [frame, setFrame] = useState<KeyboardState>(() => currentKeyboard(height));

  useEffect(() => {
    const receive = (overlap: number, durationMs: number) =>
      setFrame((previous) => (previous.overlap === overlap && previous.durationMs === durationMs ? previous : { overlap, durationMs }));
    const show = (event: KeyboardEvent) => receive(keyboardOverlap(event?.endCoordinates, windowHeight.current), keyboardDuration(event));
    const hide = (event?: KeyboardEvent) => receive(0, keyboardDuration(event));
    const subscriptions = Platform.OS === 'ios'
      ? [
          Keyboard.addListener('keyboardWillShow', show),
          Keyboard.addListener('keyboardWillChangeFrame', show),
          Keyboard.addListener('keyboardWillHide', hide),
        ]
      : [Keyboard.addListener('keyboardDidShow', show), Keyboard.addListener('keyboardDidHide', hide)];
    return () => { for (const subscription of subscriptions) subscription?.remove(); };
  }, []);

  return frame;
}

/* ---------------- host ---------------- */

function ToastHost({ state, placement, bottomOffset, onRequestDismiss, onRemoved }: {
  state: ToastState; placement: 'top' | 'bottom'; bottomOffset: number;
  onRequestDismiss: (id: string, reason: ToastDismissReason) => void; onRemoved: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const keyboard = useKeyboardOverlap();
  const lift = toastKeyboardLift(placement, keyboard.overlap, insets.bottom + bottomOffset);
  const shift = useSharedValue(-lift);

  // Ride the keyboard on its own curve; under Reduce Motion jump straight to the clear position.
  useEffect(() => {
    cancelAnimation(shift);
    if (reduce) {
      shift.value = -lift;
      return;
    }
    shift.value = withTiming(-lift, timingConfig(keyboard.durationMs, false, Platform.OS === 'ios' ? motionEasing.keyboard : motionEasing.out));
  }, [lift, reduce, keyboard.durationMs]);

  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));
  const edge = placement === 'top' ? { top: insets.top + t.space.s8 } : { bottom: insets.bottom + bottomOffset + t.space.s8 };
  return (
    <Animated.View testID="toast-host" pointerEvents="box-none" style={[s.host, placement === 'top' ? s.hostTop : s.hostBottom, edge, liftStyle]}>
      {renderedToasts(state).map((record) => (
        <ToastCard key={record.id} record={record} placement={placement} onRequestDismiss={onRequestDismiss} onRemoved={onRemoved} />
      ))}
    </Animated.View>
  );
}

/* ---------------- announcements ---------------- */

/** Errors and warnings interrupt; info and success queue behind current speech. */
function announceToast(tone: ToastTone, title: string, body: string | undefined) {
  const text = body ? `${title}. ${body}` : title;
  const interrupt = tone === 'error' || tone === 'warning';
  if (typeof AccessibilityInfo.announceForAccessibilityWithOptions === 'function') {
    AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: !interrupt });
  } else {
    AccessibilityInfo.announceForAccessibility(text);
  }
}

/* ---------------- countdown ---------------- */

/** Auto-dismiss countdown that restarts on every version bump and can be paused while the card is touched. */
function useToastTimer(record: ToastRecord, onElapsed: () => void) {
  const handle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remaining = useRef<number | null>(null);
  const startedAt = useRef(0);
  const elapsed = useRef(onElapsed);
  elapsed.current = onElapsed;
  const idle = !!record.leaving || record.persistent || record.durationMs === null;

  const disarm = useCallback(() => {
    if (handle.current !== null) clearTimeout(handle.current);
    handle.current = null;
  }, []);
  const arm = useCallback((ms: number) => {
    disarm();
    remaining.current = ms;
    startedAt.current = Date.now();
    handle.current = setTimeout(() => {
      handle.current = null;
      remaining.current = null;
      elapsed.current();
    }, ms);
  }, [disarm]);

  useEffect(() => {
    if (idle || record.durationMs === null) { remaining.current = null; return disarm; }
    arm(record.durationMs);
    return disarm;
  }, [arm, disarm, idle, record.durationMs, record.version]);

  const pause = useCallback(() => {
    if (handle.current === null || remaining.current === null) return;
    const left = remaining.current - (Date.now() - startedAt.current);
    disarm();
    remaining.current = Math.max(TOAST_RESUME_MIN_MS, left);
  }, [disarm]);
  const resume = useCallback(() => {
    if (handle.current === null && remaining.current !== null) arm(remaining.current);
  }, [arm]);
  return { pause, resume };
}

/* ---------------- card ---------------- */

/** Semantic tone: the glyph, its colour and the tinted chip behind it (the same pairs inline states use). */
const TONE: Record<ToastTone, { icon: IconName; color: string; surface: string }> = {
  info: { icon: semanticIcon.info, color: actionText, surface: t.color.selection },
  success: { icon: semanticIcon.success, color: t.color.success, surface: t.color.successSurface },
  warning: { icon: semanticIcon.warning, color: t.color.warning, surface: t.color.warningSurface },
  error: { icon: semanticIcon.error, color: t.color.error, surface: t.color.errorSurface },
};

/** Pull distance over which a sideways drag fades the card to its floor, and that floor's fraction. */
const DRAG_FADE_DISTANCE = 360;
const DRAG_FADE_FLOOR = 0.7;
const DISMISS_LABEL = 'Dismiss notification';

type CardProps = {
  record: ToastRecord; placement: 'top' | 'bottom';
  onRequestDismiss: (id: string, reason: ToastDismissReason) => void; onRemoved: (id: string) => void;
};

const ToastCard = memo(function ToastCard({ record, placement, onRequestDismiss, onRemoved }: CardProps) {
  const { id, tone, title, body, action, leaving } = record;
  const interrupt = tone === 'error' || tone === 'warning';
  const toward = placement === 'top' ? -1 : 1;
  const reduceAtMount = useReduceMotion();
  const enter = useSharedValue(reduceAtMount ? 0 : toward * motionDistance.toast);
  const grow = useSharedValue(reduceAtMount ? 1 : motionScale.enterCard);
  const opacity = useSharedValue(0);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const held = useSharedValue(0);
  const swipe = useRef<SwipeResult>(null);
  const fling = useRef(0);
  const leavingRef = useRef(leaving);
  leavingRef.current = leaving;
  const timer = useToastTimer(record, () => onRequestDismiss(id, 'timeout'));
  const { pause, resume } = timer;

  // Reduce Motion turning on mid-flight: a live card lands at rest; a leaving one stops travelling and only fades.
  const reduce = useReduceMotionSettle(() => {
    for (const shared of [enter, grow, dragX, dragY, held]) cancelAnimation(shared);
    held.value = 0;
    if (leavingRef.current) return;
    cancelAnimation(opacity);
    enter.value = 0;
    grow.value = 1;
    dragX.value = 0;
    dragY.value = 0;
    opacity.value = 1;
  });

  useEffect(() => {
    opacity.value = withTiming(1, fadeTiming(reduce));
    if (!reduce) {
      enter.value = withSpring(0, springConfig('reveal', false));
      grow.value = withSpring(1, springConfig('reveal', false));
    }
    if (record.haptic) fireHaptic(record.haptic);
    // Entrance and haptic play once per card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { announceToast(tone, title, body); }, [id, record.version]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!leaving) return undefined;
    const finish = () => onRemoved(id);
    // The animation callback is the normal path; the timer guarantees removal if it never reports back.
    const fallback = setTimeout(finish, motionDuration.confirm + 300);
    let exitMs: number = motionDuration.confirm;
    cancelAnimation(held);
    held.value = withTiming(0, timingConfig(motionDuration.press, reduce));
    if (!reduce) {
      const thrown = swipe.current;
      if (thrown?.axis === 'x') {
        // Carry the release velocity: a fast flick leaves fast, a slow one gets the normal exit.
        const target = thrown.sign * L.viewport.width;
        exitMs = swipeExitDuration(target - dragX.value, fling.current, motionDuration.press, motionDuration.confirm);
        dragX.value = withTiming(target, timingConfig(exitMs, false, motionEasing.out));
      } else if (thrown?.axis === 'y') {
        exitMs = swipeExitDuration(motionDistance.toast * 2, fling.current, motionDuration.press, motionDuration.confirm);
        enter.value = withTiming(thrown.sign * motionDistance.toast * 2, timingConfig(exitMs, false, motionEasing.out));
      } else {
        enter.value = withTiming(toward * motionDistance.toast, timingConfig(exitMs, false, motionEasing.exit));
        grow.value = withTiming(motionScale.enterCard, timingConfig(exitMs, false, motionEasing.exit));
      }
    }
    opacity.value = withTiming(0, fadeTiming(reduce, exitMs), () => { scheduleOnRN(finish); });
    return () => clearTimeout(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const pan = useMemo(() => Gesture.Pan()
    .runOnJS(true)
    .withTestId(`toast-pan-${id}`)
    .enabled(!leaving)
    .activeOffsetX([-12, 12])
    .activeOffsetY(placement === 'top' ? [-12, 10000] : [-10000, 12])
    .onBegin(() => {
      pause();
      if (!reduce) held.value = withTiming(1, timingConfig(motionDuration.press, false));
    })
    .onUpdate((e) => {
      dragX.value = e.translationX;
      dragY.value = toastDragY(placement, e.translationY);
    })
    .onEnd((e) => {
      const result = resolveSwipe(placement, e.translationX, e.translationY, e.velocityX, e.velocityY);
      if (result) {
        swipe.current = result;
        fling.current = result.axis === 'x' ? e.velocityX : e.velocityY;
        onRequestDismiss(id, 'swipe');
        return;
      }
      dragX.value = withSpring(0, springConfig('settle', reduce, e.velocityX));
      dragY.value = withSpring(0, springConfig('settle', reduce, e.velocityY));
    })
    .onFinalize(() => {
      held.value = withSpring(0, springConfig('press', reduce));
      resume();
    }),
  [leaving, placement, reduce, id, pause, resume, onRequestDismiss, dragX, dragY, held]);

  const heldScale = motionScale.row;
  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value * (1 - Math.min(DRAG_FADE_FLOOR, Math.abs(dragX.value) / DRAG_FADE_DISTANCE)),
    transform: [
      { translateX: dragX.value },
      { translateY: enter.value + dragY.value },
      { scale: grow.value * (1 - (1 - heldScale) * held.value) },
    ],
  }));

  const runAction = () => {
    if (!action) return;
    try { action.onPress(); } finally { onRequestDismiss(id, 'action'); }
  };
  const accessibilityActions = useMemo(
    () => [...(action ? [{ name: 'toastAction', label: action.label }] : []), { name: 'dismiss', label: DISMISS_LABEL }],
    [action],
  );
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'toastAction') runAction();
    else if (event.nativeEvent.actionName === 'dismiss') onRequestDismiss(id, 'close');
  };

  const tint = TONE[tone];
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        testID={`toast-${record.testID ?? id}`}
        pointerEvents={leaving ? 'none' : 'auto'}
        accessibilityRole={interrupt ? 'alert' : undefined}
        accessibilityLiveRegion={interrupt ? 'assertive' : 'polite'}
        style={[s.card, surfaceStyle('toast'), animated]}>
        <View style={[s.iconChip, { backgroundColor: tint.surface }]}>
          <Icon name={record.icon ?? tint.icon} size="notice" color={tint.color} />
        </View>
        <View style={s.content}>
          <View accessible accessibilityRole="text" accessibilityLabel={body ? `${title}. ${body}` : title}
            accessibilityActions={accessibilityActions} onAccessibilityAction={onAccessibilityAction}
            onAccessibilityEscape={() => onRequestDismiss(id, 'close')} style={s.text}>
            <Txt role="bodyStrong">{title}</Txt>
            {body ? <Txt role="meta" tone="secondary">{body}</Txt> : null}
          </View>
          {action ? (
            <Pressable testID="toast-action" accessibilityRole="button" accessibilityLabel={action.label}
              accessibilityHint={action.accessibilityHint} hitSlop={t.space.s4} onPress={runAction}
              style={({ pressed }) => [s.action, pressed && s.actionPressed]}>
              {action.icon ? <Icon name={action.icon} size="inline" color={actionText} /> : null}
              <Txt role="bodyStrong" tone="action">{action.label}</Txt>
            </Pressable>
          ) : null}
        </View>
        <Pressable testID="toast-dismiss" accessibilityRole="button" accessibilityLabel={DISMISS_LABEL}
          onPress={() => onRequestDismiss(id, 'close')} style={({ pressed }) => [s.close, pressed && s.pressed]}>
          <Icon name={semanticIcon.dismiss} size="notice" color={t.color.secondary} />
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
});

const ICON_CHIP = L.icon.notice + t.space.s12;

const s = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: t.space.s8, paddingHorizontal: t.space.s16 },
  hostTop: { flexDirection: 'column' },
  hostBottom: { flexDirection: 'column-reverse' },
  card: {
    width: '100%', maxWidth: L.frame.largeContentWidth, flexDirection: 'row', alignItems: 'flex-start', gap: L.notice.iconGap,
    paddingVertical: L.notice.padding - t.space.s2, paddingLeft: L.notice.padding - t.space.s4, paddingRight: L.notice.padding,
    backgroundColor: t.color.surface, borderRadius: light.radius.toast, borderCurve: 'continuous',
    borderWidth: t.stroke.divider, borderColor: light.color.hairline, boxShadow: light.elevation.e3,
  },
  iconChip: {
    width: ICON_CHIP, height: ICON_CHIP, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
  },
  content: { flex: 1, minWidth: 0, gap: t.space.s8, paddingTop: t.space.s4 },
  text: { gap: t.space.s2 },
  action: {
    minHeight: L.notice.actionMinHeight, minWidth: L.frame.minimumTarget, alignSelf: 'flex-start', flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: t.space.s4, paddingHorizontal: t.space.s12,
    borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
  },
  actionPressed: { backgroundColor: t.color.line },
  close: {
    width: L.frame.minimumTarget, height: L.frame.minimumTarget, marginTop: -t.space.s8, marginRight: -t.space.s12,
    borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
  },
  pressed: { backgroundColor: t.color.selection },
});
