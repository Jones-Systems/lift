// 8. Does it fit how you train? The honest comparison, made from someone's own last four weeks. It gives a straight answer, and
// that answer can be "free is enough". Change a number and the answer changes with it. It can be asked to check again before
// every renewal, so nobody keeps paying for something they stopped using.
import { useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { FREE_QUESTIONS } from './data';
import { fitFor, type Use } from './fit';
import { Appear, Head, Link, Page, Panel, PayDock, s as k, Standing, Switch, T, Tap, useGlide, useSet } from './kit';
import { isMember } from './store';
import { HAIR, ROUND, u } from './tokens';

const MINE: Use = { questions: 5, byHand: 9, films: 0 }, LIGHT: Use = { questions: 2, byHand: 1, films: 0 };
const ROWS: readonly { id: keyof Use; name: string; unit: string; max: number; free: number; freeLine: string; memberLine: string }[] = [
  { id: 'questions', name: 'Coach questions', unit: 'asked', max: 15, free: FREE_QUESTIONS, freeLine: `Free: ${FREE_QUESTIONS} a month`, memberLine: 'Member: no limit' },
  { id: 'byHand', name: 'Weights set by hand', unit: 'times', max: 15, free: 4, freeLine: 'Free: you set them', memberLine: 'Member: set after each workout' },
  { id: 'films', name: 'Sets you would film', unit: 'sets', max: 15, free: 0, freeLine: 'Free: watch the movement', memberLine: 'Member: yours beside it' },
];

export function V8() {
  const { state, send, look, start, openInfo } = useSet(), member = isMember(state);
  const [use, setUse] = useState<Use>(start === 'free-fits' ? LIGHT : MINE), [recheck, setRecheck] = useState(true), fit = fitFor(use), touched = use.questions !== MINE.questions || use.byHand !== MINE.byHand || use.films !== MINE.films;

  if (state.view === 'home') {
    return (
      <Page tabs="progress">
        <Head name="Progress" />
        <T r="title" header style={s.title}>Four weeks</T>
        <View style={s.big}>
          <Big n="11" text="workouts" /><Big n="6:10" text="hours" /><Big n="+4" text="kg, goblet squat" />
        </View>
        <Panel style={s.uses}>
          <T r="head">What you used</T>
          {ROWS.map((r) => <View key={r.id} style={k.between}><T c="soft">{r.name}</T><T r="strong">{r.id === 'questions' ? `${MINE.questions} of ${FREE_QUESTIONS}` : MINE[r.id]}</T></View>)}
          {member ? null : <Link label={state.declined ? 'Check the fit again' : 'Would a membership fit?'} icon="chevron-right" testID="mpw-open" style={s.ask} onPress={() => send({ type: 'open' })} />}
        </Panel>
        {member ? <><Standing style={s.gap} /><Switch label="Check the fit before each renewal" line={recheck ? 'If free would do, we say so first.' : 'It renews without a check.'} on={recheck} onPress={() => setRecheck(!recheck)} testID="mpw-recheck" /></>
          : state.declined ? <T c="soft" style={s.gap}>You stayed with free. Nothing changed. If you run out of questions, this page will say whether that matters.</T> : null}
      </Page>
    );
  }
  return (
    <Page dock={<PayDock lead={fit.member ? 'yes' : 'no'} no="Stay free" yes="Start free week" />}>
      <Head name="Your last four weeks" onClose={() => send({ type: 'decline' })} />
      <View accessibilityLiveRegion="polite" style={s.answer}><Appear key={fit.title} rise={0}><T r="title" header testID="mpw-fit">{fit.title}</T></Appear><T c="soft">{fit.why}</T></View>
      <Panel style={s.rows}>
        {ROWS.map((r) => <Meter key={r.id} row={r} value={use[r.id]} onChange={(n) => setUse({ ...use, [r.id]: n })} />)}
      </Panel>
      <View style={[k.wrap, s.under]}>
        {touched ? <Link label="Back to my numbers" icon="undo-2" testID="mpw-mine" onPress={() => setUse(MINE)} /> : <T r="small" c="soft" style={k.lead}>Change a number to see next month.</T>}
        <Link label="All you get" testID="mpw-included" onPress={() => openInfo('included')} />
      </View>
      <T c="soft">The same either way: your plan, every workout, how each movement is done, and your whole history.</T>
      <Switch label="Check again before each renewal" line="If free would do, we tell you first." on={recheck} onPress={() => setRecheck(!recheck)} testID="mpw-recheck" />
      <View style={{ backgroundColor: look.paper }} />
    </Page>
  );
}

function Big({ n, text }: { n: string; text: string }) { return <View style={k.fill}><T r="number" size={36}>{n}</T><T r="small" c="soft">{text}</T></View>; }
/** How much you use, against what free covers. The mark is where free ends. */
function Meter({ row, value, onChange }: { row: (typeof ROWS)[number]; value: number; onChange: (n: number) => void }) {
  const { look } = useSet(), over = value > row.free || (row.id === 'questions' && value === row.free), at = useGlide(value / row.max), pct = at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={s.meter}>
      <View style={k.row}>
        <T r="strong" style={k.fill}>{row.name}</T>
        <Step label={`Fewer: ${row.name}`} sign="−" off={value === 0} testID={`mpw-less-${row.id}`} onPress={() => onChange(Math.max(0, value - 1))} />
        <T r="number" size={30} style={s.value} testID={`mpw-use-${row.id}`}>{value}</T>
        <Step label={`More: ${row.name}`} sign="+" off={value === row.max} testID={`mpw-more-${row.id}`} onPress={() => onChange(Math.min(row.max, value + 1))} />
      </View>
      <View accessible accessibilityLabel={`${value} ${row.unit}. ${row.freeLine}.`} style={[s.bar, { backgroundColor: look.quiet }]}>
        <Animated.View style={[s.fill, { width: pct, backgroundColor: look.accent }]} />
        {row.free ? <View style={[s.mark, { left: `${(row.free / row.max) * 100}%`, backgroundColor: look.ink, borderColor: look.surface }]} /> : null}
      </View>
      <T r="small" c="soft">{over ? row.memberLine : row.freeLine}</T>
    </View>
  );
}
function Step({ label, sign, onPress, off, testID }: { label: string; sign: string; onPress: () => void; off: boolean; testID: string }) {
  const { look } = useSet();
  return <Tap label={label} onPress={onPress} disabled={off} testID={testID} style={[k.round, { backgroundColor: look.quiet }]}><T r="head" style={k.centre}>{sign}</T></Tap>;
}

const s = StyleSheet.create({
  title: { marginTop: u * 3, marginBottom: u * 4 }, big: { flexDirection: 'row', gap: u * 3 }, uses: { marginTop: u * 6, gap: u * 2 }, ask: { marginTop: u }, gap: { marginTop: u * 5 },
  answer: { gap: u * 1.5, marginTop: u, minHeight: u * 21 }, rows: { marginTop: u * 3, gap: u * 3, paddingVertical: u * 4 }, meter: { gap: u * 1.5 }, value: { minWidth: u * 10, textAlign: 'center' },
  bar: { height: u * 2, borderRadius: ROUND }, fill: { height: u * 2, borderRadius: ROUND }, mark: { position: 'absolute', top: -u * 0.75, width: u * 1.5, height: u * 3.5, marginLeft: -u * 0.75, borderRadius: ROUND, borderWidth: HAIR }, under: { justifyContent: 'space-between', marginTop: u * 2 },
});
