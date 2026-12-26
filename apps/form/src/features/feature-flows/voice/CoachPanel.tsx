// The open conversation: one speech bubble above the coach, the always-present text box beside it, and the
// row of suggestions or actions where the tabs were. The bubble is a paper card that turns over when the
// speaker changes: soft green while it holds the person's words, warm cream when the coach is talking.
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { typeStyles, type TypeRole } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { fadeTiming, haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv, type TProps } from '../kit';
import { intentById, type IntentId } from './model';
import { lettering, t, voice } from './tokens';
import { Turn } from './turn';
import type { Coach, Phase } from './useCoach';

/** Text in the fixed conversation: it grows with the text size up to the display cap, so the page stays in view. */
export function useSaidStyle(role: TypeRole) {
  const { fontScale } = useFlowEnv();
  const by = Math.min(Math.max(fontScale, 1), voice.textCap);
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
  return (
    <Animated.View onLayout={onLayout} style={grown} testID={BUBBLE_ID[phase]}>
      <Turn face={yours ? 'you' : 'coach'}>
        <View style={[s.bubble, yours ? s.bubbleYours : null, short ? s.bubbleShort : null]}>
          <View style={s.head}>
            {STATUS_ICON[phase] ? <View style={s.headIcon}><Icon name={STATUS_ICON[phase]!} size="inline" color={t.color.ink} /></View> : null}
            {phase === 'listening' ? <View style={s.liveDot} /> : null}
            <Said role="caption" tone="secondary" accessibilityLiveRegion="polite" style={s.flex}>{STATUS[phase]}</Said>
          </View>
          {yours ? <Words words={coach.words} role={short ? 'button' : 'sectionTitle'} /> : <View style={s.said}><Turn face={phase}><View style={s.body}><Body coach={coach} short={short} /></View></Turn></View>}
          {extra ?? null}
          <CloseButton coach={coach} />
        </View>
        <View style={[s.tail, tail === 'right' ? s.tailRight : s.tailCentre]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={voice.tail.width} height={voice.tail.height} viewBox="0 0 30 20">
            <Path d={tail === 'right' ? 'M0 0 C8 2 16 8 22 20 C24 12 25 6 30 0 Z' : 'M0 0 C6 4 12 12 15 20 C18 12 24 4 30 0 Z'} fill={yours ? t.color.selection : voice.color.cream} />
          </Svg>
        </View>
      </Turn>
    </Animated.View>
  );
}

function CloseButton({ coach }: { coach: Coach }) {
  return (
    <Pressable testID="voice-close" accessibilityRole="button" accessibilityLabel={CLOSE_LABEL[coach.phase] ?? 'Close the coach'} onPress={() => { haptic('selection'); coach.close(); }}
      style={({ pressed }) => [s.close, pressed && s.closePressed]}>
      <Icon name="x" color={t.color.ink} />
    </Pressable>
  );
}

const BUBBLE_ID: Partial<Record<Phase, string>> = {
  ready: 'voice-ready', listening: 'voice-listening', thinking: 'voice-thinking', doing: 'voice-doing', done: 'voice-done', answer: 'voice-answer', undone: 'voice-undone', offline: 'voice-offline',
};
const CLOSE_LABEL: Partial<Record<Phase, string>> = { listening: 'Stop listening. Nothing changes.', thinking: 'Stop. Nothing changes.' };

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
        <Said role="meta" tone="secondary">Just talk. I’ll start when you stop.</Said>
      </>
    );
  }
  if (phase === 'ready') {
    return coach.mic === 'off' ? (
      <>
        <Said role={lead} testID="voice-denied">I can’t hear you, but I can read.</Said>
        <Said role="meta" tone="secondary">{tight ? `The microphone is off for ${lettering.name}.` : `The microphone is off for ${lettering.name}. Type to me below, or pick one.`}</Said>
      </>
    ) : (
      <>
        <Said role={lead}>{coach.greeting}</Said>
        {tight ? null : <Said role="meta" tone="secondary">Type it, pick one, or tap me and talk.</Said>}
      </>
    );
  }
  const quote = coach.asked ? <Said role="meta" tone="secondary" numberOfLines={1} testID="voice-question">{`You: “${coach.asked}”`}</Said> : null;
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
        <Dots total={reply.steps.length} at={coach.step} />
      </>
    );
  }
  if (phase === 'undone') return <Said role={lead} accessibilityLiveRegion="polite">{reply?.undoneSay ?? 'Back to how it was.'}</Said>;
  return (
    <>
      <Said role={lead} accessibilityRole="header" accessibilityLiveRegion="polite" testID="voice-answer-headline">{reply?.headline}</Said>
      {phase === 'done' ? <Why text={reply?.why ?? ''} folded={tight} /> : <Said role="meta" tone="secondary">{reply?.why}</Said>}
    </>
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

/** What has been heard. Each word lands with a small tilt, as if set down on the card. */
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
  const tilt = index % 2 ? 7 : -7;
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * -10 }, { rotate: `${(1 - p.value) * tilt}deg` }] }));
  return <Animated.View style={style}><Said role={role}>{word}</Said></Animated.View>;
}

/** One seed per change: it fills as that change lands on the page. */
function Dots({ total, at }: { total: number; at: number }) {
  return (
    <View style={s.dots} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: at }} accessibilityLabel={`Change ${at + 1} of ${total}`}>
      {Array.from({ length: total }, (_unused, index) => <Dot key={index} on={index <= at} />)}
    </View>
  );
}
function Dot({ on }: { on: boolean }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(0);
  useEffect(() => { p.value = on ? withDelay(reduce ? 0 : voice.motion.flight, reduce ? withTiming(1, fadeTiming(true)) : withSpring(1, voice.motion.hop)) : 0; }, [on, reduce, p]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scale: p.value }] }));
  return <View style={s.dot}><Animated.View style={[s.dotFill, fill]} /></View>;
}

/* ---------------- text box ---------------- */

/** The text box is there whenever the coach is open. The coach button beside it becomes Send as soon as there are words. */
export function TalkField({ coach }: { coach: Coach }) {
  const reduce = useReduceMotion();
  const size = useSaidStyle('body');
  const [focused, setFocused] = useState(false);
  const grow = useSharedValue(1);
  useLayoutEffect(() => {
    if (reduce) return;
    grow.value = 0;
    grow.value = withSpring(1, voice.motion.soft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const grown = useAnimatedStyle(() => ({ transformOrigin: 'right', transform: [{ scaleX: 0.35 + grow.value * 0.65 }] }));
  return (
    <Animated.View style={[s.field, focused && s.fieldFocused, grown]} testID="voice-composer">
      <TextInput testID="voice-input" value={coach.draft} onChangeText={coach.setDraft} placeholder="Or type it here" placeholderTextColor={t.color.secondary}
        accessibilityLabel="Type to your coach" allowFontScaling={false} selectionColor={t.color.action} returnKeyType="send" submitBehavior="submit"
        onFocus={() => { setFocused(true); if (coach.phase === 'listening') coach.open(); }} onBlur={() => setFocused(false)}
        onSubmitEditing={() => coach.send(coach.draft)} style={[typeStyles.body, s.input, size]} />
    </Animated.View>
  );
}

/* ---------------- suggestions and actions ---------------- */

export type Action = Readonly<{ id: string; label: string; icon?: IconName; strong?: boolean; run: () => void }>;

/** The one or two things to do in this state. States that take a new request offer openers instead. */
export function actionsFor(coach: Coach): readonly Action[] {
  switch (coach.phase) {
    case 'listening': return coach.words.length ? [{ id: 'cancel', label: 'Never mind', icon: 'x', run: coach.close }] : [];
    case 'thinking': return [{ id: 'cancel', label: 'Never mind', icon: 'x', run: coach.close }];
    case 'doing': return [{ id: 'undo', label: 'Stop and undo', icon: 'undo-2', run: coach.undo }];
    case 'done': return [
      { id: 'undo', label: 'Undo', icon: 'undo-2', run: coach.undo },
      { id: 'keep', label: 'Keep it', icon: 'check', strong: true, run: coach.close },
    ];
    case 'offline': return [{ id: 'retry', label: 'Try again', icon: 'rotate-cw', strong: true, run: coach.retry }, { id: 'keep', label: 'Later', run: coach.close }];
    default: return [];
  }
}

export const takesOpeners = (coach: Coach) => !actionsFor(coach).length;

export function Openers({ coach, inset }: { coach: Coach; inset: number }) {
  const extra: readonly Action[] = coach.mic === 'off' && coach.phase === 'ready' ? [{ id: 'settings', label: 'Open Settings', icon: 'settings', run: () => undefined }] : [];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" testID="voice-suggestions" style={s.openers}
      contentContainerStyle={[s.openersContent, { paddingHorizontal: inset }]}>
      {coach.openers.map((id: IntentId, index: number) => (
        <Dealt key={id} index={index}>
          <Chip action={{ id, label: intentById(id).opener, run: () => coach.choose(id) }} testID={`voice-suggestion-${index + 1}`} />
        </Dealt>
      ))}
      {extra.map((action, index) => <Dealt key={action.id} index={coach.openers.length + index}><Chip action={action} testID="voice-open-settings" /></Dealt>)}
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
  said: { overflow: 'hidden', marginHorizontal: -voice.bubble.paddingX, paddingHorizontal: voice.bubble.paddingX },
  body: { gap: voice.bubble.gap },
  bubbleYours: { backgroundColor: t.color.selection },
  bubbleShort: { paddingTop: voice.frame.top, paddingBottom: voice.frame.top, gap: voice.frame.hair },
  head: { flexDirection: 'row', alignItems: 'center', gap: voice.frame.tight, paddingRight: voice.close.size },
  headIcon: { flexShrink: 0 },
  liveDot: { width: voice.dots.size, height: voice.dots.size, borderRadius: voice.dots.size, backgroundColor: voice.color.live },
  tail: { position: 'absolute', bottom: -voice.tail.height + 1 },
  tailRight: { right: voice.tail.right },
  tailCentre: { left: 0, right: 0, alignItems: 'center' },
  close: {
    position: 'absolute', top: voice.close.inset, right: voice.close.inset, width: voice.close.size, height: voice.close.size, borderRadius: voice.close.size,
    alignItems: 'center', justifyContent: 'center',
  },
  closePressed: { backgroundColor: t.color.line },
  why: { minHeight: voice.close.size, justifyContent: 'center', alignSelf: 'flex-start' },
  words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: voice.bubble.wordGap },
  dots: { flexDirection: 'row', alignItems: 'center', gap: voice.dots.gap, paddingVertical: voice.frame.hair },
  dot: { width: voice.dots.size, height: voice.dots.size, borderRadius: voice.dots.size, backgroundColor: t.color.line },
  dotFill: { ...StyleSheet.absoluteFill, borderRadius: voice.dots.size, backgroundColor: t.color.action },

  field: {
    flex: 1, minWidth: 0, height: voice.field.height, justifyContent: 'center', borderRadius: voice.field.radius, borderCurve: 'continuous', borderWidth: voice.field.border,
    borderColor: t.color.controlBorder, backgroundColor: voice.color.surface, paddingHorizontal: voice.field.paddingX,
  },
  fieldFocused: { borderColor: t.color.ink, boxShadow: `inset 0 0 0 ${t.stroke.control}px ${t.color.ink}` },
  input: { color: t.color.ink, paddingVertical: t.space.s0, minWidth: 0, height: '100%', outlineWidth: 0, outlineStyle: 'none' } as object,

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
