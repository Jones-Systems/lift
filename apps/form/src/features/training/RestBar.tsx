// Compact rest bar (D3 §4.4, I9). It reads the rest controller through an external store so a tick re-renders only
// this bar. The ring drains linearly on the UI thread: it is restarted from the time left on every start, resume
// or adjustment and is never stepped per second. Status text follows the real save state of the set that started
// the rest.
//
// FPL-11 polish: the four controls read as three (a −15s/+15s pair, Pause or Resume, and a quieter Skip), each press
// is one selection tick, and the end of a rest is one completion beat: the ring closes in the success colour with a
// check, gives a single spring kick and, only while the workout is on screen, one light haptic. That beat plays once
// per rest (keyed like the "Rest done" announcement), never per tick and never on a rest that ended while hidden.
// Reduce Motion keeps the colour change and the check but drops the kick.
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useTextScale } from '../../variants/a/theme';
import { Icon } from '../shared/icons';
import { fadeTiming, haptic, motionDuration, springConfig } from '../shared/motion';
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
/** Initial scale velocity of the completion kick (the `lively` spring turns it into one small overshoot). */
const COMPLETION_KICK = 3;
const workout = variantTheme?.native.workout;
const forestAction = variantTheme?.native.forestAction;

type Props = {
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
  /** Announcements and the completion haptic only while the workout is on screen. */
  presented: boolean;
  onPause(): void;
  onResume(): void;
  onAdjust(deltaSeconds: -15 | 15): void;
  onSkip(): void;
  testID?: string;
};

type ButtonId = 'sub' | 'add' | 'pause' | 'resume' | 'skip';
type Button = readonly [id: ButtonId, label: string, a11y: string, onPress: () => void];

/** The visible status line and its spoken form (no "Rest ·" lead-in) for a running or paused rest. */
function saveStatus(saveState: RestSaveState, setNumber: number | null): { text: string; spoken: string } {
  if (setNumber === null || saveState === 'none') return { text: TC.rest, spoken: '' };
  if (saveState === 'saving') return { text: TC.restSaving(setNumber), spoken: `Saving set ${setNumber}.` };
  if (saveState === 'saved') return { text: TC.restSaved(setNumber), spoken: TC.setSaved(setNumber) };
  return { text: TC.restNotConfirmed(setNumber), spoken: `Set ${setNumber} not confirmed.` };
}

export function RestBar({ store, epoch, announceKey, saveState, originSetNumber, readyLabel, compact, presented,
  onPause, onResume, onAdjust, onSkip, testID = 'a-rest' }: Props) {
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
  useEffect(() => { done.value = withTiming(finished ? 1 : 0, fadeTiming(reduceMotion, motionDuration.quick)); }, [finished, reduceMotion, done]);
  const doneStyle = useAnimatedStyle(() => ({ opacity: done.value }));
  // The completion kick: the ring keeps its size and gets one springy overshoot.
  const kick = useSharedValue(1);
  const kickStyle = useAnimatedStyle(() => ({ transform: [{ scale: kick.value }] }));

  // Announcements: once per rest, once per finish, and only while presented. The finish also carries the one
  // completion beat (kick + light haptic) under the same key, so neither can repeat for the same rest.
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
    if (!presented) return; // a rest that ended off screen stays silent and still
    haptic('light');
    AccessibilityInfo.announceForAccessibility(TC.restDone);
    if (!reduceMotion) kick.value = withSpring(1, springConfig('lively', false, COMPLETION_KICK));
  }, [status, epoch, presented, reduceMotion, kick]);

  if (!rest || !drive.current) return null;
  const seconds = Math.ceil(rest.remainingMs / 1000);
  const save = saveStatus(saveState, originSetNumber);
  const statusText = finished ? `${TC.restDone} · ${readyLabel}` : save.text;
  const groupLabel = finished
    ? `${TC.restDone}. ${readyLabel}.`
    : TC.restA11y(seconds, [rest.status === 'paused' ? TC.restPaused : '', save.spoken].filter(Boolean).join(' '));
  const onForest = !finished && !!workout;
  const ringColor = finished ? t.color.success : onForest ? t.color.action : actionText;
  const { remainingMs, totalMs } = drive.current;
  // Running: one linear drain from the time left. Paused: held where it stopped. Finished: the ring closes.
  const ring = rest.status === 'running'
    ? { progress: 0, transition: { durationMs: remainingMs, easing: 'linear' } as const, restartKey: epoch, restartFrom: Math.min(1, remainingMs / totalMs) }
    : finished
      ? { progress: 1, transition: 'spring' as const }
      : { progress: Math.min(1, remainingMs / totalMs), transition: { durationMs: 0 } as const };
  const grid = fontScale >= DOCK_TILES_MAX_FONT_SCALE;
  const adjust = (delta: -15 | 15) => () => onAdjust(delta);
  const sub: Button = ['sub', TC.restSubtract, TC.restSubtractA11y, adjust(-15)];
  const add: Button = ['add', TC.restAdd, TC.restAddA11y, adjust(STEP_SECONDS)];
  const toggle: Button = rest.status === 'paused'
    ? ['resume', TC.restResume, TC.restResumeA11y, onResume]
    : ['pause', TC.restPause, TC.restPauseA11y, onPause];
  const skip: Button = finished ? ['skip', TC.restDismiss, TC.restDismissA11y, onSkip] : ['skip', TC.restSkip, TC.restSkipA11y, onSkip];

  const button = ([id, label, a11y, onPress]: Button, style: StyleProp<ViewStyle>) => {
    const resume = id === 'resume' && !!forestAction;
    return (
      <PressFeedback key={id} kind="button" haptic="selection" testID={`${testID}-${id}`} accessibilityLabel={a11y} onPress={onPress}
        style={[s.button, grid && s.gridButton, style, resume && s.resume]}>
        <Txt role="bodyStrong" numberOfLines={1} style={[s.buttonText, resume ? s.resumeInk : undefined]}>{label}</Txt>
      </PressFeedback>
    );
  };

  let controls: ReactNode = null;
  if (!compact) {
    if (finished) {
      controls = <View style={[s.buttons, grid && s.grid]}>{button(add, null)}{button(skip, null)}</View>;
    } else if (grid) {
      // Large text: an even two-by-two grid, every control the same size.
      controls = <View style={[s.buttons, s.grid]}>{[sub, add, toggle, skip].map((b) => button(b, null))}</View>;
    } else {
      // One adjust pair, the pause toggle and a quieter Skip: three targets for the eye, four for the thumb.
      controls = (
        <View style={s.buttons}>
          <View style={s.pair} testID={`${testID}-adjust`}>
            {button(sub, s.pairStart)}
            <View style={s.pairRule} />
            {button(add, s.pairEnd)}
          </View>
          {button(toggle, null)}
          {button(skip, s.quiet)}
        </View>
      );
    }
  }

  return (
    <Entrance from="up">
      <View testID={testID} style={[s.bar, onForest && s.forest]}>
        <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.doneFill, doneStyle]} />
        <View testID={`${testID}-summary`} accessible accessibilityRole="summary" accessibilityLabel={groupLabel} style={s.head}>
          <Reanimated.View style={kickStyle}>
            <ProgressRing testID={`${testID}-ring`} size={RING_SIZE} strokeWidth={RING_STROKE} color={ringColor} trackColor={onForest ? workout?.controlBorder : t.color.line}
              {...ring}>
              {finished ? <Icon name="check" size={L.icon.inline} color={t.color.success} /> : null}
            </ProgressRing>
          </Reanimated.View>
          <Txt role="bodyStrong" style={[s.time, onForest && s.forestNumeral]} testID={`${testID}-time`}>{formatRest(rest.remainingMs)}</Txt>
          <Txt role="meta" tone="secondary" style={[s.status, onForest && s.forestSecondary]} testID={`${testID}-status`}>{statusText}</Txt>
        </View>
        {controls}
      </View>
    </Entrance>
  );
}

const s = StyleSheet.create({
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
  buttonText: { fontVariant: ['tabular-nums'] },
  gridButton: { flexBasis: '45%' },
  // The −15s/+15s pair shares one capsule split by a hairline.
  pair: {
    flex: 2, flexDirection: 'row', alignItems: 'stretch', borderRadius: t.radius.button, borderCurve: 'continuous',
    backgroundColor: t.color.selection, overflow: 'hidden',
  },
  pairStart: { borderTopRightRadius: t.radius.none, borderBottomRightRadius: t.radius.none },
  pairEnd: { borderTopLeftRadius: t.radius.none, borderBottomLeftRadius: t.radius.none },
  pairRule: { width: t.stroke.divider, marginVertical: t.space.s8, backgroundColor: t.color.line },
  quiet: { backgroundColor: t.color.transparent, borderWidth: t.stroke.control, borderColor: t.color.line },
});
