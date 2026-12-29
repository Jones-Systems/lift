// 4. Standard: one honest number. The number of sets stays on top of Today, Progress and Coach; only what it means changes
// below it. It says what it can't tell yet, and how much of it is only on this phone. Tap it to see every set behind it.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { hurts, inWords, LIFTS, LIGHTER, ownReply, PLAN, plural, upper } from './model';
import { Ask, Btn, Chips, Ico, Later, Rise, Step, T, Tabs, Tap, Undo, useAfter, useScreen, useSet, useStart, type TabId, type VersionProps } from './ui';

type Batch = { name: string; count: number; words: string };
type S = {
  tab: TabId; day: 1 | 2 | 3 | 9; before: readonly Batch[]; now: number; here: number; open: boolean; later: boolean;
  pick: string; reps: number; /** Three sets from a tablet, two of them already counted. */ tablet: 'none' | 'once' | 'all'; plan: 'asleep' | 'broken' | 'on'; said: string | null; answer: 'none' | 'waits' | 'came'; light: boolean;
};
const one: S = { tab: 'today', day: 1, before: [], now: 0, here: 0, open: false, later: false, pick: 'Push-up', reps: 8, tablet: 'none', plan: 'asleep', said: null, answer: 'none', light: false };
const sunday: Batch = { name: 'Sunday', count: 1, words: 'Push-up, 8 reps' }, tuesday: Batch = { name: 'Tuesday', count: 9, words: 'Squat 95 lb, row 65 lb, press 45 lb' };
const two: S = { ...one, day: 2, before: [sunday] }, three: S = { ...one, day: 3, before: [sunday, tuesday], tablet: 'once' };
const STATES: Record<string, S> = {
  'day-one': one,
  'first-set': { ...one, now: 1 },
  'day-two': two,
  offline: { ...two, now: 6, here: 4, plan: 'on', open: true },
  'day-three': three,
  progress: { ...three, tab: 'progress' },
  coach: { ...three, tab: 'coach' },
  'plan-missing': { ...two, plan: 'broken' },
  back: { ...three, day: 9, tablet: 'none', before: [{ name: 'October', count: 22, words: 'Three lifts, seven days' }, { name: '9 November', count: 9, words: 'Squat 95 lb, row 65 lb, press 45 lb' }] },
};
const total = (s: S) => s.before.reduce((n, b) => n + b.count, 0) + s.now + (s.tablet === 'once' ? 1 : s.tablet === 'all' ? 3 : 0);

export function V4({ state }: VersionProps) {
  const { k, top, low } = useSet(), [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, ...next })), n = total(now);
  useScreen(`day-${now.day}-${now.tab}`);
  if (now.later) return <Later when={now.day === 1 ? 'Tuesday morning' : 'Thursday morning'} time={now.day === 1 ? '6:20' : '6:45'} onOpen={() => set(now.day === 1 ? { ...two, before: [{ ...sunday, words: `${now.pick}, ${plural(now.reps, 'rep')}` }] } : { ...three, before: [...now.before, { ...tuesday, count: now.now }] })} />;
  const rows = [...now.before, ...(now.now ? [{ name: now.day === 1 ? 'Sunday' : 'Today', count: now.now, words: now.day === 1 ? `${now.pick}, ${now.reps} reps` : 'Squat, row and press' }] : []), ...(now.tablet === 'none' ? [] : [{ name: 'From your tablet', count: now.tablet === 'once' ? 1 : 3, words: 'Press 45 lb' }])];
  return (
    <View style={[st.fill, { backgroundColor: k.paper }]} testID="aof-v4-page">
      <View style={[st.top, low && st.topLow, { backgroundColor: k.wash, paddingTop: top + (low ? 10 : 26) }]}>
        <Tap label={`${n} sets so far. Show what is behind the number`} open={now.open} onPress={() => put({ open: !now.open })} style={st.count}>
          <Counter n={n} /><View style={st.countWords}><T v="lead">{n === 1 ? 'set so far' : 'sets so far'}</T><Ico name={now.open ? 'chevron-up' : 'chevron-down'} /></View>
        </Tap>
        <T center tone="soft" style={st.where}>{!n ? 'One is enough to begin.' : now.here ? `${now.here} of them only on this phone` : now.day === 9 ? 'The last one was on 9 November.' : 'All in your account'}</T>
      </View>
      <ScrollView style={st.fill} contentContainerStyle={st.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {now.open ? (
          <Rise style={st.behind}><T v="head">Behind the number</T>
            {rows.length ? rows.map((b) => <View key={b.name} style={st.batch}><T v="value" style={st.batchN}>{b.count}</T><View style={st.grow}><T v="strong">{b.name}</T><T tone="soft">{b.words}{b.name === 'Today' && now.here ? `. ${upper(inWords(now.here))} on this phone until there is signal` : ''}</T></View></View>) : <T tone="soft">Nothing yet. Each set you log is added here, once.</T>}
            <Btn kind="plain" label="Close" onPress={() => put({ open: false })} /></Rise>)
          : now.tab === 'today' ? <Today now={now} put={put} /> : now.tab === 'progress' ? <Progress n={n} now={now} /> : <Coach n={n} now={now} put={put} />}
      </ScrollView>
      <Tabs value={now.tab} onChange={(tab) => put({ tab, open: false })} />
    </View>
  );
}
type Part = { now: S; put: (next: Partial<S>) => void };
/** Counts up to the new total one by one, so a set that was just logged is seen to be added. */
function Counter({ n }: { n: number }) {
  const { calm } = useSet(), [shown, setShown] = useState(n);
  useEffect(() => { if (calm) setShown(n); }, [calm, n]);
  useAfter(!calm && shown !== n, 60, () => setShown(shown + Math.sign(n - shown)));
  return <T v="number" center style={st.number} accessibilityLiveRegion="polite">{shown}</T>;
}

function Today({ now, put }: Part) {
  const { k } = useSet();
  if (now.day === 1) return now.now ? (
    <Rise style={st.gap}><T v="title">You’ve started</T><T v="lead" tone="soft">{now.pick}, {plural(now.reps, 'rep')}, Sunday at 5:10.</T><Btn label="That’s enough for today" onPress={() => put({ later: true })} /><Btn kind="plain" label="Do another" onPress={() => put({ now: now.now + 1 })} /><Btn kind="link" label={now.now > 1 ? 'Undo the last one' : 'Undo'} icon="undo-2" onPress={() => put({ now: now.now - 1 })} /></Rise>
  ) : (
    <View style={st.gap}><T v="title">Do one set</T><T tone="soft">Pick a movement you can do where you are. Slow is fine, and so is holding on to something.</T>
      <Chips label="Movement" options={['Push-up', 'Squat, no weight', 'Heel raise']} value={now.pick} onPick={(pick) => put({ pick })} />
      <Step label="Reps" unit="reps" value={now.reps} least={1} onChange={(reps) => put({ reps })} />
      <Btn label="Log one set" onPress={() => put({ now: 1 })} /></View>);
  if (now.day === 2) return <Second now={now} put={put} />;
  if (now.day === 9) return (
    <View style={st.gap}><T v="title">They still count</T><T v="lead" tone="soft">Seven weeks is a while, so today starts lighter: squat 65, row 45, press 35 lb.</T>
      <Btn label="Start with one set" onPress={() => put({ day: 2, plan: 'on', light: true })} /><Btn kind="plain" label="Use the weights from November" onPress={() => put({ day: 2, plan: 'on' })} /></View>);
  return (
    <View style={st.gap}>
      {now.tablet === 'none' ? null : (
        <View style={[st.box, { backgroundColor: k.tint }]}><T v="strong">Your tablet sent three sets</T><T tone="soft">{now.tablet === 'once' ? 'Two were already here from Tuesday, so they count once. One was new.' : 'All three are counted as separate sets.'}</T>
          {now.tablet === 'once' ? <Btn kind="link" label="They were three different sets" onPress={() => put({ tablet: 'all' })} style={st.start} /> : <Undo text="Two more counted." onUndo={() => put({ tablet: 'once' })} />}</View>)}
      <T v="title">Squat, row and press</T><T tone="soft">Thursday’s workout. 9 sets would bring you to {total(now) + 9}.</T><Btn label="Start workout" onPress={() => put({ day: 2, before: [...now.before, { name: 'From your tablet', count: now.tablet === 'all' ? 3 : 1, words: 'Press 45 lb' }], tablet: 'none', plan: 'on', now: 0, here: 0 })} />
    </View>
  );
}
function Second({ now, put }: Part) {
  const [reps, setReps] = useState(8), at = Math.min(now.now, 8), slot = PLAN[at], lift = LIFTS.find((l) => l.id === slot.lift)!, [looking, setLooking] = useState(false);
  useAfter(looking, 900, () => { setLooking(false); put({ plan: 'on' }); });
  const log = (count: number) => { const next = Math.min(9, now.now + count); put({ now: next, here: Math.max(0, next - 2) }); setReps(next < 9 ? PLAN[next].reps : 8); };
  if (now.plan === 'broken') return (
    <View style={st.gap}><T v="title">Today’s plan didn’t load</T><T tone="soft">Form couldn’t reach it just now. Your sets are fine, and Tuesday’s three lifts are on this phone.</T><Btn label={looking ? 'Trying again' : 'Try again'} disabled={looking} onPress={() => setLooking(true)} /><Btn kind="plain" label="Use the lifts on this phone" onPress={() => put({ plan: 'on' })} /></View>);
  if (now.plan === 'asleep') return <View style={st.gap}><T v="title">Squat, row and press</T><T tone="soft">Your first full workout. 9 sets, about 35 minutes. Stop whenever you like: what you did still counts.</T><Btn label="Start workout" onPress={() => put({ plan: 'on' })} /><Btn kind="link" label="Just one set again" onPress={() => put({ plan: 'on' })} /></View>;
  if (now.now >= 9) return <Rise style={st.gap}><T v="title">Nine more</T><T tone="soft">{now.here ? 'They go to your account by themselves when you’re back in signal.' : 'All in your account.'}</T><Btn label="Done for today" onPress={() => put({ later: true })} /><Btn kind="link" icon="undo-2" label="Undo the last set" onPress={() => log(-1)} /></Rise>;
  return (
    <View style={st.gap}><View><T tone="soft">Set {slot.n} of 3</T><T v="title">{lift.name}, {now.light ? LIGHTER[slot.lift] : slot.weight} lb</T></View><T tone="soft">{lift.cue}</T>
      <Step label="Reps" unit="reps" value={reps} least={1} onChange={setReps} /><Btn label="Log set" onPress={() => log(1)} />
      <View style={st.pair}>{now.now ? <Btn kind="link" icon="undo-2" label="Undo" onPress={() => log(-1)} /> : null}<Btn kind="link" label="Log the rest as planned" onPress={() => log(9)} /><Btn kind="link" label="Stop here" onPress={() => put({ later: true })} /></View></View>
  );
}

/** What a number of sets can and can't show. Each step says what it needs, so nothing is promised early. */
const LADDER: readonly { need: number; can: string; not: string }[] = [
  { need: 1, can: 'What you did and when', not: 'One set, to show what you did' },
  { need: 9, can: 'Which lifts you’ve done, and at what weight', not: 'One full workout, to show your lifts' },
  { need: 18, can: 'Whether today was like last time', not: 'A second workout, to compare two days' },
  { need: 28, can: 'Whether a lift is going up', not: 'The same lift on three days, to show if it’s going up' },
];
function Progress({ n, now }: { n: number; now: S }) {
  const { k } = useSet(), can = LADDER.filter((x) => n >= x.need), not = LADDER.filter((x) => n < x.need);
  const facts = now.day === 9 ? 'Squat went from 80 to 95 lb in October. Then a gap.' : n >= 9 ? 'Squat 95 lb, row 65 lb, press 45 lb. All sets done as planned.' : n ? `${now.pick}, ${now.reps} reps.` : '';
  return (
    <View style={st.gap}><T v="title">{n ? `What ${n} can show` : 'Nothing to show yet'}</T>{facts ? <T v="lead">{facts}</T> : null}
      {can.map((x) => <View key={x.need} style={st.rung}><View style={[st.dot, { backgroundColor: k.main }]}><Ico name="check" size={14} tone="onMain" /></View><T style={st.grow}>{x.can}</T></View>)}
      {not.length ? <T v="strong" style={st.notHead}>What it can’t show yet</T> : null}
      {not.map((x) => <View key={x.need} style={st.rung}><View style={[st.dot, st.dotOpen, { borderColor: k.soft }]} /><T tone="soft" style={st.grow}>{x.not}</T></View>)}</View>
  );
}
const KNOWN = ['What did I lift last?', 'Am I getting stronger?'];
function Coach({ n, now, put }: Part & { n: number }) {
  const { k } = useSet(), fresh = n < 2;
  const ask = (said: string) => put({ said, answer: fresh || hurts(said) || said === 'What did I lift last?' ? 'came' : 'waits' });
  const reply = now.said && (hurts(now.said) || !(fresh || now.said === 'Same weights next time?' || KNOWN.includes(now.said))) ? ownReply(now.said) : now.said === 'What did I lift last?' ? 'Squat 95 lb for 8, row 65 lb for 10, press 45 lb for 8.' : now.said === 'Am I getting stronger?' ? `I can’t say yet. With ${n} sets you’ve done each lift on one or two days. Ask me again after the third.` : fresh ? 'Good to know. Then the first workout stays light, and you tell me how each lift feels.' : 'Same weights on Thursday. If every set feels easy, add 5 lb the time after.';
  return (
    <View style={st.gap}><T v="title">{fresh ? 'Coach asks first' : `What Coach knows from ${n}`}</T>
      <T tone="soft">{fresh ? `With ${plural(n, 'set')} there is nothing to go on, so Coach starts with a question. When did you last lift weights?` : 'Your lifts, weights and days. Not yet: how fast you change.'}</T>
      {now.said ? <View style={st.gap}><View style={[st.said, { backgroundColor: k.quiet }]}><T>{now.said}</T></View>
        {now.answer === 'waits' ? <Rise style={st.gapS}><T>Coach isn’t answering right now. Your question is on this phone and goes again by itself.</T><View style={st.pair}><Btn kind="link" label="Try again" onPress={() => put({ answer: 'came' })} /><Btn kind="link" label="Take it back" onPress={() => put({ said: null })} /></View></Rise> : <Rise><T v="lead">{reply}</T></Rise>}</View> : null}
      <Chips label="Answers to tap" options={fresh ? ['This year', 'Years ago', 'Never'] : ['What did I lift last?', 'Am I getting stronger?', 'Same weights next time?']} value={now.said} onPick={ask} />
      <Ask placeholder={fresh ? 'Or say it your way' : 'Ask Coach'} onSend={ask} /></View>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, gap: { gap: 12 }, gapS: { gap: 6 }, start: { alignSelf: 'flex-start', marginLeft: -10 }, pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginLeft: -10 },
  top: { alignItems: 'center', paddingBottom: 22, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }, topLow: { paddingBottom: 12 }, count: { alignItems: 'center', paddingHorizontal: 24 }, number: { fontSize: 92, lineHeight: 96 }, countWords: { flexDirection: 'row', alignItems: 'center', gap: 6 }, where: { paddingHorizontal: 24, marginTop: 2 },
  body: { padding: 24, paddingBottom: 28 }, behind: { gap: 12 }, batch: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56 }, batchN: { minWidth: 44, textAlign: 'right' }, box: { borderRadius: 24, padding: 18, gap: 4 },
  rung: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 }, dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, dotOpen: { borderWidth: 1.5 }, notHead: { marginTop: 8 },
  said: { alignSelf: 'flex-end', maxWidth: '88%', borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12 },
});
