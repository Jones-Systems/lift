// 7. Refined: an example your numbers replace. On day one Progress is a full page, plainly marked as an example. Each part has
// its own way in, and turns into the person's own the moment there is something true to draw.
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { ownReply, plural } from './model';
import { Ask, Btn, Chips, Later, Rise, Step, T, Tabs, Undo, useAfter, useScreen, useSet, useStart, type TabId, type VersionProps } from './ui';

type Point = { weight: number; when: string; kind: 'memory' | 'done' };
type S = { tab: TabId; mine: readonly Point[]; examples: boolean; copy: 'now' | 'old' | 'none'; gap: boolean; asked: string | null; undo: string | null; before: readonly Point[] | null; away: boolean };
const base: S = { tab: 'progress', mine: [], examples: true, copy: 'now', gap: false, asked: null, undo: null, before: null, away: false };
const DAYS = ['Tuesday', 'Thursday', 'Monday', 'Wednesday', 'Friday'], WEIGHTS = [65, 70, 75, 75, 80];
const did = (n: number): Point[] => Array.from({ length: n }, (_, i) => ({ weight: WEIGHTS[i % 5], when: DAYS[i % 5], kind: 'done' as const }));
const memory: Point = { weight: 60, when: 'Last year', kind: 'memory' };
const STATES: Record<string, S> = {
  'day-one': base,
  'from-memory': { ...base, mine: [memory] },
  'day-two': { ...base, mine: [memory, ...did(1)] },
  'day-three': { ...base, mine: [memory, ...did(3)] },
  today: { ...base, tab: 'today' },
  coach: { ...base, tab: 'coach' },
  offline: { ...base, mine: did(3), copy: 'old' },
  'not-loading': { ...base, mine: did(3), copy: 'none' },
  back: { ...base, mine: did(5), gap: true },
};
const EXAMPLE = [50, 55, 55, 60, 65, 65, 70];

export function V7({ state }: VersionProps) {
  const { k, top } = useSet(), [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, undo: null, before: null, ...next })), real = now.mine.filter((p) => p.kind === 'done').length;
  useScreen(`${now.tab}-${now.mine.length}-${now.copy}`);
  if (now.away) return <Later when={real >= 3 ? 'Seven weeks later' : `${DAYS[real]} morning`} time="6:20" onOpen={() => put({ away: false, gap: real >= 3, copy: real === 2 ? 'old' : 'now', tab: 'progress' })} />;
  return (
    <View style={[st.fill, { backgroundColor: k.paper }]} testID="aof-v7-page">
      <ScrollView style={st.fill} contentContainerStyle={[st.page, { paddingTop: top + 18 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {now.tab === 'progress' ? <Progress now={now} put={put} real={real} /> : now.tab === 'today' ? <Today now={now} put={put} real={real} /> : <Coach now={now} put={put} real={real} />}
      </ScrollView>
      <Tabs value={now.tab} onChange={(tab) => put({ tab })} />
    </View>
  );
}
type Part = { now: S; put: (next: Partial<S>) => void; real: number };
/** The word that must stand on every made-up thing. */
function Example({ of = 'Example' }: { of?: string }) { const { k } = useSet(); return <View style={[st.tag, { borderColor: k.soft }]}><T v="smallStrong" tone="soft">{of}</T></View>; }

function Chart({ points, example, gap }: { points: readonly Point[]; example?: boolean; gap?: boolean }) {
  const { k, low } = useSet(), window = useWindowDimensions(), w = Math.min(window.width, 440) - 48 - 40, h = low ? 104 : 132, all = points.map((p) => p.weight), min = Math.min(...all) - 8, max = Math.max(...all) + 8;
  const n = points.length, room = gap ? n : n - 1, x = (i: number) => (n === 1 ? w * 0.12 : 8 + (i / Math.max(1, room)) * (w - 16)), y = (v: number) => h - ((v - min) / (max - min)) * h, tone = example ? k.quietDown : k.main;
  const line = points.map((p, i) => ({ p, i })).filter(({ p }) => example || p.kind === 'done'), first = points[0], last = points[n - 1];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={example ? 'An example line that rises from 50 to 70 pounds over seven weeks. These are not your numbers.' : `Your squat: ${points.map((p) => `${p.when} ${p.weight} pounds${p.kind === 'memory' ? ', from memory' : ''}`).join('; ')}.`}>
      <Svg width={w} height={h + 4}>
        {line.length > 1 ? <Polyline points={line.map(({ p, i }) => `${x(i)},${y(p.weight)}`).join(' ')} fill="none" stroke={tone} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" /> : null}
        {gap ? <Line x1={x(n - 1) + 10} x2={x(n)} y1={y(last.weight)} y2={y(last.weight)} stroke={k.line} strokeWidth={3} strokeLinecap="round" /> : null}
        {points.map((p, i) => <Circle key={i} cx={x(i)} cy={y(p.weight)} r={example ? 5 : 7} fill={p.kind === 'memory' || example ? k.paper : k.main} stroke={tone} strokeWidth={3} />)}
      </Svg>
      <View style={st.ends}><T v="small" tone="soft">{example ? 'Week 1: 50 lb' : `${first.when}: ${first.weight} lb`}</T>{example || n > 1 ? <T v="small" tone="soft">{example ? 'Week 7: 70 lb' : `${last.when}: ${last.weight} lb`}</T> : null}</View>
    </View>
  );
}

function Progress({ now, put, real }: Part) {
  const { k, big } = useSet(), [adding, setAdding] = useState(false), [weight, setWeight] = useState(60), [when, setWhen] = useState('Last year'), [trying, setTrying] = useState(false), has = now.mine.length > 0;
  useAfter(trying, 1000, () => { setTrying(false); put({ copy: 'now' }); });
  if (now.copy === 'none') return (
    <View><T v="title">Progress didn’t open</T><T v="lead" style={st.para}>Form couldn’t reach your account, and this phone has no copy of this page. Your sets aren’t affected.</T><Btn label={trying ? 'Trying again' : 'Try again'} disabled={trying} onPress={() => setTrying(true)} /><Btn kind="link" label="Go to today’s workout" onPress={() => put({ tab: 'today' })} /></View>);
  return (
    <View>
      <T v="title">{!has ? 'What this page becomes' : now.gap ? 'Your page is still here' : real >= 3 ? 'Your squat is moving' : 'Your page has begun'}</T>
      <T v="lead" style={st.para}>{!has ? 'Everything here is an example. Each part turns into yours as soon as it can.' : now.copy === 'old' ? 'This is the copy on this phone, from Sunday.' : now.gap ? 'Seven weeks without sets shows as a gap, and nothing more than that.' : real >= 3 ? `From ${now.mine.filter((p) => p.kind === 'done')[0].weight} to ${now.mine[now.mine.length - 1].weight} pounds over ${plural(real, 'day')}.` : 'One part is yours now. The rest are still examples.'}</T>
      {now.copy === 'old' ? <View style={[st.box, { backgroundColor: k.quiet }]}><T>There is no signal, so anything from another device since Sunday isn’t here yet. What you do on this phone still counts.</T><Btn kind="link" label={trying ? 'Trying' : 'Try now'} disabled={trying} onPress={() => setTrying(true)} style={st.start} /></View> : null}
      {has || now.examples ? (
        <View style={st.part}>
          <View style={st.partTop}><T v="head" style={st.grow}>One lift over time</T>{has ? null : <Example />}</View>
          <Chart key={has ? 'mine' : 'example'} points={has ? now.mine : EXAMPLE.map((w, i) => ({ weight: w, when: `Week ${i + 1}`, kind: 'done' as const }))} example={!has} gap={now.gap} />
          {has && now.mine[0].kind === 'memory' && !now.undo ? <View style={big ? null : st.rowWrap}><T v="small" tone="soft" style={big ? null : st.grow}>The open point is from memory, so it isn’t part of the line.</T><Btn kind="link" label="Remove it" style={big ? st.start : null} onPress={() => put({ mine: now.mine.slice(1), undo: 'The point from memory is gone.', before: now.mine })} /></View> : null}
        </View>) : <Absent title="One lift over time" words="Appears after your first squat." />}
      {now.undo ? <Undo text={now.undo} onUndo={() => put({ mine: now.before ?? now.mine, examples: true })} /> : null}
      {!has ? (adding ? (
        <Rise style={[st.box, { backgroundColor: k.quiet }]}><T v="head">About how much could you squat?</T><T tone="soft">A rough number is fine. It is marked as from memory.</T><Step label="Weight" unit="pounds" value={weight} by={5} fill={k.raised} onChange={setWeight} /><Chips label="When" options={['Last month', 'Last year', 'Longer ago']} value={when} fill={k.raised} onPick={setWhen} /><Btn label="Put it on my page" onPress={() => { setAdding(false); put({ mine: [{ weight, when, kind: 'memory' }], undo: 'This part is yours now.', before: [] }); }} /><Btn kind="link" label="Not now" onPress={() => setAdding(false)} /></Rise>)
        : <View style={st.gap}><Btn label="Start with a squat today" onPress={() => put({ tab: 'today' })} /><Btn kind="plain" label="Add one from memory" onPress={() => setAdding(true)} /></View>) : null}
      {real >= 3 ? <View style={st.part}><T v="head">Your weeks</T><Weeks weeks={now.gap ? [2, 3, 0, 0] : [0, 0, 1, 2]} /><T tone="soft">{now.gap ? 'Two, then three workouts a week. The last seven weeks are empty.' : 'Three workouts in ten days.'}</T></View>
        : now.examples ? <View style={st.part}><View style={st.partTop}><T v="head" style={st.grow}>Your weeks</T><Example /></View><Weeks weeks={[2, 3, 2, 3]} example /><T tone="soft">Becomes yours after three workouts. You have {real ? inFull(real) : 'none yet'}.</T></View> : <Absent title="Your weeks" words={`Appears after three workouts. You have ${real ? inFull(real) : 'none yet'}.`} />}
      {real < 3 ? <Btn kind="link" label={now.examples ? 'Hide the examples' : 'Show the examples'} icon={now.examples ? 'eye-off' : 'eye'} onPress={() => put({ examples: !now.examples })} style={st.start} /> : null}
      {now.gap ? <Btn label="Start again, a little lighter" onPress={() => put({ tab: 'today' })} style={st.after} /> : null}
    </View>
  );
}
const inFull = (n: number) => (n === 1 ? 'one' : 'two');
const Absent = ({ title, words }: { title: string; words: string }) => <View style={st.part}><T v="head">{title}</T><T tone="soft">{words}</T></View>;
function Weeks({ weeks, example }: { weeks: readonly number[]; example?: boolean }) {
  const { k } = useSet();
  return <View style={st.weeks} accessible accessibilityLabel={`${example ? 'Example. ' : ''}Workouts a week: ${weeks.join(', ')}`}>{weeks.map((n, i) => <View key={i} style={st.week}>{[0, 1, 2].map((d) => <View key={d} style={[st.unit, d < n ? { backgroundColor: example ? k.quietDown : k.main } : { borderColor: k.line, borderWidth: 1.5 }]} />)}</View>)}</View>;
}

function Today({ now, put, real }: Part) {
  const { k } = useSet(), day = Math.min(real, 4), [weight, setWeight] = useState(now.gap ? 55 : WEIGHTS[day]), [done, setDone] = useState(false), first = real === 0;
  if (done) return (
    <Rise><T v="title">Three sets of squats, done</T><T v="lead" style={st.para}>They are on this phone, and already on your Progress page.</T><View style={st.gap}><Btn label="See it on Progress" onPress={() => put({ tab: 'progress' })} /><Btn kind="plain" label="Done for today" onPress={() => put({ away: true })} /><Btn kind="link" icon="undo-2" label="Undo" onPress={() => { setDone(false); put({ mine: now.mine.slice(0, -1) }); }} /></View></Rise>);
  return (
    <View><T tone="soft">{first ? 'Your first day' : now.gap ? 'Back after seven weeks' : `Day ${real + 1}`}</T><T v="title">{first ? 'Three sets of squats' : 'Squats again'}</T>
      <T v="lead" style={st.para}>{first ? 'About ten minutes. Choose a weight you could lift 12 times, and do 8.' : now.gap ? 'Lighter than before. It is easy to add, and nothing to prove.' : 'The same lift on another day is what lets Progress compare.'}</T>
      <View style={[st.box, { backgroundColor: k.quiet }]}><Step label="Weight" unit="pounds" value={weight} by={5} fill={k.raised} onChange={setWeight} /><T tone="soft">Sit between your heels. Keep the whole foot down.</T></View>
      <View style={st.gap}><Btn label="Log 3 sets of 8" onPress={() => { put({ mine: [...now.mine, { weight, when: now.gap ? 'Today' : DAYS[day], kind: 'done' }], gap: false }); setDone(true); }} /></View></View>
  );
}

const HEAVY = 'How heavy should I start?', OFTEN = 'How often should I train?';
function Coach({ now, put, real }: Part) {
  const { k } = useSet(), [came, setCame] = useState(false), asked = now.asked;
  useAfter(!!asked && !came, 1500, () => setCame(true));
  return (
    <View><T v="title">Coach</T>
      {asked ? (
        <View style={st.talk}><View style={[st.said, { backgroundColor: k.quiet }]}><T>{asked}</T></View>
          {came ? <Rise><T v="lead">{asked === OFTEN ? 'Twice or three times a week, with a day between. Two is enough to begin.' : asked !== HEAVY ? ownReply(asked) : real ? 'Stay with the weight you used last time. If all three sets feel easy, add 5 pounds.' : 'Pick a weight you could lift 12 times, and do 8. If you’re between two, take the lighter one.'}</T></Rise> : <T tone="soft">Coach is reading it. You can leave this page.</T>}
          <Btn kind="link" label="Clear my question" onPress={() => { setCame(false); put({ asked: null }); }} style={st.start} /></View>
      ) : (
        <View><T v="lead" style={st.para}>This is what a talk with Coach looks like. Yours takes its place when you ask.</T>
          <View style={st.exampleTalk}><Example of="Example talk" /><View style={[st.said, { borderColor: k.line, borderWidth: 1.5 }]}><T tone="soft">My knee feels stiff in the morning. Should I train?</T></View><T tone="soft">Stiff and easing as you move: start light and see how it goes. If it hurts, swells or gives way, leave it today and see someone about it.</T></View></View>)}
      <View style={st.gap}><Chips label="Questions to tap" options={[HEAVY, OFTEN]} onPick={(q) => { setCame(false); put({ asked: q }); }} /><Ask placeholder="Ask your own" onSend={(q) => { setCame(false); put({ asked: q }); }} /></View></View>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, page: { paddingHorizontal: 24, paddingBottom: 32 }, para: { marginTop: 8, marginBottom: 14 }, gap: { gap: 12 }, start: { alignSelf: 'flex-start', marginLeft: -10 }, after: { marginTop: 14 },
  part: { paddingVertical: 14, gap: 12 }, partTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }, tag: { borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 3 }, ends: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  rowWrap: { flexDirection: 'row', alignItems: 'center' }, box: { borderRadius: 28, padding: 20, gap: 12, marginBottom: 14 }, weeks: { flexDirection: 'row', gap: 18 }, week: { flexDirection: 'row', gap: 5, flex: 1 }, unit: { flex: 1, height: 26, borderRadius: 9 },
  talk: { marginTop: 18, gap: 14, marginBottom: 18 }, said: { alignSelf: 'flex-end', maxWidth: '88%', borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12 }, exampleTalk: { gap: 12, marginBottom: 22, alignItems: 'flex-start' },
});
