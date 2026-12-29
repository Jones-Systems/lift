// 5. Refined: your agreement is one short paragraph in your own voice. Tap an underlined phrase and that sentence asks its one
// question in place. When Form wants to use something in a new way, the paragraph shows the change the way an edited document
// does, and the old sentence holds until it's answered. Borrowed from tracked changes in shared documents.
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { aiFor, ASK, ASK_WARM, dateOf, guideFor, mayLeave, needsNewAnswer, NO_GUIDE, type Action, type Kind, type State } from './model';
import { App, Btn, Composer, From, Mine, Nav, Note, Pair, Screen, Show, s, T, Title, Undone, useAic, useScreen, useSkin, Who } from './kit';
import { k, sp } from './tokens';

type Asked = Exclude<Kind, 'video' | 'live'>;
const SENTENCE: Record<Asked, { lead: string; stays: string; goes: string; tail: string; ask: ReactNode; no: string; yes: string }> = {
  typed: { lead: 'My typed questions ', stays: 'stay on this phone', goes: 'go to', tail: 'so Coach can answer about my own training', ask: 'May your typed questions leave this phone, so Coach can answer about your own training?', no: 'They stay here', yes: 'They may go' },
  recording: { lead: 'My voice ', stays: 'is turned into words on this phone', goes: 'goes to', tail: 'to be turned into words', ask: 'May recordings leave this phone to be turned into words? It helps when your phone can’t do that itself.', no: 'It stays here', yes: 'It may go' },
  photo: { lead: 'My photos ', stays: 'stay on this phone', goes: 'go to', tail: 'one at a time, when I ask about one', ask: 'May a photo leave this phone when you ask Coach about it?', no: 'They stay here', yes: 'When I ask' },
};
const ORDER: readonly Asked[] = ['typed', 'recording', 'photo'];
const yes = (kind: Kind): Action => ({ type: 'answer', kind, answer: 'yes' }), no = (kind: Kind): Action => ({ type: 'answer', kind, answer: 'no' });

export function V5({ start }: { start: string }) {
  const seed: Action[] = start === 'mixed' || start === 'unsaved' ? [yes('typed'), no('photo')] : start === 'purpose' ? [yes('typed'), no('photo'), { type: 'days', days: 24 }, { type: 'new-purpose', kind: 'typed' }] : start === 'later' ? [yes('typed'), no('photo'), { type: 'days', days: 30 }] : [];
  const [state, act] = useAic(...seed), [page, setPage] = useState<'coach' | 'words'>('words'), [open, setOpen] = useState<Kind | null>(start === 'ask' ? 'typed' : null);
  const [text, setText] = useState(''), [turns, setTurns] = useState<readonly { q: string; ai: boolean }[]>([]), [waiting, setWaiting] = useState<string | null>(start === 'ask' ? ASK : null), [changed, setChanged] = useState<Kind | null>(null), [unsaved, setUnsaved] = useState(start === 'unsaved'), [old, setOld] = useState(false);
  useScreen(`${page}${open}`);
  const reply = (q: string, ai: boolean) => { if (ai) act({ type: 'send', approved: true, pack: { kind: 'typed', title: q, lines: [q], use: 'one answer' } }); setTurns((t) => [...t, { q, ai }]); };
  const send = () => {
    const q = text; setText('');
    // The first question opens the paragraph at the sentence it is about.
    if (state.grants.typed.answer === 'unasked') { setWaiting(q); setOpen('typed'); setChanged(null); setPage('words'); } else reply(q, mayLeave(state, 'typed'));
  };
  const answer = (kind: Kind, a: 'yes' | 'no') => { act({ type: 'answer', kind, answer: a }); setChanged(kind); setOpen(null); setUnsaved(false); };
  const back = () => { setPage('coach'); setOpen(null); setChanged(null); if (waiting) { reply(waiting, mayLeave(state, 'typed')); setWaiting(null); } };

  if (page === 'coach') {
    return (
      <App home="coach">
        <Screen testID="v5-coach" follow={turns.length} head={<Nav title="Coach" right={<Btn kind="link" label="My agreement" onPress={() => setPage('words')} testID="agreement" />} />}
          footer={<Composer value={text} onChange={setText} onSend={send} chips={text ? [] : turns.length ? [ASK_WARM] : [ASK, ASK_WARM]} />}>
          <Title style={s.m8}>{turns.length ? 'Here’s what I’d do.' : 'Ask me about today.'}</Title>
          <T c="soft" style={s.m8}>{mayLeave(state, 'typed') ? 'Your typed questions may go to AI. Your agreement says exactly how.' : 'I answer from the written guide on this phone.'}</T>
          {turns.map((t, i) => <Show key={i} style={v.turn}><Mine>{t.q}</Mine><T>{t.ai ? aiFor(t.q) : guideFor(t.q) ?? NO_GUIDE}</T><From ai={t.ai} /></Show>)}
        </Screen>
      </App>
    );
  }
  const fresh = needsNewAnswer(state, 'typed'), quiet = (kind: Kind) => (fresh ? kind !== 'typed' : open !== null && open !== kind);
  return (
    <App home="coach">
      <Screen testID="v5-words" head={turns.length || waiting ? <Nav back={{ label: waiting ? 'Back to my question' : 'Coach', onPress: back }} /> : <Nav title="Coach" />}
        footer={fresh ? <Pair stack no={{ label: 'Keep my sentence as it is', onPress: () => { act({ type: 'keep-purpose', kind: 'typed' }); setChanged('typed'); }, testID: 'keep' }} yes={{ label: 'Take the new sentence', onPress: () => answer('typed', 'yes'), testID: 'take' }} /> : waiting ? open === null ? <Btn label="Answer my question" onPress={back} testID="continue" /> : undefined : turns.length ? undefined : <Composer value={text} onChange={setText} onSend={send} chips={text || open ? [] : [ASK_WARM, 'How do I make today shorter?']} />}>
        <Title r="section">{fresh ? 'One sentence would change' : 'What I agree to'}</Title>
        <T c="soft">{fresh ? `Asked on ${dateOf(state.day)}. Nothing changes until you answer.` : state.day ? `As you left it on ${dateOf(0)}. Tap a line to change it.` : 'Tap a line to change it.'}</T>
        <View style={v.words}>
          {ORDER.map((kind) => (
            <View key={kind} style={quiet(kind) && s.faded}>
              <Sentence kind={kind} state={state} held={unsaved && kind === 'typed'} fresh={fresh && kind === 'typed'} onOpen={() => { setOpen(open === kind ? null : kind); setChanged(null); }} />
              {open === kind ? <Show style={v.ask}><T>{SENTENCE[kind].ask} It would go to <Who kind={kind} />.</T><Pair no={{ label: SENTENCE[kind].no, onPress: () => answer(kind, 'no'), testID: 'no' }} yes={{ label: SENTENCE[kind].yes, onPress: () => answer(kind, 'yes'), testID: 'yes' }} /></Show> : null}
              {changed === kind ? <Undone text={state.grants[kind].purpose > 1 ? 'Changed. Plan suggestions are allowed too.' : fresh ? '' : 'Done. This is what counts now.'} onUndo={state.before ? () => { act({ type: 'undo' }); setChanged(null); } : undefined} /> : null}
              {unsaved && kind === 'typed' ? <Show style={v.ask}><T>That didn’t save. Until it does, the stricter sentence counts and nothing goes.</T><Btn kind="line" label="Save it again" onPress={() => setUnsaved(false)} testID="save-again" /></Show> : null}
            </View>
          ))}
          <View style={quiet('video') && s.faded}><T r="lead">My lift videos always stay on this phone. Form has no way to send them.</T></View>
          <View style={quiet('live') && s.faded}><T r="lead">My workouts, logging and history work the same, whatever I choose.</T></View>
        </View>
        {fresh ? <View style={s.m16}><Note icon="info" c="ink">The old sentence counts until then.</Note></View> : null}
        {state.day && !fresh ? <View style={s.m16}><Btn kind="link" label="Earlier versions" icon={old ? 'chevron-up' : 'chevron-down'} onPress={() => setOld(!old)} testID="versions" />{old ? <Show><T r="strong">Before {dateOf(0)}</T><T c="soft">My typed questions, my voice and my photos stay on this phone.</T></Show> : null}</View> : null}
      </Screen>
    </App>
  );
}

function Sentence({ kind, state, held, fresh, onOpen }: { kind: Asked; state: State; held: boolean; fresh: boolean; onOpen: () => void }) {
  const skin = useSkin(), w = SENTENCE[kind], goes = state.grants[kind].answer === 'yes' && !held, line = [v.phrase, { color: skin.accent, textDecorationColor: skin.accent }];
  if (fresh) {
    return <T r="lead" testID="s-changed">{w.lead}{w.goes} <Who kind={kind} />, so Coach can answer about my own training<Text style={[v.added, { backgroundColor: skin.tint, color: skin.accent }]}> and suggest changes to my plan</Text>.</T>;
  }
  return (
    <T r="lead" style={v.tap} testID={`s-${kind}`} accessibilityRole="button" accessibilityHint="Opens the question for this sentence" onPress={onOpen}>
      {w.lead}{goes ? <><Text style={line}>{w.goes} <Who kind={kind} /></Text>, {w.tail}.</> : <><Text style={line}>{w.stays}</Text>.</>}
    </T>
  );
}

const v = StyleSheet.create({
  tap: { minHeight: k.target }, turn: { marginTop: sp.s24, gap: sp.s12 }, words: { marginTop: sp.s12, gap: sp.s14 }, ask: { gap: sp.s16, marginTop: sp.s12, marginBottom: sp.s12 }, phrase: { textDecorationLine: 'underline' }, added: { textDecorationLine: 'underline' },
});
