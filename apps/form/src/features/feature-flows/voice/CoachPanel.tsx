// The coach's sheet: a pale surface that rises over the bottom of the page and leaves the thing being changed in view.
// From the top: what is happening, the words, then the answers as large buttons, then the text box beside the coach.
// Choices sit directly under the coach's words, where people are already looking.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { typeStyles, type TypeRole } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { fadeTiming, haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { intentById, type IntentId } from './model';
import { canSpeak } from './speech';
import { flow, grounds, lettering, t, voice } from './tokens';
import { Arrive, Turn } from './turn';
import { Glyph, keysFor, On, Say, stateOf, useCapped, type SayProps } from './ui';
import type { Coach, Phase } from './useCoach';

/** Text on the sheet: it grows with the text size up to the display cap, so the page stays in view. */
function Said({ role = 'body', style, ...rest }: SayProps) {
  const size = useCapped(role);
  return <Say role={role} fixed {...rest} style={[size, style]} />;
}

const STATUS: Record<Phase, string> = {
  rest: '', ready: 'Your coach', listening: 'Listening', thinking: 'Thinking', doing: 'Changing it now', done: 'Done', answer: 'Your coach', undone: 'Put back', offline: 'You’re offline',
};
const STATUS_ICON: Partial<Record<Phase, IconName>> = { listening: 'mic', done: 'check', undone: 'undo-2', offline: 'wifi-off' };
const SHEET_ID: Partial<Record<Phase, string>> = {
  ready: 'voice-ready', listening: 'voice-listening', thinking: 'voice-thinking', doing: 'voice-doing', done: 'voice-done', answer: 'voice-answer', undone: 'voice-undone', offline: 'voice-offline',
};
const CLOSE_LABEL: Partial<Record<Phase, string>> = { listening: 'Stop listening. Nothing changes.', thinking: 'Stop. Nothing changes.', doing: 'Stop and put it back' };

/* ---------------- the sheet ---------------- */

/** Grows out of the bottom row to the height its words need, and follows them as they change. */
export function CoachSheet({ coach, short, foot, bottom, onHeight }: {
  coach: Coach; short: boolean;
  /** Height of the row with the text box, which stands on this sheet. */
  foot: number; bottom: number; onHeight: (height: number) => void;
}) {
  const reduce = useReduceMotion();
  const { compact, height: screen } = useFlowEnv();
  const { top: notch } = useSafeAreaInsets();
  /** Never taller than the screen: past this, what it says scrolls inside it. */
  const most = screen - notch - bottom - foot - voice.frame.top;
  const [over, setOver] = useState(false);
  const { phase, reply } = coach;
  const status = phase === 'done' && reply?.view ? 'answer' : phase === 'ready' && coach.pausing ? 'ready' : phase;
  const tall = useSharedValue(0);
  const first = useRef(true);
  const settle = (full: number) => {
    if (!(full > 0)) return;
    const height = most > 0 ? Math.min(full, most) : full;
    setOver(height < full);
    onHeight(height);
    if (reduce) tall.value = first.current ? height : withTiming(height, fadeTiming(true));
    else tall.value = withSpring(height, voice.motion.sheet);
    first.current = false;
  };
  /* On a keyboard the sheet starts at its top, and a button that has gone never leaves the person nowhere. */
  const top = useRef<View | null>(null);
  const scroll = useRef<ScrollView | null>(null);
  useEffect(() => { scroll.current?.scrollTo?.({ y: 0, animated: false }); }, [phase, reply]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const at = document.activeElement;
    if (at === document.body || at?.getAttribute('data-testid') === 'voice-disc' && phase !== 'thinking') (top.current as unknown as HTMLElement | null)?.focus?.({ preventScroll: true });
  }, [phase, reply]);
  const risen = useAnimatedStyle(() => ({ height: tall.value + foot }));
  return (
    <On ground="paper">
      <Animated.View testID={SHEET_ID[phase]} accessibilityViewIsModal={false} style={[s.sheet, { bottom }, risen]}>
        <ScrollView ref={scroll} scrollEnabled={over} showsVerticalScrollIndicator={over} keyboardShouldPersistTaps="handled" style={[s.within, { bottom: foot }]}>
          <View style={[s.content, { paddingHorizontal: compact ? voice.sheet.paddingXCompact : voice.sheet.paddingX }]} onLayout={(event) => settle(event.nativeEvent.layout.height)}>
            <View ref={top} tabIndex={-1} style={[s.head, s.quiet]}>
              {STATUS_ICON[status] ? <Glyph name={STATUS_ICON[status]!} size="notice" tone="good" /> : null}
              <Said role="bodyStrong" tone="soft" accessibilityLiveRegion="polite" style={s.flex}>{STATUS[status]}</Said>
              {canSpeak() ? <SoundButton coach={coach} /> : null}
              <CloseButton coach={coach} />
            </View>
            <Body coach={coach} short={short} />
            <Choices coach={coach} short={short} />
          </View>
        </ScrollView>
        {/* The text box stands on this strip, so nothing shows through behind it while the sheet grows. */}
        <View style={[s.foot, { height: foot }]} />
      </Animated.View>
    </On>
  );
}

/** Whether the coach reads its replies aloud as well as showing them. */
function SoundButton({ coach }: { coach: Coach }) {
  return (
    <Pressable testID="voice-sound" accessibilityRole="switch" accessibilityLabel="Read replies aloud" {...stateOf({ checked: coach.sound })} {...keysFor(coach.toggleSound)} onPress={() => { haptic('selection'); coach.toggleSound(); }}
      style={({ pressed }) => [s.small, pressed && s.smallPressed]}>
      <Glyph name={coach.sound ? 'volume-2' : 'volume-x'} size="nav" tone={coach.sound ? 'ink' : 'soft'} />
    </Pressable>
  );
}
function CloseButton({ coach }: { coach: Coach }) {
  return (
    <Pressable testID="voice-close" accessibilityRole="button" accessibilityLabel={CLOSE_LABEL[coach.phase] ?? 'Close the coach'} onPress={() => { haptic('selection'); coach.dismiss(); }}
      style={({ pressed }) => [s.small, s.closeEdge, pressed && s.smallPressed]}>
      <Glyph name="x" />
    </Pressable>
  );
}

/* ---------------- the words ---------------- */

function Body({ coach, short }: { coach: Coach; short: boolean }) {
  const { phase, reply } = coach;
  const { large } = useFlowEnv();
  /** Large words on a short screen: the hints step aside so the page being changed keeps its room. */
  const tight = short && large;
  const lead: TypeRole = short || large ? 'button' : 'sectionTitle';
  const line = useCapped(lead).lineHeight;
  // What they typed or tapped needs no reading back once it is done; what was heard might have been misheard.
  const quote = coach.asked && (coach.byVoice || phase !== 'done') ? <Quote coach={coach} lines={1} /> : null;
  if (phase === 'listening') {
    // Room for a whole sentence from the start, so the sheet and its cross stay still while words arrive.
    const room = { minHeight: line * (tight ? 2 : 3) };
    return coach.words.length ? <View style={room}><Words words={coach.words} role={lead} /></View> : (
      <View style={[s.body, room]}>
        <Said role={lead}>{coach.greeting}</Said>
        {tight ? null : <Said role="meta" tone="soft">Just talk. The microphone is only on while this says Listening.</Said>}
      </View>
    );
  }
  if (phase === 'ready') {
    return coach.mic === 'off' ? (
      <View style={s.body}>
        <Said role={lead} testID="voice-denied">I can’t hear you, but I can read.</Said>
        <Said role="meta" tone="soft">{tight ? 'The microphone is off for this app.' : 'The microphone is off for this app. Type below, or turn it on in Settings.'}</Said>
      </View>
    ) : <View style={s.body}><Said role={lead}>{coach.greeting}</Said></View>;
  }
  if (phase === 'offline') {
    return (
      <View style={s.body}>
        <Said role={lead}>I’ve kept your words.</Said>
        {quote}
        <Said role="meta" tone="soft">I need a connection to help. Your workout still works without me.</Said>
      </View>
    );
  }
  const say = phase === 'thinking' ? `${reply?.lookingSay ?? 'Thinking it over'}…` : phase === 'doing' ? stepWords(coach) : phase === 'undone' ? reply?.undoneSay ?? 'Back to how it was.' : reply?.headline ?? '';
  const settled = phase === 'done' || phase === 'answer';
  // Once there are other good answers to offer, the reason steps aside for them.
  const why = settled && !(phase === 'done' && reply?.instead?.length) && !(tight && phase === 'answer' && !reply?.calm && reply?.offers) ? reply?.why : null;
  return (
    <View style={s.body}>
      <Turn face={say}>
        <Said role={lead} accessibilityRole={settled ? 'header' : undefined} accessibilityLiveRegion="polite" testID={settled ? 'voice-answer-headline' : undefined}>{say}</Said>
      </Turn>
      {phase === 'doing' && reply ? <Marks total={reply.steps.length} landed={coach.landed} /> : null}
      {why ? (phase === 'done' ? <Why text={why} folded={tight} /> : <Said role={reply?.calm ? 'body' : 'meta'} tone={reply?.calm ? 'ink' : 'soft'}>{why}</Said>) : null}
      {phase !== 'undone' && !tight && !(short && settled) ? quote : null}
    </View>
  );
}

/** A step is said as done only once it is on the page. */
const stepWords = ({ reply, step, landed }: Coach) => { const now = reply?.steps[Math.max(0, step)]; return (landed <= step ? now?.before : null) ?? now?.say ?? ''; };

/** What the coach heard. A tap puts the words in the text box to be corrected, and takes back anything done about them. */
function Quote({ coach, lines }: { coach: Coach; lines: number }) {
  return (
    <Pressable testID="voice-question" accessibilityRole="button" accessibilityLabel={`You said: ${coach.asked}`} accessibilityHint="Lets you correct it" onPress={() => { haptic('selection'); coach.correct(); }}
      style={({ pressed }) => [s.quote, pressed && s.dim]}>
      <Said role="meta" tone="soft" numberOfLines={lines} style={s.shrink}>{`You: “${coach.asked}”`}</Said>
      <Glyph name="pencil" size="inline" tone="action" />
    </Pressable>
  );
}

/** The coach's reason. On a short screen with large words it opens on demand, so the change itself stays in view. */
function Why({ text, folded }: { text: string; folded: boolean }) {
  const [open, setOpen] = useState(false);
  if (!folded || open) return <Said role="meta" tone="soft">{text}</Said>;
  return (
    <Pressable testID="voice-why" accessibilityRole="button" accessibilityLabel="Why?" {...stateOf({ expanded: false })} onPress={() => { haptic('selection'); setOpen(true); }} style={s.why}>
      <Said role="bodyStrong" tone="action">Why?</Said>
    </Pressable>
  );
}

/** What has been heard. Each word comes up into its line as it is said. */
function Words({ words, role }: { words: readonly string[]; role: TypeRole }) {
  return (
    <View style={s.words} accessible accessibilityLabel={words.join(' ')} testID="voice-partial">
      {words.map((word, index) => <Arrive key={`${index}-${word}`}><Said role={role}>{word}</Said></Arrive>)}
    </View>
  );
}

/** One short line per change: it fills as that change lands on the page. */
function Marks({ total, landed }: { total: number; landed: number }) {
  return (
    <View style={s.marks} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: landed }} accessibilityLabel={`${landed} of ${total} changes made`}>
      {Array.from({ length: total }, (_unused, index) => <Mark key={index} on={index < landed} />)}
    </View>
  );
}
function Mark({ on }: { on: boolean }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => { p.value = reduce ? withTiming(on ? 1 : 0, fadeTiming(true)) : withSpring(on ? 1 : 0, voice.motion.soft); }, [on, reduce, p]);
  const fill = useAnimatedStyle(() => ({ transformOrigin: 'left', transform: [{ scaleX: p.value }] }));
  return <View style={s.mark}><Animated.View style={[s.markFill, fill]} /></View>;
}

/* ---------------- the choices ---------------- */

type Action = Readonly<{ id: string; label: string; icon?: IconName; kind: 'strong' | 'back' | 'quiet'; run: () => void }>;

/** Opens the phone, ready to dial. Which number to call depends on where the person is, so they enter it. */
const openPhone = () => { void Linking.openURL('tel:').catch(() => undefined); };

/** The one or two things to do in this state. */
function actionsFor(coach: Coach): readonly Action[] {
  const { reply } = coach;
  // Someone who paused can always go straight back, whatever they have asked since. Not while they are unwell.
  const on: Action = { id: 'carry-on', label: 'Carry on', icon: 'play', kind: 'strong', run: coach.goOn };
  switch (coach.phase) {
    case 'answer': {
      if (reply?.urgent) return [{ id: 'call', label: 'Open the phone', kind: 'strong', run: openPhone }];
      const { lead } = reply ?? {};
      if (lead) return [{ id: 'lead', label: intentById(lead).opener, kind: 'strong', run: () => coach.choose(lead) }];
      return coach.paused ? [{ ...on, kind: 'quiet' }] : [];
    }
    case 'undone': return coach.paused ? [on] : [];
    case 'ready': return coach.pausing ? [{ id: 'carry-on', label: 'I’m fine, carry on', icon: 'play', kind: 'strong', run: coach.goOn }] : [];
    case 'thinking': return [{ id: 'cancel', label: 'Never mind', icon: 'x', kind: 'quiet', run: coach.close }];
    case 'doing': return [{ id: 'undo', label: 'Stop and put back', icon: 'undo-2', kind: 'back', run: coach.undo }];
    case 'done': return coach.reply?.view ? [{ id: 'undo', label: coach.reply.view, icon: 'undo-2', kind: 'quiet', run: coach.undo }] : [{ id: 'undo', label: 'Put back', icon: 'undo-2', kind: 'back', run: coach.undo }, coach.paused ? on : { id: 'keep', label: 'Keep it', icon: 'check', kind: 'strong', run: coach.close }];
    case 'offline': return [{ id: 'keep', label: 'Later', kind: 'quiet', run: coach.close }, { id: 'retry', label: 'Try again', icon: 'rotate-cw', kind: 'strong', run: coach.retry }];
    default: return [];
  }
}

function Choices({ coach, short }: { coach: Coach; short: boolean }) {
  const { phase, reply } = coach;
  const { compact, large } = useFlowEnv();
  const [more, setMore] = useState(false);
  const list = phase === 'done' ? reply?.instead ?? [] : phase === 'ready' || phase === 'listening' || phase === 'answer' || phase === 'undone' ? coach.openers : [];
  useEffect(() => { setMore(false); }, [phase, reply]);
  const actions = actionsFor(coach);
  // Short names stand side by side even on a narrow screen.
  const brief = list.every((id) => intentById(id).opener.length <= voice.option.brief);
  const single = large || (compact && !brief);
  // With the microphone off, the way to turn it on comes first. On the web sample there are no Settings to open, so it simply comes back on.
  const settings = coach.mic === 'off' && phase === 'ready';
  // After Put back, two are enough, so what came back stays in view.
  const caring = !!reply?.calm && !large;
  const most = caring ? voice.option.shown : short || phase === 'listening' || phase === 'undone' || large ? voice.option.shownShort : voice.option.shown;
  const shown = more ? list : list.slice(0, settings ? 1 : most);
  const rest = list.length - shown.length;
  const label = shown.length === 1 && !rest && !settings ? 'Tap it, or say it your way' : large ? (phase === 'done' ? 'Or this' : 'Pick one') : phase === 'done' ? 'Or try this instead' : phase === 'answer' && reply?.offers ? 'Pick one, or say it your way' : phase === 'undone' ? 'Something else?' : 'Tap one, or say it your way';
  // On a short screen the actions matter more than the alternatives, which can still be asked for.
  const offer = shown.length > 0 && !(short && large && (phase === 'done' || !!reply?.urgent));
  const does = actions.length ? <View style={s.actions}>{actions.map((action) => <ActionButton key={action.id} action={action} />)}</View> : null;
  // Carrying on is always there, but what they asked about comes first.
  const last = phase === 'answer' && coach.paused && !reply?.lead && !reply?.urgent;
  return (
    <>
      {last ? null : does}
      {offer ? (
        <View style={s.group}>
          {short && large && phase === 'done' ? null : (
            <View style={s.label}>
              <Said style={s.flex}>{label}</Said>
              {rest > 0 ? <Pressable testID="voice-more" accessibilityRole="button" accessibilityLabel="More ideas" style={s.more} onPress={() => { haptic('selection'); setMore(true); }}><Said role="bodyStrong" tone="action">More</Said></Pressable> : null}
            </View>
          )}
          <View testID="voice-suggestions" style={[s.options, single && phase !== 'done' ? s.stack : null]}>
            {settings ? <Option key="settings" index={0} testID="voice-open-settings" label="Open Settings" detail="Turn the microphone on" full={single}
              onPress={() => { if (Platform.OS !== 'web') void Linking.openSettings().catch(() => undefined); coach.allowMic(); }} /> : null}
            {shown.map((id: IntentId, index: number) => {
              const intent = intentById(id);
              return <Option key={`${phase === 'done' ? 'instead' : 'ask'}:${id}`} index={index + (settings ? 1 : 0)} testID={`voice-suggestion-${index + 1}`} label={intent.opener} detail={short || coach.pausing || phase === 'done' ? undefined : intent.detail} full={(single && phase !== 'done') || shown.length === 1 && !settings}
                onPress={() => (phase === 'done' ? coach.instead(id) : coach.choose(id))} />;
            })}
          </View>
        </View>
      ) : null}
      {last ? does : null}
    </>
  );
}

/** One suggested answer: a large, plainly tappable button. */
function Option({ index, label, detail, full, onPress, testID }: { index: number; label: string; detail?: string; full: boolean; onPress: () => void; testID: string }) {
  const o = voice.option;
  return (
    <Arrive index={index} style={full ? s.optionFull : s.optionHalf}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={detail ? `${label}. ${detail}` : label} onPress={() => { haptic('selection'); onPress(); }}
        style={({ pressed }) => [s.option, detail ? null : s.optionPlain, { backgroundColor: pressed ? o.fillPressed : o.fill }]}>
        <Said role="bodyStrong" tone="action" style={detail ? null : s.centre}>{label}</Said>
        {detail ? <Said role="meta" tone="soft">{detail}</Said> : null}
      </Pressable>
    </Arrive>
  );
}

function ActionButton({ action }: { action: Action }) {
  const strong = action.kind === 'strong';
  const { compact, large } = useFlowEnv();
  const look = strong ? s.actionStrong : action.kind === 'back' ? s.actionBack : s.actionQuiet;
  const held = strong ? s.actionStrongPressed : action.kind === 'back' ? s.actionBackPressed : s.actionQuietPressed;
  return (
    <Pressable testID={`voice-${action.id}`} accessibilityRole="button" accessibilityLabel={action.label} onPress={() => { haptic('selection'); action.run(); }}
      style={({ pressed }) => [s.action, look, pressed && held]}>
      {action.icon && !(compact && large) ? <Icon name={action.icon} size="notice" color={strong ? voice.color.onAction : voice.color.pine} /> : null}
      <Said role="button" numberOfLines={1} style={strong ? s.onAction : null}>{action.label}</Said>
    </Pressable>
  );
}

/* ---------------- text box ---------------- */

/**
 * The text box is there whenever the coach is open, and grows upwards to three lines so a whole request can be read.
 * The coach button beside it becomes Send as soon as there are words. `onGrow` says how much taller than one line it is.
 */
export function TalkField({ coach, onGrow }: { coach: Coach; onGrow: (extra: number) => void }) {
  const size = useCapped('body');
  const { compact, large } = useFlowEnv();
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(0);
  const input = useRef<TextInput | null>(null);
  useEffect(() => { if (coach.focus) input.current?.focus(); }, [coach.focus]);
  const tall = text > size.lineHeight * 1.5;
  const height = Math.max(voice.field.height, Math.min(text, size.lineHeight * voice.field.lines) + voice.field.paddingY * 2);
  const inset = { paddingHorizontal: compact ? voice.field.paddingXCompact : voice.field.paddingX };
  useLayoutEffect(() => { onGrow(height - voice.field.height); }, [height, onGrow]);
  useEffect(() => () => onGrow(0), [onGrow]);
  return (
    <View style={[s.field, { height }, focused && s.fieldFocused]} testID="voice-composer">
      {/* Unseen copy of the words, set like the box: it says how tall the box has to be, whatever the typeface. */}
      <View style={[s.measure, inset]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View onLayout={(event) => setText(event.nativeEvent.layout.height)}><Said role="body">{`${coach.draft} `}</Said></View>
      </View>
      <TextInput ref={input} testID="voice-input" value={coach.draft} onChangeText={coach.setDraft} placeholder={compact && large ? 'Type' : 'Or type here'} placeholderTextColor={grounds.paper.soft}
        accessibilityLabel="Type to your coach" allowFontScaling={false} selectionColor={voice.color.action} returnKeyType="send" multiline submitBehavior="submit" blurOnSubmit
        onFocus={() => { setFocused(true); if (coach.phase === 'listening') coach.open(); }} onBlur={() => setFocused(false)}
        onSubmitEditing={() => coach.send(coach.draft)} style={[typeStyles.body, lettering.text, s.input, size, inset, tall ? s.inputTall : { paddingTop: (height - size.lineHeight) / 2 - voice.field.border }]} />
    </View>
  );
}

/** What stands on the sheet reads as ink on paper. */
export const OnSheet = ({ children }: { children: ReactNode }) => <On ground="paper">{children}</On>;

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  dim: { opacity: flow.opacity.pressed },
  sheet: {
    position: 'absolute', left: 0, right: 0, overflow: 'hidden', borderTopLeftRadius: voice.sheet.radius, borderTopRightRadius: voice.sheet.radius, borderCurve: 'continuous',
    backgroundColor: voice.color.paper, boxShadow: voice.shadow.sheet,
  },
  within: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { paddingTop: voice.sheet.paddingTop, paddingBottom: voice.sheet.bottom, gap: voice.sheet.gap },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: voice.color.paper },
  head: { minHeight: voice.sheet.headHeight, flexDirection: 'row', alignItems: 'center', gap: voice.frame.tight, marginBottom: -voice.sheet.gap },
  /** The place the keyboard starts from, not something to press, so it shows no ring. */
  quiet: { outlineStyle: 'none' } as object,
  small: { width: voice.sheet.headHeight, height: voice.sheet.headHeight, borderRadius: voice.sheet.headHeight, alignItems: 'center', justifyContent: 'center' },
  smallPressed: { backgroundColor: grounds.paper.pressed },
  closeEdge: { marginRight: -voice.frame.tight, marginLeft: -voice.frame.tight },
  body: { gap: voice.frame.hair },
  quote: { minHeight: voice.quote.height, marginVertical: voice.quote.pull, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: voice.frame.tight },
  why: { minHeight: voice.sheet.headHeight, justifyContent: 'center', alignSelf: 'flex-start' },
  words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: voice.wordGap },
  marks: { flexDirection: 'row', gap: voice.mark.gap, paddingVertical: voice.frame.tight },
  mark: { flex: 1, height: voice.mark.high, borderRadius: voice.mark.high, overflow: 'hidden', backgroundColor: grounds.paper.raisedStrong },
  markFill: { ...StyleSheet.absoluteFill, borderRadius: voice.mark.high, backgroundColor: voice.color.action },

  group: { gap: voice.frame.tight },
  label: { flexDirection: 'row', alignItems: 'center', gap: voice.frame.tight, marginTop: voice.frame.hair },
  more: { minWidth: voice.round.size, minHeight: voice.round.size, marginVertical: -voice.frame.top, alignItems: 'flex-end', justifyContent: 'center' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: voice.option.gap },
  stack: { flexDirection: 'column', flexWrap: 'nowrap' },
  optionHalf: { flexGrow: 1, flexBasis: '45%', minWidth: 0 },
  optionFull: { alignSelf: 'stretch', flexGrow: 1 },
  option: { flexGrow: 1, minHeight: voice.option.minHeight, borderRadius: voice.option.radius, borderCurve: 'continuous', paddingHorizontal: voice.option.paddingX, paddingVertical: voice.option.paddingY, justifyContent: 'center', borderWidth: voice.option.border, borderColor: voice.option.edge },
  centre: { textAlign: 'center' },
  optionPlain: { minHeight: voice.option.minHeightPlain, alignItems: 'center' },
  actions: { flexDirection: 'row', gap: voice.action.gap, marginTop: voice.frame.hair },
  action: {
    flex: 1, minWidth: 0, height: voice.action.height, borderRadius: voice.action.radius, borderCurve: 'continuous', paddingHorizontal: voice.frame.tight, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: voice.action.gap,
  },
  actionStrong: { backgroundColor: voice.color.action },
  actionStrongPressed: { backgroundColor: voice.color.actionPressed },
  actionBack: { backgroundColor: voice.color.brass },
  actionBackPressed: { backgroundColor: voice.color.brassPressed },
  actionQuiet: { backgroundColor: grounds.paper.raised },
  actionQuietPressed: { backgroundColor: grounds.paper.pressed },
  onAction: { color: voice.color.onAction },

  field: {
    flex: 1, minWidth: 0, borderRadius: voice.field.radius, borderCurve: 'continuous', borderWidth: voice.field.border, borderColor: voice.color.fieldLine, backgroundColor: voice.color.field, overflow: 'hidden',
  },
  measure: { position: 'absolute', top: 0, left: 0, right: 0, opacity: t.opacity.hidden },
  fieldFocused: { borderColor: voice.color.action, boxShadow: `inset 0 0 0 ${voice.field.border}px ${voice.color.action}` },
  /** Long words scroll inside the box and never run into its edge. */
  inputTall: { marginVertical: voice.field.paddingY - voice.field.border, paddingTop: voice.none },
  input: { color: voice.color.pine, paddingBottom: voice.none, textAlignVertical: 'top', resize: 'none', minWidth: 0, height: '100%', outlineWidth: 0, outlineStyle: 'none' } as object,
});
