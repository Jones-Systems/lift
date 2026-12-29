// 6. Training goes from the old phone to the new one directly, with no account at all. Both phones show the same three words
// and the old one says yes. The pattern is signing in on a television with a code from your phone.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Home } from './home';
import { Btn, Erase, Link, Page, Rise, SetNow, Slip, T, Tap, Tick, Top, useLook, useSession, useStage, useSteps, useSystem, WayBtn } from './kit';
import { many, PHONE, wordsFor } from './model';

type At = 'today' | 'words' | 'moving' | 'done' | 'noold' | 'after';
const PARTS = [many(PHONE.workouts, 'workout'), 'Your plan', `${many(PHONE.weights, 'weight')} you lift`, 'Notes to Coach'] as const;
const PART_MS = 700;
type Then = 'leave' | 'clear' | 'both';
const THEN: readonly { id: Then; name: string; detail: string }[] = [
  { id: 'leave', name: 'Leave it as it is', detail: 'It keeps its own copy. New workouts go on this phone only.' },
  { id: 'clear', name: 'Clear Form from it', detail: 'For when it goes to someone else.' },
  { id: 'both', name: 'Keep both in step', detail: 'This one needs an account.' },
];

export function V6({ state }: { state: string }) {
  const steps = useSteps<At>(state === 'match' || state === 'late' ? 'words' : (state as At)), look = useLook(), { calm } = useStage(), session = useSession();
  const [round, setRound] = useState(0), [old, setOld] = useState<'open' | 'match'>(state === 'match' ? 'match' : 'open'), [late, setLate] = useState(state === 'late'), [note, setNote] = useState<{ text: string; warn?: boolean } | null>(null);
  const [moved, setMoved] = useState(0), [then, setThen] = useState<Then | null>(null), [joining, setJoining] = useState(false), [fresh, setFresh] = useState(state === 'today'), [gone, setGone] = useState(false), words = wordsFor(round);
  const system = useSystem(() => { if (steps.at === 'noold') { setFresh(false); steps.go('after'); } else { setJoining(false); setThen('both'); } }, () => setNote({ text: 'That didn’t finish. Nothing changed.', warn: true }));
  useEffect(() => {
    if (steps.at !== 'moving' || moved >= PARTS.length) return undefined;
    const id = setTimeout(() => setMoved((n) => (calm ? PARTS.length : n + 1)), PART_MS); return () => clearTimeout(id);
  }, [calm, moved, steps.at]);
  const begin = () => { setLate(false); setOld('open'); setNote(null); setMoved(0); steps.go('words'); };

  if (steps.at === 'today') return (
    <Page center top={<Top />}>
      <T kind="hero">Is your old phone nearby?</T>
      <T>Your training can come straight across. No account, no password.</T>
      <View style={s.stack}>
        <Btn label="Yes, bring it over" onPress={begin} testID="v6-yes" />
        <Btn as="soft" label="I don’t have it" onPress={() => steps.go('noold')} testID="v6-no" />
        <Link center label="I’m new to Form" onPress={() => { setFresh(true); setNote(null); steps.go('after'); }} testID="v6-new" />
      </View>
    </Page>
  );

  if (steps.at === 'words') return (
    <Page top={<Top onBack={() => steps.go('today')} />}>
      <T kind="strong" color={look.soft}>This phone</T>
      {late ? (
        <Rise style={s.stack}>
          <T kind="hero">These words have run out.</T><T>They only last ten minutes. New ones take a second.</T>
          <Btn label="Show new words" onPress={() => { setRound((n) => n + 1); setLate(false); setOld('open'); }} testID="v6-newwords" />
        </Rise>
      ) : (
        <>
          <Rise key={round}><T kind="number" accessibilityLabel={`Your words are ${words.join(', ')}`} testID="v6-words">{words.join('\n')}</T></Rise>
          {note ? <Slip key={note.text} text={note.text} tone={note.warn ? 'warn' : 'calm'} testID="v6-note" /> : null}
          <View style={[s.old, { backgroundColor: look.calm, borderRadius: look.round }]}>
            <T kind="strong" color={look.calmSoft}>Your old phone</T>
            {old === 'open' ? (
              <><T>Open Form, go to Settings and tap this.</T><Btn as="raise" icon="arrow-right" label="Move to a new phone" onPress={() => { setNote(null); setOld('match'); }} testID="v6-move" /></>
            ) : (
              <Rise style={s.stack}>
                <T>Does the new phone say <T kind="strong">{words.join(', ')}</T>? Only say yes if it’s in your hand.</T>
                <View style={s.pair}>
                  <Btn grow label="Yes, it does" onPress={() => { setMoved(0); steps.go('moving'); }} testID="v6-match" />
                  <Btn grow as="raise" label="No" onPress={() => { setOld('open'); setRound((n) => n + 1); setNote({ text: 'Stopped. Nothing left your old phone. Here are new words.', warn: true }); }} testID="v6-nomatch" />
                </View>
              </Rise>
            )}
          </View>
        </>
      )}
    </Page>
  );

  if (steps.at === 'moving') {
    const all = moved >= PARTS.length;
    return (
      <Page top={<Top />} foot={all ? <Btn label="Carry on" onPress={() => steps.go('done')} testID="v6-carry" /> : <Link center label="Stop" onPress={() => { setNote({ text: 'Stopped. Everything is still on your old phone.', warn: true }); setOld('open'); steps.go('words'); }} testID="v6-stop" />}>
        <T kind="hero">{all ? 'It’s all here.' : 'Coming across.'}</T>
        <T>{all ? 'Nothing was taken off your old phone.' : 'Keep Form open on both phones.'}</T>
        <View>{PARTS.map((x, i) => <View key={x} style={s.part}><Tick on={i < moved} /><T kind="name" color={i < moved ? look.ink : look.soft}>{x}</T></View>)}</View>
      </Page>
    );
  }

  if (steps.at === 'done') return (
    <View style={s.fill}>
      <Page top={<Top />} foot={<Btn label="Go to today" disabled={!then} onPress={() => { setFresh(false); setNote(null); steps.go('after'); }} testID="v6-finish" />}>
        <T kind="hero">What about the old phone?</T>
        <View>{THEN.map((x) => (
          <Tap key={x.id} label={`${x.name}. ${x.detail}`} role="radio" on={then === x.id} onPress={() => { setNote(null); setJoining(x.id === 'both'); setThen(x.id === 'both' ? null : x.id); }} testID={`v6-then-${x.id}`} style={s.then}><Tick on={then === x.id} /><View style={s.fill}><T kind="name">{x.name}</T><T color={look.soft}>{x.detail}</T></View></Tap>
        ))}</View>
        {joining ? <Rise style={s.pair}><WayBtn way="apple" shape="half" onPress={() => system.ask('apple')} /><WayBtn way="google" shape="half" onPress={() => system.ask('google')} /></Rise> : null}
        {note ? <Slip key={note.text} text={note.text} tone="warn" testID="v6-note" /> : null}
        {then ? <Slip key={then} text={then === 'clear' ? 'Form will be cleared from it. You can undo this until you leave this page.' : then === 'both' ? 'Both phones are in your account now.' : 'It stays as it is.'} onUndo={() => setThen(null)} testID="v6-then" /> : null}
      </Page>
      {system.sheet}
    </View>
  );

  if (steps.at === 'noold') return (
    <View style={s.fill}>
      <Page top={<Top onBack={() => steps.go('today')} />} foot={<Btn as="soft" label="Start fresh" onPress={() => { setFresh(true); setNote({ text: 'Started fresh. If the old phone turns up, you can still bring its training over.' }); steps.go('after'); }} testID="v6-fresh" />}>
        <T kind="hero">Did you ever add an account?</T>
        <T>If you did, your training is in it. If you’re not sure, it does no harm to try.</T>
        {note ? <Slip key={note.text} text={note.text} tone="warn" /> : null}
        <WayBtn way="apple" onPress={() => system.ask('apple')} /><WayBtn way="google" onPress={() => system.ask('google')} />
        <Link label="Form is on my tablet" icon="arrow-right" onPress={begin} testID="v6-tablet" />
        <T color={look.soft}>If it was only ever on the lost phone, we can’t bring it back. Nobody else has a copy.</T>
      </Page>
      {system.sheet}
    </View>
  );

  const none = fresh || gone;
  return (
    <Home workouts={none ? 0 : PHONE.workouts} where={none ? 'Nothing is kept yet.' : then === 'both' ? 'On both phones and in your account.' : 'On this phone only.'}>
      {note ? <Slip key={note.text} text={note.text} testID="v6-home-note" /> : null}
      <T kind="title">{fresh ? 'A first, easy one' : 'Right where you left off'}</T>
      <SetNow session={session} />
      <View style={[s.old, { backgroundColor: look.mist, borderRadius: look.round }]}>
        <T kind="strong">{fresh ? 'Old phone turned up?' : 'New phone one day?'}</T>
        <T>{fresh ? 'Bring its training over whenever you like.' : 'Do the same again. You only need both phones and a minute.'}</T>
        <Link label={fresh ? 'Bring it over' : 'See how it goes'} icon="arrow-right" onPress={begin} testID="v6-again" />
      </View>
      {fresh ? null : <Erase gone={gone} onGone={() => setGone(true)} onBack={() => setGone(false)} />}
      {none ? null : <View style={s.part}><Icon name="check" size={20} color={look.act} /><T kind="small" color={look.soft}>{then === 'both' ? 'On both phones and in your account.' : 'On this phone only. No account.'}</T></View>}
    </Home>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, stack: { gap: 12 }, pair: { flexDirection: 'row', gap: 10 }, old: { padding: 20, gap: 12 }, part: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
  then: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 12, justifyContent: 'flex-start' },
});
