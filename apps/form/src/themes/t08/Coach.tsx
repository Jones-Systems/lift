// Notes to and from the coach, with a line to write on that is always there.
import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import Svg from 'react-native-svg';
import { EXERCISES } from '../core/library';
import { currentItem, OPENERS, plannedOn, workoutMinutes } from '../core/model';
import { useThemeText } from '../core/useFormApp';
import { Note } from './CoachNotes';
import { Openers } from './CoachSlips';
import { BrushButton, c, Doodle, InkDraw, Page, PaperCard, size, sp, Txt, type, useBox, wobbleLine, type ScreenProps } from './kit';
import { countWord } from './words';

export default function Coach({ app }: ScreenProps) {
  const { state, act } = app;
  const { large } = useThemeText();
  const send = (text: string) => act({ type: 'say', text, now: Date.now() });
  const asked = new Set(state.chat.filter((message) => message.from === 'you').map((message) => message.text));
  const latest = state.chat[state.chat.length - 1]?.id;
  const today = plannedOn(state, 0);
  const saved = state.session && state.session.phase !== 'finished' ? <SavedPlace app={app} /> : null;
  // At larger text the saved place moves onto the page, so the pinned part never crowds the notes out.
  return (
    <Page name="coach" style={styles.page} followEnd={state.chat.length > 1 ? state.chat.length : undefined} footer={<View style={styles.footer}>{large ? null : saved}<Composer onSend={send} /></View>}>
      <View>
        <Txt role="title" heading>Notes to your coach</Txt>
        <Txt role="small" color={c.pencil}>This is a sample coach with a few prepared answers, not medical advice.</Txt>
      </View>
      {state.chat.map((message) => <Note key={message.id} message={message} latest={message.id === latest} onOffer={() => act({ type: 'take-offer', id: message.id, now: Date.now() })} />)}
      {large ? saved : null}
      <Openers questions={OPENERS[state.coachReason].filter((text) => !asked.has(text))} started={asked.size > 0} onAsk={send} />
      {!state.session && today && !asked.size ? (
        <View style={styles.today}>
          <Txt role="handSmall" color={c.pencil}>On today’s page</Txt>
          <Txt color={c.inkSoft}><Txt role="bodyStrong">{today.title}.</Txt> {countWord(today.items.length, true)} {today.items.length === 1 ? 'movement' : 'movements'}, about {workoutMinutes(today.items)} minutes. Your coach can make it shorter or lighter.</Txt>
        </View>
      ) : null}
    </Page>
  );
}

/** A workout is waiting: where it stopped, and the way back to it. */
function SavedPlace({ app }: ScreenProps) {
  const { state, act } = app;
  const { session } = state;
  if (!session) return null;
  const paused = session.phase === 'paused';
  const place = `Set ${session.at.set + 1} of ${currentItem(session).sets.length}, ${EXERCISES[currentItem(session).exerciseId].short.toLowerCase()}`;
  return (
    <View style={styles.saved}>
      <Doodle name="bookmark" size={28} tint="coral" />
      <View style={styles.savedWords}>
        <Txt role="smallStrong">{paused ? 'Your place is saved' : 'Your workout is still going'}</Txt>
        <Txt role="small" color={c.inkSoft}>{place}</Txt>
      </View>
      <BrushButton variant="quiet" label={paused ? 'Resume' : 'Go back'} accessibilityLabel={paused ? 'Resume my workout' : 'Go back to my workout'} onPress={() => act(paused ? { type: 'resume', now: Date.now() } : { type: 'tab', to: 'workout' })} />
    </View>
  );
}

function Composer({ onSend }: { onSend: (text: string) => void }) {
  const { scale } = useThemeText();
  const [draft, setDraft] = useState('');
  const [writing, setWriting] = useState(false);
  const [line, measure] = useBox();
  const ready = draft.trim().length > 0;
  const send = () => { if (ready) { onSend(draft); setDraft(''); } };
  return (
    <View style={styles.composer}>
      <PaperCard seed={4} rough={1} style={styles.field}>
        <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={send} onFocus={() => setWriting(true)} onBlur={() => setWriting(false)} submitBehavior="submit" returnKeyType="send" maxLength={280}
          placeholder="Write here" placeholderTextColor={c.pencil} accessibilityLabel="Write to your coach"
          style={[styles.input, Platform.OS === 'web' ? styles.noOutline : null, { fontFamily: type.body.fontFamily, fontSize: type.body.fontSize * scale, color: c.ink }]} />
        <View pointerEvents="none" onLayout={measure} style={styles.rule}>
          {line.w ? (
            <Svg width={line.w} height={8}>
              <InkDraw still d={wobbleLine(line.w, 6, 1.2, 4)} color={c.pencil} width={1.8} />
              <InkDraw on={writing} d={wobbleLine(line.w, 6, 1.2, 4)} color={c.brush} width={3.4} duration={300} />
            </Svg>
          ) : null}
        </View>
      </PaperCard>
      <BrushButton variant="icon" icon="send" iconSize={28} label="Send" disabled={!ready} color={ready ? c.brush : c.pencil} onPress={send} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[16] },
  today: { gap: sp[2], marginTop: sp[4] },
  footer: { backgroundColor: c.paper, paddingHorizontal: size.page, paddingTop: sp[6], paddingBottom: sp[8], gap: sp[4] },
  saved: { flexDirection: 'row', alignItems: 'center', gap: sp[10] },
  savedWords: { flex: 1 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: sp[6], marginRight: -sp[10] },
  field: { flex: 1, paddingHorizontal: sp[14], paddingBottom: sp[8] },
  input: { minHeight: size.target },
  rule: { marginTop: -sp[8] },
  noOutline: { outlineWidth: 0, outlineStyle: 'solid' },
});
