// Compact rest bar (D3 §4.4, I9). It reads the rest controller through an external store so a tick re-renders only
// this bar. The ring drains linearly on the UI thread: it is restarted from the time left on every start, resume
// or adjustment and is never stepped per second. Status text follows the real save state of the set that started
// the rest. No haptic anywhere: rest end is a passive event (D-1).
import { tokens as v3 } from '../shared/editions.tokens';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Theme } from '../../coreLab/contract';
import { useTextScale } from '../../variants/a/theme';
import { fadeTiming, motionDuration } from '../shared/motion';
import { Entrance, PressFeedback, ProgressRing } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { actionText, L, t, variantTheme } from '../shared/tokens';
import { Txt } from '../shared/ui';
import { TC } from './copy';
import type { RestStore } from './useRestTimer';
import { DOCK_TILES_MAX_FONT_SCALE, formatRest, type RestSaveState } from './workoutView';

const RING_SIZE = 36;
const RING_STROKE = 4;
const STEP_SECONDS = 15 as const;
const workout = variantTheme?.native.workout;
const forestAction = variantTheme?.native.forestAction;

type Props = {
  theme?: Theme;
  store: RestStore;
  /** +1 on every start, resume and adjustment (the ring restarts its drain on it). */
  epoch: number;
  /** +1 on every new rest; "Rest started" is announced once per value. Defaults to `epoch`. */
  announceKey?: number;
  saveState: RestSaveState;
  originSetNumber: number | null;
  /** `TC.restReady(n)` or `TC.restReadyNext(name)`. */
  readyLabel: string;
  /** Row 1 only (a value tile is being typed into). */
  compact?: boolean;
  /** Announcements only while the workout is on screen. */
  presented: boolean;
  onPause(): void;
  onResume(): void;
  onAdjust(deltaSeconds: -15 | 15): void;
  onAddThirty?(): void;
  onSkip(): void;
  testID?: string;
};

/** The visible status line and its spoken form (no "Rest ·" lead-in) for a running or paused rest. */
function saveStatus(saveState: RestSaveState, setNumber: number | null): { text: string; spoken: string } {
  if (setNumber === null || saveState === 'none') return { text: TC.rest, spoken: '' };
  if (saveState === 'saving') return { text: TC.restSaving(setNumber), spoken: `Saving set ${setNumber}.` };
  if (saveState === 'saved') return { text: TC.restSaved(setNumber), spoken: TC.setSaved(setNumber) };
  return { text: TC.restNotConfirmed(setNumber), spoken: `Set ${setNumber} not confirmed.` };
}

export function RestBar({ store, epoch, announceKey, saveState, originSetNumber, readyLabel, compact, presented,
  onPause, onResume, onAdjust, onSkip, theme, onAddThirty, testID = 'a-rest' }: Props) {
  const rest = useSyncExternalStore(store.subscribe, store.snapshot);
  const reduceMotion = useReduceMotion();
  const { fontScale } = useTextScale();
  const finished = rest?.status === 'finished';

  // Ring drive: captured when the epoch or status changes, never per tick.
  const drive = useRef<{ key: string; remainingMs: number; totalMs: number } | null>(null);
  const driveKey = `${epoch}:${rest?.status ?? 'none'}`;
  if (rest && drive.current?.key !== driveKey) {
    drive.current = { key: driveKey, remainingMs: rest.remainingMs, totalMs: Math.max(1, rest.durationSeconds * 1000) };
  }

  // Background crossfade from surface to success when the rest finishes.
  const done = useSharedValue(finished ? 1 : 0);
  useEffect(() => {
    if (!theme) done.value = withTiming(finished ? 1 : 0, fadeTiming(reduceMotion, motionDuration.quick));
  }, [finished, reduceMotion, done, theme]);
  const doneStyle = useAnimatedStyle(() => ({ opacity: done.value }));

  // Announcements: once per rest, once per finish, and only while presented.
  const startKey = announceKey ?? epoch;
  const announcedStart = useRef<number | null>(null);
  const announcedDone = useRef<number | null>(null);
  const status = rest?.status ?? null;
  const duration = rest?.durationSeconds ?? 0;
  useEffect(() => {
    if (status !== 'running' || announcedStart.current === startKey) return;
    announcedStart.current = startKey;
    if (presented) AccessibilityInfo.announceForAccessibility(TC.restStarted(duration));
  }, [status, startKey, presented, duration]);
  useEffect(() => {
    if (status !== 'finished' || announcedDone.current === epoch) return;
    announcedDone.current = epoch;
    if (presented) AccessibilityInfo.announceForAccessibility(TC.restDone);
  }, [status, epoch, presented]);

  if (!rest || !drive.current) return null;
  const seconds = Math.ceil(rest.remainingMs / 1000);
  const save = saveStatus(saveState, originSetNumber);
  const statusText = finished ? `${TC.restDone} · ${readyLabel}` : save.text;
  const groupLabel = finished
    ? `${TC.restDone}. ${readyLabel}.`
    : TC.restA11y(seconds, [rest.status === 'paused' ? TC.restPaused : '', save.spoken].filter(Boolean).join(' '));
  const onForest = !theme && !finished && !!workout;
  const ringColor = finished ? t.color.success : theme?.action ?? (onForest ? t.color.action : actionText);
  const { remainingMs, totalMs } = drive.current;
  const ring = rest.status === 'running'
    ? { progress: 0, transition: { durationMs: remainingMs, easing: 'linear' } as const, restartKey: epoch, restartFrom: Math.min(1, remainingMs / totalMs) }
    : { progress: rest.status === 'paused' ? Math.min(1, remainingMs / totalMs) : 0, transition: { durationMs: 0 } as const };
  const grid = fontScale >= DOCK_TILES_MAX_FONT_SCALE;
  const extend = [
    ['add', TC.restAdd, TC.restAddA11y, () => onAdjust(STEP_SECONDS)],
    ...(theme && onAddThirty ? [['add-30', '+30s', 'Add 30 seconds', onAddThirty]] as const : []),
  ] as const;
  const buttons = finished
    ? ([...extend, ['skip', TC.restDismiss, TC.restDismissA11y, onSkip]] as const)
    : ([
      ['sub', TC.restSubtract, TC.restSubtractA11y, () => onAdjust(-15)],
      ...extend,
      rest.status === 'paused'
        ? ['resume', TC.restResume, TC.restResumeA11y, onResume] as const
        : ['pause', TC.restPause, TC.restPauseA11y, onPause] as const,
      ['skip', TC.restSkip, TC.restSkipA11y, onSkip],
    ] as const);

  const summary = (
    <View testID={`${testID}-summary`} accessible accessibilityRole="summary" accessibilityLabel={groupLabel}
      style={theme ? [s.head, s.liveHead] : s.head}>
      <ProgressRing testID={`${testID}-ring`} size={RING_SIZE} strokeWidth={RING_STROKE} color={ringColor}
        trackColor={theme?.line ?? (onForest ? workout?.controlBorder : t.color.line)} {...ring} />
      <Txt role="bodyStrong" testID={`${testID}-time`} style={[s.time, onForest && s.forestNumeral,
        theme && { color: theme.ink, fontFamily: theme.id === 'pace' ? 'BarlowSemiCondensed700' : theme.bold, fontSize: v3.typeSize.pt23, lineHeight: v3.leading.pt28 }]}>
        {formatRest(rest.remainingMs)}
      </Txt>
      <Txt role="meta" tone="secondary" testID={`${testID}-status`} style={[s.status, onForest && s.forestSecondary,
        theme && { flexGrow: 1, flexBasis: grid ? '100%' : 0, color: theme.ink, fontFamily: theme.bold }]}>{statusText}</Txt>
    </View>
  );
  if (theme) {
    const controls = buttons.filter(([id]) => id !== 'skip');
    const radius = theme.id === 'pace' ? 10 : 24;
    return (
      <View testID={testID} style={[s.liveBar, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
        <View style={s.liveTop}>
          {summary}
          {!compact && (
            <PressFeedback testID={`${testID}-skip`} onPress={onSkip} style={s.skip}
              accessibilityLabel={finished ? TC.restDismissA11y : TC.restSkipA11y}>
              <Txt role="bodyStrong" style={{ color: theme.action, fontFamily: theme.bold }}>{finished ? TC.restDismiss : TC.restSkip}</Txt>
            </PressFeedback>
          )}
        </View>
        {!compact && (
          <View style={[s.buttons, s.liveButtons, grid && s.grid]}>
            {controls.map(([id, label, a11y, onPress]) => {
              const playback = id === 'pause' || id === 'resume';
              return (
                <PressFeedback key={id} testID={`${testID}-${id}`} accessibilityLabel={a11y} onPress={onPress}
                  style={[s.button, s.liveButton, { backgroundColor: playback ? theme.ink : theme.card, borderRadius: radius },
                    playback && !grid && s.playback, grid && s.gridButton]}>
                  <Txt role="bodyStrong" style={[s.liveText, { color: playback ? theme.card : theme.ink, fontFamily: theme.bold }]}>{label}</Txt>
                </PressFeedback>
              );
            })}
          </View>
        )}
      </View>
    );
  }

  return (
    <Entrance from="up">
      <View testID={testID} style={[s.bar, onForest && s.forest]}>
        <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.doneFill, doneStyle]} />
        {summary}
        {compact ? null : (
          <View style={[s.buttons, grid && s.grid]}>
            {buttons.map(([id, label, a11y, onPress]) => (
              <PressFeedback key={id} kind="button" testID={`${testID}-${id}`} accessibilityLabel={a11y} onPress={onPress}
                style={[s.button, grid && s.gridButton, id === 'resume' && forestAction && s.resume]}>
                <Txt role="bodyStrong" style={id === 'resume' && forestAction ? s.resumeInk : undefined}>{label}</Txt>
              </PressFeedback>
            ))}
          </View>
        )}
      </View>
    </Entrance>
  );
}

const s = StyleSheet.create({
  liveBar: { paddingHorizontal: v3.space.s6, paddingBottom: v3.space.s6, gap: v3.space.s2 },
  liveHead: { flex: 1, columnGap: v3.space.s8, rowGap: v3.space.s2 },
  liveTop: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s4 },
  skip: { minHeight: v3.size.touchMinimum, minWidth: v3.size.pt48, paddingHorizontal: v3.space.s6, alignItems: 'center', justifyContent: 'center' },
  liveButtons: { gap: v3.space.s4 },
  liveButton: { paddingHorizontal: v3.space.s2 },
  liveText: { textAlign: 'center' },
  playback: { flex: 1.55 },
  bar: { gap: t.space.s8, backgroundColor: t.color.surface, borderRadius: t.radius.field, borderCurve: 'continuous', overflow: 'hidden' },
  forest: { backgroundColor: workout?.fill, padding: t.space.s8 },
  forestNumeral: { color: workout?.numeral },
  forestSecondary: { color: workout?.secondary },
  resume: { backgroundColor: forestAction?.fill, borderWidth: t.stroke.control, borderColor: workout?.controlBorder },
  resumeInk: { color: forestAction?.ink },
  doneFill: { backgroundColor: t.color.successSurface },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s12, minHeight: L.frame.minimumTarget },
  time: { fontVariant: ['tabular-nums'] },
  status: { flexShrink: 1 },
  buttons: { flexDirection: 'row', gap: t.space.s8 },
  grid: { flexWrap: 'wrap' },
  button: {
    flex: 1, minHeight: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center',
    borderRadius: t.radius.button, borderCurve: 'continuous', backgroundColor: t.color.selection, paddingHorizontal: t.space.s8,
  },
  gridButton: { flexBasis: '45%' },
});
