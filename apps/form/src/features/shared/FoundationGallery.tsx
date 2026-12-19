// Gallery page for the shared foundation (web: ?gallery=1&foundation=1). Exercises the spring presets, toasts
// (including the keyboard-safe bottom stack), inline loading/empty/warning/error states, motion primitives,
// icons, light layers and a still paper figure with synthetic copy only.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlainAction, PrimaryAction, Txt } from '../../variants/a/primitives';
import { FoundationProvider } from './foundation';
import { Icon, semanticIcon } from './icons';
import { PaperFigure } from './illustration';
import { BusyIndicator, InlineBanner, InlineEmpty, InlineStatus, Skeleton, SkeletonGroup, SkeletonText, StatusBadge } from './inline';
import { LightBackdrop, LightSurface } from './light';
import { springConfig, springDampingRatio, springOvershoot, type SpringPreset } from './motion';
import { Highlight, Shake } from './motionFeedback';
import { AnimatedNumber, CompletionMoment, Entrance, PressFeedback, ProgressBar, ProgressRing } from './motionPrimitives';
import { useReduceMotion, useReduceMotionSettle } from './motionProvider';
import { useToast } from './toast';
import { actionText, L, t } from './tokens';
import { TextAnswer } from './ui';

type MotionChoice = 'system' | 'reduced' | 'full';
type Placement = 'top' | 'bottom';
const MOTION_CHOICES: readonly MotionChoice[] = ['system', 'reduced', 'full'];
const PLACEMENTS: readonly Placement[] = ['bottom', 'top'];
const settle = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function FoundationGallery() {
  const [motion, setMotion] = useState<MotionChoice>('system');
  const [placement, setPlacement] = useState<Placement>('bottom');
  return (
    <FoundationProvider reduceMotion={motion === 'system' ? undefined : motion === 'reduced'} toastPlacement={placement}>
      <Page motion={motion} onMotion={setMotion} placement={placement} onPlacement={setPlacement} />
    </FoundationProvider>
  );
}

function Page({ motion, onMotion, placement, onPlacement }: {
  motion: MotionChoice; onMotion: (next: MotionChoice) => void; placement: Placement; onPlacement: (next: Placement) => void;
}) {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  return (
    <View style={s.fill}>
      <LightBackdrop />
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.content, { paddingTop: insets.top + t.space.s24, paddingBottom: insets.bottom + t.space.s48 }]}>
        <Entrance index={0}><Txt role="pageTitle" accessibilityRole="header">Foundation</Txt></Entrance>
        <Entrance index={1}>
          <Txt tone="secondary">Shared motion, feedback, light and icons. Reduce Motion is {reduce ? 'on' : 'off'}.</Txt>
          <View style={s.row}>
            {MOTION_CHOICES.map((choice) => (
              <PlainAction key={choice} label={choice === 'system' ? 'System motion' : choice === 'reduced' ? 'Reduced' : 'Full'}
                captureId={`demo-motion-${choice}`} chevron={null} tone={motion === choice ? 'ink' : 'action'} onPress={() => onMotion(choice)} />
            ))}
          </View>
          <View style={s.row}>
            {PLACEMENTS.map((choice) => (
              <PlainAction key={choice} label={choice === 'bottom' ? 'Toasts at bottom' : 'Toasts at top'}
                captureId={`demo-placement-${choice}`} chevron={null} tone={placement === choice ? 'ink' : 'action'} onPress={() => onPlacement(choice)} />
            ))}
          </View>
        </Entrance>
        <Entrance index={2}><SpringDemo /></Entrance>
        <Entrance index={3}><ToastDemo /></Entrance>
        <Entrance index={4}><InlineDemo /></Entrance>
        <Entrance index={5}><LoadingDemo /></Entrance>
        <Entrance index={6}><MotionDemo /></Entrance>
        <Entrance index={7}><IconDemo /></Entrance>
      </ScrollView>
    </View>
  );
}

function Card({ title, children, testID }: { title: string; children: ReactNode; testID?: string }) {
  return (
    <LightSurface testID={testID} style={s.card}>
      <Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>
      {children}
    </LightSurface>
  );
}

/* ---------------- spring presets ---------------- */

const ROLES: readonly { preset: SpringPreset; use: string }[] = [
  { preset: 'press', use: 'Press release' },
  { preset: 'reveal', use: 'Toasts, banners, chips' },
  { preset: 'settle', use: 'Position after a gesture' },
  { preset: 'sheet', use: 'Sheet rise' },
  { preset: 'gentle', use: 'Progress, number roll' },
  { preset: 'celebrate', use: 'Milestones only' },
];

const DOT = t.space.s16;

function SpringTrack({ preset, on }: { preset: SpringPreset; on: boolean }) {
  const [span, setSpan] = useState(0);
  const travel = useSharedValue(0);
  const target = on ? 1 : 0;
  const reduce = useReduceMotionSettle(() => {
    cancelAnimation(travel);
    travel.value = target;
  });
  useEffect(() => {
    travel.value = withSpring(target, springConfig(preset, reduce));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  const reach = Math.max(0, span - DOT);
  const dot = useAnimatedStyle(() => ({ transform: [{ translateX: reach * travel.value }] }));
  const onLayout = (event: LayoutChangeEvent) => setSpan(event.nativeEvent.layout.width);
  return (
    <View style={s.track} onLayout={onLayout} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Reanimated.View style={[s.dot, dot]} />
    </View>
  );
}

function SpringDemo() {
  const [on, setOn] = useState(false);
  return (
    <Card title="Spring presets" testID="demo-springs">
      <Txt tone="secondary">Utilitarian roles never overshoot; only milestones carry a little bounce. Reduce Motion lands each at once.</Txt>
      {ROLES.map(({ preset, use }) => {
        const overshoot = Math.round(springOvershoot(preset) * 100);
        return (
          <View key={preset} style={s.spring} accessible accessibilityRole="text"
            accessibilityLabel={`${preset}: ${use}. ${overshoot === 0 ? 'No overshoot' : `${overshoot} percent overshoot`}`}>
            <View style={s.springLabel}>
              <Txt role="bodyStrong">{preset}</Txt>
              <Txt role="meta" tone="secondary">{`${use} · ζ ${springDampingRatio(preset).toFixed(2)} · ${overshoot}% over`}</Txt>
            </View>
            <SpringTrack preset={preset} on={on} />
          </View>
        );
      })}
      <PlainAction label={on ? 'Return' : 'Play presets'} captureId="demo-springs-play" chevron={null} onPress={() => setOn((value) => !value)} />
    </Card>
  );
}

/* ---------------- toasts ---------------- */

function ToastDemo() {
  const toast = useToast();
  const [note, setNote] = useState('');
  return (
    <Card title="Toasts" testID="demo-toasts">
      <Txt tone="secondary">Quick confirmations and recoverable failures. Up to three stack; swipe, flick or close to dismiss.</Txt>
      <View style={s.stack}>
        <PlainAction label="Saved" captureId="demo-toast-success" onPress={() =>
          toast.show({ tone: 'success', title: 'Workout saved', body: '3 movements · 24 minutes', key: 'saved', testID: 'toast-saved' })} />
        <PlainAction label="Offline" captureId="demo-toast-offline" onPress={() =>
          toast.show({ tone: 'warning', title: 'You’re offline', body: 'Changes stay on this phone and sync when you reconnect.',
            icon: semanticIcon.offline, key: 'offline', testID: 'toast-offline' })} />
        <PlainAction label="Failed save with Retry" captureId="demo-toast-error" onPress={() =>
          toast.show({ tone: 'error', title: 'Couldn’t save the set', body: 'Your entry is kept. Try again when you’re ready.', key: 'set',
            testID: 'toast-error', action: { label: 'Retry', icon: semanticIcon.retry,
              onPress: () => toast.show({ tone: 'success', title: 'Set saved', key: 'set', testID: 'toast-retried' }) } })} />
        <PlainAction label="Removed with Undo" captureId="demo-toast-undo" onPress={() =>
          toast.show({ tone: 'info', title: 'Set removed', key: 'removed', testID: 'toast-undo',
            action: { label: 'Undo', icon: semanticIcon.undo, accessibilityHint: 'Puts the set back',
              onPress: () => toast.show({ tone: 'success', title: 'Set restored', key: 'removed' }) } })} />
      </View>
      <View style={s.stack}>
        <Txt role="bodyStrong">Keyboard-safe</Txt>
        <Txt role="meta" tone="secondary">Focus the field, then show a toast: a bottom stack rides above the keyboard on the keyboard’s own curve.</Txt>
        <TextAnswer label="Session note" value={note} onChangeText={setNote} placeholder="Felt strong on the last set" testID="demo-keyboard-note" />
        <PlainAction label="Show toast over the keyboard" captureId="demo-toast-keyboard" onPress={() =>
          toast.show({ tone: 'info', title: 'Draft kept', body: 'Your note stays while you type.', key: 'keyboard', testID: 'toast-keyboard' })} />
      </View>
    </Card>
  );
}

/* ---------------- inline ---------------- */

function InlineDemo() {
  const [name, setName] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [nameError, setNameError] = useState<string | null>(null);
  const [failed, setFailed] = useState(true);
  const [bannerTries, setBannerTries] = useState(0);
  const [bannerFixed, setBannerFixed] = useState(false);
  const save = () => {
    setAttempts((count) => count + 1);
    setNameError(name.trim() ? null : 'Add a name so you can find this plan later.');
  };
  return (
    <Card title="Inline errors and status" testID="demo-inline">
      <Shake trigger={nameError ? attempts : null}>
        <TextAnswer label="Plan name" value={name} onChangeText={(next) => { setName(next); if (nameError && next.trim()) setNameError(null); }}
          placeholder="Morning strength" errorMessage={nameError} testID="demo-plan-name" />
      </Shake>
      <PrimaryAction label="Save name" captureId="demo-inline-save" onPress={save} />
      {failed ? (
        <InlineStatus tone="error" message="Couldn’t load recent sessions." testID="demo-inline-status"
          onRetry={async () => { await settle(900); setFailed(false); }} />
      ) : (
        <InlineStatus tone="success" message="Recent sessions loaded." testID="demo-inline-status" />
      )}
      <InlineStatus tone="busy" message="Saving your changes…" />
      <InlineStatus tone="warning" message="Offline. Changes will sync later." />
      {bannerFixed ? (
        <InlineBanner tone="success" title="History synced" message="All 12 sessions are up to date." testID="demo-banner" />
      ) : (
        <InlineBanner tone="error" title="Couldn’t sync history" message="Your sessions are safe on this phone." testID="demo-banner"
          onRetry={async () => {
            await settle(700);
            setBannerTries((count) => count + 1);
            // The first retry fails so the shake can be seen; the second succeeds.
            if (bannerTries === 0) throw new Error('still offline');
            setBannerFixed(true);
          }} />
      )}
      <InlineBanner tone="warning" title="Apple Health is paused" message="Workouts won’t appear there until you allow access."
        action={{ label: 'Review access', icon: semanticIcon.settings, onPress: () => undefined }} testID="demo-banner-warning" />
      <InlineBanner tone="info" title="Plans adapt each week" message="Missed sessions move, they don’t stack up." />
      <View style={s.row}>
        <BusyIndicator label="Loading plan" />
        <StatusBadge tone="success" accessibilityLabel="Saved" />
        <StatusBadge tone="warning" accessibilityLabel="Pending sync" />
        <StatusBadge tone="error" accessibilityLabel="Not saved" />
      </View>
    </Card>
  );
}

function LoadingDemo() {
  const [loaded, setLoaded] = useState(false);
  return (
    <Card title="Loading and empty" testID="demo-loading">
      {loaded ? (
        <InlineEmpty title="No sessions yet" message="Your first logged workout will show up here." icon="clipboard-list"
          action={{ label: 'Show loading again', icon: semanticIcon.refresh, onPress: () => setLoaded(false) }} testID="demo-empty" />
      ) : (
        <SkeletonGroup label="Loading recent sessions" testID="demo-skeleton">
          <View style={s.skeletonRow}>
            <Skeleton width={L.frame.minimumTarget} height={L.frame.minimumTarget} radius={t.radius.capsule} />
            <SkeletonText lines={2} style={s.flexOnly} />
          </View>
          <SkeletonText lines={3} />
        </SkeletonGroup>
      )}
      {loaded ? null : <PlainAction label="Finish loading" captureId="demo-loading-done" chevron={null} onPress={() => setLoaded(true)} />}
    </Card>
  );
}

/* ---------------- motion ---------------- */

const withThousands = (n: number) => Math.round(n).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const CHOICES = ['Sets', 'Reps', 'Load'] as const;

function MotionDemo() {
  const [sets, setSets] = useState(2);
  const [volume, setVolume] = useState(1240);
  const [done, setDone] = useState(false);
  const [metric, setMetric] = useState<(typeof CHOICES)[number]>('Sets');
  const total = 5;
  return (
    <Card title="Motion" testID="demo-motion">
      <View style={s.row}>
        <ProgressRing progress={sets / total} accessibilityLabel={`${sets} of ${total} sets`}>
          <AnimatedNumber value={sets} role="sectionTitle" />
        </ProgressRing>
        <View style={s.flex}>
          <Highlight trigger={sets} tone="success" style={s.highlight}>
            <Txt role="bodyStrong">{sets} of {total} sets</Txt>
          </Highlight>
          <ProgressBar progress={sets / total} accessibilityLabel="Workout progress" />
        </View>
      </View>
      <View style={s.volume}>
        <Txt role="meta" tone="secondary">Total volume</Txt>
        <AnimatedNumber value={volume} format={(n) => `${withThousands(n)} kg`} testID="demo-volume" />
      </View>
      <View style={s.row}>
        <PressFeedback kind="button" haptic="light" accessibilityLabel="Log a set" testID="demo-log-set" style={s.press}
          onPress={() => { setSets((count) => Math.min(total, count + 1)); setVolume((kg) => kg + 485); }}>
          <Icon name="plus" size="inline" color={actionText} />
          <Txt role="bodyStrong" tone="action">Log a set</Txt>
        </PressFeedback>
        <PlainAction label="Reset" captureId="demo-reset" chevron={null} onPress={() => { setSets(0); setVolume(0); setDone(false); }} />
      </View>
      <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel="Chart metric">
        {CHOICES.map((choice) => (
          <PressFeedback key={choice} kind="row" haptic="selection" testID={`demo-metric-${choice}`} accessibilityRole="radio"
            accessibilityLabel={choice} accessibilityState={{ selected: metric === choice }} onPress={() => setMetric(choice)}
            style={[s.chip, metric === choice && s.chipOn]}>
            <Txt role="meta" tone={metric === choice ? 'action' : 'ink'}>{choice}</Txt>
          </PressFeedback>
        ))}
      </View>
      <PlainAction label={done ? 'Hide completion' : 'Show completion'} captureId="demo-complete" onPress={() => setDone((value) => !value)} />
      <CompletionMoment visible={done} title="Workout complete" detail="Nice, steady work today." testID="demo-completion" />
      <PaperFigure movement="squat" size={120} testID="demo-figure" />
    </Card>
  );
}

const ICON_SAMPLES = ['retry', 'undo', 'offline', 'syncFailed', 'success', 'warning', 'error', 'timer', 'edit', 'remove', 'history', 'feedback'] as const;

function IconDemo() {
  return (
    <Card title="Icons" testID="demo-icons">
      <View style={s.grid}>
        {ICON_SAMPLES.map((key) => (
          <View key={key} style={s.icon}>
            <Icon name={semanticIcon[key]} size="nav" />
            <Txt role="meta" tone="secondary">{key}</Txt>
          </View>
        ))}
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1, gap: t.space.s8 },
  flexOnly: { flex: 1 },
  content: { paddingHorizontal: t.space.s20, gap: t.space.s20 },
  card: { gap: t.space.s16 },
  stack: { gap: t.space.s4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s12 },
  icon: { width: L.segmented.segmentMinWidth, alignItems: 'center', gap: t.space.s4 },
  highlight: { borderRadius: t.radius.small, paddingHorizontal: t.space.s8, paddingVertical: t.space.s4 },
  press: {
    minHeight: L.frame.minimumTarget, flexDirection: 'row', alignItems: 'center', gap: t.space.s8, paddingHorizontal: t.space.s16,
    borderRadius: t.radius.small, backgroundColor: t.color.selection,
  },
  spring: { gap: t.space.s8 },
  springLabel: { gap: t.space.s2 },
  track: { height: DOT, borderRadius: t.radius.capsule, backgroundColor: t.color.selection, justifyContent: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: t.radius.capsule, backgroundColor: actionText },
  volume: { gap: t.space.s2 },
  chip: {
    minHeight: L.frame.minimumTarget, paddingHorizontal: t.space.s16, borderRadius: t.radius.capsule, justifyContent: 'center',
    borderWidth: t.stroke.divider, borderColor: t.color.line,
  },
  chipOn: { backgroundColor: t.color.selection, borderColor: actionText },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
});
