// 8. Clinical: held until you release it. Spoken notes between sets become words on the phone and wait there, so no question ever
// interrupts training. After the workout each note is held or sent, any word can be blacked out, and what is sent waits ten more
// seconds in case it was a mistake. Borrowed from "undo send" in email.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { count, dateOf } from './model';
import { App, Btn, Choice, From, IconBtn, Nav, Note, Pair, Screen, Show, s, T, Title, Undone, useAic, useEnv, useScreen, useSkin, Who } from './kit';
import { k, rad, sp } from './tokens';

type Held = { id: number; at: string; words: readonly string[]; hidden: readonly number[]; send: boolean | null; gone?: boolean; answer: string };
const SAID: readonly { at: string; text: string; answer: string }[] = [
  { at: 'Squat, set 2', text: 'Bar drifted forward on rep five.|Slept badly|because of the new job.', answer: 'It drifted once in 18 reps. Keep 60 kg next time and think “chest up” from rep four.' },
  { at: 'Bench press, set 3', text: 'That felt easy,|two more in me.', answer: 'Two in reserve at 40 kg is room for 42.5 kg next time.' },
  { at: 'Row, set 1', text: 'Grip gave out|before my back did.', answer: 'Swap the order next time: rows before bench press, while your grip is fresh.' },
];
const note = (i: number): Held => ({ id: i, at: SAID[i].at, words: SAID[i].text.split('|'), hidden: [], send: null, answer: SAID[i].answer });
const KG = ['60 kg', '60 kg', '40 kg', '35 kg'];
type Step = 'rest' | 'listening' | 'done' | 'release' | 'leaving' | 'sent';

export function V8({ start }: { start: string }) {
  const later = start === 'later', [state, act] = useAic(...(later ? [{ type: 'days' as const, days: 30 }] : []));
  const [step, setStep] = useState<Step>(start === 'start' ? 'rest' : start === 'speech' ? 'rest' : later || start === 'offline' ? 'release' : start as Step), [notes, setNotes] = useState<readonly Held[]>(start === 'start' || start === 'speech' ? [note(0)] : ['leaving', 'offline'].includes(start) ? [{ ...note(0), send: true, hidden: [1, 2] }, { ...note(1), send: true }, note(2)] : [note(0), note(1), note(2)]);
  const next = notes.length === 1 ? 3 : 1, [working, setWorking] = useState(false), [cant, setCant] = useState(start === 'speech'), [offline, setOffline] = useState(start === 'offline'), [left, setLeft] = useState<number>(k.holdS), [heard, setHeard] = useState(0), [rest, setRest] = useState<number>(k.restS), { calm } = useEnv(), skin = useSkin();
  useScreen(step);
  const going = notes.filter((n) => n.send && !n.gone), saying = SAID[Math.min(notes.length, 2)].text.replace(/\|/g, ' ').split(' ');
  useEffect(() => { if (working || rest <= 0) return undefined; const h = setTimeout(() => setRest(rest - 1), k.second); return () => clearTimeout(h); }, [rest, working]);
  useEffect(() => { if (step !== 'listening') return undefined; if (heard >= saying.length) return undefined; const h = setTimeout(() => setHeard(calm ? saying.length : heard + 1), calm ? k.show : k.wordMs); return () => clearTimeout(h); }, [step, heard, saying.length, calm]);
  useEffect(() => {
    if (step !== 'leaving') return undefined;
    if (left <= 0) { going.forEach((n) => act({ type: 'send', approved: true, pack: { kind: 'typed', title: n.at, lines: [shown(n)], use: 'one answer' } })); setNotes((l) => l.map((n) => (n.send ? { ...n, gone: true } : n))); setStep('sent'); return undefined; }
    const h = setTimeout(() => setLeft(left - 1), k.second); return () => clearTimeout(h);
  }, [step, left]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (id: number, patch: Partial<Held>) => setNotes((l) => l.map((n) => (n.id === id ? { ...n, ...patch } : n)));

  if (step === 'rest' || step === 'listening') {
    const on = step === 'listening', full = notes.length >= 3;
    return (
      <App home="workout">
        <Screen testID="v8-rest" head={<Nav title={['Back squat', 'Back squat', 'Bench press', 'Bent-over row'][notes.length]} right={on ? null : <Btn kind="link" label="Finish" onPress={() => setStep('done')} testID="finish" />} />}
          footer={on ? <Pair no={{ label: 'Throw it away', onPress: () => setStep('rest'), testID: 'drop' }} yes={{ label: 'Hold it', onPress: () => { setNotes((l) => [...l, note(l.length)]); setStep('rest'); }, testID: 'hold', disabled: heard < saying.length }} />
            : <><Btn kind="soft" icon="mic" label={full ? 'Three notes held' : 'Say a note'} disabled={full} onPress={() => { setHeard(0); setCant(false); setStep('listening'); }} testID="say" /><Btn label={working ? `Log set ${next}` : `Start set ${next}`} onPress={() => { setRest(k.restS); setWorking(!working); }} testID="set" /></>}>
          {on ? (
            <Show key="on"><T c="soft">Turning your voice into words on this phone</T><T r="lead" style={s.m12} accessibilityLiveRegion="polite">{saying.slice(0, heard).join(' ') || '…'}</T></Show>
          ) : (
            <Show key="off" still>
              <T c="soft">{working ? `Set ${next}` : 'Rest'}</T><T r="timer" testID="rest">{working ? KG[notes.length] : `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`}</T>
              <T r="strong">{working ? 'for 6 steady reps' : `Next: set ${next}, ${KG[notes.length]} for 6`}</T>
              {cant ? <Show style={v.cant}><Note icon="mic-off" c="ink">This phone can’t turn speech into words in your language.</Note><T c="soft">Type your note, or answer one separate question first: may the recording go to <Who kind="recording" />?</T><Pair no={{ label: 'I’ll type it', onPress: () => setCant(false), testID: 'type' }} yes={{ label: 'Yes, recordings', onPress: () => { act({ type: 'answer', kind: 'recording', answer: 'yes' }); setCant(false); }, testID: 'recording' }} /></Show> : null}
              <Title r="section" style={s.m32}>{count(notes.length, 'note')} held on this phone</Title>
              <View style={[v.list, s.m12]}>{notes.map((n) => <View key={n.id}><T c="soft">{n.at}</T><T>{n.words.join(' ')}</T></View>)}</View>
              {state.grants.recording.answer === 'yes' ? <View style={s.m16}><Undone text="Recordings may go to be turned into words." onUndo={state.before ? () => { act({ type: 'undo' }); setCant(true); } : undefined} /></View> : null}
            </Show>
          )}
        </Screen>
      </App>
    );
  }
  if (step === 'done') {
    return (
      <App home="workout">
        <Screen testID="v8-done" head={<Nav title="Workout saved" />} footer={<><Btn label="Go through my notes" onPress={() => setStep('release')} testID="notes" /><Btn kind="link" label="Leave them on this phone" style={v.mid} onPress={() => setStep('sent')} testID="leave" /></>}>
          <T r="stat">2,880 kg</T><T c="soft">9 sets in 41 minutes</T>
          <Title r="section" style={s.m32}>{count(notes.length, 'note')} waiting. None sent.</Title>
          <T style={s.m8}>They’re on this phone. Coach reads one only if you send it, and you can black out words first.</T>
        </Screen>
      </App>
    );
  }
  if (step === 'release') {
    const n = going.length;
    return (
      <App home="workout">
        <Screen testID="v8-release" head={<Nav back={{ label: 'Workout', onPress: () => setStep('done') }} />}
          footer={<>{offline ? <Show><Note icon="wifi-off" c="ink">No connection. Nothing went, and nothing will go later by itself.</Note></Show> : null}<Pair no={{ label: 'Hold all', onPress: () => { setNotes((l) => l.map((x) => ({ ...x, send: false }))); setStep('sent'); }, testID: 'hold-all' }} yes={{ label: n ? offline ? 'Try again' : `Send ${n}` : 'Send none', disabled: !n, onPress: () => { setOffline(false); setLeft(k.holdS); setStep('leaving'); }, testID: 'send' }} /></>}>
          <View style={v.count}><T r="stat">{n}</T><T style={s.shrink}>of {notes.length} {n === 1 ? 'goes' : 'go'} to AI{later ? `. Held since ${dateOf(0)}` : ''}</T></View>
          <T c="soft">Tap words to black them out. Sent notes go to <Who kind="typed" /> for one answer each.</T>
          <View style={v.list}>
            {notes.map((x) => (
              <View key={x.id} style={v.note}>
                <T c="soft">{x.at}</T>
                <View style={v.words}>
                  {x.words.map((w, i) => { const off = x.hidden.includes(i); return (
                    <Pressable key={i} testID={`w-${x.id}-${i}`} accessibilityRole="checkbox" accessibilityState={{ checked: !off }} accessibilityLabel={off ? 'Blacked out' : w} onPress={() => change(x.id, { hidden: off ? x.hidden.filter((h) => h !== i) : [...x.hidden, i] })} style={v.word}>
                      <View style={[v.chunk, { backgroundColor: off ? skin.cover : skin.quiet }]}><T style={off && { color: skin.cover }}>{w}</T></View>
                    </Pressable>
                  ); })}
                </View>
                <Choice testID={`n${x.id}`} label={x.at} value={x.send === null ? null : x.send ? 'send' : 'hold'} onChange={(a) => change(x.id, { send: a === 'send' })} options={[{ value: 'hold', label: 'Hold here' }, { value: 'send', label: 'Send to AI' }]} />
              </View>
            ))}
          </View>
        </Screen>
      </App>
    );
  }
  if (step === 'leaving') {
    return (
      <App home="workout">
        <Screen testID="v8-leaving" tone={skin.quiet} tabs={false} head={<Nav title="Nothing has gone yet" />} footer={<><Btn kind="soft" label="Stop, hold them here" onPress={() => setStep('release')} testID="stop" /><Btn kind="soft" label="Send now" onPress={() => setLeft(0)} testID="now" /></>}>
          <T r="timer" accessibilityLabel={`${left} seconds`}>0:{String(left).padStart(2, '0')}</T>
          <Title r="section" style={s.m8}>{count(going.length, 'note')} will go</Title>
          <View style={v.list}>{going.map((n) => <View key={n.id}><T c="soft">{n.at}</T><T><Blacked n={n} /></T></View>)}</View>
        </Screen>
      </App>
    );
  }
  const sent = notes.filter((n) => n.gone);
  return (
    <App home="workout">
      <Screen testID="v8-sent" head={<Nav title="After your workout" />} footer={<Btn label="Done" onPress={() => { setNotes([note(0)]); setStep('rest'); }} testID="done" />}>
        <Title>{sent.length ? `${count(sent.length, 'answer')} for next time` : 'All held on this phone'}</Title>
        {sent.length ? null : <T style={s.m8}>Your notes stay with this workout. You can read them in Progress, or send one another day.</T>}
        <View style={v.list}>{sent.map((n) => { const e = state.log.find((x) => x.title === n.at); return (
          <Show key={n.id} style={v.answer}>
            <T c="soft">{n.at}</T>{e?.status === 'deleted' ? <Undone text="Deleted from Form." onUndo={state.before ? () => act({ type: 'undo' }) : undefined} /> : <><View style={v.said}><T c="soft" style={s.fill}><Blacked n={n} /></T><IconBtn icon="trash-2" label={`Delete the note from ${n.at}`} onPress={() => e && act({ type: 'delete', id: e.id })} testID={`delete-${n.id}`} /></View><T>{n.answer}</T><From ai /></>}
          </Show>
        ); })}</View>
        {notes.length > sent.length && sent.length ? <View style={s.m24}><Note icon="lock-keyhole">{`${count(notes.length - sent.length, 'note')} still held here.`}</Note></View> : null}
        <View style={s.m16}><Btn kind="link" icon="pencil" label="Go through them again" onPress={() => setStep('release')} testID="again" /></View>
      </Screen>
    </App>
  );
}
/** The words as they would arrive: a blacked-out word is not in them at all. */
const shown = (n: Held) => n.words.map((w, i) => (n.hidden.includes(i) ? '[hidden]' : w)).join(' ');
function Blacked({ n }: { n: Held }) {
  const skin = useSkin();
  return <>{n.words.map((w, i) => (n.hidden.includes(i) ? <Text key={i} accessibilityLabel="hidden word"><Text style={{ backgroundColor: skin.cover, color: skin.cover }}>hidden</Text> </Text> : `${w} `))}</>;
}

const v = StyleSheet.create({
  list: { marginTop: sp.s20, gap: sp.s20 }, note: { gap: sp.s4 }, words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp.s8 }, word: { minHeight: k.target, minWidth: k.target, maxWidth: '100%', justifyContent: 'center' }, chunk: { borderRadius: rad.small, paddingHorizontal: sp.s8, paddingVertical: sp.s4 },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: sp.s12 }, mid: { alignSelf: 'center' }, cant: { gap: sp.s12, marginTop: sp.s16 }, answer: { gap: sp.s4 }, said: { flexDirection: 'row', alignItems: 'center' },
});
