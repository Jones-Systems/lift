// The camera page. The person starts it here, walks away, and follows spoken and very large written steps.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../features/shared/icons';
import { ScreenTitleFocus } from '../features/shared/screenFocus';
import { L, t } from '../features/shared/tokens';
import { Gutter, Nav, Row, Section, StepFooter, Subtitle, Title, ToggleRow, Txt, selectionHaptic } from '../features/shared/ui';
import { useTypeStyle, useTextScale } from '../variants/a/theme';
import type { CaptureView, PhotoCaptureLifecycle, PhotoCaptureLiveRenderer } from './capture';
import { phoneLevel, type PhoneLevel } from './capture/framing';
import { createScanGuide, type GuideEffect, type GuideEvent, type GuideView, type Shot } from './capture/guide';
import { LEVEL } from './capture/prompts';
import { ScanOutline } from './capture/ScanOutline';
import { scan } from './capture/tokens';
import { useAttached } from './capture/useAttached';
import type { PhotoBinding } from './qualifiedCapture';

type Props = {
  lifecycle: PhotoCaptureLifecycle;
  Live: PhotoBinding['Live'];
  /** The views to take now: all of them, or the one being taken again. */
  views: readonly CaptureView[];
  heightCm: number | null;
  /** Taking one view again starts at once, because that tap was already the start. */
  again: boolean;
  /** VoiceOver is on. It speaks the steps itself, so two voices never talk at once. */
  reader: boolean;
  voice: boolean;
  onVoice(on: boolean): void;
  current(): boolean;
  /** Runs just before every photo: any earlier decision ends and the photo time limit starts. */
  beforePhoto(): void;
  onDone(): void;
  /** Goes back to the photos already taken. */
  onKeep(): void;
  onCancel(): void;
  backToToday?: boolean;
  fail(): void;
};

const TICK_MS = 100;
/** VoiceOver hears a new level message only once the phone has been still this long. */
const LEVEL_SETTLE_MS = 1200;
const VIEW_NAME: Readonly<Record<CaptureView, string>> = { front: 'Front', side: 'Side' };
const now = () => performance.now();
const same = (a: GuideView, b: GuideView) =>
  (Object.keys(a) as (keyof GuideView)[]).every(key => a[key] === b[key]);

/** The largest size at which the words wrap, unbroken, into the space. */
export function promptSize(text: string, width: number, height: number): number {
  const { sizes, charShare, lineShare, maxLines } = scan.prompt;
  const fits = (size: number) => {
    const room = Math.floor(width / (size * charShare));
    let lines = 1, used = 0;
    for (const word of text.split(' ')) {
      if (word.length > room) return false;
      const next = used === 0 ? word.length : used + 1 + word.length;
      if (next <= room) used = next; else { lines += 1; used = word.length; }
    }
    return lines <= maxLines && lines * size * lineShare <= height;
  };
  return sizes.find(fits) ?? sizes.at(-1)!;
}

export function GuidedPhotoLive(props: Props) {
  const { lifecycle, Live, views, heightCm, again, reader, voice, onVoice, current, fail } = props;
  const latest = useRef(props);
  latest.current = props;
  const guide = useRef(createScanGuide({ views, heightCm }));
  const [view, setView] = useState(() => guide.current.view());
  const [level, setLevel] = useState<PhoneLevel>('unknown');
  // False once live position checks have failed. The timer and the shutter still work without them.
  const [checked, setChecked] = useState(true);
  const [taken, setTaken] = useState(false);
  const stands = useRef<Record<CaptureView, number>>({ front: 0, side: 0 });
  const mounted = useRef(true);
  const display = useRef<PhotoCaptureLiveRenderer | null>(null);
  const [lease] = useState(() => lifecycle.getState().lease);
  const attached = useAttached({ display, idKey: 'leaseId', id: lease?.leaseId ?? null, current, fail,
    show: async on => {
      const scope = lifecycle.getScope();
      if (!lease || !scope) throw new Error();
      return on.show(lease, scope);
    } });

  const take = useCallback(async (shot: Shot) => {
    try {
      latest.current.beforePhoto();
      setTaken(true);
      const held = lifecycle.getState().frames.some(frame => frame.view === shot.view);
      let ok = true;
      if (!held) await lifecycle.capture(shot.view);
      else if (shot.stand === 1) {
        ok = (await lifecycle.retake(shot.view)).status === 'captured';
        if (lifecycle.getState().previewInvalidation !== 'invalidated') throw new Error();
      } else ok = (await lifecycle.extend(shot.view, stands.current[shot.view] >= shot.stand)).status === 'captured';
      if (ok) stands.current[shot.view] = held ? shot.stand : 1;
      if (mounted.current) send.current({ type: 'captured', ok, at: now() });
    } catch { if (mounted.current) latest.current.fail(); }
  }, [lifecycle]);

  const perform = (effect: GuideEffect) => {
    const spoken = latest.current;
    if (effect.type === 'say') {
      if (spoken.reader) AccessibilityInfo.announceForAccessibility(effect.text);
      else if (spoken.voice) lifecycle.say(effect.text);
    } else if (effect.type === 'signal') {
      // Without a voice the light marks each step. The last signal always goes out, because it also ends the audio.
      if (effect.kind === 'done' || (!spoken.voice && !spoken.reader)) lifecycle.signal(effect.kind);
    } else if (effect.type === 'capture') void take(effect.shot);
    else latest.current.onDone();
  };
  const dispatch = (event: GuideEvent) => {
    const effects = guide.current.handle(event);
    const next = guide.current.view();
    setView(shown => same(shown, next) ? shown : next);
    effects.forEach(perform);
  };
  const send = useRef(dispatch);
  send.current = dispatch;

  const startTimer = () => send.current({ type: 'start', mode: 'timer', at: now() });
  const lost = useRef(() => {});
  lost.current = () => {
    if (!checked) return;
    setChecked(false);
    const { phase } = guide.current.view();
    // Nobody may be near the phone, so the timer finishes the scan instead of waiting for checks that will not come.
    if (phase !== 'ready' && phase !== 'done') startTimer();
  };

  useEffect(() => {
    mounted.current = true;
    if (latest.current.again) send.current({ type: 'start', mode: 'auto', at: now() });
    return () => { mounted.current = false; };
  }, []);

  const { shot, phase } = view;
  useEffect(() => {
    if (!checked) return undefined;
    try {
      return lifecycle.watch(shot.view, reading => {
        setLevel(phoneLevel(reading.observation.capture));
        send.current({ type: 'reading', reading, at: now() });
      }, () => lost.current());
    } catch { lost.current(); return undefined; }
  }, [lifecycle, shot, checked]);

  const running = phase !== 'ready';
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => send.current({ type: 'tick', at: now() }), TICK_MS);
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => {
    if (running || !reader || !checked) return;
    const timer = setTimeout(() => AccessibilityInfo.announceForAccessibility(LEVEL[level]), LEVEL_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [running, reader, checked, level]);

  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const { large } = useTextScale();
  const room = window.height - insets.top - insets.bottom - L.frame.navGap - L.frame.navHeight;
  const share = running ? scan.camera.running : large ? scan.camera.readyLarge
    : room < scan.camera.shortRoom ? scan.camera.readyShort : scan.camera.ready;
  const cameraHeight = Math.min(room * share, (window.width - 2 * L.frame.gutter) / scan.camera.aspectRatio);
  const actions = [
    view.canFinish && phase !== 'capturing' && { label: 'Finish now', testID: 'photo-finish', onPress: () => dispatch({ type: 'finish', at: now() }) },
    view.trouble && { label: 'Use a timer instead', testID: 'photo-timer', onPress: startTimer },
    phase !== 'capturing' && phase !== 'done' && { label: 'Take photo now', testID: 'photo-shutter', onPress: () => dispatch({ type: 'shutter', at: now() }) },
    again && !taken && { label: 'Keep what I have', testID: 'photo-keep', onPress: props.onKeep },
  ].filter(action => action !== false);
  // Only until the real space is known, one layout later. Buttons grow with the text size, so it can be less.
  const promptHeight = room - cameraHeight - actions.length * (scan.action.minHeight + t.space.s12) - t.space.s12;
  const start = () => { selectionHaptic(); if (checked) dispatch({ type: 'start', mode: 'auto', at: now() }); else startTimer(); };

  // Very large buttons would leave no room between them and the camera, so there they follow the instructions instead.
  const footer = (
    <View style={[s.footer, { paddingBottom: insets.bottom + L.footer.paddingBottom }]}>
      <StepFooter testID="photo-next" label={checked ? 'Start' : 'Start the timer'} onPress={start} disabled={!attached}
        secondary={checked ? 'Use a timer instead' : undefined} onSecondary={() => { selectionHaptic(); if (attached) startTimer(); }} />
    </View>
  );

  return (
    <ScreenTitleFocus page="photo-live">
      <View testID={running ? 'photo-running' : 'photo-live'} style={[s.fill, running && s.dark, { paddingTop: insets.top + L.frame.navGap }]}>
        <StatusBar barStyle={running ? 'light-content' : 'dark-content'} />
        {running ? (
          <View style={s.bar}>
            <Pressable testID="a-back" accessibilityRole="button" accessibilityLabel="Stop the scan" onPress={props.onCancel} style={s.stop}>
              <Icon name="x" size={L.icon.standard} color={t.color.onAction} />
              <Txt role="bodyStrong" tone="onAction" maxFontSizeMultiplier={scan.action.maxTextScale}>Stop</Txt>
            </Pressable>
            <Txt role="bodyStrong" tone="onAction" captureId="photo-step" maxFontSizeMultiplier={scan.action.maxTextScale}>
              {views.length > 1 || view.steps > 1 ? `${VIEW_NAME[shot.view]} · ${view.step} of ${view.steps}` : VIEW_NAME[shot.view]}
            </Txt>
          </View>
        ) : <Nav back={props.backToToday ? 'Today' : 'Body'} onBack={props.onCancel} />}
        <View style={running ? s.fill : null}>
          <View style={[s.camera, { height: cameraHeight }]}>
            <Live ref={display} style={StyleSheet.absoluteFill} accessible accessibilityLabel="What the camera sees" />
            {attached ? <ScanOutline view={shot.view} posed={view.posed} /> : null}
          </View>
          {running ? <Prompt text={view.prompt.show} width={window.width} height={promptHeight} /> : null}
          {view.count !== null ? <Count value={view.count} width={window.width} height={room} /> : null}
        </View>
        {running ? (
          <ScrollView style={s.actions} contentContainerStyle={s.actionsContent}>
            {actions.map(action => <Action key={action.testID} {...action} />)}
          </ScrollView>
        ) : (
          <>
            <ScrollView style={s.fill} contentContainerStyle={s.setup}>
              <Gutter>
                <Title text="Set up your phone" />
                <Subtitle text="Stand it upright at hip height, with the back camera facing where you’ll stand, at least 10 feet (3 m) away. The outline’s feet should meet the floor there." />
              </Gutter>
              <Section tight>
                <Row style={s.level}>
                  <Icon name={checked && level === 'level' ? 'circle-check' : 'info'} size={L.icon.standard} color={t.color.ink} />
                  <Txt role="bodyStrong" captureId="photo-level" style={s.grow}>
                    {checked ? LEVEL[level] : 'Live checks aren’t working, so Form will use a timer.'}
                  </Txt>
                </Row>
              </Section>
              {reader ? null : (
                <Section tight>
                  <ToggleRow testID="photo-voice" label="Speak each step" value={voice} onValueChange={onVoice}
                    detail={voice ? 'Plays even if your phone is on silent, because you won’t see the screen from there.'
                      : 'The phone’s light blinks at each step instead, because you won’t see the screen from there.'} />
                </Section>
              )}
              {large ? footer : null}
            </ScrollView>
            {large ? null : footer}
          </>
        )}
        {running ? <View style={{ height: insets.bottom }} /> : null}
      </View>
    </ScreenTitleFocus>
  );
}

function Prompt({ text, width, height }: { text: string; width: number; height: number }) {
  const [space, setSpace] = useState<number | null>(null);
  const display = useTypeStyle('display');
  const size = promptSize(text, width - 2 * L.frame.gutter, space ?? height);
  return (
    <View style={s.prompt} onLayout={e => setSpace(e.nativeEvent.layout.height)}>
      <Text testID="photo-prompt" maxFontSizeMultiplier={1} style={[display, s.words, { fontSize: size, lineHeight: size * scan.prompt.lineShare }]}>{text}</Text>
    </View>
  );
}

function Count({ value, width, height }: { value: number; width: number; height: number }) {
  const display = useTypeStyle('display');
  const digits = String(value);
  const size = Math.min(scan.count.size, width * scan.count.widthShare, height * scan.count.heightShare);
  return (
    <View style={[StyleSheet.absoluteFill, s.count]}>
      <Text testID="photo-count" maxFontSizeMultiplier={1} style={[display, s.words, { fontSize: size, lineHeight: size * scan.prompt.lineShare }]}>{digits}</Text>
    </View>
  );
}

function Action({ label, onPress, testID }: { label: string; onPress(): void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.action}>
      <Txt role="button" tone="onAction" maxFontSizeMultiplier={scan.action.maxTextScale} style={s.center}>{label}</Txt>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexShrink: 1 },
  dark: { backgroundColor: t.color.ink },
  bar: { minHeight: L.frame.navHeight, paddingHorizontal: L.frame.gutter, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', gap: t.space.s12 },
  stop: { minHeight: L.frame.minimumTarget, minWidth: L.frame.minimumTarget, flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  camera: { aspectRatio: scan.camera.aspectRatio, alignSelf: 'center', overflow: 'hidden', borderRadius: scan.camera.radius,
    backgroundColor: t.color.ink },
  setup: { paddingBottom: t.space.s24 },
  level: { alignItems: 'center', gap: t.space.s12 },
  footer: { paddingTop: L.footer.paddingTop, paddingHorizontal: L.frame.gutter },
  prompt: { flex: 1, justifyContent: 'center', paddingHorizontal: L.frame.gutter },
  words: { color: t.color.onAction, textAlign: 'center' },
  center: { textAlign: 'center' },
  count: { backgroundColor: t.color.ink, alignItems: 'center', justifyContent: 'center' },
  actions: { flexGrow: 0, flexShrink: 1 },
  actionsContent: { paddingHorizontal: L.frame.gutter, paddingVertical: t.space.s12, gap: t.space.s12 },
  action: { minHeight: scan.action.minHeight, borderWidth: scan.action.borderWidth, borderColor: t.color.onAction,
    borderRadius: t.radius.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: t.space.s20, paddingVertical: t.space.s8 },
});
