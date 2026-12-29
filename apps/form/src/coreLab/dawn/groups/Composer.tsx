import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { look, type Tone } from './look.tokens';
import { Settle } from './motion';
import { Choice, IconButton, styles as p, T, useRoomy } from './parts';

const { s, r, size, color: c } = look;
/** What the box is for right now. */
export type Writing = { kind: 'message' } | { kind: 'reply'; id: string; who: string } | { kind: 'edit'; id: string; replyId?: string; text: string };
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

export function Composer({ theme, tone, group, writing, stop, send, log, share, adding = false, start = '', focus }: {
  theme: Theme; tone: Tone; group: string; writing: Writing; stop(): void; send(text: string): void; log(): void; share(): void; adding?: boolean; start?: string;
  /** Changes when the box should take the keyboard. */
  focus: number;
}) {
  const { inset } = useRoomy();
  const input = useRef<TextInput>(null);
  const [text, setText] = useState(start);
  const [tray, open] = useState(adding);
  const [typing, type] = useState(false);
  const subject = writing.kind === 'message' ? '' : writing.kind + writing.id;
  const before = useRef(subject);
  const kept = useRef('');
  useEffect(() => {
    if (before.current === subject) return;
    // A half-written message waits while a reply or an edit is written, and comes back after it.
    if (!before.current) kept.current = text;
    before.current = subject;
    setText(writing.kind === 'edit' ? writing.text : writing.kind === 'message' ? kept.current : '');
  });
  useEffect(() => { if (focus > 0) { open(false); input.current?.focus(); } }, [focus]);
  const ready = text.trim().length > 0;
  const post = () => { if (!ready) return; send(text.trim()); setText(''); if (writing.kind === 'message') kept.current = ''; };
  const label = writing.kind === 'reply' ? `Your reply to ${writing.who}` : writing.kind === 'edit' ? 'Edit your words' : `Message ${group}`;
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
              <T theme={theme} role="strong">{writing.kind === 'reply' ? `Replying to ${writing.who}` : 'Editing your words'}</T>
              {writing.kind === 'reply' && <T theme={theme} role="note" soft>Everyone in {group} can read it.</T>}
            </View>
            <IconButton theme={theme} icon="x" label={writing.kind === 'reply' ? 'Stop replying' : 'Stop editing'} onPress={stop} />
          </View>
          {writing.kind === 'reply' && !ready && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.lane} contentContainerStyle={styles.openers}>{openers.map(word => <Choice key={word} theme={theme} role="button" label={word} selected={false} onPress={() => { setText(word); input.current?.focus(); }} />)}</ScrollView>}
        </Settle>
      )}
      <View style={styles.line}>
        {writing.kind === 'message' && (
          <IconButton theme={theme} icon={tray ? 'x' : 'plus'} label={tray ? 'Close' : 'Add an exercise or a workout'} expanded={tray} onPress={() => open(!tray)} back={tone.pale} ink={tone.deep} testID="chat-add" />
        )}
        <View style={[styles.box, { borderColor: typing ? c.own : theme.line }]}>
          <TextInput ref={input} accessibilityLabel={label} aria-label={label} value={text} onChangeText={setText} multiline maxLength={600} numberOfLines={1}
            placeholder={writing.kind === 'reply' ? 'Write your reply' : writing.kind === 'edit' ? '' : 'Write a message'} placeholderTextColor={theme.muted}
            onFocus={() => { open(false); type(true); }} onBlur={() => type(false)} style={[styles.input, look.type.body, { fontFamily: theme.body, color: theme.ink }]} {...key} />
        </View>
        <PressFeedback accessibilityLabel={writing.kind === 'reply' ? 'Send reply' : writing.kind === 'edit' ? 'Save your words' : `Send to ${group}`} disabled={!ready} onPress={post}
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
  input: { minHeight: size.touch, maxHeight: size.week * 1.4, paddingHorizontal: s.x14, paddingVertical: s.x10, outlineStyle: 'none' as 'solid', outlineWidth: 0 },
  send: { width: size.step, height: size.step, borderRadius: r.full, alignItems: 'center', justifyContent: 'center' },
  tray: { paddingHorizontal: s.x6 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: s.x12, minHeight: s.x56, paddingVertical: s.x6 },
  mark: { width: size.touch, height: size.touch, borderRadius: r.full, alignItems: 'center', justifyContent: 'center' },
  quiet: { paddingTop: s.x4 },
  about: { paddingLeft: s.x8 },
  lane: { marginLeft: -s.x14, marginRight: -s.x16 },
  openers: { gap: s.x8, paddingTop: s.x4, paddingBottom: s.x6, paddingHorizontal: s.x14 },
});
