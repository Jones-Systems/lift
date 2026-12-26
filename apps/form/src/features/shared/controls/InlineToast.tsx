// In-flow feedback that never covers what the person needs next.
// InlineToast is a toast that lives in the layout (above the action it reports on, or docked over the home
// indicator with the safe-area inset added) instead of floating over content. ActionWithRetry keeps the primary
// action and its Retry side by side on one row, with the failure and the kept value stated directly above them:
// the saved value is never cleared or replaced by an error.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arrive } from '../arrive';
import { Icon, type IconName } from '../icons';
import { motionDistance, motionEasing } from '../motion';
import { useShake } from '../motionFeedback';
import { ControlButton, CText, IconButton, useControls, type Tone } from './skin';
import { controlLayout as L, controlMotion, hairline, space } from './tokens';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

const TONE_ICON: Record<ToastTone, IconName> = { info: 'info', success: 'circle-check', warning: 'triangle-alert', error: 'octagon-alert' };

export type InlineToastProps = {
  tone: ToastTone;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void; icon?: IconName; testID?: string };
  onDismiss?: () => void;
  /** Adds the bottom safe-area inset so a docked toast clears the home indicator. */
  dock?: 'bottom';
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

export function InlineToast({ tone, title, body, action, onDismiss, dock, testID = 'inline-toast', style }: InlineToastProps) {
  const { skin, reduceMotion, large } = useControls();
  const insets = useSafeAreaInsets();
  const enter = useSharedValue(0);
  const { style: shaken, shake } = useShake();
  const told = useRef<string | null>(null);
  useEffect(() => {
    // One shake per failure, after the words are readable; a success or a note never shakes.
    if (tone === 'error' && told.current !== title) shake();
    told.current = title;
  }, [tone, title, shake]);
  useEffect(() => {
    enter.value = 0;
    enter.value = withTiming(1, { duration: reduceMotion ? controlMotion.reduced : controlMotion.confirm, easing: motionEasing.out });
  }, [enter, reduceMotion, title]);
  const motion = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: reduceMotion ? 0 : (1 - enter.value) * motionDistance.entrance }],
  }));
  const palette = {
    info: { bg: skin.color.sunken, fg: 'ink' as Tone, icon: skin.color.ink, border: skin.color.line },
    success: { bg: skin.color.successSurface, fg: 'success' as Tone, icon: skin.color.success, border: skin.color.success },
    warning: { bg: skin.color.warningSurface, fg: 'warning' as Tone, icon: skin.color.warning, border: skin.color.warning },
    error: { bg: skin.color.errorSurface, fg: 'error' as Tone, icon: skin.color.error, border: skin.color.error },
  }[tone];
  return (
    <Reanimated.View
      testID={testID}
      accessibilityRole={tone === 'error' ? 'alert' : 'summary'}
      accessibilityLiveRegion={tone === 'error' || tone === 'warning' ? 'assertive' : 'polite'}
      style={[s.toast, {
        backgroundColor: palette.bg,
        borderColor: palette.border,
        borderRadius: skin.radius.small,
        marginBottom: dock === 'bottom' ? insets.bottom : undefined,
      }, motion, style]}
    >
      <Reanimated.View style={[s.icon, shaken]}><Arrive key={`${tone}:${title}`} from={tone === 'success' ? 'stamp' : 'pop'}><Icon name={TONE_ICON[tone]} size="notice" color={palette.icon} /></Arrive></Reanimated.View>
      <View style={[s.main, large && s.mainLarge]}>
        <View style={large ? s.copyLarge : s.copy}>
          <CText role="bodyStrong" tone={palette.fg}>{title}</CText>
          {body ? <CText role="meta" tone="ink">{body}</CText> : null}
        </View>
        {action ? (
          <ControlButton compact kind="secondary" label={action.label} icon={action.icon} onPress={action.onPress} testID={action.testID} />
        ) : null}
      </View>
      {onDismiss ? (
        <IconButton icon="x" label={`Dismiss: ${title}`} onPress={onDismiss} testID={`${testID}-dismiss`} />
      ) : null}
    </Reanimated.View>
  );
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export type ActionWithRetryProps = {
  label: string;
  status: SaveStatus;
  onPress: () => void;
  onRetry: () => void;
  /** What failed, in words ("Couldn’t save set 2"). */
  errorTitle?: string;
  /** The value that stays on screen ("Kept: 10 reps × 45 lb"). */
  keptValue?: string;
  savedTitle?: string;
  onUndo?: () => void;
  /** Shown after Undo so the person knows it happened. */
  undoneTitle?: string;
  testID?: string;
  children?: ReactNode;
};

/**
 * Primary action with Retry beside it. The status message sits above the row in the layout, so the row's
 * buttons are never covered, and the action keeps its position whether the save succeeded, failed or is busy.
 */
export function ActionWithRetry({
  label, status, onPress, onRetry, errorTitle = 'Couldn’t save', keptValue, savedTitle = 'Saved', onUndo, undoneTitle, testID = 'action-retry', children,
}: ActionWithRetryProps) {
  const { large } = useControls();
  const failed = status === 'error';
  return (
    <View testID={testID} style={s.block}>
      {children}
      {failed ? (
        <InlineToast tone="error" title={errorTitle} body={keptValue ? `Your entry is kept: ${keptValue}. Nothing was lost.` : 'Your entry is kept.'}
          testID={`${testID}-error`} />
      ) : null}
      {status === 'saved' ? (
        <InlineToast tone="success" title={undoneTitle ?? savedTitle} body={undoneTitle ? undefined : keptValue}
          action={onUndo && !undoneTitle ? { label: 'Undo', icon: 'undo-2', onPress: onUndo, testID: `${testID}-undo` } : undefined}
          testID={`${testID}-saved`} />
      ) : null}
      <View style={[s.actions, large && s.actionsLarge]}>
        <ControlButton label={label} busy={status === 'saving'} onPress={onPress} fill={!large} testID={`${testID}-primary`} />
        {failed ? (
          <ControlButton kind="danger" label="Retry" icon="rotate-cw" onPress={onRetry} testID={`${testID}-retry`}
            accessibilityHint="Tries the save again with the same entry" style={large ? undefined : s.retry} />
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  toast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: L.toast.gap,
    minHeight: L.toast.minHeight,
    paddingHorizontal: L.toast.paddingX,
    paddingVertical: L.toast.paddingY,
    borderWidth: hairline,
  },
  icon: { paddingTop: space.s2 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.s8 },
  mainLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  copy: { flexGrow: 1, flexShrink: 1, flexBasis: L.field.valueMinWidth * 1.5, gap: space.s2 },
  // In the stacked (column) layout a flex basis would become a fixed height and let long copy spill under the actions.
  copyLarge: { alignSelf: 'stretch', gap: space.s2 },
  block: { gap: space.s12 },
  actions: { flexDirection: 'row', gap: L.paired.gap, alignItems: 'stretch' },
  actionsLarge: { flexDirection: 'column' },
  retry: { flexShrink: 0 },
});
