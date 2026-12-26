import { useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef, useState, type Ref } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type NativeSyntheticEvent, type TextInputKeyPressEventData } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { useStudioFontScale } from '../../typeScale';
import { chat } from './chat.tokens';
import { ComposerTray } from './ComposerTray';
import { crew } from './crew.tokens';
import { voice, Words } from './lettering';
import { lift, Rise } from './motion';

export type ComposerHandle = { fill(text: string): void };
type Key = NativeSyntheticEvent<TextInputKeyPressEventData>;

const limit = 400;
const starters = ['I’m here with you.', 'Cheering you on!', 'Glad you stopped by.'];
// Half-written words survive a look at Together or a trip to the log. They stay in memory on this device only.
const drafts = new Map<string, string>();

/** On a computer, Enter sends and Shift+Enter starts a new line. On a phone, Enter is always a new line. */
const enterSends = () => Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

/** Turns once into a cross as the tray comes up. */
function AddButton({ theme, open, onPress }: { theme: Theme; open: boolean; onPress(): void }) {
  const reduced = useReduceMotion();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.value = reduced ? Number(open) : withSpring(Number(open), lift);
    return () => cancelAnimation(turn);
  }, [open, reduced, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 135}deg` }] }));
  return (
    <PressFeedback accessibilityLabel={open ? 'Close' : 'Add an exercise or a workout'} accessibilityState={{ expanded: open }} onPress={onPress}
      style={[s.add, { backgroundColor: open ? crew.color.warmSoft : theme.soft }]}>
      <Animated.View style={style}><Icon name="plus" size={24} color={theme.action} /></Animated.View>
    </PressFeedback>
  );
}

function SendButton({ theme, ready, label, onPress }: { theme: Theme; ready: boolean; label: string; onPress(): void }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(ready ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? Number(ready) : withSpring(Number(ready), lift);
    return () => cancelAnimation(up);
  }, [ready, reduced, up]);
  // A little sun of its own: the green disc comes up behind the arrow once there is something to send.
  const disc = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 46 }] }));
  return (
    <PressFeedback accessibilityLabel={label} disabled={!ready} onPress={onPress} style={s.send}>
      <View pointerEvents="none" style={s.sendWindow}><Animated.View style={[s.sendDisc, { backgroundColor: theme.action }, disc]} /></View>
      <View><Icon name="send" size={20} color={ready ? theme.onAction : theme.muted} /></View>
    </PressFeedback>
  );
}

export function Composer({ ref, theme, title, draftKey, startFocused, replyingTo, cancelReply, helpful, adding, setAdding, log, share, send }: {
  ref?: Ref<ComposerHandle>; theme: Theme; title: string;
  /** One draft for each place a message can go. */
  draftKey: string; startFocused: boolean;
  /** Set while answering someone; `id` changes with the message. */
  replyingTo?: { id: string; name: string }; cancelReply(): void;
  /** Offers words to start from. Off for someone who is just reading. */
  helpful: boolean;
  adding: boolean; setAdding(open: boolean): void; log(): void; share(): void; send(text: string): void;
}) {
  const { width } = useWindowDimensions();
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInput>(null);
  const text = drafts.get(draftKey) ?? '';
  const ready = text.trim().length > 0;
  const write = (value: string) => { drafts.set(draftKey, value.slice(0, limit)); redraw(); };
  const focus = () => {
    const node: unknown = input.current;
    if (Platform.OS === 'web' && node instanceof HTMLElement) node.focus({ preventScroll: true });
    else input.current?.focus();
  };
  const fill = (value: string) => { write(value); focus(); };
  useImperativeHandle(ref, () => ({ fill }));
  // In the same step as the tap, so phone browsers bring up the keyboard.
  const answering = replyingTo?.id;
  useLayoutEffect(() => { if (answering || startFocused) focus(); }, [answering, startFocused]);

  function post() {
    if (!ready) return;
    const said = text.trim();
    drafts.delete(draftKey);
    redraw();
    send(said);
  }
  const scale = useStudioFontScale();
  // The hint always fits on one line: it gets shorter on a narrow screen, in larger text or for a longer group name.
  const room = width - (replyingTo ? 124 : 180);
  const hints = replyingTo ? ['Write a reply…'] : [`Message ${title}…`, 'Say something…'];
  const placeholder = hints.find(hint => hint.length * chat.composer.letter * scale < room) ?? 'Write…';
  const label = replyingTo ? `Your reply to ${replyingTo.name}` : `Message to ${title}`;
  const type = [voice(theme, 'body'), s.type];
  const suggest = !!replyingTo && helpful && (!text || starters.includes(text));
  return (
    <View style={s.root}>
      {replyingTo && (
        <Rise key={replyingTo.id} distance={30}>
          <View style={s.replying}>
            <Icon name="message-circle" size={19} color={theme.muted} />
            <Words theme={theme} role="note" style={s.shrinkFill}>Replying to <Text style={voice(theme, 'noteStrong')}>{replyingTo.name}</Text></Words>
            <PressFeedback accessibilityLabel="Cancel reply" onPress={cancelReply} style={s.cancel}><Icon name="x" size={20} color={theme.muted} /></PressFeedback>
          </View>
        </Rise>
      )}
      {suggest && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={s.chips} contentContainerStyle={s.chipRow}>
          {starters.map((starter, i) => (
            <Rise key={starter} index={i + 1} distance={34}>
              <PressFeedback accessibilityLabel={`Start with: ${starter} You can change it before you send it.`} onPress={() => fill(starter)}
                style={[s.chip, { backgroundColor: text === starter ? crew.color.warm : crew.color.warmSoft }]}>
                <Words theme={theme} role="noteStrong">{starter}</Words>
              </PressFeedback>
            </Rise>
          ))}
        </ScrollView>
      )}
      {adding && !replyingTo && <ComposerTray theme={theme} log={log} share={share} />}
      <View style={s.row}>
        {!replyingTo && <AddButton theme={theme} open={adding} onPress={() => setAdding(!adding)} />}
        <Pressable accessible={false} tabIndex={-1} onPress={focus} style={[s.field, { backgroundColor: theme.card, borderColor: focused ? theme.action : theme.line }]}>
          <View style={[s.grow, { maxHeight: chat.composer.line * chat.composer.lines * scale + chat.composer.fieldY * 2 }]}>
            {/* An unseen twin of the text sets the height, so the field grows and shrinks by whole lines. */}
            <Text aria-hidden accessibilityElementsHidden importantForAccessibility="no" style={[type, s.twin]}>{text.endsWith('\n') || !text ? text + ' ' : text}</Text>
            <TextInput ref={input} multiline value={text} onChangeText={write} maxLength={limit} accessibilityLabel={label}
              placeholder={placeholder} placeholderTextColor={theme.muted} textAlignVertical="top"
              onFocus={() => { setFocused(true); if (adding) setAdding(false); }} onBlur={() => setFocused(false)}
              onKeyPress={(event: Key) => {
                const { key, shiftKey, isComposing } = event.nativeEvent as TextInputKeyPressEventData & { shiftKey?: boolean; isComposing?: boolean };
                if (key === 'Escape' && replyingTo) cancelReply();
                if (key !== 'Enter' || shiftKey || isComposing || !enterSends()) return;
                event.preventDefault();
                post();
              }}
              style={[type, s.input]} />
          </View>
          <SendButton theme={theme} ready={ready} label={replyingTo ? 'Post reply' : `Send to ${title}`} onPress={post} />
        </Pressable>
      </View>
      {text.length > limit - 60 && <Words theme={theme} role="note" color={theme.muted} style={s.left}>{limit - text.length} characters left</Words>}
    </View>
  );
}

// The whole field shows focus with its border, so the browser's inner box is not needed.
const noOutline = Platform.OS === 'web' ? { outlineStyle: 'none' as never } : {};
const s = StyleSheet.create({
  root: { flexShrink: 1, minHeight: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: v3.space.s8 },
  add: { width: crew.size.field, height: crew.size.field, borderRadius: crew.size.field, alignItems: 'center', justifyContent: 'center' },
  field: {
    flex: 1, minWidth: 0, minHeight: crew.size.field, flexDirection: 'row', alignItems: 'flex-end', borderWidth: v3.stroke.outline,
    borderRadius: v3.radius.r24, paddingLeft: chat.composer.fieldX, paddingRight: chat.composer.sendInset - v3.stroke.outline,
  },
  grow: { flex: 1, minWidth: 0, overflow: 'hidden' },
  type: { paddingVertical: chat.composer.fieldY - v3.stroke.outline, paddingHorizontal: 0 },
  twin: { opacity: 0, ...(Platform.OS === 'web' ? { whiteSpace: 'pre-wrap' as never } : {}) },
  input: { ...StyleSheet.absoluteFill as object, height: '100%', ...noOutline },
  send: { width: v3.size.touchMinimum, height: v3.size.touchMinimum, marginBottom: v3.stroke.line / 2, alignItems: 'center', justifyContent: 'center' },
  sendWindow: { position: 'absolute', width: chat.composer.send, height: chat.composer.send, borderRadius: chat.composer.send, overflow: 'hidden' },
  sendDisc: { ...StyleSheet.absoluteFill as object, borderRadius: chat.composer.send },
  replying: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, paddingLeft: v3.space.s8 },
  shrinkFill: { flex: 1, minWidth: 0 },
  cancel: { width: v3.size.touchMinimum, height: v3.size.touchMinimum, alignItems: 'center', justifyContent: 'center' },
  chips: { flexGrow: 0, marginBottom: v3.space.s8, marginHorizontal: -chat.gutter.wide },
  chipRow: { gap: v3.space.s8, paddingHorizontal: chat.gutter.wide },
  chip: { minHeight: chat.composer.chip, borderRadius: crew.radius.pill, justifyContent: 'center', paddingHorizontal: v3.space.s16 },
  left: { alignSelf: 'flex-end', paddingRight: v3.space.s12, paddingTop: v3.space.s2 },
});
