// The open conversation: one speech bubble above the coach, the always-present text box beside it, and the
// row of suggestions or actions where the tabs were. The bubble is a paper card that turns over when the
// speaker changes: soft green while it holds the person's words, warm cream when the coach is talking.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { typeStyles, type TypeRole } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { fadeTiming, haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv, type TProps } from '../kit';
import { intentById, type IntentId } from './model';
import { flow, t, voice } from './tokens';
import { Turn } from './turn';
import type { Coach, Phase } from './useCoach';

/** Text in the fixed conversation: it grows with the text size up to the display cap, so the page stays in view. */
export function useSaidStyle(role: TypeRole, cap: number = voice.textCap) {
  const { fontScale } = useFlowEnv();
  const by = Math.min(Math.max(fontScale, 1), cap);
  const base = typeStyles[role];
  return { fontSize: (base.fontSize ?? 0) * by, lineHeight: (base.lineHeight ?? 0) * by };
}
export function Said({ role = 'body', style, ...rest }: TProps) {
  const size = useSaidStyle(role);
  return <T role={role} fixed {...rest} style={[size, style]} />;
}

const STATUS: Record<Phase, string> = {
  rest: '', ready: 'Your coach', listening: 'Listening', thinking: 'Thinking', doing: 'Changing it now', done: 'Done', answer: 'Your coach', undone: 'Put back', offline: 'You’re offline',
};
const STATUS_ICON: Partial<Record<Phase, IconName>> = { done: 'check', undone: 'undo-2', offline: 'wifi-off' };

/* ---------------- bubble ---------------- */

export function Bubble({ coach, short, tail, extra, onLayout }: {
  coach: Coach; short: boolean; tail: 'right' | 'centre';
  /** Suggestions inside the bubble, for the placement with no row of its own for them. */
  extra?: ReactNode; onLayout: (event: LayoutChangeEvent) => void;
}) {
  const reduce = useReduceMotion();
  const { phase } = coach;
  const yours = phase === 'listening' && coach.words.length > 0;
  const grow = useSharedValue(1);
  useLayoutEffect(() => {
    if (reduce) { grow.value = 0; grow.value = withTiming(1, fadeTiming(true)); return; }
    grow.value = 0;
    grow.value = withSpring(1, voice.motion.turn);
    // Grows out of the coach once, when the conversation opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const origin = tail === 'right' ? '88% 100%' : '50% 100%';
  const grown = useAnimatedStyle(() => (reduce ? { opacity: grow.value } : { transformOrigin: origin, transform: [{ scale: 0.4 + grow.value * 0.6 }] }));
  // The paper stays put and changes colour with the speaker; only the words on it turn over.
  const tint = useSharedValue(yours ? 1 : 0);
  useEffect(() => { tint.value = withTiming(yours ? 1 : 0, fadeTiming(reduce)); }, [yours, reduce, tint]);
  const tinted = useAnimatedStyle(() => ({ opacity: tint.value }));
  const tailPath = tail === 'right' ? 'M0 0 C8 2 16 8 22 20 C24 12 25 6 30 0 Z' : 'M0 0 C6 4 12 12 15 20 C18 12 24 4 30 0 Z';
  return (
    <Animated.View onLayout={onLayout} style={grown} testID={BUBBLE_ID[phase]}>
      <View style={[s.bubble, short ? s.bubbleShort : null]}>
        <Animated.View pointerEvents="none" style={[s.bubbleYours, tinted]} />
        <View style={s.head}>
          {STATUS_ICON[phase] ? <View style={s.headIcon}><Icon name={STATUS_ICON[phase]!} size="inline" color={t.color.ink} /></View> : null}
          {phase === 'listening' ? <View style={s.liveDot} /> : null}
          <Said role="caption" tone="secondary" accessibilityLiveRegion="polite" style={s.flex}>{STATUS[phase]}</Said>
        </View>
        <View style={s.said}>
          <Turn face={yours ? 'you' : phase}>
            {yours ? <Words words={coach.words} role={short ? 'button' : 'sectionTitle'} /> : <View style={s.body}><Body coach={coach} short={short} /></View>}
          </Turn>
        </View>
        {extra ?? null}
        <View pointerEvents="box-none" style={[s.corner, short && s.cornerShort]}>
          <SoundButton coach={coach} />
          <CloseButton coach={coach} />
        </View>
      </View>
      <View style={[s.tail, tail === 'right' ? s.tailRight : s.tailCentre]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={voice.tail.width} height={voice.tail.height} viewBox="0 0 30 20"><Path d={tailPath} fill={voice.color.cream} /></Svg>
        <Animated.View style={[s.tailTint, tail === 'centre' && s.tailCentre, tinted]}>
          <Svg width={voice.tail.width} height={voice.tail.height} viewBox="0 0 30 20"><Path d={tailPath} fill={t.color.selection} /></Svg>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

/** Whether the coach reads its replies aloud as well as showing them. */
function SoundButton({ coach }: { coach: Coach }) {
  return (
    <Pressable testID="voice-sound" accessibilityRole="switch" accessibilityLabel="Read replies aloud" accessibilityState={{ checked: coach.sound }} onPress={() => { haptic('selection'); coach.toggleSound(); }}
      style={({ pressed }) => [s.close, s.sound, pressed && s.closePressed]}>
      <Icon name={coach.sound ? 'volume-2' : 'volume-x'} size="notice" color={coach.sound ? t.color.ink : t.color.secondary} />
    </Pressable>
  );
}

function CloseButton({ coach }: { coach: Coach }) {
  return (
    <Pressable testID="voice-close" accessibilityRole="button" accessibilityLabel={CLOSE_LABEL[coach.phase] ?? 'Close the coach'} onPress={() => { haptic('selection'); coach.dismiss(); }}
      style={({ pressed }) => [s.close, pressed && s.closePressed]}>
      <Icon name="x" color={t.color.ink} />
    </Pressable>
  );
}

const BUBBLE_ID: Partial<Record<Phase, string>> = {
  ready: 'voice-ready', listening: 'voice-listening', thinking: 'voice-thinking', doing: 'voice-doing', done: 'voice-done', answer: 'voice-answer', undone: 'voice-undone', offline: 'voice-offline',
};
const CLOSE_LABEL: Partial<Record<Phase, string>> = { listening: 'Stop listening. Nothing changes.', thinking: 'Stop. Nothing changes.', doing: 'Stop and put it back' };

function Body({ coach, short }: { coach: Coach; short: boolean }) {
  const { phase, reply } = coach;
  const { large } = useFlowEnv();
  /** Large words on a short screen: the hints step aside so the page being changed keeps its room. */
  const tight = short && large;
  const lead: TypeRole = short ? 'button' : 'sectionTitle';
  if (phase === 'listening') {
    return (
      <>
        <Said role={lead}>{coach.greeting}</Said>
        <Said role="meta" tone="secondary">Just talk. I only listen while I’m green.</Said>
      </>
    );
  }
  if (phase === 'ready') {
    return coach.mic === 'off' ? (
      <>
        <Said role={lead} testID="voice-denied">I can’t hear you, but I can read.</Said>
        <Said role="meta" tone="secondary">{tight ? 'The microphone is off for this app.' : 'The microphone is off for this app. Type to me, or turn it on in Settings.'}</Said>
      </>
    ) : (
      <>
        <Said role={lead}>{coach.greeting}</Said>
        {tight ? null : <Said role="meta" tone="secondary">Type it, pick one, or tap me and talk.</Said>}
      </>
    );
  }
  const quote = coach.asked ? <Quote coach={coach} lines={short ? 1 : 2} /> : null;
  if (phase === 'offline') {
    return (
      <>
        <Said role={lead}>I’ve kept your words safe.</Said>
        {quote}
        <Said role="meta" tone="secondary">I need a connection to help. Your workout still works without me.</Said>
      </>
    );
  }
  if (phase === 'thinking') return <><Said role={lead}>{`${reply?.lookingSay ?? 'Thinking it over'}…`}</Said>{quote}</>;
  if (phase === 'doing' && reply) {
    const say = reply.steps[Math.max(0, coach.step)]?.say ?? '';
    return (
      <>
        <Turn face={say}><Said role={lead} accessibilityLiveRegion="polite">{say}</Said></Turn>
        <Dots total={reply.steps.length} landed={coach.landed} />
      </>
    );
  }
  if (phase === 'undone') return <Said role={lead} accessibilityLiveRegion="polite">{reply?.undoneSay ?? 'Back to how it was.'}</Said>;
  return (
    <>
      <Said role={lead} accessibilityRole="header" accessibilityLiveRegion="polite" testID="voice-answer-headline">{reply?.headline}</Said>
      {phase === 'done' ? <Why text={reply?.why ?? ''} folded={tight} /> : <Said role={reply?.calm ? 'body' : 'meta'} tone={reply?.calm ? 'ink' : 'secondary'}>{reply?.why}</Said>}
      {tight || (phase === 'answer' && short) ? null : quote}
    </>
  );
}

/** What the coach heard. A tap puts the words in the text box to be corrected, and takes back anything done about them. */
function Quote({ coach, lines }: { coach: Coach; lines: number }) {
  return (
    <Pressable testID="voice-question" accessibilityRole="button" accessibilityLabel={`You said: ${coach.asked}`} accessibilityHint="Lets you correct it" onPress={() => { haptic('selection'); coach.correct(); }}
      style={({ pressed }) => [s.quote, pressed && s.quotePressed]}>
      <Said role="meta" tone="secondary" numberOfLines={lines} style={s.quoteText}>{`You: “${coach.asked}”`}</Said>
      <View style={s.headIcon}><Icon name="pencil" size="inline" color={t.color.action} /></View>
    </Pressable>
  );
}

/** The coach's reason. On a short screen with large words it opens on demand, so the change itself stays in view. */
function Why({ text, folded }: { text: string; folded: boolean }) {
  const [open, setOpen] = useState(false);
  if (!folded || open) return <Said role="meta" tone="secondary">{text}</Said>;
  return (
    <Pressable testID="voice-why" accessibilityRole="button" accessibilityLabel="Why?" accessibilityState={{ expanded: false }} onPress={() => { haptic('selection'); setOpen(true); }} style={s.why}>
      <Said role="bodyStrong" tone="action">Why?</Said>
    </Pressable>
  );
}

/** What has been heard. Each word lands from just above, as if set down on the card. */
function Words({ words, role }: { words: readonly string[]; role: TypeRole }) {
  return (
    <View style={s.words} accessible accessibilityLabel={words.join(' ')} testID="voice-partial">
      {words.map((word, index) => <Word key={`${index}-${word}`} word={word} role={role} index={index} />)}
    </View>
  );
}
function Word({ word, role, index }: { word: string; role: TypeRole; index: number }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(1);
  useLayoutEffect(() => {
    if (reduce) return;
    p.value = 0;
    p.value = withSpring(1, voice.motion.hop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tilt = index % 2 ? 2 : -2;
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * -10 }, { rotate: `${(1 - p.value) * tilt}deg` }] }));
  return <Animated.View style={style}><Said role={role}>{word}</Said></Animated.View>;
}

/** One seed per change: it fills as that change lands on the page. */
function Dots({ total, landed }: { total: number; landed: number }) {
  return (
    <View style={s.dots} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: landed }} accessibilityLabel={`${landed} of ${total} changes made`}>
      {Array.from({ length: total }, (_unused, index) => <Dot key={index} on={index < landed} />)}
    </View>
  );
}
function Dot({ on }: { on: boolean }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => { p.value = reduce ? withTiming(on ? 1 : 0, fadeTiming(true)) : withSpring(on ? 1 : 0, voice.motion.hop); }, [on, reduce, p]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scale: p.value }] }));
  return <View style={s.dot}><Animated.View style={[s.dotFill, fill]} /></View>;
}

/* ---------------- text box ---------------- */

/**
 * The text box is there whenever the coach is open, and grows upwards to three lines so a whole request can be read.
 * The coach button beside it becomes Send as soon as there are words. `onGrow` says how much taller than one line it is.
 */
export function TalkField({ coach, onGrow }: { coach: Coach; onGrow: (extra: number) => void }) {
  const reduce = useReduceMotion();
  const size = useSaidStyle('body');
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(0);
  const input = useRef<TextInput | null>(null);
  const grow = useSharedValue(1);
  useLayoutEffect(() => {
    if (reduce) return;
    grow.value = 0;
    grow.value = withSpring(1, voice.motion.soft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (coach.focus) input.current?.focus(); }, [coach.focus]);
  const tall = text > size.lineHeight * 1.5;
  const height = Math.max(voice.field.height, Math.min(text, size.lineHeight * voice.field.lines) + voice.field.paddingY * 2);
  useLayoutEffect(() => { onGrow(height - voice.field.height); }, [height, onGrow]);
  useEffect(() => () => onGrow(0), [onGrow]);
  const grown = useAnimatedStyle(() => ({ transformOrigin: 'right', transform: [{ scaleX: 0.35 + grow.value * 0.65 }] }));
  return (
    <Animated.View style={[s.field, { height }, focused && s.fieldFocused, grown]} testID="voice-composer">
      {/* Unseen copy of the words, set like the box: it says how tall the box has to be, whatever the typeface. */}
      <View style={s.measure} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View onLayout={(event) => setText(event.nativeEvent.layout.height)}><Said role="body">{`${coach.draft} `}</Said></View>
      </View>
      <TextInput ref={input} testID="voice-input" value={coach.draft} onChangeText={coach.setDraft} placeholder="Or type it here" placeholderTextColor={t.color.secondary}
        accessibilityLabel="Type to your coach" allowFontScaling={false} selectionColor={t.color.action} returnKeyType="send" multiline submitBehavior="submit" blurOnSubmit
        onFocus={() => { setFocused(true); if (coach.phase === 'listening') coach.open(); }} onBlur={() => setFocused(false)}
        onSubmitEditing={() => coach.send(coach.draft)} style={[typeStyles.body, s.input, size, tall ? s.inputTall : { paddingTop: (height - size.lineHeight) / 2 - voice.field.border }]} />
    </Animated.View>
  );
}

/* ---------------- suggestions and actions ---------------- */

export type Action = Readonly<{ id: string; label: string; /** For the narrow places beside a centred coach. */ short?: string; icon?: IconName; strong?: boolean; run: () => void }>;

/** The one or two things to do in this state. States that take a new request offer openers instead. */
export function actionsFor(coach: Coach): readonly Action[] {
  switch (coach.phase) {
    case 'thinking': return [{ id: 'cancel', label: 'Never mind', short: 'Stop', icon: 'x', run: coach.close }];
    case 'doing': return [{ id: 'undo', label: 'Stop and undo', short: 'Undo', icon: 'undo-2', run: coach.undo }];
    case 'done': return [
      { id: 'undo', label: 'Undo', icon: 'undo-2', run: coach.undo },
      { id: 'keep', label: 'Keep it', short: 'Keep', icon: 'check', strong: true, run: coach.close },
    ];
    case 'offline': return [{ id: 'retry', label: 'Try again', icon: 'rotate-cw', strong: true, run: coach.retry }, { id: 'keep', label: 'Later', run: coach.close }];
    default: return [];
  }
}

export const takesOpeners = (coach: Coach) => !actionsFor(coach).length;

export function Openers({ coach, inset }: { coach: Coach; inset: number }) {
  // With the microphone off, the way to turn it on comes first. On the web sample there are no Settings to open, so it simply comes back on.
  const settings: Action | null = coach.mic === 'off' && coach.phase === 'ready'
    ? { id: 'settings', label: 'Open Settings', icon: 'settings', run: () => { if (Platform.OS !== 'web') void Linking.openSettings().catch(() => undefined); coach.allowMic(); } } : null;
  const shift = settings ? 1 : 0;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" testID="voice-suggestions" style={s.openers}
      contentContainerStyle={[s.openersContent, { paddingHorizontal: inset }]}>
      {settings ? <Dealt index={0}><Chip action={settings} testID="voice-open-settings" /></Dealt> : null}
      {coach.openers.map((id: IntentId, index: number) => (
        <Dealt key={id} index={index + shift}>
          <Chip action={{ id, label: intentById(id).opener, run: () => coach.choose(id) }} testID={`voice-suggestion-${index + 1}`} />
        </Dealt>
      ))}
    </ScrollView>
  );
}

function Dealt({ index, children }: { index: number; children: ReactNode }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(1);
  useLayoutEffect(() => {
    if (reduce) return;
    p.value = 0;
    p.value = withDelay(index * 60, withSpring(1, voice.motion.soft));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - p.value) * 60 }, { rotate: `${(1 - p.value) * 5}deg` }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export function Chip({ action, grow, testID }: { action: Action; grow?: boolean; testID?: string }) {
  const { compact, large } = useFlowEnv();
  // Two actions side by side on a small phone with large words: the words matter more than the glyph.
  const glyph = action.icon && !(grow && compact && large);
  return (
    <Pressable testID={testID ?? `voice-${action.id}`} accessibilityRole="button" accessibilityLabel={action.label} onPress={() => { haptic('selection'); action.run(); }}
      style={({ pressed }) => [s.chip, action.strong ? s.chipStrong : null, grow ? s.flex : null, pressed && (action.strong ? s.chipStrongPressed : s.chipPressed)]}>
      {glyph && action.icon ? <Icon name={action.icon} size="notice" color={action.strong ? t.color.onAction : t.color.ink} /> : null}
      <Said role="bodyStrong" numberOfLines={1} style={action.strong ? s.chipStrongText : null}>{action.label}</Said>
    </Pressable>
  );
}

/* ---------------- after closing ---------------- */

/** A change stays undoable after the coach has closed: a small note beside the coach, on the page it changed. */
export function ChangeNote({ mark, onUndo, onClose }: { mark: string; onUndo: () => void; onClose: () => void }) {
  return (
    <View style={s.note} testID="voice-note">
      <Said role="meta" style={s.noteText}>{mark}</Said>
      <Pressable testID="voice-note-undo" accessibilityRole="button" accessibilityLabel={`Undo. ${mark}`} onPress={() => { haptic('selection'); onUndo(); }} style={({ pressed }) => [s.noteAction, pressed && s.chipPressed]}>
        <Icon name="undo-2" size="inline" color={t.color.action} />
        <Said role="bodyStrong" tone="action">Undo</Said>
      </Pressable>
      <Pressable testID="voice-note-close" accessibilityRole="button" accessibilityLabel="Hide this note" onPress={onClose} style={({ pressed }) => [s.noteClose, pressed && s.chipPressed]}>
        <Icon name="x" size="notice" color={t.color.secondary} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  bubble: {
    paddingHorizontal: voice.bubble.paddingX, paddingTop: voice.bubble.paddingTop, paddingBottom: voice.bubble.paddingBottom, gap: voice.bubble.gap,
    borderRadius: voice.bubble.radius, borderCurve: 'continuous', backgroundColor: voice.color.cream, boxShadow: voice.shadow.bubble,
  },
  /** The words on their way out are cut at the bubble's edge, so a bubble that gets shorter never spills them. */
  said: { overflow: 'hidden', marginBottom: -voice.bubble.paddingBottom, paddingBottom: voice.bubble.paddingBottom, marginHorizontal: -voice.bubble.paddingX, paddingHorizontal: voice.bubble.paddingX },
  body: { gap: voice.bubble.gap },
  bubbleYours: { ...StyleSheet.absoluteFill, borderRadius: voice.bubble.radius, borderCurve: 'continuous', backgroundColor: t.color.selection },
  bubbleShort: { paddingTop: voice.frame.top, paddingBottom: voice.frame.top, gap: voice.frame.hair },
  head: { flexDirection: 'row', alignItems: 'center', gap: voice.frame.tight, paddingRight: voice.close.size * 2 },
  headIcon: { flexShrink: 0 },
  liveDot: { width: voice.dots.size, height: voice.dots.size, borderRadius: voice.dots.size, backgroundColor: voice.color.live },
  tail: { position: 'absolute', bottom: -voice.tail.height + 1 },
  tailRight: { right: voice.tail.right },
  tailTint: { position: 'absolute', top: 0 },
  tailCentre: { left: 0, right: 0, alignItems: 'center' },
  close: {
    position: 'absolute', top: voice.close.top, right: voice.close.inset, width: voice.close.size, height: voice.close.size, borderRadius: voice.close.size,
    alignItems: 'center', justifyContent: 'center',
  },
  corner: { position: 'absolute', top: 0, left: 0, right: 0 },
  cornerShort: { top: voice.close.lift },
  sound: { right: voice.close.inset + voice.close.size },
  quote: { minHeight: voice.quote.height, marginVertical: voice.quote.pull, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: voice.frame.tight },
  quotePressed: { opacity: flow.opacity.pressed },
  quoteText: { flexShrink: 1 },
  closePressed: { backgroundColor: t.color.line },
  why: { minHeight: voice.close.size, justifyContent: 'center', alignSelf: 'flex-start' },
  words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: voice.bubble.wordGap },
  dots: { flexDirection: 'row', alignItems: 'center', gap: voice.dots.gap, paddingVertical: voice.frame.hair },
  dot: { width: voice.dots.size, height: voice.dots.size, borderRadius: voice.dots.size, backgroundColor: t.color.line },
  dotFill: { ...StyleSheet.absoluteFill, borderRadius: voice.dots.size, backgroundColor: t.color.action },

  field: {
    flex: 1, minWidth: 0, borderRadius: voice.field.radius, borderCurve: 'continuous', borderWidth: voice.field.border,
    borderColor: t.color.controlBorder, backgroundColor: voice.color.surface, overflow: 'hidden',
  },
  measure: { position: 'absolute', top: 0, left: voice.field.paddingX, right: voice.field.paddingX, opacity: t.opacity.hidden },
  fieldFocused: { borderColor: t.color.ink, boxShadow: `inset 0 0 0 ${t.stroke.control}px ${t.color.ink}` },
  /** Long words scroll inside the box and never run into its edge. */
  inputTall: { marginVertical: voice.field.paddingY - voice.field.border, paddingTop: t.space.s0 },
  input: { color: t.color.ink, paddingHorizontal: voice.field.paddingX, paddingBottom: t.space.s0, textAlignVertical: 'top', resize: 'none', minWidth: 0, height: '100%', outlineWidth: 0, outlineStyle: 'none' } as object,

  openers: { flexGrow: 0 },
  openersContent: { gap: voice.chip.gap, alignItems: 'center' },
  chip: {
    height: voice.chip.height, paddingHorizontal: voice.chip.paddingX, borderRadius: voice.chip.radius, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: voice.chip.gap, backgroundColor: voice.color.surface, boxShadow: voice.shadow.card,
  },
  chipPressed: { backgroundColor: t.color.selection },
  chipStrong: { backgroundColor: t.color.action, boxShadow: voice.shadow.live },
  chipStrongPressed: { backgroundColor: t.color.actionPressed },
  chipStrongText: { color: t.color.onAction },

  note: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', maxWidth: '100%', minHeight: voice.note.minHeight, borderRadius: voice.note.radius, borderCurve: 'continuous',
    paddingLeft: voice.note.paddingLeft, paddingRight: voice.note.paddingRight, backgroundColor: voice.color.cream, boxShadow: voice.shadow.raised,
  },
  noteText: { flexShrink: 1 },
  noteAction: { minHeight: voice.close.size, paddingHorizontal: voice.frame.top, borderRadius: voice.note.radius, flexDirection: 'row', alignItems: 'center', gap: voice.frame.hair },
  noteClose: { width: voice.close.size, height: voice.close.size, borderRadius: voice.close.size, alignItems: 'center', justifyContent: 'center' },
});
