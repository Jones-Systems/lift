// Voice coaching v3. The dock is fixed at the bottom of the screen in every state: Type on the left, the
// capture disc in the middle, one contextual control on the right. The disc is green and lit only while the
// microphone is live; at rest it is a quiet white control. The coach's answer always sits above the words it
// answers, and typing is one tap away from every state, including when the microphone or the network is not
// available. At large text the dock stays one compact band: the disc steps down a size, captions follow the
// dock's display cap, and the typed field sits beside one column of speak and send, two rows tall.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { typeStyles } from '../../../variants/a/theme';
import { Icon, semanticIcon, type IconName } from '../../shared/icons';
import { BusyIndicator } from '../../shared/inline';
import { haptic, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import {
  Card, Divider, FlowScreen, GradientFill, LinkAction, OverFill, Note, QuietButton, ScreenHeader, Stack, T, Tag, useEffectiveScale, useFlowEnv, useLineGlyph,
  useTextCap, useTextPoints,
} from '../kit';
import { flow, t } from '../tokens';

export const VOICE_STATES = [
  { id: 'ready', label: 'Ready' },
  { id: 'listening', label: 'Listening' },
  { id: 'thinking', label: 'Thinking' },
  { id: 'answer', label: 'Answer' },
  { id: 'typed', label: 'Typed' },
  { id: 'denied', label: 'Mic off' },
  { id: 'offline', label: 'Offline' },
] as const;

export type VoiceState = (typeof VOICE_STATES)[number]['id'];
type Phase = 'ready' | 'listening' | 'thinking' | 'answer' | 'denied' | 'offline';

type Answer = Readonly<{ headline: string; points: readonly { icon: IconName; text: string }[]; basis: string }>;

/** Sample exchanges. The workout and every number in it are invented. */
const SAMPLES: readonly { question: string; answer: Answer }[] = [
  {
    question: 'Should I add weight for my last set?',
    answer: {
      headline: 'Stay at 60 kg for this set.',
      points: [
        { icon: 'gauge', text: 'Your last two reps slowed down in set 1.' },
        { icon: 'trending-up', text: 'If all five feel steady today, add 2.5 kg next session.' },
      ],
      basis: 'From today’s workout: back squat, set 1 of 3 logged.',
    },
  },
  {
    question: 'How long should I rest before the next set?',
    answer: {
      headline: 'Rest about 2 minutes.',
      points: [
        { icon: 'timer', text: 'That matches the rest written in today’s plan.' },
        { icon: 'activity', text: 'Start when your breathing is back to normal.' },
      ],
      basis: 'From today’s workout: back squat, 3 sets of 5.',
    },
  },
  {
    question: 'What can I do instead of back squats?',
    answer: {
      headline: 'Try goblet squats today.',
      points: [
        { icon: 'dumbbell', text: 'Same movement with one dumbbell, and no rack needed.' },
        { icon: 'list-checks', text: 'Keep the 3 sets of 5 already in your plan.' },
      ],
      basis: 'From your plan: lower body, day 2.',
    },
  },
];

const OUT_OF_SCOPE: Answer = {
  headline: 'I can help with today’s workout.',
  points: [
    { icon: 'dumbbell', text: 'Ask about the weight, your rest, or swapping an exercise.' },
    { icon: 'message-circle', text: 'Say it in your own words. Short questions work best.' },
  ],
  basis: 'I answer from your plan and what you’ve logged today.',
};

const answerFor = (question: string): Answer =>
  SAMPLES.find((item) => item.question.toLowerCase() === question.trim().toLowerCase())?.answer ?? OUT_OF_SCOPE;

const HEARD_SO_FAR = 'Should I add weight for';

export function VoiceCoach({ state }: { state: VoiceState }) {
  const [phase, setPhase] = useState<Phase>(state === 'typed' ? 'ready' : state);
  const [typing, setTyping] = useState(state === 'typed');
  const [draft, setDraft] = useState(state === 'typed' ? SAMPLES[1].question : '');
  const [question, setQuestion] = useState<string | null>(state === 'thinking' || state === 'answer' || state === 'offline' ? SAMPLES[0].question : null);
  const [byVoice, setByVoice] = useState(true);
  const [sound, setSound] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clear, []);

  /** A question was asked through this screen: think, then answer. Deep-linked states never advance alone. */
  const ask = (text: string, voice: boolean) => {
    clear();
    setQuestion(text);
    setByVoice(voice);
    setTyping(false);
    setDraft('');
    setPhase('thinking');
    timer.current = setTimeout(() => setPhase('answer'), flow.disc.answerMs);
  };
  const cancel = () => {
    clear();
    if (phase === 'thinking') setQuestion(null);
    setPhase('ready');
  };
  const pressDisc = () => {
    if (phase === 'listening') { haptic('success'); ask(SAMPLES[0].question, true); return; }
    haptic('medium');
    clear();
    setTyping(false);
    setPhase('listening');
  };
  const openTyping = (text?: string) => {
    clear();
    if (phase === 'listening' || phase === 'thinking') setPhase('ready');
    if (text !== undefined) setDraft(text);
    setTyping(true);
  };

  const answer = question ? answerFor(question) : null;
  const micBlocked = phase === 'denied' || phase === 'offline' || phase === 'thinking';

  return (
    <FlowScreen testID="voice"
      dock={typing ? (
        <Composer draft={draft} onDraft={setDraft} onSend={() => ask(draft.trim(), false)}
          onSpeak={() => { setTyping(false); if (phase !== 'denied' && phase !== 'offline') pressDisc(); }} micOff={phase === 'denied'} />
      ) : (
        <VoiceDock phase={phase} blocked={micBlocked} sound={sound} onDisc={pressDisc} onType={() => openTyping()} onCancel={cancel}
          onSound={() => setSound((value) => !value)} />
      )}>
      <ScreenHeader eyebrow="Coach · Back squat, set 2 of 3" title="Ask your coach" testID="voice-title" />

      {phase === 'denied' ? (
        <Note tone="warning" icon="mic-off" testID="voice-denied" title="The microphone is off for Form"
          text="Turn it on in Settings to ask out loud. You can type your question right now.">
          <QuietButton size="compact" label="Open Settings" icon="settings" testID="voice-open-settings" />
          <QuietButton size="compact" label="Retry" icon={semanticIcon.retry} testID="voice-denied-retry" onPress={pressDisc} />
        </Note>
      ) : null}

      {phase === 'offline' ? (
        <Note tone="warning" icon="wifi-off" testID="voice-offline" title="You’re offline"
          text="Your coach needs a connection to answer. Your question is kept below, so you won’t need to say it again.">
          <QuietButton size="compact" label="Retry" icon={semanticIcon.retry} testID="voice-offline-retry" onPress={() => question && ask(question, byVoice)} />
          <QuietButton size="compact" label="Edit as text" icon="pencil" testID="voice-offline-edit" onPress={() => openTyping(question ?? '')} />
        </Note>
      ) : null}

      {phase === 'listening' ? <Listening /> : null}

      {phase === 'thinking' ? (
        <Card level="e2" testID="voice-thinking">
          <Tag label="Coach’s answer" icon="message-circle" />
          <View style={s.busy} accessible accessibilityRole="progressbar" accessibilityState={{ busy: true }} accessibilityLabel="Working out an answer">
            <BusyIndicator decorative color={t.color.secondary} />
            <T tone="secondary" style={s.flex}>Working out an answer…</T>
          </View>
          <View style={s.skeleton} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {flow.answer.skeletonWidths.map((width) => <View key={width} style={[s.skeletonBar, { width }]} />)}
          </View>
        </Card>
      ) : null}

      {phase === 'answer' && answer ? (
        <Card level="e3" testID="voice-answer">
          <Tag label="Coach’s answer" icon="message-circle" />
          <T role="sectionTitle" accessibilityRole="header" testID="voice-answer-headline">{answer.headline}</T>
          <View style={s.points}>
            {answer.points.map((point) => <AnswerPoint key={point.text} icon={point.icon} text={point.text} />)}
          </View>
          <Divider />
          <T role="meta" tone="secondary">{answer.basis}</T>
        </Card>
      ) : null}

      {question && phase !== 'listening' ? (
        <Stack gap="tight" testID="voice-asked">
          <View style={s.askedHead}>
            <T role="caption" tone="secondary">What you asked</T>
            {phase === 'offline' ? <Tag label="Not sent yet" icon="cloud-off" tone="saved" /> : null}
          </View>
          <View style={s.quote}>
            <View style={s.quoteBar} />
            <View style={s.quoteText}>
              <T testID="voice-question">{`“${question}”`}</T>
              <T role="meta" tone="secondary">{byVoice ? 'Heard by voice' : 'Typed'}</T>
            </View>
          </View>
          {phase === 'answer' ? (
            <LinkAction label="Not what you said? Edit as text" icon="pencil" testID="voice-edit" onPress={() => openTyping(question)} />
          ) : null}
        </Stack>
      ) : null}

      {phase === 'ready' || phase === 'denied' ? (
        <Stack gap="tight" testID="voice-suggestions">
          <T role="caption" tone="secondary">Try asking</T>
          <Card style={s.suggestions}>
            {SAMPLES.map((item, index) => (
              <View key={item.question}>
                {index > 0 ? <Divider /> : null}
                <Pressable accessibilityRole="button" accessibilityLabel={`Ask: ${item.question}`} testID={`voice-suggestion-${index + 1}`}
                  onPress={() => { haptic('selection'); ask(item.question, false); }}
                  style={({ pressed }) => [s.suggestion, pressed && s.suggestionPressed]}>
                  <T style={s.flex}>{item.question}</T>
                  <Icon name="chevron-right" size="inline" color={t.color.secondary} />
                </Pressable>
              </View>
            ))}
          </Card>
          {phase === 'ready' ? (
            <View style={s.privacy} testID="voice-privacy">
              <Icon name="mic" size="inline" color={t.color.secondary} />
              <T role="meta" tone="secondary" style={s.flex}>Form listens only while the disc is green. Tap it again to stop.</T>
            </View>
          ) : null}
        </Stack>
      ) : null}
    </FlowScreen>
  );
}

/* ---------------- listening ---------------- */

/** One reason in the answer: its glyph grows with the text and stays centred on the first line. */
function AnswerPoint({ icon, text }: { icon: IconName; text: string }) {
  const glyph = useLineGlyph('notice');
  return (
    <View style={s.point}>
      <View style={{ marginTop: glyph.top }}><Icon name={icon} size={glyph.size} color={t.color.action} /></View>
      <T style={s.flex}>{text}</T>
    </View>
  );
}

function Listening() {
  return (
    <Card level="e2" testID="voice-listening">
      <View style={s.listenHead}>
        <T role="bodyStrong" accessibilityRole="header" accessibilityLiveRegion="polite">Listening</T>
        <Meter />
      </View>
      <T role="sectionTitle" tone="secondary" testID="voice-partial">{`${HEARD_SO_FAR}…`}</T>
      <T role="meta" tone="secondary">Tap the green disc when you’ve finished. Nothing is sent until then.</T>
    </Card>
  );
}

/** Level bars beside “Listening”. They move on a slow clock; under Reduce Motion they hold still. */
function Meter() {
  const reduce = useReduceMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    const id = setInterval(() => setTick((value) => value + 1), flow.disc.meterStepMs);
    return () => clearInterval(id);
  }, [reduce]);
  const span = flow.disc.meterHeight;
  return (
    <View style={s.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="voice-meter">
      {Array.from({ length: flow.disc.meterBars }, (_unused, index) => {
        const level = flow.disc.meterFloor + (1 - flow.disc.meterFloor) * Math.abs(Math.sin(index * 1.7 + tick * 0.9));
        return <View key={index} style={[s.meterBar, { height: Math.round(span * level) }]} />;
      })}
    </View>
  );
}

/* ---------------- dock ---------------- */

const DISC_WORDS: Record<Phase, { caption: string; label: string; icon: IconName }> = {
  ready: { caption: 'Tap to ask', label: 'Ask out loud', icon: 'mic' },
  answer: { caption: 'Ask again', label: 'Ask another question out loud', icon: 'mic' },
  listening: { caption: 'Listening', label: 'Stop listening and send', icon: 'mic' },
  thinking: { caption: 'Thinking', label: 'Ask out loud', icon: 'mic' },
  denied: { caption: 'Mic is off', label: 'Ask out loud', icon: 'mic-off' },
  offline: { caption: 'Offline', label: 'Ask out loud', icon: 'mic' },
};

const DISC_REASON: Partial<Record<Phase, string>> = {
  thinking: 'Your coach is answering.',
  denied: 'The microphone is off for Form. Type instead.',
  offline: 'You’re offline. Retry when you’re connected.',
};

function VoiceDock({ phase, blocked, sound, onDisc, onType, onCancel, onSound }: {
  phase: Phase; blocked: boolean; sound: boolean; onDisc: () => void; onType: () => void; onCancel: () => void; onSound: () => void;
}) {
  const { large } = useFlowEnv();
  const live = phase === 'listening';
  const words = DISC_WORDS[phase];
  const busy = phase === 'listening' || phase === 'thinking';
  const size = large ? flow.disc.sizeLarge : flow.disc.size;
  const disc = { width: size, height: size };
  return (
    <View style={s.dockRow} testID={large ? 'voice-dock-compact' : undefined}>
      <View style={s.slot}>
        <SideControl icon="type" caption="Type" label="Type your question instead" testID="voice-type" onPress={onType} />
      </View>
      <View style={s.discSlot}>
        <View style={[s.discWrap, disc]}>
          {live ? <Halo /> : null}
          <Pressable testID="voice-disc" accessibilityRole="button" accessibilityLabel={words.label} accessibilityHint={DISC_REASON[phase]}
            accessibilityState={{ disabled: blocked, selected: live }} disabled={blocked} onPress={onDisc}
            style={({ pressed }) => [s.disc, disc, live ? s.discLive : blocked ? s.discBlocked : s.discIdle, pressed && !live && s.discPressed]}>
            {live ? <View testID="voice-disc-glow" style={s.discFill}><GradientFill stops={flow.gradient.action} radius={size} /></View> : null}
            <OverFill><Icon name={words.icon} size={flow.disc.icon} color={live ? t.color.onAction : blocked ? t.color.secondary : t.color.ink} /></OverFill>
          </Pressable>
        </View>
        <T role="caption" tone={live ? 'ink' : 'secondary'} style={s.centre} testID="voice-disc-caption">{words.caption}</T>
      </View>
      <View style={s.slot}>
        {busy
          ? <SideControl icon="x" caption="Cancel" label={live ? 'Cancel. Nothing is sent.' : 'Cancel this question'} testID="voice-cancel" onPress={onCancel} />
          : <SideControl icon={sound ? 'volume-2' : 'volume-x'} caption={sound ? 'Sound on' : 'Sound off'} testID="voice-sound"
              label={sound ? 'Answers are read aloud. Turn sound off.' : 'Answers are silent. Turn sound on.'} onPress={onSound} />}
      </View>
    </View>
  );
}

function SideControl({ icon, caption, label, onPress, testID }: { icon: IconName; caption: string; label: string; onPress: () => void; testID: string }) {
  const { large } = useFlowEnv();
  const target = large ? flow.disc.sideTargetLarge : flow.disc.sideTarget;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => { haptic('selection'); onPress(); }} style={s.side}>
      {({ pressed }) => (
        <>
          <View style={[s.sideStage, { height: large ? flow.disc.sizeLarge : flow.disc.size }]}>
            <View style={[s.sideDisc, { width: target, height: target }, pressed && s.sideDiscPressed]}>
              <Icon name={icon} size={flow.disc.sideIcon} color={t.color.ink} />
            </View>
          </View>
          <T role="caption" tone="secondary" style={s.centre}>{caption}</T>
        </>
      )}
    </Pressable>
  );
}

const HALO_MIN_SCALE = flow.disc.haloMinScale;
const HALO_SCALE_SPAN = flow.disc.haloMaxScale - flow.disc.haloMinScale;
const HALO_MIN_OPACITY = flow.disc.haloMinOpacity;
const HALO_OPACITY_SPAN = flow.disc.haloMaxOpacity - flow.disc.haloMinOpacity;

/** The lit ring around the disc while the microphone is live. It breathes; under Reduce Motion it holds. */
function Halo() {
  const reduce = useReduceMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduce) {
      cancelAnimation(pulse);
      pulse.value = 1;
      return undefined;
    }
    pulse.value = 0;
    pulse.value = withRepeat(withTiming(1, timingConfig(flow.disc.pulseMs, false, motionEasing.inOut)), -1, true);
    return () => cancelAnimation(pulse);
  }, [reduce, pulse]);
  const breathing = useAnimatedStyle(() => ({
    opacity: HALO_MIN_OPACITY + HALO_OPACITY_SPAN * pulse.value,
    transform: [{ scale: HALO_MIN_SCALE + HALO_SCALE_SPAN * pulse.value }],
  }));
  const { large } = useFlowEnv();
  const halo = large ? flow.disc.haloLarge : flow.disc.halo;
  return (
    <Animated.View testID="voice-disc-halo" style={[s.halo, { width: halo, height: halo }, breathing]}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
  );
}

/* ---------------- typed composer ---------------- */

function Composer({ draft, onDraft, onSend, onSpeak, micOff }: {
  draft: string; onDraft: (text: string) => void; onSend: () => void; onSpeak: () => void; micOff: boolean;
}) {
  const points = useTextPoints('body');
  const { emulated, large } = useFlowEnv();
  const cap = useTextCap();
  const scale = useEffectiveScale('body');
  const [focused, setFocused] = useState(false);
  // Large text: the field is exactly two rows tall, beside a column of speak and send, and scrolls past that.
  // The rows are reserved in points because a web textarea does not grow, and a native one would keep growing.
  const rows = large ? flow.disc.composerRowsLarge : null;
  const line = (typeStyles.body.lineHeight ?? 0) * scale;
  const reserved = rows !== null ? { minHeight: rows * line, maxHeight: rows * line } : null;
  const control = large ? flow.disc.composerControlLarge : flow.disc.send;
  const round = { width: control, height: control };
  const empty = draft.trim().length === 0;
  const speak = (
    <Pressable testID="voice-speak" accessibilityRole="button" accessibilityLabel={micOff ? 'Speak instead. The microphone is off for Form.' : 'Speak instead'}
      onPress={() => { haptic('selection'); onSpeak(); }} style={({ pressed }) => [s.round, round, s.roundQuiet, pressed && s.sideDiscPressed]}>
      <Icon name={micOff ? 'mic-off' : 'mic'} color={t.color.ink} />
    </Pressable>
  );
  const field = (
    <View style={[s.composerField, large && s.composerFieldLarge, focused && s.composerFieldFocused]}>
      <TextInput testID="voice-input" value={draft} onChangeText={onDraft} placeholder="Type your question" placeholderTextColor={t.color.secondary}
        accessibilityLabel="Your question" multiline numberOfLines={rows ?? undefined} scrollEnabled
        allowFontScaling={!emulated} maxFontSizeMultiplier={cap} selectionColor={t.color.action} returnKeyType="send"
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={() => { if (!empty) onSend(); }}
        style={[typeStyles.body, s.composerInput, points, reserved, rows !== null && s.composerInputTop]} />
    </View>
  );
  const send = (
    <Pressable testID="voice-send" accessibilityRole="button" accessibilityLabel="Send question" accessibilityHint={empty ? 'Type a question first.' : undefined}
      accessibilityState={{ disabled: empty }} disabled={empty} onPress={() => { haptic('light'); onSend(); }}
      style={({ pressed }) => [s.round, round, empty ? s.roundDisabled : pressed ? s.roundSendPressed : s.roundSend]}>
      {({ pressed }) => (
        <>
          {empty ? null : <GradientFill stops={pressed ? flow.gradient.actionPressed : flow.gradient.action} radius={control} />}
          <OverFill><Icon name="send" color={empty ? t.color.secondary : t.color.onAction} /></OverFill>
        </>
      )}
    </Pressable>
  );
  // Large text: one compact row. The field keeps almost the full width; speak and send stack beside it, send
  // at the bottom where the thumb rests. Otherwise speak, field and send share one row.
  return large ? (
    <View style={s.composer} testID="voice-composer">
      {field}
      <View style={s.composerColumn} testID="voice-composer-controls">{speak}{send}</View>
    </View>
  ) : (
    <View style={s.composer} testID="voice-composer">{speak}{field}{send}</View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  centre: { textAlign: 'center' },
  busy: { flexDirection: 'row', alignItems: 'center', gap: flow.frame.tightGap },
  skeleton: { gap: flow.answer.skeletonGap },
  skeletonBar: { height: flow.answer.skeletonHeight, borderRadius: flow.answer.skeletonRadius, backgroundColor: flow.color.skeleton },
  points: { gap: flow.answer.stepGap },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.answer.pointGap },
  askedHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: flow.frame.tightGap },
  quote: { flexDirection: 'row', gap: flow.answer.quotePadding },
  quoteBar: { width: flow.answer.quoteBar, borderRadius: t.radius.capsule, backgroundColor: flow.color.hairline },
  quoteText: { flex: 1, minWidth: 0, gap: flow.frame.hairGap },
  suggestions: { paddingVertical: flow.frame.hairGap },
  suggestion: {
    minHeight: flow.frame.target, flexDirection: 'row', alignItems: 'center', gap: flow.row.gap, paddingVertical: flow.answer.suggestionY,
    borderRadius: t.radius.small,
  },
  suggestionPressed: { backgroundColor: t.color.selection },
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.frame.tightGap },
  listenHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: flow.frame.blockGap },
  meter: { flexDirection: 'row', alignItems: 'center', gap: flow.disc.meterGap, height: flow.disc.meterHeight },
  meterBar: { width: flow.disc.meterBar, borderRadius: flow.disc.meterRadius, backgroundColor: t.color.action },

  dockRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: flow.dock.rowGap },
  slot: { flex: 1, minWidth: 0, alignItems: 'center', paddingTop: flow.disc.slotGap },
  sideStage: { justifyContent: 'center', marginBottom: flow.disc.haloClear },
  discSlot: { alignItems: 'center', gap: flow.disc.labelGap },
  discWrap: { alignItems: 'center', justifyContent: 'center', marginTop: flow.disc.slotGap, marginBottom: flow.disc.haloClear },
  halo: { position: 'absolute', borderRadius: t.radius.capsule, backgroundColor: flow.color.discHalo },
  disc: {
    borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center', borderWidth: flow.disc.borderWidth, overflow: 'hidden',
  },
  discFill: { ...StyleSheet.absoluteFill },
  discIdle: { backgroundColor: flow.color.discIdle, borderColor: flow.color.discIdleBorder, boxShadow: flow.shadow.idleDisc },
  discPressed: { backgroundColor: t.color.selection },
  discBlocked: { backgroundColor: t.color.disabledSurface, borderColor: t.color.line },
  discLive: { backgroundColor: t.color.action, borderColor: t.color.action, boxShadow: flow.shadow.disc },
  side: { alignItems: 'center', gap: flow.disc.labelGap, minWidth: flow.disc.sideTarget },
  sideDisc: { borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center', backgroundColor: t.color.selection },
  sideDiscPressed: { backgroundColor: t.color.line },

  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: flow.disc.composerGap },
  composerColumn: { gap: flow.disc.composerGap, justifyContent: 'flex-end' },
  composerFieldLarge: { justifyContent: 'flex-start', paddingVertical: flow.disc.composerPaddingYLarge },
  composerField: {
    flex: 1, minWidth: 0, minHeight: flow.disc.send, justifyContent: 'center', borderRadius: flow.disc.composerRadius, borderCurve: 'continuous',
    borderWidth: flow.field.borderWidth, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
    paddingHorizontal: flow.disc.composerPaddingX, paddingVertical: flow.disc.composerPaddingY,
  },
  composerFieldFocused: { borderColor: t.color.ink, boxShadow: `inset 0 0 0 ${t.stroke.control}px ${t.color.ink}` },
  composerInput: { color: t.color.ink, paddingVertical: t.space.s0, minWidth: 0 },
  composerInputTop: { textAlignVertical: 'top' },
  round: { borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  roundQuiet: { backgroundColor: t.color.selection },
  roundSend: { backgroundColor: t.color.action, boxShadow: flow.shadow.disc },
  roundSendPressed: { backgroundColor: t.color.actionPressed, boxShadow: flow.shadow.discPressed },
  roundDisabled: { backgroundColor: t.color.disabledSurface },
});
