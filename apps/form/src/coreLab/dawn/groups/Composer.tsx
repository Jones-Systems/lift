import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { useStudioFontScale } from '../../typeScale';
import { look, type Tone } from './look.tokens';
import { Settle } from './motion';
import { Choice, IconButton, styles as p, T, useRoomy } from './parts';

const { s, r, size, color: c } = look;
/** What the box is for right now. */
export type Writing = { kind: 'message' } | { kind: 'reply'; id: string; who: string; quote: string }
  | { kind: 'edit'; id: string; replyId?: string; text: string; /** The workout this is a note for. A note may be emptied again. */ note?: string };
const openers = ['Good going.', 'Same here.', 'How did it feel?'];

function Offer({ theme, icon, title, detail, tone, onPress }: { theme: Theme; icon: IconName; title: string; detail: string; tone: Tone; onPress(): void }) {
  return (
    <PressFeedback kind="row" accessibilityLabel={`${title}. ${detail}`} onPress={onPress} style={styles.offer}>
      <View style={[styles.mark, { backgroundColor: tone.pale }]}><Icon name={icon} size={22} color={tone.deep} /></View>
      <View style={p.fill}><T theme={theme} role="strong">{title}</T><T theme={theme} role="note" soft>{detail}</T></View>
      <Icon name="chevron-right" size={20} color={theme.muted} />
    </PressFeedback>
  );
}

export function Composer({ theme, tone, group, writing, stop, send, log, share, adding = false, texts, focus, slim, onTyping }: {
  theme: Theme; tone: Tone; group: string; writing: Writing; stop(): void; send(text: string): void; log(): void; share(): void; adding?: boolean;
  /** Little height is left, so only what is needed to write stays. */ slim: boolean; onTyping(yes: boolean): void;
  /** Half-written words, by what they are for. They outlive this box. */
  texts: Record<string, string>;
  /** Changes when the box should take the keyboard. */
  focus: number;
}) {
  const { inset, large } = useRoomy();
  const scale = Math.max(1, useStudioFontScale());
  const input = useRef<TextInput>(null);
  const [tray, open] = useState(adding);
  const [typing, type] = useState(false);
  const subject = writing.kind === 'message' ? '' : writing.kind + writing.id;
  // Each thing being written keeps its own words, so a half-written message waits while a reply is sent.
  const [, redraw] = useState(0);
  const text = texts[subject] ?? (writing.kind === 'edit' ? writing.text : '');
  const setText = (next: string) => { texts[subject] = next; redraw(count => count + 1); };
  // A web text area keeps one height until it is told, so it is measured again with every change.
  useLayoutEffect(() => {
    const node: unknown = input.current;
    if (Platform.OS !== 'web' || !(node instanceof HTMLElement)) return;
    node.style.setProperty('height', 'auto');
    node.style.setProperty('height', `${node.scrollHeight}px`);
  }, [text, large]);
  useEffect(() => { if (focus > 0) { open(false); input.current?.focus(); } }, [focus]);
  const note = writing.kind === 'edit' ? writing.note : undefined;
  const ready = text.trim().length > 0 || !!note;
  const post = () => { if (!ready) return; const words = text.trim(); setText(''); send(words); };
  const leave = () => { if (writing.kind === 'edit') delete texts[subject]; stop(); };
  const label = writing.kind === 'reply' ? `Your reply to ${writing.who}` : writing.kind === 'edit' ? note ? `Note with ${note}` : 'Editing your message' : `Message ${group}`;
  const key: object = Platform.OS === 'web' ? { onKeyPress: (event: { nativeEvent: { key: string; shiftKey?: boolean }; preventDefault(): void }) => {
    if (event.nativeEvent.key === 'Enter' && !event.nativeEvent.shiftKey) { event.preventDefault(); post(); }
  } } : {};
  return (
    <View style={[styles.dock, { paddingHorizontal: inset - s.x6, backgroundColor: theme.paper }]}>
      {tray && writing.kind === 'message' && (
        <Settle from={14} testID="chat-tray" style={styles.tray}>
          <Offer theme={theme} tone={tone} icon="dumbbell" title="Log an exercise" detail="Something you just did" onPress={log} />
          <Offer theme={theme} tone={tone} icon="calendar-check" title="Share a workout" detail="One you have finished" onPress={share} />
          <T theme={theme} role="note" soft style={styles.quiet}>You choose who sees it. Nothing is sent before that.</T>
        </Settle>
      )}
      {writing.kind !== 'message' && (
        <Settle from={10} style={styles.about}>
          <View style={p.row}>
            <View style={p.fill}>
              <T theme={theme} role="strong">{writing.kind === 'reply' ? `Replying to ${writing.who}` : note ? `Note with ${note}` : 'Editing your message'}</T>
              {writing.kind === 'reply' && <T theme={theme} role="note" soft numberOfLines={1}>{writing.quote}</T>}
            </View>
            <IconButton theme={theme} icon="x" label={writing.kind === 'reply' ? 'Stop replying' : 'Stop editing'} onPress={leave} />
          </View>
          {writing.kind === 'reply' && !ready && !slim && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.lane} contentContainerStyle={styles.openers}>{openers.map(word => <Choice key={word} theme={theme} role="button" label={word} selected={false} onPress={() => { setText(word); input.current?.focus(); }} />)}</ScrollView>}
        </Settle>
      )}
      <View style={styles.line}>
        {writing.kind === 'message' && (
          <IconButton theme={theme} icon={tray ? 'x' : 'plus'} label={tray ? 'Close' : 'Add an exercise or a workout'} expanded={tray} onPress={() => open(!tray)} back={tone.pale} ink={tone.deep} testID="chat-add" />
        )}
        <View style={[styles.box, { borderColor: typing ? c.own : theme.line }]}>
          <TextInput ref={input} accessibilityLabel={label} aria-label={label} value={text} onChangeText={setText} multiline maxLength={600} numberOfLines={1}
            placeholder={writing.kind === 'reply' ? large ? 'Reply' : 'Write your reply' : writing.kind === 'edit' ? '' : large ? 'Message' : 'Write a message'} placeholderTextColor={theme.muted}
            onFocus={() => { open(false); type(true); onTyping(true); }} onBlur={() => { type(false); onTyping(false); }} style={[styles.input, look.type.body, { fontFamily: theme.body, color: theme.ink, minHeight: Math.max(size.touch, look.type.body.lineHeight * scale + s.x20), maxHeight: size.noteMin * 1.5 * scale }]} {...key} />
        </View>
        <PressFeedback accessibilityLabel={writing.kind === 'reply' ? 'Send reply' : writing.kind === 'edit' ? 'Save your message' : `Send to ${group}`} disabled={!ready} onPress={post}
          style={[styles.send, { backgroundColor: ready ? c.own : tone.pale }]}>
          <Icon name={writing.kind === 'edit' ? 'check' : 'send'} size={21} color={ready ? c.ownInk : theme.muted} />
        </PressFeedback>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { paddingTop: s.x8, paddingBottom: s.x12, gap: s.x8, borderTopLeftRadius: r.card, borderTopRightRadius: r.card, boxShadow: '0 -4px 18px #193d3812' },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: s.x8 },
  box: { flex: 1, minWidth: 0, borderRadius: r.card, borderWidth: s.line, backgroundColor: c.card },
  input: { paddingHorizontal: s.x14, paddingVertical: s.x10, outlineStyle: 'none' as 'solid', outlineWidth: 0 },
  send: { width: size.step, height: size.step, borderRadius: r.full, alignItems: 'center', justifyContent: 'center' },
  tray: { paddingHorizontal: s.x6 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: s.x12, minHeight: s.x56, paddingVertical: s.x6 },
  mark: { width: size.touch, height: size.touch, borderRadius: r.full, alignItems: 'center', justifyContent: 'center' },
  quiet: { paddingTop: s.x4 },
  about: { paddingLeft: s.x8 },
  lane: { marginLeft: -s.x14, marginRight: -s.x16 },
  openers: { gap: s.x8, paddingTop: s.x4, paddingBottom: s.x6, paddingHorizontal: s.x14 },
});
