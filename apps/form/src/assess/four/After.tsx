// What the checks change: before beside after. Then what comes next: the lessons, the next check, and an optional body scan.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { addDays, daysBetween, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, sayMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove } from '../../whole/core/types';
import { Button, Row, Rows, Segments, Slide, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import type { Side } from '../checks';
import { useLesson } from '../Lesson';
import { AGAIN, againOn, scanSample } from '../results';
import { useCheck } from '../useCheck';
import { phaseAt } from './moves';
import { AnswerShot, Captions, Duo, Round, Sample, Screen, Shot, useHigh } from './parts';
import { at } from './tokens';

export const sayDate = (iso: string) => `${longDay(iso)}, ${shortDate(iso)}`;
const amount = (m: PlannedMove) => sayMove({ ...m, find: undefined });
export function PlanChange({ p: _ }: { p: Params }) {
  const k = useCheck(), { go, home } = useForm(), { roomy } = useLook(), styles = useStyles(), spot = useSpot(), pairs = k.changes.filter((c) => c.kind === 'swap' || c.kind === 'amount'), rest = k.changes.filter((c) => c.kind === 'how' || c.kind === 'same');
  return <View testID="check-plan" style={styles.page}><ScrollView testID="check-plan-scroll" contentContainerStyle={{ paddingBottom: space.s24, paddingTop: spot.top + size.target + space.s12 }}>
    <View style={styles.head}><Txt role="display" accessibilityRole="header">{k.applied ? 'How your plan changed' : 'What it changes'}</Txt><Txt tone="soft">{k.applied ? 'Every workout to come follows your checks. You can put the old plan back.' : 'Your first plan beside your new one. Nothing changes until you say so.'}</Txt></View>
    {pairs.map((c) => <View key={c.from.key} testID={`change-${c.from.id}`} style={styles.one}>
      <Duo high={at.plan}><Shot id={c.from.id} /><Shot id={c.to.id} /></Duo>
      <View style={styles.names}>{[{ word: 'Before', m: c.from }, { word: k.applied ? 'Now' : 'After', m: c.to }].map(({ word, m }) => <View key={word} style={styles.name} accessible accessibilityLabel={`${word}, ${nameOf(m.id)}, ${amount(m)}`}><Txt role="meta" tone={word === 'Before' ? 'soft' : 'action'}>{word}</Txt><Txt role={roomy ? 'bodyStrong' : 'sectionTitle'}>{nameOf(m.id)}</Txt><Txt role="meta" digits>{amount(m)}</Txt></View>)}</View>
      <Txt tone="soft" style={styles.why}>{c.why}</Txt></View>)}
    {rest.length ? <View style={styles.rest}><Txt role="sectionTitle" accessibilityRole="header">Stays the same</Txt>{rest.map((c) => <View key={c.from.key} style={styles.row}><View style={at.row}><Shot id={c.to.id} /></View><View style={styles.grow}><Txt role="bodyStrong">{nameOf(c.to.id)}</Txt><Txt role="meta" digits>{amount(c.to)}</Txt><Txt role="meta" tone="soft">{c.why}</Txt></View></View>)}</View> : null}
  </ScrollView>
    <View style={[styles.top, { top: spot.top }]}><Round icon="chevron-left" label="Back" testID="back" onPress={() => go('check-seen')} /><Round icon="x" label="Close" testID="plan-close" onPress={() => home()} /></View>
    <View style={[styles.foot, { paddingBottom: spot.bottom }]}>{k.applied ? <><Button testID="plan-on" label="What’s next" onPress={() => go('check-next')} /><Button kind="plain" testID="plan-back" label="Put the old plan back" onPress={k.undoPlan} /></>
      : <><Button testID="plan-use" label="Use this plan" onPress={() => { k.apply(); home(); go('check-next'); }} /><Button kind="plain" testID="plan-keep" label="Keep my plan as it was" onPress={() => { k.finish(); home('plan'); }} /></>}</View></View>;
}
/** After the plan: what is worth a look, and when to do this again. */
export function Next({ p: _ }: { p: Params }) {
  const k = useCheck(), { go, home, s } = useForm(), lesson = useLesson(), high = useHigh('low'), moves = s.workouts.find((w) => !w.done)?.moves ?? [], film = Object.values(k.said).some((x) => x?.camera);
  return <Screen testID="check-next" title={k.applied ? 'Your plan starts where you are' : 'Your plan is as it was'} line={k.applied ? 'Your first workout is ready.' : 'Your checks are kept. Use them any time from Plan.'} high={high} onBack={() => home()} pictures={<Duo high={high}><Shot playing id={moves[0]?.id ?? 'sit-to-stand'} /><Shot playing id={moves[1]?.id ?? 'wall-push-up'} /></Duo>}
    footer={<Button testID="next-home" label="Go to Today" onPress={() => home()} />}>
    <Rows><Row testID="next-again" icon="calendar-days" title="See yourself again" sub={`${sayDate(k.again ?? againOn())}. Same checks.`} onPress={() => go('check-again')} /></Rows>
    <Rows label="Short lessons">{k.lessons.map((x) => <Row key={x.id} testID={`lesson-${x.id}`} icon="book-open" title={x.title} sub={`${x.because} ${x.minutes} min`} onPress={() => lesson(x.id)} />)}</Rows>
    <Rows><Row testID="next-scan" icon="ruler" title="Body scan" sub="Optional. Two photos, two lengths." onPress={() => go('check-scan')} />{film ? <Row testID="next-clips" icon="camera" title="Your clips" sub="See them or delete them" onPress={() => go('check-clips')} /> : null}</Rows></Screen>;
}
export function Again({ p: _ }: { p: Params }) {
  const k = useCheck(), { go, back } = useForm(), { roomy } = useLook(), high = useHigh(roomy ? 'low' : 'tall'), on = k.again ?? againOn(), from = k.finished ?? TODAY, weeks = Math.round(daysBetween(from, on) / 7);
  return <Screen testID="check-again" title={sayDate(on)} line={`About ${weeks === AGAIN / 7 ? 'five' : weeks === 4 ? 'four' : 'six'} weeks on. The same checks, seen the same way, so you can put then beside now.`} high={high} pictures={<Duo high={high}><AnswerShot near check="hips" side="right" answer={k.said.hips?.right ?? 'level'} /><AnswerShot near check="hips" side="right" /></Duo>}
    captions={<Captions items={[{ title: 'Then', sub: shortDate(from) }, { title: 'Now', sub: `Waits for ${shortDate(on)}` }]} />} tight footer={<><Button testID="again-keep" label="Keep this day" onPress={() => { k.setAgain(on, `Next check on ${sayDate(on)}.`); back(); }} /><Button kind="plain" testID="again-see" label="See what then and now looks like" onPress={() => go('check-then')} /></>}>
    <Segments testID="again" label="How many weeks from now" value={String(weeks)} options={[{ id: '4', label: '4 weeks' }, { id: '5', label: '5 weeks' }, { id: '6', label: '6 weeks' }]} onChange={(w) => k.setAgain(addDays(from, Number(w) * 7))} /></Screen>;
}
/** Made up: the same side on two days, filmed from the same spot. */
export function Then({ p }: { p: Params }) {
  const k = useCheck(), { back } = useForm(), high = useHigh(), [side, setSide] = useState<Side>((p.side as Side) ?? 'right'), [t, setT] = useState(0.5), who = k.camera && !k.more.dropped ? 'you' : 'guide', was = side === 'left' ? 'touch' : 'near', now = 'touch';
  return <Screen testID="check-then" title={`Your ${side} arm, then and now`} line="A made-up example. Yours may look different, or just the same." high={high} tight pictures={<><Duo high={high}><AnswerShot near check="shoulders" side={side} who={who} answer={was} phase={phaseAt('shoulders', t)} /><AnswerShot near check="shoulders" side={side} who={who} answer={now} phase={phaseAt('shoulders', t)} /></Duo><Sample words="Sample pictures" /></>}
    captions={<Captions items={[{ title: 'Then', sub: shortDate(k.finished ?? TODAY) }, { title: 'Now', sub: shortDate(k.again ?? againOn()) }]} />} footer={<Button testID="then-back" label="Back" onPress={back} />}>
    <Slide testID="then-slide" label="Move through both pictures" value={t} min={0} max={1} step={0.02} say={(x) => `${Math.round(x * 100)} percent of the way`} onChange={setT} />
    <Segments testID="then-side" label="Side" value={side} options={[{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }]} onChange={setSide} /></Screen>;
}
type ScanStep = 'start' | 'front' | 'side' | 'result' | 'none';
/** Two photos, two lengths. Sometimes nothing. It changes nothing in the plan. */
export function Scan({ p }: { p: Params }) {
  const k = useCheck(), { back } = useForm(), { roomy } = useLook(), high = useHigh(roomy ? 'low' : 'tall'), styles = useStyles(), [step, setStep] = useState<ScanStep>((p.step as ScanStep) ?? 'start');
  const front = <AnswerShot check="shoulders" side="right" who="you" answer="far" phase={step === 'start' ? 0 : 0.5} />, turned = <AnswerShot check="balance" side="left" who="you" answer={10} phase={0.001} />, frame = { testID: 'check-scan', step, high, onBack: () => (step === 'start' ? back() : setStep('start')) }, both = <><Duo high={high}>{[front, turned]}</Duo><Sample words="Sample pictures" /></>;
  const skip = () => { k.remember({ scan: step === 'result' ? 'kept' : 'skipped' }); back(); };
  if (step === 'start') return <Screen {...frame} title="Two photos, two lengths" line="Your arm span, and your hip to ankle. It’s there to look back on over time. It says nothing about your form and changes nothing in your plan." pictures={both} footer={<><Button testID="scan-go" label="Take two photos" onPress={() => setStep('front')} /><Button kind="quiet" testID="scan-skip" label="Skip it" onPress={skip} /></>}><Txt role="meta" tone="soft">Photos stay on this phone. Delete them any time.</Txt></Screen>;
  if (step === 'front' || step === 'side') return <Screen {...frame} title={step === 'front' ? 'Face the phone, arms wide' : 'Now turn to the side'} line={step === 'front' ? 'Photo one of two.' : 'Photo two of two. Arms by your sides.'} pictures={<>{step === 'front' ? front : turned}<Sample /></>} footer={<><Button testID="scan-take" icon="camera" label="Take the photo" onPress={() => setStep(step === 'front' ? 'side' : 'result')} /><Button kind="plain" testID="scan-skip" label="Skip it" onPress={skip} /></>} />;
  if (step === 'none') return <Screen {...frame} title="No result this time" line="That happens. Loose clothes or low light can be enough. Nothing is missing from your plan." pictures={both} footer={<><Button testID="scan-skip" label="Leave it" onPress={skip} /><Button kind="quiet" testID="scan-again" label="Take them again" onPress={() => setStep('front')} /></>} />;
  return <Screen {...frame} title="Somewhere in between" line="A range, because photos can’t be exact." pictures={both} footer={<><Button testID="scan-keep" label="Keep it" onPress={skip} /><Button kind="plain" testID="scan-again" label="Take them again" onPress={() => setStep('front')} /></>}>
    <View style={styles.lengths}>{Object.values(scanSample).map((x) => <View key={x.name} style={styles.grow}><Txt tone="soft">{x.name}</Txt><Txt role="sectionTitle" digits>{`${x.from} to ${x.to}`}</Txt></View>)}</View><Txt role="meta" tone="soft">Made-up numbers. Nothing in your plan changes.</Txt></Screen>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, head: { paddingHorizontal: size.gutter, gap: space.s8, paddingBottom: space.s20 }, one: { paddingBottom: space.s32 }, names: { flexDirection: 'row', ...at.pair }, name: { ...at.halfWide, ...at.caption }, why: { paddingHorizontal: at.caption.paddingHorizontal, paddingTop: space.s8 },
  rest: { paddingHorizontal: size.gutter, gap: space.s16 }, row: { flexDirection: 'row', gap: space.s16, alignItems: 'center' }, top: { position: 'absolute', ...at.top, flexDirection: 'row', justifyContent: 'space-between' }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s4 }, lengths: { flexDirection: roomy ? 'column' : 'row', gap: space.s16, paddingTop: space.s4 },
}));
