// 1. Standard: read it before it goes. Send opens the message up into everything that would leave, line by line, including what
// Form would add. Any line can be left out. Nothing goes until this exact message gets a yes.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { ADDED, aiFor, ASK, ASK_WARM, count, DELETE_NOTE, guideFor, NO_GUIDE, type Entry } from './model';
import { App, Btn, Composer, From, Mine, Nav, Note, Pair, Screen, Show, s, T, Title, Undone, useAic, useScreen, useSkin, Who } from './kit';
import { k, sp } from './tokens';

type Turn = { q: string; ai: boolean; entry?: number };

export function V1({ start }: { start: string }) {
  const later = start === 'later', [state, act] = useAic(...(later ? [{ type: 'send' as const, approved: true, pack: { kind: 'typed' as const, title: ASK, lines: [ASK, ADDED[0].text], use: 'one answer' } }, { type: 'days' as const, days: 30 }] : []));
  const [text, setText] = useState(ASK), [open, setOpen] = useState(['preview', 'offline'].includes(start));
  // Lines left out once start left out the next time.
  const [out, setOut] = useState<readonly string[]>(later ? ['last', 'note', 'age'] : []), [failed, setFailed] = useState(start === 'offline'), [turns, setTurns] = useState<readonly Turn[]>(later ? [{ q: ASK, ai: true, entry: 1 }] : []);
  const [shown, setShown] = useState<number | null>(null), [cleared, setCleared] = useState<readonly Turn[] | null>(null), skin = useSkin();
  useScreen(open ? 'preview' : `talk${turns.length}`);
  const lines = ADDED.filter((l) => !out.includes(l.id)), next = () => state.log.reduce((n, e) => Math.max(n, e.id), 0) + 1;
  const done = (ai: boolean) => { setCleared(null); setTurns((t) => [...t, { q: text, ai, entry: ai ? next() : undefined }]); setText(''); setOpen(false); setFailed(false); };
  const send = () => { act({ type: 'send', approved: true, pack: { kind: 'typed', title: text, lines: [text, ...lines.map((l) => l.text)], use: 'one answer' } }); done(true); };

  if (open) {
    return (
      <App home="coach">
        <Screen testID="v1-preview" tone={skin.quiet} tabs={false} head={<Nav back={{ label: 'Keep writing', onPress: () => { setOpen(false); setFailed(false); } }} />}
          footer={<>
            {failed ? <Show><Note icon="wifi-off" c="ink">No connection, so nothing went. Your words are still here.</Note></Show> : null}
            <Pair no={{ label: failed ? 'Use the guide' : 'Don’t send. Use the guide', onPress: () => done(false), testID: 'keep' }} yes={{ label: failed ? 'Try again' : 'Send this to AI', onPress: send, testID: 'approve' }} />
          </>}>
          <T c="soft">{lines.length ? 'Nothing has gone yet. This is all that would:' : 'Nothing has gone yet. Only your words would:'}</T>
          <Title style={s.m8}>{text}</Title>
          <T c="soft" style={s.m24}>Form would add, so the answer fits you:</T>
          <View style={v.lines}>
            {ADDED.map((l) => { const off = out.includes(l.id); return (
              <Pressable key={l.id} testID={`line-${l.id}`} accessibilityRole="checkbox" accessibilityState={{ checked: !off }} accessibilityLabel={l.text} accessibilityHint={off ? 'Puts it back' : 'Leaves it out'}
                onPress={() => setOut((o) => (off ? o.filter((x) => x !== l.id) : [...o, l.id]))} style={v.line}>
                <T c={off ? 'soft' : 'ink'} style={[s.fill, off && s.struck]}>{l.text}</T>
                <View style={v.act}><Icon name={off ? 'undo-2' : 'x'} size={k.iconSmall} color={skin.accent} /><T r="strong" c="accent">{off ? 'Put back' : 'Leave out'}</T></View>
              </Pressable>
            ); })}
          </View>
          <T style={s.m16}>It goes through Form’s server to <Who kind="typed" />, to write this one answer. Your next message asks again.</T>
        </Screen>
      </App>
    );
  }
  return (
    <App home="coach">
      <Screen testID="v1-talk" follow={turns.length} head={<Nav title="Coach" />}
        footer={<>
          {text ? <View style={v.along}><T style={s.fill}>{lines.length ? `Form would add ${count(lines.length, 'line')} to this.` : 'Form would add nothing to this.'} You read it all first.</T></View> : null}
          <Composer value={text} onChange={setText} onSend={() => setOpen(true)} label="Read it through before it goes" chips={text ? [] : [ASK, ASK_WARM]} />
          {text ? <Btn label="Read it through" onPress={() => setOpen(true)} testID="read" /> : null}
        </>}>
        <Title>{later ? 'Welcome back.' : turns.length ? 'About today' : 'Ask about squat day.'}</Title>
        <T c="soft" style={s.m8}>{later ? 'You left three things out last time, so they start left out.' : 'Nothing you write is sent until you’ve seen the whole message.'}</T>
        {cleared ? <View style={s.m8}><Undone text="Conversation deleted." onUndo={() => { act({ type: 'undo' }); setTurns(cleared); setCleared(null); }} /><T c="soft">{DELETE_NOTE}</T></View> : null}
        {turns.map((t, i) => { const e = state.log.find((x) => x.id === t.entry); return (
          <Show key={i} style={v.turn}>
            <Mine>{t.q}</Mine>
            {t.ai && e ? <Sent e={e} open={shown === i} onOpen={() => setShown(shown === i ? null : i)} onDelete={() => act({ type: 'delete', id: e.id })} onUndo={state.before ? () => act({ type: 'undo' }) : undefined} />
              : <T c="soft" style={v.right}>Stayed on this phone</T>}
            <T>{t.ai ? aiFor(t.q) : guideFor(t.q) ?? NO_GUIDE}</T>
            <From ai={t.ai} />
          </Show>
        ); })}
        {turns.length ? <View style={s.m16}><Btn kind="link" label="Delete this conversation" icon="trash-2" testID="delete-talk" onPress={() => { act({ type: 'delete-all' }); setCleared(turns); setTurns([]); setShown(null); }} /></View> : null}
      </Screen>
    </App>
  );
}

function Sent({ e, open, onOpen, onDelete, onUndo }: { e: Entry; open: boolean; onOpen: () => void; onDelete: () => void; onUndo?: () => void }) {
  if (e.status === 'deleted') return <View><Undone text="Deleted from Form." onUndo={onUndo} /><T c="soft">{DELETE_NOTE}</T></View>;
  return (
    <View>
      <Btn kind="link" label={`Sent ${count(e.lines.length, 'line')} to AI. ${open ? 'Hide' : 'See'}`} icon={open ? 'chevron-up' : 'chevron-down'} onPress={onOpen} testID="see-sent" style={v.right} />
      {open ? <Show style={v.sent}><T c="soft">Exactly what went at {e.time}:</T>{e.lines.map((l) => <T key={l}>{l}</T>)}<Btn kind="link" label="Delete it" icon="trash-2" onPress={onDelete} testID="delete-sent" /></Show> : null}
    </View>
  );
}

const v = StyleSheet.create({
  along: { paddingHorizontal: sp.s4 }, lines: { marginTop: sp.s8 }, line: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, minHeight: k.button, paddingVertical: sp.s4 }, act: { flexDirection: 'row', alignItems: 'center', gap: sp.s4 },
  turn: { marginTop: sp.s24, gap: sp.s12 }, right: { alignSelf: 'flex-end' }, sent: { gap: sp.s8, paddingLeft: sp.s16 },
});
