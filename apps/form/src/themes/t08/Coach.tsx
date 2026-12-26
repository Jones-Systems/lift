// Notes passed back and forth in the margin with the coach, and a line to write on that is always there.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useThemeText } from '../core/useFormApp';
import { OPENERS } from '../core/model';
import { BrushButton, c, Page, PaperCard, Reveal, size, sp, Tap, Txt, type, type ScreenProps } from './kit';

export default function Coach({ app }: ScreenProps) {
  const { state, act } = app;
  const { scale } = useThemeText();
  const [draft, setDraft] = useState('');
  const send = (text: string) => { act({ type: 'say', text }); setDraft(''); };
  return (
    <Page name="coach" style={styles.page} followEnd={state.chat.length} footer={(
      <View style={styles.composer}>
        <PaperCard seed={4} style={styles.field}>
          <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={() => send(draft)} placeholder="Write to your coach" placeholderTextColor={c.pencil} accessibilityLabel="Write to your coach"
            style={[styles.input, { fontFamily: type.body.fontFamily, fontSize: type.body.fontSize * scale }]} />
        </PaperCard>
        <BrushButton variant="icon" icon="send" label="Send" disabled={!draft.trim()} onPress={() => send(draft)} />
      </View>
    )}>
      <Txt role="title" heading>Dear coach,</Txt>
      {state.chat.map((message, i) => (
        <Reveal key={message.id}>
          <PaperCard seed={message.id + 2} tilt={i % 2 ? 0.5 : -0.5} tone={message.from === 'you' ? 'sky' : undefined} style={[styles.note, message.from === 'you' ? styles.mine : styles.theirs]}>
            <Txt>{message.text}</Txt>
            {message.offer ? <BrushButton variant="soft" tone="sage" label={message.offer.label} disabled={message.offer.done} onPress={() => act({ type: 'take-offer', id: message.id, now: Date.now() })} /> : null}
          </PaperCard>
        </Reveal>
      ))}
      <View style={styles.openers}>
        {OPENERS[state.coachReason].map((opener, i) => <PaperCard key={opener} seed={i + 11} tone="honey"><Tap onPress={() => send(opener)} style={styles.opener}><Txt role="label">{opener}</Txt></Tap></PaperCard>)}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[16] },
  composer: { flexDirection: 'row', alignItems: 'center', gap: sp[6], paddingHorizontal: sp[16], paddingVertical: sp[8] },
  field: { flex: 1 },
  input: { minHeight: size.button, paddingHorizontal: sp[16], color: c.ink },
  note: { padding: sp[16], gap: sp[10] },
  mine: { alignSelf: 'flex-end', marginLeft: sp[36] },
  theirs: { alignSelf: 'flex-start', marginRight: sp[36] },
  openers: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[10] },
  opener: { paddingHorizontal: sp[16], justifyContent: 'center' },
});
