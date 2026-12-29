// 9. Clinical: your phone answers first. A question gets two answers: one at once from the log on this phone, signal or not,
// and one from Coach when it can. The second never replaces the first; it says whether it agrees.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { hurts, type LiftId } from './model';
import { Person } from './Person';
import { Ask, Btn, Chips, Ico, Page, Rise, T, Tap, Undo, useAfter, useSet, useStart, type VersionProps } from './ui';

type Q = { id: string; ask: string; /** Seen before asking. */ glance: string; big?: string; phone: string; coach?: { says: string; agrees: string; use?: string; used?: string }; move?: LiftId };
const QUESTIONS: readonly Q[] = [
  { id: 'last', ask: 'What did I row last time?', glance: '65 lb × 10', big: '65 lb × 10', phone: 'Three sets on Thursday. You finished all of them.' },
  { id: 'up', ask: 'Is 100 lb too soon for squats?', glance: 'Now at 95', big: '90, 90, 95 lb', phone: 'Your last three squat days, 8 reps each. You have done 95 once.', coach: { says: 'Do 95 once more. If the last set still leaves you two reps, go to 100 next Tuesday.', agrees: 'Fits your log: one day at 95 so far.', use: 'Keep 95 today', used: 'Squat stays at 95 lb today.' } },
  { id: 'swap', ask: 'Can I swap the row today?', glance: '2 you’ve done', big: '2 other pulls', phone: 'Seated cable row at 50 lb, one-arm row at 25 lb. Both went well in November.', coach: { says: 'Take the one-arm row. One hand on the bench keeps you steady, and three sets of 10 on each side is enough.', agrees: 'Fits your log: start at 25 lb.', use: 'Use it today', used: 'One-arm row, 25 lb, is in today’s workout.' } },
  { id: 'how', ask: 'How does a row go?', glance: 'Movement and cues', phone: 'Long back. Pull to the bottom of your ribs. Lower it slowly.', move: 'bent-over-row' },
];
const HURT: Q = { id: 'hurt', ask: 'Something hurts', glance: 'Always here', phone: 'Stop that movement for today. If the pain is sharp, stays, or comes back, see a doctor or physiotherapist before you train it again. Chest pain, faintness or sudden weakness: call emergency services now.' };
const own = (ask: string): Q => (hurts(ask) ? { ...HURT, ask } : { id: 'own', ask, glance: '', phone: 'Your log has nothing on this. It holds your lifts, weights, reps and dates.', coach: { says: 'Thanks for asking. Tell me which lift you mean and how the last set felt, and I can be exact.', agrees: 'Nothing in your log to compare with.' } });
type CoachIs = 'waits' | 'silent' | 'came' | 'none';
type S = { q: Q | null; signal: boolean; coach: CoachIs; used: boolean; empty: boolean; earlier: Q | null; away: boolean; first: readonly string[] };
const base: S = { q: null, signal: false, coach: 'none', used: false, empty: false, earlier: null, away: false, first: [] };
const STATES: Record<string, S> = {
  ask: base,
  answered: { ...base, q: QUESTIONS[0] },
  waiting: { ...base, q: QUESTIONS[2], coach: 'waits' },
  both: { ...base, q: QUESTIONS[2], coach: 'came', signal: true },
  'coach-silent': { ...base, q: QUESTIONS[1], coach: 'silent', signal: true },
  movement: { ...base, q: QUESTIONS[3] },
  'day-one': { ...base, empty: true, signal: true },
  back: { ...base, away: true, signal: true, earlier: QUESTIONS[1] },
};

export function V9({ state }: VersionProps) {
  const [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, ...next }));
  const ask = (q: Q) => put({ q, used: false, coach: q.coach ? (now.signal ? 'silent' : 'waits') : 'none' });
  if (now.empty && !now.q) return <First now={now} put={put} ask={ask} />;
  return now.q ? <Answer key={now.q.ask} now={now} put={put} q={now.q} ask={ask} /> : <Home now={now} put={put} ask={ask} />;
}
type Part = { now: S; put: (next: Partial<S>) => void; ask: (q: Q) => void };
const Box = ({ ask }: { ask: (q: Q) => void }) => <Ask placeholder="Ask anything" onSend={(text) => ask(QUESTIONS.find((q) => q.ask.toLowerCase() === text.toLowerCase()) ?? (/hurt|pain|sore|ache/i.test(text) ? { ...HURT, ask: text } : own(text)))} />;

function Home({ now, put, ask }: Part) {
  const { k } = useSet(), earlier = now.earlier;
  // Signal comes back while the person is doing something else, and the answer is here when they look.
  useAfter(!!earlier && !now.signal, 3500, () => put({ signal: true }));
  return (
    <Page name="ask" foot={<Box ask={ask} />}>
      <T v="title">Ask</T>
      <T tone="soft" style={st.sub}>{now.away ? 'Your last question was on 9 November. Your log is still here.' : 'Your phone answers from your log at once. Coach adds to it when there is signal.'}</T>
      {earlier ? (
        <Tap label={`Earlier: ${earlier.ask}`} onPress={() => put({ q: earlier, coach: now.signal ? 'came' : 'waits', used: false })} style={[st.earlier, { backgroundColor: k.tint }]}>
          <View style={st.grow}><T v="strong">{earlier.ask}</T><T v="small" tone="main">{now.away ? 'Coach answered on 9 November' : now.signal ? 'Coach has answered' : 'Coach hasn’t answered yet'}</T></View><Ico name="chevron-right" tone="main" /></Tap>) : null}
      <View style={st.list}>
        {[...QUESTIONS, HURT].map((q) => (
          <Tap key={q.id} label={`${q.ask} ${q.glance}`} onPress={() => ask(q)} style={[st.q, { backgroundColor: k.raised }]} down={{ backgroundColor: k.quiet }}>
            <T style={st.qAsk}>{q.ask}</T><T v="strong" tone={q.id === 'hurt' ? 'soft' : 'main'} style={st.qGlance}>{q.glance}</T></Tap>))}
      </View>
    </Page>
  );
}

function Answer({ now, put, q, ask }: Part & { q: Q }) {
  const { k, low } = useSet(), [looking, setLooking] = useState(false), [looked, setLooked] = useState(0), [tell, setTell] = useState(false), coach = q.coach;
  // The first look finds no signal; the second finds it, and the answer comes.
  useAfter(looking, 1000, () => { setLooking(false); if (now.coach === 'silent' || looked > 0) put({ coach: 'came', signal: true }); else setLooked(1); });
  return (
    <Page name={`answer-${now.coach}`} head={<Btn kind="link" icon="chevron-left" label="Ask" onPress={() => put({ q: null, earlier: coach && now.coach !== 'none' ? q : now.earlier })} style={st.start} />} foot={<Box ask={ask} />}>
      <T v="title">{q.ask}</T>
      <View style={[st.panel, { backgroundColor: k.raised }]}>
        <T v="smallStrong" tone="soft">{q.id === 'hurt' ? 'Always on this phone' : q.move ? 'From this phone' : now.away ? 'From your log, seven weeks old' : 'From your log, on this phone'}</T>
        {q.big ? <T v="number" style={st.big}>{q.big}</T> : null}
        {q.move ? <View style={[st.person, { height: low ? 180 : 240, backgroundColor: k.wash }]}><Person move={q.move} tone={k.wash} label="A person doing a bent-over row" /></View> : null}
        <T v={q.big ? 'body' : 'lead'}>{q.phone}</T>
      </View>
      {coach && now.coach !== 'none' ? (
        <View style={[st.panel, { backgroundColor: now.coach === 'came' ? k.tint : k.quiet }]}>
          <T v="smallStrong" tone="soft">Coach</T>
          {now.coach === 'waits' ? <><T>{looked ? 'Still no signal. Your question is on this phone and goes by itself.' : 'No signal here. Your question goes to Coach when there is some, and you don’t have to wait.'}</T><View style={st.pair}><Btn kind="raised" label={looking ? 'Looking' : 'Look for signal'} disabled={looking} onPress={() => setLooking(true)} /><Btn kind="link" label="Don’t send it" onPress={() => put({ coach: 'none', q: { ...q, coach: undefined } })} /></View></>
            : now.coach === 'silent' ? <><T>You have signal, but Coach isn’t answering. That’s on our side. Your log’s answer above still stands.</T><View style={st.pair}><Btn kind="raised" label={looking ? 'Asking again' : 'Ask again'} disabled={looking} onPress={() => setLooking(true)} />{tell ? <T v="small" tone="soft" style={st.told}>You’ll see it on Ask when it comes.</T> : <Btn kind="link" label="Tell me when it does" onPress={() => setTell(true)} />}</View></>
              : <Rise style={st.gap}><T v="lead">{coach.says}</T><View style={st.agrees}><Ico name="check" size={18} tone="main" /><T v="smallStrong" tone="main" style={st.grow}>{coach.agrees}</T></View>
                {now.used ? <Undo text={coach.used!} onUndo={() => put({ used: false })} /> : coach.use ? <Btn label={coach.use} onPress={() => put({ used: true })} /> : null}</Rise>}
        </View>) : null}
      {q.id === 'last' ? <Btn kind="plain" label="Use 65 lb for today’s rows" onPress={() => put({ q: { ...q, id: 'last-used', phone: 'Today’s rows are set to 65 lb. You can change that on the first set.' } })} style={st.below} /> : null}
    </Page>
  );
}

const ASKED = [{ q: 'How long since you last lifted?', options: ['This year', 'A few years', 'Never'] }, { q: 'What can you train with?', options: ['A full gym', 'Dumbbells', 'Nothing yet'] }] as const;
function First({ now, put, ask }: Part) {
  const { k } = useSet(), at = now.first.length, light = now.first[0] !== 'This year', nothing = now.first[1] === 'Nothing yet';
  return (
    <Page name={`day-one-${at}`} foot={<Box ask={ask} />}>
      <T v="title">{at < 2 ? 'Your log is empty, so Coach asks first' : 'Your first answer'}</T>
      {at < 2 ? <View style={st.firstAsk}><T v="small" tone="soft">Question {at + 1} of 2</T><T v="head">{ASKED[at].q}</T><Chips label={ASKED[at].q} options={ASKED[at].options} fill={k.quiet} onPick={(x) => put({ first: [...now.first, x] })} />{at ? <Btn kind="link" icon="undo-2" label={`Undo “${now.first[0]}”`} onPress={() => put({ first: [] })} style={st.start} /> : null}</View>
        : <Rise style={[st.panel, { backgroundColor: k.tint }]}><T v="lead">{nothing ? 'Start with squats and push-ups at home, no weight. Two sets of 8 each.' : `Start with squat, row and press${light ? ', two sets of each instead of three' : ''}. Pick weights you could lift 12 times, and do 8.`}</T>{at === 3 ? <Undo text="It is your workout on Today." onUndo={() => put({ first: now.first.slice(0, 2) })} /> : <><Btn label="Put it on Today" onPress={() => put({ first: [...now.first, 'today'] })} /><Btn kind="link" icon="undo-2" label="Change my answers" onPress={() => put({ first: [] })} style={st.start} /></>}</Rise>}
      <T v="strong" style={st.soon}>What your phone will answer by itself</T>
      {[['What did I row last time?', 'after your first row'], ['Is 100 lb too soon?', 'after three squat days']].map(([a, b]) => <View key={a} style={st.later}><T tone="soft" style={st.grow}>{a}</T><T v="small" tone="soft">{b}</T></View>)}
      <Tap label="Something hurts. Answered now" onPress={() => ask(HURT)} style={st.later}><T style={st.grow}>Something hurts</T><T v="smallStrong" tone="main">now</T></Tap>
    </Page>
  );
}

const st = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 }, gap: { gap: 12 }, sub: { marginTop: 4 }, start: { alignSelf: 'flex-start', marginLeft: -10 }, pair: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }, below: { marginTop: 12 },
  earlier: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 14, marginTop: 14 },
  list: { marginTop: 16, gap: 6 }, q: { minHeight: 62, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 12 }, qAsk: { flexShrink: 1 }, qGlance: { textAlign: 'right' },
  panel: { borderRadius: 24, padding: 18, gap: 10, marginTop: 12 }, big: { fontSize: 42, lineHeight: 48 }, person: { borderRadius: 18, overflow: 'hidden' }, agrees: { flexDirection: 'row', alignItems: 'center', gap: 8 }, told: { flexShrink: 1, paddingHorizontal: 8 },
  firstAsk: { marginTop: 16, gap: 12 }, soon: { marginTop: 24, marginBottom: 4 }, later: { flexDirection: 'row', alignItems: 'center', alignContent: 'center', flexWrap: 'wrap', gap: 10, minHeight: 44 },
});
