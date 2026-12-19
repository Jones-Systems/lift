// OB-08 VoiceSheet: permission / listening / review / denied / unavailable. On-device Apple recognition only;
// there is no server or Grok fallback. Only reviewed text leaves this sheet.
// The actions sit in a bar outside the scrolling content that rides above the keyboard, so the autofocused transcript
// can never push "Use this" out of reach. Phases change through the shared FlowStep (a fade only under Reduce Motion).
// Listening shows a calm pulse that swells a little as words arrive (a static badge under Reduce Motion), and a screen
// reader hears the partial transcript only after the speaker pauses, never word by word.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View,
} from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SpeechAvailability, SpeechDraft } from '../../native/speech.types';
import type { SpeechPort } from '../contract';
import { COPY, speechUnavailableCopy } from '../shared/copy';
import { FlowStep, type FlowDirection } from '../shared/flowStep';
import { Icon } from '../shared/icons';
import { surfaceStyle } from '../shared/light';
import { motionDuration, motionEasing, timingConfig } from '../shared/motion';
import { Entrance } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { Notice, PlainAction, PrimaryAction, Txt } from '../shared/ui';
import { useScreenReaderEnabled } from '../shared/useScreenReader';
import { typeStyles } from '../../variants/a/theme';

const LOCALE = 'en-US';
const LOCALE_NAME = 'English (US)';

type State =
  | { kind: 'checking' }
  | { kind: 'permission' }
  | { kind: 'listening'; draft: SpeechDraft | null }
  | { kind: 'review'; draft: SpeechDraft; text: string }
  | { kind: 'denied' }
  | { kind: 'unavailable' }
  | { kind: 'missed' };

type Capture = { generation: number; sessionId: string | null; drafts: Map<string, SpeechDraft> };

function classify(a: SpeechAvailability): State {
  if (a.available) return { kind: 'listening', draft: null };
  const p = a.permissions;
  if (a.reason === 'permission_denied' || p?.microphone === 'denied' || p?.speech === 'denied'
    || p?.microphone === 'restricted' || p?.speech === 'restricted') return { kind: 'denied' };
  if (a.reason === 'permission_required' || a.reason === 'permission_unknown'
    || p?.microphone === 'undetermined' || p?.speech === 'undetermined') return { kind: 'permission' };
  return { kind: 'unavailable' };
}

export function VoiceSheet({ visible, speech, onUse, onClose, onOpenSettings, maxLength = 12000 }: {
  visible: boolean;
  speech: SpeechPort;
  onUse: (text: string) => void;
  onClose: () => void;
  onOpenSettings?: () => void;
  maxLength?: number;
}) {
  const [state, setState] = useState<State>({ kind: 'checking' });
  const reviewLimit = Math.min(maxLength, 12000);
  const generation = useRef(0);
  const capture = useRef<Capture | null>(null);
  const isCurrent = (attempt: Capture) => generation.current === attempt.generation && capture.current === attempt;
  const nextCapture = (): Capture => {
    const attempt = { generation: generation.current, sessionId: null, drafts: new Map<string, SpeechDraft>() };
    capture.current = attempt;
    return attempt;
  };
  const showDraft = (draft: SpeechDraft) => {
    if (draft.error) { setState({ kind: 'missed' }); return; }
    if (draft.state === 'review') setState({ kind: 'review', draft, text: draft.text });
    else if (draft.state === 'starting' || draft.state === 'recording' || draft.state === 'stopping') setState({ kind: 'listening', draft });
  };
  const begin = async (attempt: Capture) => {
    try {
      const next = classify(await speech.availability(LOCALE));
      if (!isCurrent(attempt)) return;
      setState(next);
      if (next.kind === 'listening') {
        const sessionId = await speech.start(LOCALE);
        if (!isCurrent(attempt)) return;
        attempt.sessionId = sessionId;
        const draft = attempt.drafts.get(sessionId);
        attempt.drafts.clear();
        if (draft) showDraft(draft);
      }
    } catch {
      if (isCurrent(attempt)) { capture.current = null; setState({ kind: 'unavailable' }); }
    }
  };

  useEffect(() => {
    if (!visible) return;
    const presentation = ++generation.current;
    const attempt = nextCapture();
    setState({ kind: 'checking' });
    const sub = speech.subscribe((draft) => {
      const active = capture.current;
      if (generation.current !== presentation || !active || !draft) return;
      // The adapter emits synchronously before start resolves; only its returned session may be shown.
      if (active.sessionId === null) active.drafts.set(draft.sessionId, draft);
      else if (draft.sessionId === active.sessionId) showDraft(draft);
    });
    void begin(attempt);
    return () => { ++generation.current; capture.current = null; sub.remove(); void speech.cancel().catch(() => undefined); };
    // Each presentation owns its subscription and capture attempts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, speech]);

  const dismiss = () => { ++generation.current; capture.current = null; void speech.cancel().catch(() => undefined); onClose(); };
  const allow = async () => {
    if (!capture.current) return;
    const attempt = nextCapture();
    try { await speech.requestPermissions(); } catch { /* re-check below */ }
    if (isCurrent(attempt)) await begin(attempt);
  };
  const retry = async () => {
    if (!capture.current) return;
    const attempt = nextCapture();
    try { await speech.cancel(); } catch { /* availability is checked again below */ }
    if (isCurrent(attempt)) await begin(attempt);
  };
  const stop = async () => {
    const attempt = capture.current;
    if (!attempt?.sessionId) return;
    try { await speech.stop(); }
    catch { if (isCurrent(attempt)) setState({ kind: 'missed' }); }
  };
  const use = () => {
    if (state.kind !== 'review' || !state.text.trim() || state.text.length > reviewLimit
      || capture.current?.sessionId !== state.draft.sessionId) return;
    try {
      const reviewed = speech.acceptReview({ sessionId: state.draft.sessionId, text: state.text, reviewed: true });
      ++generation.current; capture.current = null;
      onUse(reviewed.text);
    } catch { setState({ kind: 'missed' }); }
  };

  const titles: Record<State['kind'], string> = {
    checking: 'Answer with your voice', permission: 'Answer with your voice', listening: 'Listening',
    review: 'Check what we heard', denied: 'Microphone is off', unavailable: 'Voice isn’t available', missed: 'Answer with your voice',
  };

  // Checking and permission share one page; every other state is its own phase.
  const phase = state.kind === 'checking' ? 'permission' : state.kind;

  return (
    <VoiceFrame visible={visible} title={titles[state.kind]} onClose={dismiss} closeTestID="a-voice-close" testID="a-voice-sheet"
      actions={<Actions state={state} onAllow={() => void allow()} onDone={() => void stop()} onCancel={dismiss}
        maxLength={reviewLimit} onUse={use} onRetry={() => void retry()} onTypeInstead={dismiss} onOpenSettings={onOpenSettings} />}>
      <FlowStep stepKey={phase} direction={PHASE_DIRECTION[phase]} style={s.phase}>
        {state.kind === 'permission' || state.kind === 'checking' ? (
          <>
            <Txt role="body">When available, Apple’s on-device speech recognition creates text for you to review.</Txt>
            <Txt role="meta" tone="secondary">Form does not create an audio file or upload audio in this flow. iPhone and iOS persistence remain unverified. Your device will ask for microphone and speech permissions.</Txt>
          </>
        ) : null}
        {state.kind === 'listening' ? <Listening text={state.draft?.text ?? ''} stage={state.draft?.state ?? 'starting'} /> : null}
        {state.kind === 'review' ? (
          <>
            <TextInput testID="a-voice-transcript" value={state.text} multiline autoFocus accessibilityLabel="Transcript"
              onChangeText={(text) => setState({ ...state, text })} selectionColor={t.color.action}
              style={[typeStyles.body, s.transcript]} />
            <Txt role="meta" tone="secondary">Edit anything we got wrong.</Txt>
            {state.text.length > reviewLimit ? (
              <Notice kind="error" text={`Shorten this answer to ${reviewLimit} characters before using it.`} captureId="a-voice-error" announce />
            ) : null}
          </>
        ) : null}
        {state.kind === 'denied' || state.kind === 'unavailable' ? (
          <View style={s.fallback}>
            <View style={[s.disc, s.discOff]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Icon name="mic-off" size={L.icon.standard} color={t.color.secondary} />
            </View>
            <Txt role="body" style={s.flex}>{state.kind === 'denied' ? COPY.speechDenied : speechUnavailableCopy(LOCALE_NAME)}</Txt>
          </View>
        ) : null}
        {state.kind === 'missed' ? (
          <>
            <Notice kind="error" text={COPY.speechMissed} captureId="a-voice-error" announce />
            <Txt role="meta" tone="secondary">Anything you already typed is still there.</Txt>
          </>
        ) : null}
      </FlowStep>
    </VoiceFrame>
  );
}

function Actions({ state, onAllow, onDone, onCancel, onUse, onRetry, onTypeInstead, onOpenSettings, maxLength }: {
  state: State; onAllow: () => void; onDone: () => void; onCancel: () => void; onUse: () => void;
  onRetry: () => void; onTypeInstead: () => void; onOpenSettings?: () => void;
  maxLength: number;
}) {
  switch (state.kind) {
    case 'checking':
    case 'permission':
      return (
        <>
          <PrimaryAction label="Allow microphone" captureId="a-voice-allow" onPress={onAllow} loading={state.kind === 'checking'} />
          <PlainAction label="Type instead" captureId="a-voice-type" chevron={null} placement="centered" onPress={onTypeInstead} />
        </>
      );
    case 'listening':
      return (
        <>
          <PrimaryAction label="Done" icon="check" captureId="a-voice-done" onPress={onDone} disabled={state.draft?.state !== 'recording'} />
          <PlainAction label="Cancel" captureId="a-voice-cancel" chevron={null} placement="centered" onPress={onCancel} />
        </>
      );
    case 'review':
      return (
        <>
          <PrimaryAction label="Use this" captureId="a-voice-use" onPress={onUse} disabled={!state.text.trim() || state.text.length > maxLength} />
          <PlainAction label="Try again" captureId="a-voice-retry" chevron={null} placement="centered" lead="undo-2" onPress={onRetry} />
        </>
      );
    case 'missed':
      return (
        <>
          <PrimaryAction label="Try again" captureId="a-voice-retry" onPress={onRetry} />
          <PlainAction label="Type instead" captureId="a-voice-type" chevron={null} placement="centered" onPress={onTypeInstead} />
        </>
      );
    case 'denied':
      return (
        <>
          {onOpenSettings ? <PrimaryAction label="Open Settings" captureId="a-voice-settings" onPress={onOpenSettings} /> : null}
          <PlainAction label="Type instead" captureId="a-voice-type" chevron={null} placement="centered" onPress={onTypeInstead} />
        </>
      );
    default:
      return <PrimaryAction label="Type instead" captureId="a-voice-type" onPress={onTypeInstead} />;
  }
}

/* ---------------- frame: scrolling content over an anchored action bar ---------------- */

/** Listening and review move the flow on; the permission page and the fallbacks fade in where they are. */
const PHASE_DIRECTION: Record<Exclude<State['kind'], 'checking'>, FlowDirection> = {
  permission: 'none', listening: 'forward', review: 'forward', denied: 'none', unavailable: 'none', missed: 'none',
};

/** True while the software keyboard is up (iOS reports it before it moves, so the bar and the keyboard move together). */
function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return shown;
}

/**
 * The system form sheet with its actions outside the scroll view. KeyboardAvoidingView measures against its parent,
 * but a form sheet starts below the top of the window, so the sheet's window offset is measured (after it has finished
 * presenting, and on every layout) and passed as `keyboardVerticalOffset`; without it the keyboard would still cover
 * the bar by that offset. While the keyboard is up it covers the home indicator, so the bar drops that inset.
 */
function VoiceFrame({ visible, title, onClose, closeTestID, testID, actions, children }: {
  visible: boolean; title: string; onClose: () => void; closeTestID: string; testID: string; actions: ReactNode; children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardShown();
  const host = useRef<View>(null);
  const [offset, setOffset] = useState(0);
  const measure = () => host.current?.measureInWindow((_x, y) => { if (Number.isFinite(y)) setOffset(Math.max(0, y)); });
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="formSheet" onRequestClose={onClose} onShow={measure}>
      <View ref={host} onLayout={measure} accessibilityViewIsModal style={[s.sheet, surfaceStyle('sheet')]}>
        <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={offset}>
          <ScrollView testID={testID} style={s.flex} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive">
            <View style={s.handle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
            <View style={s.head}>
              <Entrance key={title} from="fade" style={s.title}>
                <Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>
              </Entrance>
              <Pressable testID={closeTestID} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose}
                style={({ pressed }) => [s.close, pressed && s.closePressed]}>
                <Icon name="x" size={L.icon.standard} color={t.color.ink} />
              </Pressable>
            </View>
            <View style={s.section}>{children}</View>
          </ScrollView>
          <View testID="a-voice-actions" style={[s.actions, { paddingBottom: (keyboard ? 0 : insets.bottom) + L.sheet.paddingBottom }]}>
            {actions}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/* ---------------- listening ---------------- */

// The halo behind the mic, as multiples of the disc: it rests hidden behind it, breathes out by 8 pt a side and swells
// by 8 pt more when new words arrive. Its box leaves room for the largest swell.
const HALO_BREATH = (L.voice.indicator + 2 * t.space.s8) / L.voice.indicator;
const HALO_SWELL = (L.voice.indicator + 2 * t.space.s16) / L.voice.indicator;
/** One slow breath in (and the same out); a calm rhythm, unlike the quick UI transitions. */
const BREATH_MS = motionDuration.highlightFade;
/** A screen reader reads the partial transcript once it has held still this long, so a pause, not each word. */
export const PARTIAL_PAUSE_MS = 1800;

/** Reads `text` aloud with a screen reader once it has stopped changing for `PARTIAL_PAUSE_MS`; never the same text twice. */
function usePausedAnnouncement(text: string) {
  const reader = useScreenReaderEnabled();
  const spoken = useRef('');
  useEffect(() => {
    const next = text.trim();
    if (!reader || !next || next === spoken.current) return undefined;
    const timer = setTimeout(() => {
      spoken.current = next;
      AccessibilityInfo.announceForAccessibility(next);
    }, PARTIAL_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text, reader]);
}

/**
 * The mic with its halo, and the words so far. The adapter has no audio-level API (DGR-012), so the halo breathes on
 * a slow loop and swells as recognised words arrive, which only happens while someone is speaking. Under Reduce Motion
 * it is a still ring. The partial text is not a live region: it changes on every word.
 */
function Listening({ text, stage }: { text: string; stage: SpeechDraft['state'] }) {
  const reduce = useReduceMotion();
  const recording = stage === 'recording';
  const breath = useSharedValue(0);
  const swell = useSharedValue(0);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  usePausedAnnouncement(text);

  useEffect(() => {
    if (reduce || !recording) {
      cancelAnimation(breath);
      breath.value = withTiming(0, timingConfig(motionDuration.quick, reduce));
      return undefined;
    }
    breath.value = withRepeat(withTiming(1, timingConfig(BREATH_MS, reduce, motionEasing.inOut)), -1, true);
    return () => cancelAnimation(breath);
  }, [reduce, recording, breath]);

  useEffect(() => {
    if (reduce || words === 0) return;
    swell.value = withSequence(
      withTiming(1, timingConfig(motionDuration.quick, reduce)),
      withTiming(0, timingConfig(motionDuration.highlightFade, reduce)),
    );
  }, [words, reduce, swell]);

  const halo = useAnimatedStyle(() => ({
    transform: [{ scale: reduce ? HALO_BREATH : 1 + (HALO_BREATH - 1) * breath.value + (HALO_SWELL - HALO_BREATH) * swell.value }],
  }));

  return (
    <>
      <View testID="a-voice-live" style={s.live}>
        <View style={s.indicator} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Reanimated.View testID="a-voice-halo" style={[s.halo, halo]} />
          <View style={s.disc}><Icon name="mic" size={L.icon.standard} color={t.color.onAction} /></View>
        </View>
        <Txt role="bodyStrong" style={s.liveLabel}>{recording ? 'Speak, then tap Done' : stage === 'stopping' ? 'Finishing up' : 'Getting ready'}</Txt>
      </View>
      <Txt role="body" testID="a-voice-partial" style={s.liveText}>{text}</Txt>
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  sheet: { flex: 1, backgroundColor: t.color.surface },
  content: { paddingTop: L.sheet.paddingTop, paddingHorizontal: L.sheet.paddingX, paddingBottom: t.space.s16 },
  handle: {
    width: L.sheet.handleWidth, height: L.sheet.handleHeight, borderRadius: t.radius.capsule,
    backgroundColor: t.color.line, alignSelf: 'center',
  },
  head: { marginTop: L.sheet.handleGap, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: t.space.s12 },
  title: { flex: 1, paddingTop: t.space.s8 },
  close: {
    width: L.sheet.closeTarget, height: L.sheet.closeTarget, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center',
  },
  closePressed: { backgroundColor: t.color.line },
  section: { marginTop: L.sheet.sectionGap },
  phase: { flex: 0, gap: t.space.s12 },
  actions: { paddingTop: t.space.s12, paddingHorizontal: L.sheet.paddingX, gap: L.sheet.actionGap },
  live: { alignItems: 'center', gap: t.space.s8 },
  indicator: {
    width: L.voice.indicator + 2 * t.space.s16, height: L.voice.indicator + 2 * t.space.s16,
    alignItems: 'center', justifyContent: 'center',
  },
  halo: {
    position: 'absolute', width: L.voice.indicator, height: L.voice.indicator, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection,
  },
  liveLabel: { textAlign: 'center' },
  fallback: { flexDirection: 'row', alignItems: 'center', gap: t.space.s16 },
  disc: {
    width: L.voice.indicator, height: L.voice.indicator, borderRadius: t.radius.capsule,
    backgroundColor: t.color.action, alignItems: 'center', justifyContent: 'center',
  },
  discOff: { backgroundColor: t.color.disabledSurface },
  liveText: { minHeight: L.voice.transcriptMinHeight },
  transcript: {
    minHeight: L.voice.transcriptMinHeight, borderRadius: t.radius.field, borderWidth: t.stroke.focus,
    borderColor: t.color.ink, backgroundColor: t.color.surface, padding: L.field.padding, color: t.color.ink, textAlignVertical: 'top',
  },
});
