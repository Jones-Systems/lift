// 3. Standard: a shelf for what is waiting. Anything that hasn't reached the account sits on one shelf at the foot of every
// tab. It can be read, changed or taken back there. The shelf is gone when nothing waits.
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { changeSet, done, hurts, LIFTS, ownReply, plural, type SetRecord } from './model';
import { Ask, Btn, Chips, Ico, Later, Rise, Step, T, Tabs, Tap, Undo, useAfter, useScreen, useSet, useStart, type TabId, type VersionProps } from './ui';

type Thing = 'workout' | 'move' | 'ask' | 'old' | 'first';
type S = {
  tab: TabId; day: 'usual' | 'first' | 'back'; shelf: readonly Thing[]; open: boolean; look: Thing | null; tries: number; going: boolean; sets: readonly SetRecord[];
  moved: string | null; /** The tablet put Thursday's workout on Saturday. */ clash: boolean; question: string | null; coach: 'none' | 'waits' | 'has' | 'late' | 'answered'; note: string | null; account: boolean; reps: number; away: boolean;
};
const usual: S = { tab: 'today', day: 'usual', shelf: ['workout'], open: false, look: null, tries: 0, going: false, sets: done(9, 0), moved: null, clash: false, question: null, coach: 'none', note: null, account: true, reps: 0, away: false };
const Q = 'Can I do rows with a dumbbell instead?', LONG = 'Is 36 minutes enough?';
const STATES: Record<string, S> = {
  today: usual,
  shelf: { ...usual, open: true, shelf: ['workout', 'move', 'ask'], moved: 'Friday', question: Q, coach: 'waits' },
  conflict: { ...usual, open: true, shelf: ['move'], look: 'move', moved: 'Friday', clash: true, question: Q, coach: 'has' },
  coach: { ...usual, tab: 'coach', shelf: ['workout', 'ask'], question: Q, coach: 'waits' },
  'coach-late': { ...usual, tab: 'coach', shelf: [], question: Q, coach: 'late' },
  progress: { ...usual, tab: 'progress' },
  'day-one': { ...usual, day: 'first', shelf: [], sets: [], account: false },
  back: { ...usual, day: 'back', shelf: ['old'], sets: done(4, 0) },
};

export function V3({ state }: VersionProps) {
  const { k, top } = useSet(), [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, ...next }));
  useScreen(`${now.day}-${now.tab}-${now.open}`);
  // With signal, things leave in the order they came. A plan change that also changed elsewhere stays and asks.
  useAfter(now.going, 750, () => set((old) => {
    const next = old.shelf.find((x) => !(x === 'move' && old.clash));
    if (!next) return { ...old, going: false, note: old.shelf.length ? null : 'Everything is in your account.', open: old.shelf.length > 0, look: old.clash ? 'move' : null };
    if (next === 'move') return { ...old, clash: true };
    return { ...old, shelf: old.shelf.filter((x) => x !== next), coach: next === 'ask' ? 'has' : old.coach };
  }));
  useAfter(now.coach === 'has' && !now.going, 1600, () => put({ coach: 'late' }));
  if (now.away) return <Later when="On the way home" time="7:21" line="Your phone has signal again." onOpen={() => put({ away: false, open: true, going: true, tries: 2 })} />;
  return (
    <View style={[st.fill, { backgroundColor: k.paper }]} testID="aof-v3-page">
      <ScrollView style={st.fill} contentContainerStyle={[st.page, { paddingTop: top + 18 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {now.tab === 'today' ? <Today now={now} put={put} /> : now.tab === 'progress' ? <Progress now={now} /> : <Coach now={now} put={put} />}
      </ScrollView>
      <Shelf now={now} put={put} />
      <Tabs value={now.tab} fill={now.shelf.length ? k.quiet : k.paper} onChange={(tab) => put({ tab, open: false, note: null })} />
    </View>
  );
}
type Part = { now: S; put: (next: Partial<S>) => void };

function nameOf(thing: Thing, now: S): string {
  if (thing === 'workout') return `Tuesday’s workout, ${plural(now.sets.length, 'set')}`;
  if (thing === 'old') return `9 November, ${plural(now.sets.length, 'set')}`;
  if (thing === 'first') return `${now.day === 'back' ? 'Today’s workout' : 'Your first workout'}, ${plural(now.reps, 'set')}`;
  return thing === 'move' ? `Thursday’s workout, moved to ${now.moved}` : 'Your question for Coach';
}
function Shelf({ now, put }: Part) {
  const { k, low } = useSet(), [undo, setUndo] = useState<{ thing: Thing; at: number; back: Partial<S> } | null>(null), [taking, setTaking] = useState(false);
  useAfter(taking, 900, () => { setTaking(false); put(now.tries ? { going: true, tries: 2 } : { tries: 1 }); });
  if (!now.shelf.length && !undo) return now.note ? <Rise style={[st.note, { backgroundColor: k.tint }]}><Ico name="check" tone="main" /><T style={st.grow}>{now.note}</T></Rise> : null;
  const n = now.shelf.length, asks = now.clash && !now.going, title = asks ? 'One thing needs your answer' : 'Still on this phone';
  const take = (thing: Thing) => {
    const back: Partial<S> = { shelf: now.shelf, moved: now.moved, question: now.question, coach: now.coach };
    setUndo({ thing, at: n, back }); put({ shelf: now.shelf.filter((x) => x !== thing), look: null, ...(thing === 'move' ? { moved: null } : { question: null, coach: 'none' }) });
  };
  const choose = (day: string) => { setUndo(null); put({ moved: day, clash: false, shelf: now.shelf.filter((x) => x !== 'move'), open: false, look: null, note: `The workout is on ${day}, on both devices.` }); };
  const body = (thing: Thing) => {
    if (thing === 'move') return now.clash ? (
      <View style={st.gapS}><T tone="soft">You moved it to {now.moved} here. This morning your tablet moved it to Saturday. Which day?</T><View style={st.two}><Btn label={now.moved ?? 'Friday'} onPress={() => choose(now.moved ?? 'Friday')} style={st.grow} /><Btn kind="raised" label="Saturday" onPress={() => choose('Saturday')} style={st.grow} /></View></View>)
      : <Btn kind="link" label="Put it back on Thursday" onPress={() => take('move')} style={st.start} />;
    if (thing === 'ask') return (
      <View style={st.gapS}><TextInput value={now.question ?? ''} onChangeText={(question) => put({ question })} multiline accessibilityLabel="Your question" style={[st.edit, { color: k.ink, backgroundColor: k.raised }]} /><Btn kind="link" label="Take it back" onPress={() => take('ask')} style={st.start} /></View>);
    if (thing === 'first') return <T tone="soft">{now.day === 'back' ? 'Squat 65 lb and row 45 lb, 8 reps each.' : 'Back squat, no weight. If you lose this phone, this goes with it.'}</T>;
    return <Sets now={now} put={put} />;
  };
  return (
    <View style={[st.shelf, { backgroundColor: k.quiet }, now.open && { maxHeight: low ? '74%' : '68%' }]}>
      <Tap label={`${title}: ${n}. ${now.open ? 'Close' : 'Open'}`} open={now.open} onPress={() => put({ open: !now.open })} style={st.shelfHead}>
        <View style={st.grow}><T v="strong">{title}</T>{now.open ? null : <T v="small" tone="soft">{n ? `${nameOf(now.shelf[0], now)}${n > 1 ? `, and ${n - 1} more` : ''}` : 'Nothing now'}</T>}</View>
        <Ico name={now.open ? 'chevron-down' : 'chevron-up'} />
      </Tap>
      {now.open ? (
        <ScrollView style={st.shelfBody} contentContainerStyle={st.shelfIn} keyboardShouldPersistTaps="handled">
          {now.account ? <T v="small" tone="soft">{now.going ? 'Signal is back. Going to your account.' : asks ? 'The rest is in your account.' : now.tries === 1 ? 'No signal here yet. Form keeps trying by itself, so you can close it.' : 'These go to your account by themselves, in this order, when there is signal.'}</T>
            : <T v="small" tone="soft">You don’t have an account yet, so this phone has the only copy.</T>}
          {now.shelf.map((thing) => (
            <Rise key={thing}>
              <Tap label={nameOf(thing, now)} open={now.look === thing} onPress={() => put({ look: now.look === thing ? null : thing })} style={st.thing}><T v="strong" style={st.grow}>{nameOf(thing, now)}</T><Ico name={now.look === thing ? 'chevron-up' : 'chevron-down'} tone="soft" /></Tap>
              {now.look === thing ? <Rise style={st.thingBody}>{body(thing)}</Rise> : null}
            </Rise>))}
          {undo ? <Undo text={undo.thing === 'move' ? 'Back on Thursday.' : 'Question taken back.'} onUndo={() => { put(undo.back); setUndo(null); }} /> : null}
          {!now.account ? <Btn label="Make an account to keep it" onPress={() => put({ account: true, going: true })} /> : asks || now.going || !n ? null : <Btn kind="raised" label={taking ? 'Trying' : now.day === 'back' ? 'Send it now' : 'Try now'} disabled={taking} onPress={() => (now.day === 'back' ? put({ going: true }) : setTaking(true))} />}
          {now.tries === 1 && !taking && !now.going && n ? <Btn kind="link" label="Close Form" onPress={() => put({ away: true })} /> : null}
        </ScrollView>) : null}
    </View>
  );
}
function Sets({ now, put }: Part) {
  const { k } = useSet(), [id, setId] = useState<string | null>(null), one = now.sets.find((x) => x.id === id);
  return (
    <View style={st.gapS}>
      {LIFTS.filter((l) => now.sets.some((x) => x.lift === l.id)).map((l) => (
        <View key={l.id} style={st.lift}><T v="small" style={st.liftName}>{l.short}</T>
          {now.sets.filter((x) => x.lift === l.id).map((x) => <Tap key={x.id} label={`${l.name}, set ${x.n}: ${x.weight} pounds, ${x.reps} reps. Change`} selected={x.id === id} onPress={() => setId(x.id === id ? null : x.id)} style={[st.pill, { backgroundColor: x.id === id ? k.main : k.raised }]}><T v="small" tone={x.id === id ? 'onMain' : 'ink'}>{x.weight} × {x.reps}</T></Tap>)}
        </View>))}
      {one ? <Rise><Step label="Reps" unit="reps" value={one.reps} least={1} fill={k.raised} onChange={(reps) => put({ sets: changeSet(now.sets, one.id, { reps }, false) })} /></Rise> : <T v="small" tone="soft">Tap a set to change it before it goes.</T>}
    </View>
  );
}

/** A short workout done right on Today. Each set drops onto the shelf below. */
function Quick({ now, put, total, title, words }: Part & { total: number; title: string; words: string }) {
  const { k } = useSet(), n = now.reps, others = now.shelf.filter((x) => x !== 'first');
  return (
    <View style={[st.card, { backgroundColor: k.tint }]}><T v="head">{title}</T><T tone="soft">{words}</T>
      <View style={st.card3}>{Array.from({ length: total }, (_, x) => <View key={x} style={[st.block, { backgroundColor: x < n ? k.main : k.quietDown }]} />)}</View>
      {n < total ? <Btn label={`I did set ${n + 1}, 8 reps`} onPress={() => put({ reps: n + 1, shelf: [...others, 'first'] })} /> : null}
      {n ? <Btn kind="link" icon="undo-2" label={`Undo set ${n}`} onPress={() => put({ reps: n - 1, shelf: n > 1 ? now.shelf : others })} /> : null}
    </View>
  );
}

function Today({ now, put }: Part) {
  const { k } = useSet();
  if (now.day === 'first') {
    const n = now.reps, in3 = n >= 3;
    return (
      <View>
        <T v="title">{in3 ? 'That’s your first workout' : 'Start now, sign up later'}</T>
        <T v="lead" tone="soft" style={st.sub}>{now.account && !now.going ? 'It is in your account, on every device you use.' : in3 ? 'It is on this phone. Make an account when you want it kept somewhere safer.' : 'Three sets of squats with no weight. About five minutes. No account needed.'}</T>
        {in3 ? <View style={[st.card, { backgroundColor: k.tint }]}><T v="head">Next: Thursday, or any day you like</T><T tone="soft">The same squats and a row. About ten minutes.</T><Btn kind="link" label="Ask Coach what to expect" icon="message-square" onPress={() => put({ tab: 'coach', note: null })} style={st.start} /></View>
          : <Quick now={now} put={put} total={3} title="Back squat, no weight" words="Sit between your heels. Keep the whole foot down." />}
      </View>);
  }
  if (now.day === 'back') return (
    <View><T v="small" tone="soft">Tuesday, 28 December</T><T v="title">Pick up where it suits you</T>
      <T v="lead" tone="soft" style={st.sub}>Your last workout was on 9 November. A lighter one is ready: 6 sets, about 20 minutes.</T>
      <Quick now={now} put={put} total={6} title={now.reps < 3 ? 'Squat, 65 lb' : now.reps < 6 ? 'Row, 45 lb' : 'That’s today'} words={now.reps < 3 ? 'Sit between your heels. Keep the whole foot down.' : now.reps < 6 ? 'Long back. Pull to the bottom of your ribs.' : 'All six are on the shelf below. Nothing else to do.'} /></View>);
  const move = (day: string) => put(day === 'Thursday' ? { moved: null, shelf: now.shelf.filter((x) => x !== 'move'), clash: false } : { moved: day, shelf: now.shelf.includes('move') ? now.shelf : [...now.shelf, 'move'], note: null });
  return (
    <View>
      <T v="small" tone="soft">Tuesday</T><T v="title">Done for today</T>
      <T v="lead" tone="soft" style={st.sub}>Squat, row and press. 9 sets in 36 minutes.</T>
      <View style={[st.card, { backgroundColor: k.tint }]}>
        <T v="head">Next: {now.moved ?? 'Thursday'}</T><T tone="soft">Lunge, pull and press, about 30 minutes.</T>
        <Chips label="Day for the next workout" options={['Wednesday', 'Thursday', 'Friday']} value={now.moved ?? 'Thursday'} fill={k.raised} onPick={move} />
        {now.moved && now.shelf.includes('move') ? <Undo text="Moved. The change is on the shelf below." onUndo={() => move('Thursday')} /> : null}
      </View>
      <Btn kind="link" label="Ask Coach about today" icon="message-square" onPress={() => put({ tab: 'coach' })} style={st.start} />
    </View>
  );
}
function Progress({ now }: { now: S }) {
  if (now.day === 'first') return <View><T v="title">Nothing to show yet</T><T v="lead" tone="soft" style={st.sub}>Progress starts on your second day with the same lift, because one day can’t show a change.{now.reps ? ` You have ${plural(now.reps, 'set')} so far.` : ''}</T></View>;
  const waits = now.shelf.some((x) => x === 'workout' || x === 'old');
  return (
    <View>
      <T v="title">Squat is up 10 lb</T><T v="lead" tone="soft" style={st.sub}>From 85 to 95 lb in two weeks, for the same 8 reps.</T>
      <View style={st.facts}><T v="head">Row held at 65 lb</T><T tone="soft">Three workouts in a row, 10 reps each.</T><T v="head" style={st.fact}>Press is new</T><T tone="soft">One workout so far. It needs a second to compare.</T></View>
      <T v="small" tone="soft" style={st.fact}>{waits ? 'Worked out on this phone, and it counts the workout on the shelf.' : 'Worked out from what is in your account.'}</T>
    </View>
  );
}
function Coach({ now, put }: Part) {
  const { k } = useSet(), first = now.day === 'first', ask = (question: string) => put(hurts(question) ? { question, coach: 'answered', note: null } : { question, coach: 'waits', note: null, shelf: now.shelf.includes('ask') ? now.shelf : [...now.shelf, 'ask'] });
  return (
    <View>
      <T v="title">Coach</T>
      {now.question ? (
        <View style={st.talk}>
          <View style={[st.said, { backgroundColor: k.quiet }]}><T>{now.question}</T></View>
          {now.coach === 'waits' ? <T tone="soft" style={st.right}>On the shelf. Coach gets it when there is signal.</T> : null}
          {now.coach === 'has' ? <T tone="soft" style={st.right}>Coach has it.</T> : null}
          {now.coach === 'late' ? <Rise style={st.gapS}><T v="strong">Coach is slow to answer right now</T><T tone="soft">Your question arrived. The answer will be here when it comes, and nothing you do today has to wait for it.</T><View style={st.pair}><Btn kind="plain" label="Look again" onPress={() => put({ coach: 'answered' })} /><Btn kind="link" label="Take it back" onPress={() => put({ question: null, coach: 'none' })} /></View></Rise> : null}
          {now.coach === 'answered' ? <Rise><T v="lead">{now.question === Q ? 'Yes. Use one dumbbell and rest the other hand on a bench. Start with 25 lb, 10 on each side, and keep your back long.' : now.question === LONG ? 'Yes, for nine sets. If squats feel rushed, rest longer there and let it run to 40.' : ownReply(now.question)}</T></Rise> : null}
        </View>
      ) : <T v="lead" tone="soft" style={st.sub}>{first ? 'Ask anything. Coach hasn’t seen you train, so it may ask something back.' : 'Ask now, even with no signal. The question waits on the shelf until it can go.'}</T>}
      {!now.question || now.coach === 'answered' ? <View style={st.askBox}><Chips label="Questions to tap" options={[Q, LONG]} onPick={ask} /><Ask placeholder="Ask Coach" onSend={ask} /></View> : null}
    </View>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, page: { paddingHorizontal: 24, paddingBottom: 28 }, sub: { marginTop: 6 }, start: { alignSelf: 'flex-start', marginLeft: -10 }, gapS: { gap: 10 }, two: { flexDirection: 'row', gap: 10 }, pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  shelf: { borderTopLeftRadius: 28, borderTopRightRadius: 28 }, shelfHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, minHeight: 68, paddingVertical: 10 }, shelfBody: { flexShrink: 1 }, shelfIn: { paddingHorizontal: 24, paddingBottom: 12, gap: 8 },
  thing: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50 }, thingBody: { paddingBottom: 8 }, edit: { minHeight: 64, borderRadius: 18, padding: 14, fontSize: 17, lineHeight: 24, fontFamily: 'AtkinsonNext400' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 18, minHeight: 52, borderRadius: 26 },
  lift: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }, liftName: { minWidth: 54 }, pill: { minHeight: 44, minWidth: 74, borderRadius: 22, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  card: { marginTop: 20, marginBottom: 10, borderRadius: 28, padding: 20, gap: 10 }, card3: { flexDirection: 'row', gap: 6, marginVertical: 4 }, block: { flex: 1, height: 8, borderRadius: 4 }, facts: { marginTop: 24 }, fact: { marginTop: 18 },
  talk: { marginTop: 18, gap: 14 }, said: { alignSelf: 'flex-end', maxWidth: '88%', borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12 }, right: { textAlign: 'right' }, askBox: { marginTop: 24, gap: 12 },
});
