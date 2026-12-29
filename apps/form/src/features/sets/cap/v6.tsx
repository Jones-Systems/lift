// 6. "One, or two?" Three quick comparisons, two real pages side by side, the way an optician asks, then a week to live with it. One question on Sunday decides.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppFrame, PageShell, useApp } from './frame';
import { Btn, Changed, Chip, Link, Pair, Panel, Rise, Row, st, T, useKit } from './kit';
import { FULL, has, leads, NORMAL, type Arrangement, type Placed } from './model';
import { Pieces } from './pieces';
import { Mini } from './preview';
import { opening, type VersionProps } from './versions';
import { gaps, radii, sizes, strokes } from './tokens';

/** 1 or 2 for each question so far; 0 when they read the same. */
type Answers = readonly (0 | 1 | 2)[];
const rounds: readonly { ask: string; one: string; two: string }[] = [
  { ask: 'Which would you rather open with?', one: 'Today’s workout.', two: 'What you’re working toward, and your back squat.' },
  { ask: 'And how much below it?', one: 'Everything you have now.', two: 'Only the next two pieces.' },
  { ask: 'Larger pieces, or more at once?', one: 'Larger pieces.', two: 'Smaller, with more on the screen.' },
];
/** The page those answers describe. "The same" leaves that part as it was. */
export function fromAnswers(base: Arrangement, answers: Answers): Arrangement {
  const [open, much, size] = answers, front: readonly Placed[] = open === 2 ? [{ id: 'goal', size: 'm' }, { id: 'squat', size: 'l' }, { id: 'workout', size: 'm' }] : base.today.filter((x) => x.id === 'workout');
  const below = base.today.filter((x) => front.every((y) => y.id !== x.id)).slice(0, much === 2 ? 2 : undefined).map((x): Placed => (size ? { ...x, size: size === 1 ? 'm' : 's' } : x));
  return { ...base, today: [...front, ...below] };
}
const chosen: Answers = [2, 2, 1], elsewhere: Answers = [1, 2, 2];
type Trial = { before: Arrangement; day: 'running' | 'sunday' };

export function V6({ state }: VersionProps) {
  const { gutter, skin, empty, roomy, width, height, short } = useKit(), begin = state === 'full' ? FULL : NORMAL, on = state === 'trying' || state === 'before' || state === 'sunday' || state === 'phones';
  const app = useApp(on ? fromAnswers(begin, chosen) : begin), { arr } = app;
  const [answers, setAnswers] = useState<Answers | null>(opening(state) || state === 'choosing' ? [] : state === 'chosen' ? chosen : null), [side, setSide] = useState<1 | 2>(1), [beside, setBeside] = useState(true), [trial, setTrial] = useState<Trial | null>(on ? { before: begin, day: state === 'sunday' ? 'sunday' : 'running' } : null), [looking, setLooking] = useState(state === 'before'), [other, setOther] = useState(state === 'phones');
  const [note, setNote] = useState<{ text: string; before: Arrangement; trial: Trial | null } | null>(null), round = answers && answers.length < rounds.length ? rounds[answers.length] : null;
  const live = answers ? fromAnswers(arr, round ? [...answers, side] : answers) : trial && looking ? trial.before : arr;
  const answer = (value: 0 | 1 | 2) => { if (!answers) return; setAnswers([...answers, value]); setSide(1); };
  const leave = () => { setAnswers(null); setSide(1); setBeside(true); };
  const begun = () => { setTrial({ before: arr, day: 'running' }); app.set(live, 'Trying'); setNote(null); leave(); };
  const end = (keep: boolean) => { if (!trial) return; setNote({ text: keep ? 'This is your Today now.' : 'Today is how it was.', before: arr, trial }); if (!keep) app.set({ ...trial.before, look: arr.look }); setTrial(null); setLooking(false); };
  const undo = () => { if (!note) return; app.set(note.before); setTrial(note.trial); setNote(null); };

  const head = answers ? undefined : trial ? (
    <View style={{ paddingHorizontal: gutter - 10, paddingBottom: gaps.s12, backgroundColor: leads(live) ? skin.calm : skin.bg }}><View style={[s.head, { backgroundColor: skin.mark }]}>
      {looking ? <Row style={s.between}><T k="strong" style={st.shrink}>This is how it was.</T><Link label="Back to the new one" onPress={() => setLooking(false)} testID="cap-new" /></Row>
        : trial.day === 'sunday' ? <Rise style={s.sunday}><T k="title" s={25}>You’ve had this Today for a week. Keep it?</T><T>{has(arr, 'today', 'squat') ? 'You opened Back squat on 4 days. The week before it was once.' : 'You opened Shoulder work on 5 days. The week before it was twice.'}</T><Pair>{[<Btn key="k" label="Keep it" onPress={() => end(true)} testID="cap-keep" />, <Btn key="g" quiet label="Go back" onPress={() => end(false)} testID="cap-goback" />]}</Pair><T s={16} c="soft">Not sure? Nothing moves until you answer.</T></Rise>
        : other ? <Rise style={s.other}><T k="strong">Your other phone is trying a shorter one.</T><T s={16}>Each phone keeps its own until Sunday, or choose one for both.</T><Row wrap gap={18}><Link label="This one on both" onPress={() => setOther(false)} /><Link label="The shorter one" c="ink" onPress={() => { setOther(false); app.set(fromAnswers(trial.before, elsewhere)); }} /></Row></Rise>
        : <><T k="strong">Trying this until Sunday 3 January</T><Row wrap gap={18} style={s.links}><Link label="How it was" onPress={() => setLooking(true)} testID="cap-before" /><Link label="Stop now" c="ink" onPress={() => end(false)} /><Link label="Sample: Sunday" c="soft" onPress={() => setTrial({ ...trial, day: 'sunday' })} testID="cap-sunday" /></Row></>}
    </View></View>
  ) : undefined;
  const previous = () => { if (answers?.length) { setAnswers(answers.slice(0, -1)); setSide(1); } else leave(); }, half = Math.floor((width - gutter * 2 - 14) / 2);
  const cover = answers && round && beside ? (
    <PageShell title={round.ask} back={answers.length ? 'Previous' : 'Not now'} onBack={previous} foot={<><Btn label="This one reads better" onPress={() => answer(side)} testID="cap-better" /><Row style={s.between}><Link label="See it full size" c="ink" onPress={() => setBeside(false)} testID="cap-size" /><Link label="They read the same" c="ink" onPress={() => answer(0)} testID="cap-same" /></Row></>}>
      <View style={s.pair} accessibilityRole="radiogroup">{([1, 2] as const).map((n) => <Pressable key={n} testID={`cap-side-${n}`} accessibilityRole="radio" accessibilityState={{ checked: side === n }} accessibilityLabel={`${n === 1 ? 'One' : 'Two'}: ${n === 1 ? round.one : round.two}`} onPress={() => setSide(n)} style={({ pressed }) => [{ width: half, gap: gaps.s8 }, pressed && st.pressed]}>
        <View style={[s.edge, { borderColor: side === n ? skin.accent : 'transparent' }]}><Mini plain arr={fromAnswers(arr, [...answers, n])} scale={(half - 6) / 402} height={roomy && short ? 176 : Math.max(210, Math.min(430, height - (short ? 400 : 454)))} label="" /></View>
        <T k="title" s={24} center c={side === n ? 'ink' : 'soft'}>{n === 1 ? 'One' : 'Two'}</T>
      </Pressable>)}</View>
      <T c="soft" accessibilityLiveRegion="polite" style={s.says}>{`${side === 1 ? round.one : round.two}${roomy ? '' : ` Question ${answers.length + 1} of ${rounds.length}.`}`}</T>
    </PageShell>
  ) : undefined;
  const panel = answers && round ? (
    <Panel testID="cap-round">
      <Row style={s.between}><T k="title" s={23} style={st.fill}>{round.ask}</T><T c="soft">{`${answers.length + 1} of ${rounds.length}`}</T></Row>
      <View style={[roomy ? st.stack : st.row, s.sides]} accessibilityRole="radiogroup">{([1, 2] as const).map((n) => <View key={n} style={roomy ? null : st.fill}><Chip radio label={n === 1 ? 'One' : 'Two'} on={side === n} onPress={() => setSide(n)} style={s.side} testID={`cap-side-${n}`} /></View>)}</View>
      <Row wrap gap={18} style={s.between}><T c="soft" accessibilityLiveRegion="polite" style={st.shrink}>{side === 1 ? round.one : round.two}</T><Link label="Side by side" c="ink" onPress={() => setBeside(true)} testID="cap-beside" /></Row>
      <Btn label="This one reads better" onPress={() => answer(side)} testID="cap-better" />
      <Row style={s.between}><Link label={answers.length ? 'Previous' : 'Not now'} c="ink" onPress={previous} /><Link label="They read the same" c="ink" onPress={() => answer(0)} testID="cap-same" /></Row>
    </Panel>
  ) : answers ? (
    <Panel>
      <T k="title" s={24}>Live with it for a week?</T><T c="soft">It’s how you answered. On Sunday you’ll be asked once whether to keep it.</T>
      <Pair>{[<Btn key="t" label="Try it" onPress={begun} testID="cap-try" />, <Btn key="n" quiet label="Leave it" onPress={leave} />]}</Pair>
      <Link label="Previous" c="ink" onPress={() => setAnswers(answers.slice(0, -1))} />
    </Panel>
  ) : null;
  const page = <Pieces screen="today" arr={live} under={(_, i) => (i !== 0 || answers || trial ? null : note ? <Changed text={note.text} onUndo={undo} onClose={() => setNote(null)} style={s.note} /> : <Link label={empty ? 'Which Today reads better? Three quick looks' : 'Could Today read better? Three quick looks'} after="chevron-right" onPress={() => { setAnswers([]); setSide(1); }} style={s.note} testID="cap-week" />)} />;
  return <AppFrame app={{ ...app, arr: live }} head={app.tab === 'today' ? head : undefined} today={page} cover={app.page ? undefined : cover} panel={app.tab === 'today' ? panel : null} start={!answers} tabs={!answers} screenKey={`${answers ? answers.length : ''}${looking}`} />;
}
const s = StyleSheet.create({ head: { paddingTop: gaps.s12, paddingBottom: gaps.s6, paddingHorizontal: gaps.s18, borderRadius: radii.s24 }, between: { justifyContent: 'space-between', flexWrap: 'wrap', columnGap: gaps.s12 }, sunday: { gap: gaps.s12, paddingBottom: gaps.s8, paddingTop: gaps.s4 }, other: { gap: gaps.s4 }, links: { rowGap: 0 }, note: { marginTop: gaps.s10 }, sides: { gap: gaps.s10 }, pair: { flexDirection: 'row', gap: gaps.s14 }, edge: { borderWidth: strokes.strong, borderRadius: radii.s29, overflow: 'hidden' }, says: { minHeight: sizes.s48 }, side: { minHeight: sizes.s54 } });
