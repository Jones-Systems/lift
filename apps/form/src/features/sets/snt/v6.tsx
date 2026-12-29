// 6. Refined. Notes to yourself. You write the words right after a workout; Form only carries them, a few times, then hands
// the note back. Learned from letters to your future self. Private words are covered on the lock screen.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { Example, LockScreen, usePhone } from './phone';
import { clock, OWN_LIMIT, plural, privateWord, suggested, WORKOUTS, type Workout } from './state';
import { Act, Band, Btn, Chip, G, In, Page, Row, Sheet, Switch, T, Undo, s, useFace, useShort, useStore, useTh } from './ui';
import { px } from './tokens';

type When = 'next' | 'three' | 'gap';
type Note = { id: number; words: string; when: When; sent: number; cover: boolean; rest: boolean };
type State = { notes: readonly Note[]; draft: string; when: When; cover: boolean; hold: boolean; messages: boolean };
const WHEN: Record<When, { label: string; line: string; most: number }> = { next: { label: 'The next workout morning', line: 'Once', most: 1 }, three: { label: 'The next three workout mornings', line: 'Three times, then it rests', most: 3 }, gap: { label: 'After a week without a workout', line: 'Once, and only then', most: 1 } };
const STARTERS = ['It’s never as long as you think.', 'You like the walk home after.', 'Just the first set. Then see.'];
const MINE: Note = { id: 1, words: 'It’s never as long as you think.', when: 'three', sent: 1, cover: false, rest: false }, OLD: Note = { id: 2, words: 'Put the radio on first.', when: 'three', sent: 3, cover: false, rest: true };
const FRESH: State = { notes: [], draft: '', when: 'three', cover: false, hold: false, messages: true };
type Where = 'done' | 'home' | 'write' | 'when' | 'notes' | 'settings';

export function V6({ start }: { start: string }) {
  const known = ['later', 'lock', 'ignored'].includes(start), store = useStore<State>({ ...FRESH, notes: known ? (start === 'ignored' ? [{ ...MINE, sent: 2, rest: true }, OLD] : [MINE, OLD]) : [], draft: start === 'private' ? 'Your knee felt fine last time.' : ['when', 'ask', 'refused'].includes(start) ? STARTERS[0] : '' }), { s: st, set } = store, th = useTh(), big = useFace('title'), short = useShort();
  const phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked');
  const [tab, go] = useState<Tab>('today'), [at, setAt] = useState<Where>(start === 'start' ? 'done' : known ? 'notes' : start === 'write' || start === 'private' ? 'write' : 'when'), [workout, openWorkout] = useState<Workout | null>(null), [ask, setAsk] = useState(start === 'ask'), [no, setNo] = useState(start === 'refused'), [lock, setLock] = useState<Note | null>(start === 'lock' ? MINE : null);
  const word = privateWord(st.draft), covered = st.cover || !!word, w = WORKOUTS[1], time = suggested(w), shown = (n: { words: string; cover: boolean }) => (n.cover ? 'A note from you. Open Form to read it.' : n.words);
  const leave = () => { set({ notes: [{ id: Date.now(), words: st.draft.trim(), when: st.when, sent: 0, cover: covered, rest: false }, ...st.notes], draft: '' }, { at: 'notes', text: 'Your note is waiting.' }); setAsk(false); setNo(false); setAt('notes'); };
  const slot = <Row icon="pencil" label="Notes to yourself" sub={st.notes.length ? `${plural(st.notes.filter((n) => !n.rest).length, 'note')} waiting` : 'Words you’d want to read on a slow morning'} onPress={() => setAt(st.notes.length ? 'notes' : 'write')} id="enter" />;
  const done = (
    <Page id="done" foot={<Btn quiet label="Done" onPress={() => setAt('home')} id="skip" />}>
      <G n={short ? 0 : 24} /><T as="body" tone="soft">Monday, 35 minutes</T><G n={4} /><T as="title">That’s the workout saved</T><G n={28} />
      <T as="lead">While it’s fresh: what would you say to yourself on a morning you didn’t feel like it?</T><G n={14} /><Act label="Leave yourself a note" icon="pencil" onPress={() => setAt('write')} id="enter" />
      <T as="label" tone="soft">Form can bring it back to you before a workout. Your words, nobody else’s.</T>
      <G n={26} /><T as="body" tone="soft">Or begin with one of these</T>{STARTERS.map((x, i) => <Act key={x} label={x} tone="ink" onPress={() => { set({ draft: x }); setAt('write'); }} id={`begin-${i}`} />)}
    </Page>
  );
  const write = (
    <Page id="write" back={st.notes.length ? 'Notes' : 'Back'} onBack={() => setAt(st.notes.length ? 'notes' : 'home')} foot={st.draft.trim() ? <Btn label="Next" onPress={() => setAt('when')} id="next" /> : undefined}>
      <T as="body" tone="soft">A note to yourself</T><G n={8} />
      <TextInput value={st.draft} onChangeText={(draft) => set({ draft })} multiline maxLength={OWN_LIMIT} placeholder="Write it the way you’d say it." placeholderTextColor={th.soft} accessibilityLabel="Your note" testID="words" allowFontScaling={false} style={[big, v.words, { color: th.ink, borderBottomColor: th.deep }]} />
      <G n={8} /><T as="label" tone="soft">{st.draft ? `${plural(OWN_LIMIT - st.draft.length, 'letter')} left, so it fits a lock screen.` : 'Short is best. Or begin with one of these.'}</T>
      {word ? <In><G n={16} /><Band style={v.pad}><T as="body">{`Other people can see your lock screen, so “${word}” stays off it. The note will arrive covered: “A note from you.”`}</T></Band></In> : null}
      {!st.draft ? <><G n={20} />{STARTERS.map((x) => <Act key={x} label={x} tone="ink" onPress={() => set({ draft: x })} id={`starter-${STARTERS.indexOf(x)}`} />)}</> : null}
    </Page>
  );
  const when = (
    <Page id="when" back="Words" onBack={() => setAt('write')} foot={ask ? <Sheet><T as="body">Your phone will ask next. Yes lets Form carry this note. It won’t send words of its own.</T><Btn label="Continue" onPress={() => phone.request(leave, () => { setAsk(false); setNo(true); })} id="continue" /><Act label="Not now" onPress={() => setAsk(false)} id="not-now" style={v.mid} /></Sheet>
      : no ? <Sheet><T as="body">Your phone keeps Form quiet. The note can wait at the top of Today instead.</T><Act label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok) leave(); })} id="phone-settings-open" /><Btn label="Keep it on Today" onPress={leave} id="on-today" /></Sheet>
      : <Btn label="Leave the note" onPress={() => (phone.perm === 'allowed' ? leave() : phone.perm === 'refused' ? setNo(true) : setAsk(true))} id="leave" />}>
      <T as="title">When should it reach you?</T><G n={16} />
      {(Object.keys(WHEN) as When[]).map((k) => <Chip key={k} label={WHEN[k].label} sub={WHEN[k].line} on={st.when === k} onPress={() => set({ when: k })} id={`when-${k}`} style={v.choice} />)}
      <G n={14} /><Example time={clock(time)} title="From you" words={shown({ words: st.draft, cover: covered })} />
      {word ? <><G n={8} /><T as="label" tone="soft">{`Covered, because it mentions “${word}”.`}</T></> : <Switch label="Cover my words" sub={st.cover ? 'The lock screen only says there’s a note.' : 'Anyone who sees your phone can read it.'} on={st.cover} onPress={() => set({ cover: !st.cover })} id="cover" />}
    </Page>
  );
  const alter = (id: number, patch: Partial<Note>, text: string) => set({ notes: st.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }, { at: 'notes', text });
  const notes = (
    <Page id="notes" back="Today" onBack={() => setAt('home')} foot={<Btn quiet label="Write another" onPress={() => { set({ draft: '' }); setAt('write'); }} id="another" />}>
      <T as="title">Notes to yourself</T><G n={6} /><Undo store={store} at="notes" />{phone.perm === 'refused' ? <T as="body" tone="soft">Your phone keeps Form quiet, so these wait on Today.</T> : null}
      {st.notes.length === 0 ? <><G n={12} /><T as="lead">No notes. Nothing will be sent.</T></> : null}
      {st.notes.map((n) => { const x = WHEN[n.when]; return (
        <View key={n.id} style={v.note}>
          <T as="head">{n.words}</T><G n={4} />
          <T as="body" tone="soft">{n.rest ? (n.sent < x.most ? 'Resting. Two mornings went by without an answer, so it came back to you.' : `Resting. It reached you ${plural(n.sent, 'time')}.`) : st.hold ? 'On hold until Monday.' : `${x.label}${x.most > 1 ? `, ${plural(x.most - n.sent, 'more time')}` : ''}, about ${clock(time)}.${n.cover ? ' Covered.' : ''}`}</T>
          <View style={[s.wrap, v.noteActs]}>{n.rest ? <Act label="Send it again" onPress={() => alter(n.id, { rest: false, sent: 0 }, 'It’s waiting again.')} id={`again-${n.id}`} /> : <Act label="See it arrive" onPress={() => setLock(n)} id={`see-${n.id}`} />}<Act label="Change it" onPress={() => { set({ draft: n.words, when: n.when, cover: n.cover, notes: st.notes.filter((o) => o.id !== n.id) }); setAt('write'); }} id={`change-${n.id}`} />{n.rest ? null : <Act label="Let it rest" onPress={() => alter(n.id, { rest: true }, 'Resting. Nothing will be sent.')} id={`rest-${n.id}`} />}</View>
        </View>
      ); })}
      <G n={10} />{st.notes.some((n) => !n.rest) ? <Switch label="Away this week" sub={st.hold ? 'Every note waits until Monday.' : 'Hold every note until Monday.'} on={st.hold} onPress={() => set({ hold: !st.hold })} id="hold" /> : null}
      <Messages on={st.messages} set={(messages) => set({ messages })} /><T as="label" tone="soft" style={v.small}>One note a day at most, never between 9:00 PM and 6:30 AM.</T>
    </Page>
  );
  return (
    <>
      {workout ? <WorkoutPage w={workout} onBack={() => openWorkout(null)} /> : at === 'done' ? done : at === 'write' ? write : at === 'when' ? when : at === 'notes' ? notes : at === 'settings' ? <Settings onBack={() => setAt('home')} summary={st.notes.length ? 'Only notes you wrote yourself' : 'None. Form sends only what you write.'} open={() => setAt(st.notes.length ? 'notes' : 'write')} messages={st.messages} setMessages={(messages) => set({ messages })} /> : <Home tab={tab} go={go} slot={{ today: slot }} settings={() => setAt('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={2} time={time} title="From you" words={shown(lock)} back="Notes" onClose={() => setLock(null)} onOpen={() => { setLock(null); openWorkout(w); }} more={[{ label: 'I’ve read this one enough', id: 'enough', run: () => 'The note would rest, and wait for you in the app.' }]} /> : null}
      {phone.layer}
    </>
  );
}
const v = StyleSheet.create({ words: { minHeight: px.n132, paddingVertical: px.n8, borderBottomWidth: px.n1, textAlignVertical: 'top', ...({ outlineStyle: 'none' } as object) }, mid: { alignSelf: 'center' }, choice: { marginBottom: px.n10, borderRadius: px.n26, paddingVertical: px.n12 }, note: { paddingVertical: px.n16 }, noteActs: { columnGap: px.n22, rowGap: 0, marginTop: px.n2 }, small: { marginTop: px.n8 }, pad: { paddingVertical: px.n16 } });
