// Inline error, warning, busy, loading, empty and success indicators on the affected element. The user's input
// is never touched: these only add a message, an icon, a corner badge, a placeholder or an in-place retry next
// to it. Ambient loops (spinner, skeleton pulse) are static under Reduce Motion and stop the moment it turns on.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { Txt } from '../../variants/a/primitives';
import { Icon, semanticIcon, type IconName, type IconSize } from './icons';
import { fadeTiming, motionDuration, motionEasing, motionOpacity, timingConfig } from './motion';
import { Shake } from './motionFeedback';
import { useReduceMotion } from './motionProvider';
import { actionText, L, light, t } from './tokens';

/* ---------------- busy ---------------- */

/** One full turn of the busy spinner. */
const SPIN_MS = 900;
/** Points the error text rises from when it appears. */
const REVEAL_OFFSET = 4;

/**
 * Rotating loader-circle. Under Reduce Motion it is a static icon; the busy state is still exposed to
 * assistive tech. `decorative` hides it when a parent control already reports busy (for example a button).
 */
export function BusyIndicator({ label, size = 'standard', color, testID, decorative }: {
  label?: string; size?: IconSize | number; color?: string; testID?: string; decorative?: boolean;
}) {
  const reduce = useReduceMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (reduce) {
      cancelAnimation(turn);
      turn.value = 0;
      return undefined;
    }
    turn.value = 0;
    turn.value = withRepeat(withTiming(360, timingConfig(SPIN_MS, false, motionEasing.linear)), -1, false);
    return () => cancelAnimation(turn);
  }, [reduce, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const a11y = decorative
    ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const }
    : { accessible: true, accessibilityRole: 'progressbar' as const, accessibilityState: { busy: true }, accessibilityLabel: label ?? 'Loading' };
  return (
    <View testID={testID} {...a11y}>
      <Animated.View style={spin}><Icon name={semanticIcon.busy} size={size} color={color} /></Animated.View>
    </View>
  );
}

/* ---------------- field error ---------------- */

/**
 * Error text under a field. Renders nothing when empty; otherwise one accessible alert that is announced
 * when it appears or its text changes, and eases in (fade only under Reduce Motion).
 */
export function FieldError({ message, testID, nativeID }: { message: string | null | undefined; testID?: string; nativeID?: string }) {
  if (!message) return null;
  return <FieldErrorRow message={message} testID={testID} nativeID={nativeID} />;
}

function FieldErrorRow({ message, testID, nativeID }: { message: string; testID?: string; nativeID?: string }) {
  const reduce = useReduceMotion();
  const reveal = useSharedValue(0);
  useEffect(() => {
    reveal.value = withTiming(1, fadeTiming(reduce, motionDuration.confirm));
  }, [reduce, reveal]);
  useEffect(() => { AccessibilityInfo.announceForAccessibility(message); }, [message]);
  const style = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: reduce ? 0 : (1 - reveal.value) * -REVEAL_OFFSET }],
  }));
  return (
    <Animated.View testID={testID} nativeID={nativeID} accessible accessibilityRole="alert" accessibilityLiveRegion="polite"
      accessibilityLabel={message} style={[s.fieldError, style]}>
      <View style={s.fieldErrorIcon}><Icon name={semanticIcon.error} size="inline" color={t.color.error} /></View>
      <Txt role="meta" tone="error" style={s.flex}>{message}</Txt>
    </Animated.View>
  );
}

/* ---------------- status line and badge ---------------- */

export type InlineTone = 'error' | 'warning' | 'success' | 'info' | 'busy';

const TONE: Record<Exclude<InlineTone, 'busy'>, { icon: IconName; color: string; surface: string; text: 'error' | 'warning' | 'success' | 'ink' }> = {
  error: { icon: semanticIcon.error, color: t.color.error, surface: t.color.errorSurface, text: 'error' },
  warning: { icon: semanticIcon.warning, color: t.color.warning, surface: t.color.warningSurface, text: 'warning' },
  success: { icon: semanticIcon.success, color: t.color.success, surface: t.color.successSurface, text: 'success' },
  info: { icon: semanticIcon.info, color: t.color.ink, surface: t.color.selection, text: 'ink' },
};

/**
 * In-place retry for an inline failure. A promise-returning `onRetry` reports busy until it settles and ignores
 * presses meanwhile; a rejection (or a synchronous throw) bumps `failures` so the caller can shake its line.
 */
function useRetry(onRetry: (() => void | Promise<unknown>) | undefined) {
  const [retrying, setRetrying] = useState(false);
  const [failures, setFailures] = useState(0);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const retry = useCallback(async () => {
    if (!onRetry || inFlight.current) return;
    let pending: unknown;
    try {
      pending = onRetry();
    } catch {
      setFailures((count) => count + 1);
      return;
    }
    if (!pending || typeof (pending as PromiseLike<unknown>).then !== 'function') return;
    inFlight.current = true;
    setRetrying(true);
    try {
      await pending;
    } catch {
      if (mounted.current) setFailures((count) => count + 1);
    } finally {
      inFlight.current = false;
      if (mounted.current) setRetrying(false);
    }
  }, [onRetry]);

  return { retrying, failures, retry };
}

/** The labelled 44 pt Retry control shared by status lines and banners. */
function RetryButton({ label, retrying, onPress, testID, filled }: {
  label: string; retrying: boolean; onPress: () => void; testID?: string; filled?: boolean;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ busy: retrying, disabled: retrying }} disabled={retrying} onPress={onPress}
      style={({ pressed }) => [s.retry, filled && s.retryFilled, pressed && (filled ? s.retryFilledPressed : s.pressed)]}>
      {retrying ? <BusyIndicator size="inline" color={actionText} decorative /> : <Icon name={semanticIcon.retry} size="inline" color={actionText} />}
      <Txt role="bodyStrong" tone="action" style={s.retryLabel}>{label}</Txt>
    </Pressable>
  );
}

/**
 * Status line for a row or card: tone icon (spinner when busy) plus message, with an optional in-place Retry.
 * A promise-returning `onRetry` shows busy on the button until it settles, ignores presses meanwhile, and
 * shakes the line if it rejects. The status itself stays as given; the caller clears it on success.
 */
export function InlineStatus({ tone, message, onRetry, retryLabel = 'Retry', testID, style }: {
  tone: InlineTone; message: string; onRetry?: () => void | Promise<unknown>; retryLabel?: string; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const { retrying, failures, retry } = useRetry(onRetry);
  const spec = tone === 'busy' ? null : TONE[tone];
  return (
    <Shake trigger={failures || null} testID={testID} style={[s.status, style]}>
      <View accessible accessibilityRole={tone === 'error' || tone === 'warning' ? 'alert' : 'text'} accessibilityLiveRegion="polite"
        accessibilityState={tone === 'busy' ? { busy: true } : undefined} accessibilityLabel={message} style={s.statusMessage}>
        <View style={s.statusIcon}>
          {spec ? <Icon name={spec.icon} size="inline" color={spec.color} /> : <BusyIndicator size="inline" color={t.color.secondary} decorative />}
        </View>
        <Txt role="meta" tone={spec?.text ?? 'secondary'} style={s.flex}>{message}</Txt>
      </View>
      {onRetry ? (
        <RetryButton label={retryLabel} retrying={retrying} onPress={() => { void retry(); }} testID={testID ? `${testID}-retry` : undefined} />
      ) : null}
    </Shake>
  );
}

/** A secondary action on a banner or empty state (for example “Open settings”). */
export type InlineAction = { label: string; onPress: () => void; icon?: IconName; accessibilityHint?: string };

/**
 * Banner for a section or list: a tinted surface with the tone icon, a title, an optional message, and an
 * optional in-place Retry and/or secondary action. Errors and warnings are alerts (announced politely when they
 * appear); a failed retry shakes the banner (no travel under Reduce Motion). The banner never clears itself.
 */
export function InlineBanner({ tone, title, message, onRetry, retryLabel = 'Retry', action, testID, style }: {
  tone: Exclude<InlineTone, 'busy'>;
  title: string;
  message?: string;
  onRetry?: () => void | Promise<unknown>;
  retryLabel?: string;
  action?: InlineAction;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { retrying, failures, retry } = useRetry(onRetry);
  const spec = TONE[tone];
  const alert = tone === 'error' || tone === 'warning';
  const label = message ? `${title}. ${message}` : title;
  return (
    <Shake trigger={failures || null} testID={testID} style={[s.banner, { backgroundColor: spec.surface }, style]}>
      <View style={s.bannerRow}>
        <View style={s.bannerIcon}><Icon name={spec.icon} size="notice" color={spec.color} /></View>
        <View accessible accessibilityRole={alert ? 'alert' : 'text'} accessibilityLiveRegion="polite" accessibilityLabel={label} style={s.bannerText}>
          <Txt role="bodyStrong" tone={spec.text}>{title}</Txt>
          {message ? <Txt role="meta" tone="ink">{message}</Txt> : null}
        </View>
      </View>
      {onRetry || action ? (
        <View style={s.bannerActions}>
          {onRetry ? (
            <RetryButton label={retryLabel} retrying={retrying} onPress={() => { void retry(); }} filled
              testID={testID ? `${testID}-retry` : undefined} />
          ) : null}
          {action ? (
            <Pressable testID={testID ? `${testID}-action` : undefined} accessibilityRole="button" accessibilityLabel={action.label}
              accessibilityHint={action.accessibilityHint} onPress={action.onPress} style={({ pressed }) => [s.retry, pressed && s.pressed]}>
              {action.icon ? <Icon name={action.icon} size="inline" color={actionText} /> : null}
              <Txt role="bodyStrong" tone="action" style={s.retryLabel}>{action.label}</Txt>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Shake>
  );
}

/**
 * Empty state for a list or section with nothing to show yet: a quiet icon, a title that says what is missing,
 * an optional line on how to fill it and an optional action. One accessible group so it reads as one sentence.
 */
export function InlineEmpty({ title, message, icon = 'inbox', action, testID, style }: {
  title: string;
  message?: string;
  icon?: IconName;
  action?: InlineAction;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View testID={testID} style={[s.empty, style]}>
      <View accessible accessibilityRole="text" accessibilityLabel={message ? `${title}. ${message}` : title} style={s.emptyText}>
        <View style={s.emptyIcon}><Icon name={icon} size="standard" color={t.color.secondary} /></View>
        <Txt role="bodyStrong" style={s.centred}>{title}</Txt>
        {message ? <Txt role="meta" tone="secondary" style={s.centred}>{message}</Txt> : null}
      </View>
      {action ? (
        <Pressable testID={testID ? `${testID}-action` : undefined} accessibilityRole="button" accessibilityLabel={action.label}
          accessibilityHint={action.accessibilityHint} onPress={action.onPress}
          style={({ pressed }) => [s.retry, s.retryFilled, s.emptyAction, pressed && s.retryFilledPressed]}>
          {action.icon ? <Icon name={action.icon} size="inline" color={actionText} /> : null}
          <Txt role="bodyStrong" tone="action" style={s.retryLabel}>{action.label}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------------- skeleton ---------------- */

/** One shared pulse per group, so every placeholder in it breathes together on a single animation. */
const PulseContext = createContext<SharedValue<number> | null>(null);

/**
 * Runs the skeleton pulse on `pulse` while active: full, dim to `motionOpacity.skeletonLow`, back, forever, on
 * a soft in-out curve. Under Reduce Motion it holds still at full opacity, and Reduce Motion turning on stops it
 * at once.
 */
function usePulse(pulse: SharedValue<number>, active: boolean) {
  const reduce = useReduceMotion();
  useEffect(() => {
    cancelAnimation(pulse);
    pulse.value = 1;
    if (!active || reduce) return undefined;
    pulse.value = withRepeat(withTiming(motionOpacity.skeletonLow, timingConfig(motionDuration.pulse, false, motionEasing.inOut)), -1, true);
    return () => cancelAnimation(pulse);
  }, [active, reduce, pulse]);
}

/**
 * Placeholder block for content that is loading. Decorative: wrap placeholders in a {@link SkeletonGroup} (one
 * labelled busy progressbar) so assistive tech hears “Loading” once rather than nothing or every block.
 */
export function Skeleton({ width = '100%', height = t.space.s16, radius = t.radius.small, testID, style }: {
  width?: DimensionValue; height?: number; radius?: number; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const group = useContext(PulseContext);
  const own = useSharedValue(1);
  usePulse(own, group === null);
  const pulse = group ?? own;
  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View testID={testID} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[s.skeleton, { width, height, borderRadius: radius }, style, animated]} />
  );
}

/**
 * Lines of placeholder text: full-width lines with a shorter last one, spaced like body copy.
 */
export function SkeletonText({ lines = 3, lastLineWidth = '62%', testID, style }: {
  lines?: number; lastLineWidth?: DimensionValue; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const count = Math.max(1, Math.floor(Number.isFinite(lines) ? lines : 1));
  return (
    <View testID={testID} style={[s.skeletonLines, style]}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} height={t.space.s12} width={index === count - 1 && count > 1 ? lastLineWidth : '100%'} />
      ))}
    </View>
  );
}

/**
 * Groups placeholders into one accessible busy progressbar (“Loading” or `label`) and drives a single shared
 * pulse for all of them.
 */
export function SkeletonGroup({ label = 'Loading', children, testID, style }: {
  label?: string; children?: ReactNode; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const pulse = useSharedValue(1);
  usePulse(pulse, true);
  return (
    <PulseContext.Provider value={pulse}>
      <View testID={testID} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}
        style={[s.skeletonGroup, style]}>
        {children}
      </View>
    </PulseContext.Provider>
  );
}

/** Small round tone badge for a card corner. Decorative unless it has an accessibilityLabel. */
export function StatusBadge({ tone, accessibilityLabel, testID, style }: {
  tone: Exclude<InlineTone, 'busy'>; accessibilityLabel?: string; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const spec = TONE[tone];
  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  return (
    <View testID={testID} {...a11y} style={[s.badge, { backgroundColor: spec.surface }, style]}>
      <Icon name={spec.icon} size="inline" color={spec.color} />
    </View>
  );
}

/* ---------------- task helper ---------------- */

export type InlineTaskState = 'idle' | 'busy' | 'error' | 'success';

/**
 * Tracks one async action for inline feedback. It never touches caller-owned input, ignores `run` while a
 * run is in flight, and keeps the failure in `error` so the UI can show it next to the field or row.
 */
export function useInlineTask<T>() {
  const [snapshot, setSnapshot] = useState<{ state: InlineTaskState; error: unknown }>({ state: 'idle', error: undefined });
  const generation = useRef(0);
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const run = useCallback(async (work: () => Promise<T>): Promise<T | undefined> => {
    if (busy.current) return undefined;
    busy.current = true;
    const mine = ++generation.current;
    setSnapshot({ state: 'busy', error: undefined });
    try {
      const value = await work();
      if (mounted.current && mine === generation.current) setSnapshot({ state: 'success', error: undefined });
      return value;
    } catch (error) {
      if (mounted.current && mine === generation.current) setSnapshot({ state: 'error', error });
      return undefined;
    } finally {
      if (mine === generation.current) busy.current = false;
    }
  }, []);

  const reset = useCallback(() => {
    generation.current += 1;
    busy.current = false;
    setSnapshot({ state: 'idle', error: undefined });
  }, []);

  return { state: snapshot.state, error: snapshot.error, run, reset };
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  centred: { textAlign: 'center' },
  fieldError: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8, marginTop: t.space.s8 },
  fieldErrorIcon: { marginTop: t.space.s2 },
  status: { gap: t.space.s4 },
  statusMessage: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  statusIcon: { marginTop: t.space.s2 },
  retry: {
    minHeight: L.frame.minimumTarget, minWidth: L.frame.minimumTarget, maxWidth: '100%', alignSelf: 'flex-start', flexDirection: 'row',
    alignItems: 'center', gap: t.space.s4, borderRadius: t.radius.small,
  },
  // A long label at an accessibility text size wraps inside its control instead of pushing past the card edge.
  retryLabel: { flexShrink: 1 },
  retryFilled: {
    justifyContent: 'center', paddingHorizontal: t.space.s16, borderRadius: t.radius.capsule, backgroundColor: t.color.surface,
    borderWidth: t.stroke.divider, borderColor: light.color.hairline,
  },
  retryFilledPressed: { backgroundColor: t.color.selection },
  pressed: { backgroundColor: t.color.selection },
  badge: {
    width: L.icon.standard + t.space.s4, height: L.icon.standard + t.space.s4, borderRadius: t.radius.capsule,
    borderWidth: t.stroke.divider, borderColor: t.color.surface, alignItems: 'center', justifyContent: 'center',
  },
  banner: {
    gap: t.space.s12, padding: L.notice.padding, borderRadius: t.radius.notice, borderCurve: 'continuous',
  },
  bannerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: L.notice.iconGap },
  bannerIcon: { marginTop: t.space.s2 },
  bannerText: { flex: 1, minWidth: 0, gap: t.space.s2 },
  bannerActions: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s8,
    paddingLeft: L.icon.notice + L.notice.iconGap,
  },
  empty: { alignItems: 'center', gap: t.space.s16, paddingVertical: t.space.s24, paddingHorizontal: t.space.s16 },
  emptyText: { alignItems: 'center', gap: t.space.s4 },
  emptyIcon: {
    width: L.frame.minimumTarget + t.space.s4, height: L.frame.minimumTarget + t.space.s4, marginBottom: t.space.s8,
    borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center', backgroundColor: light.color.surfaceSunken,
  },
  emptyAction: { alignSelf: 'center' },
  skeleton: { backgroundColor: light.color.surfaceSunken },
  skeletonLines: { gap: t.space.s8 },
  skeletonGroup: { gap: t.space.s12 },
});
