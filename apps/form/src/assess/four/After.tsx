// What the checks change: before beside after. Then what comes next: the lessons, the next check, and an optional body scan.
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { addDays, daysBetween, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { lifeFor } from '../../daylight/shared/training/life';
import { Button, Icon, Row, Segments, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Pic } from '../../whole/person';
import { Amount } from '../Amount';
import type { Side } from '../checks';
import { useLesson } from '../Lesson';
import { AGAIN, againOn, SCAN, scanSample } from '../results';
import { field } from '../tokens';
import { useCheck } from '../useCheck';
import { Ask } from './Ask';
import { phaseAt, stood } from './moves';
import { AnswerShot, Bar, Captions, Duo, On, Plain, Round, Sample, Screen, Shot, Unknown, useHigh } from './parts';
import { at } from './tokens';
import { amount, part } from './words';

export const sayDate = (iso: string) => `${longDay(iso)}, ${shortDate(iso)}`;
/** The first workout, line by line: what it was, what it is now, and why. One opens at a time. */
export function PlanChange({ p }: { p: Params }) {
  const k = useCheck(), { s, go, home, back } = useForm(), { roomy } = useLook(), styles = useStyles(), spot = useSpot(), pairs = k.changes.filter((c) => c.kind === 'swap' || c.kind === 'amount'), rest = k.changes.filter((c) => c.kind === 'how' || c.kind === 'same'), [open, setOpen] = useState<string | null>(p.open ?? pairs[0]?.from.id ?? null);
  return <View testID="check-plan" style={styles.page}><ScrollView testID="check-plan-scroll" contentContainerStyle={{ paddingBottom: space.s16, paddingTop: spot.top + size.target + space.s8 }}>
    <View style={styles.head}><Txt role="display" accessibilityRole="header">{k.applied ? 'How your plan changed' : 'Your new plan'}</Txt><Txt>{k.applied ? 'Every workout to come follows your checks.' : 'Nothing changes until you say so.'}</Txt></View>
    {pairs.map((c) => { const on = open === c.from.id; return <View key={c.from.key} testID={`change-${c.from.id}`} style={[styles.change, on && styles.changeOn]}>
      <Tap testID={`why-${c.from.id}`} open={on} label={`${nameOf(c.to.id)}, ${amount(c.to)}. Before, ${nameOf(c.from.id)}, ${amount(c.from)}`} onPress={() => setOpen(on ? null : c.from.id)} style={styles.changeRow}>
        <View style={styles.grow}><Txt role="sectionTitle">{nameOf(c.to.id)}</Txt><Txt role="bodyStrong" tone="action">{amount(c.to)}</Txt>{on ? null : <Txt role="meta" tone="soft">{`Was ${c.kind === 'swap' ? `${nameOf(c.from.id).toLowerCase()}, ` : ''}${amount(c.from)}`}</Txt>}</View>
        {on || roomy ? null : <View style={styles.pics}><Pic id={c.from.id} box={size.thumb - space.s4} playing={false} /><Pic id={c.to.id} box={size.thumb - space.s4} playing={false} /></View>}<Icon name={on ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
      {on ? <><View style={styles.duo}><On tone="plan"><Duo high={at.changeDuo}><Shot id={c.from.id} playing /><Shot id={c.to.id} playing /></Duo></On></View>
        <Captions items={[{ title: 'Before', sub: `${nameOf(c.from.id)}, ${amount(c.from)}` }, { title: k.applied ? 'Now' : 'After', sub: `${nameOf(c.to.id)}, ${amount(c.to)}` }]} /><Txt style={styles.why}>{c.why}</Txt><Txt role="meta" tone="soft">{`In daily life: ${part(lifeFor(s, c.to.id).words)}.`}</Txt></> : null}</View>; })}
    {rest.length ? <View style={styles.rest}><Txt role="bodyStrong" accessibilityRole="header">Stays the same</Txt>{rest.map((c) => <Txt key={c.from.key} role="meta">{`${nameOf(c.to.id)}, ${amount(c.to)}${c.kind === 'how' ? `. ${c.why}` : ''}`}</Txt>)}</View> : null}
  </ScrollView>
    <View style={[styles.top, { top: spot.top }]}><Round icon="chevron-left" label="Back" testID="back" onPress={back} /><Round icon="x" label="Close" testID="plan-close" onPress={() => home()} /></View>
    <View style={[styles.foot, { paddingBottom: spot.bottom }]}>{k.applied ? <><Button testID="plan-on" label="What’s next" onPress={() => go('check-next')} /><Button kind="plain" testID="plan-back" label="Put the old plan back" onPress={k.undoPlan} /></>
      : <><Button testID="plan-use" label="Use this plan" onPress={() => { k.apply(); home(); go('check-next'); }} /><Button kind="plain" testID="plan-keep" label="Keep my plan as it was" onPress={() => { k.finish(); home('plan'); }} /></>}</View></View>;
}
/** After the plan: what is worth a look, and when to do this again. */
export function Next({ p: _ }: { p: Params }) {
  const k = useCheck(), { go, home } = useForm(), lesson = useLesson(), styles = useStyles(), spot = useSpot(), film = Object.values(k.said).some((x) => x?.camera), on = k.again ?? againOn();
  return <View testID="check-next" style={styles.page}><ScrollView testID="check-next-scroll" contentContainerStyle={{ paddingBottom: space.s16 }}>
    <View style={[styles.hero, { paddingTop: spot.top + size.target + space.s16 }]}><Txt role="display" accessibilityRole="header">{k.applied ? 'Your plan starts where you are' : 'Your plan is as it was'}</Txt><Txt>{k.applied ? 'Your first workout is ready.' : 'Your checks are kept. Use them any time from Plan.'}</Txt></View>
    <Tap testID="next-again" label={`See yourself again on ${sayDate(on)}. Change the day`} onPress={() => go('check-again')} style={styles.date}><View style={styles.grow}><Txt role="meta">See yourself again</Txt><Txt role="pageTitle">{sayDate(on)}</Txt></View><Icon name="calendar-days" /></Tap>
    <View style={styles.more}><Plain>{k.lessons.map((x) => <Row key={x.id} testID={`lesson-${x.id}`} icon="book-open" title={x.title} sub={x.because} onPress={() => lesson(x.id)} />)}
      <Row testID="next-scan" icon="ruler" title="Body scan" sub="Optional. Two photos, two lengths." onPress={() => go('check-scan')} />{film ? <Row testID="next-clips" icon="camera" title="Your clips" sub="See them or delete them" onPress={() => go('check-clips')} /> : null}</Plain></View>
  </ScrollView><View style={[styles.foot, { paddingBottom: spot.bottom }]}><Button testID="next-home" label="Go to Today" onPress={() => home()} /></View><Bar onBack={() => home()} /></View>;
}
export function Again({ p: _ }: { p: Params }) {
  const k = useCheck(), { go, back } = useForm(), { roomy, short } = useLook(), high = useHigh(roomy || short ? 'low' : 'mid'), on = k.again ?? againOn(), from = k.finished ?? TODAY, weeks = Math.round(daysBetween(from, on) / 7);
  return <Screen testID="check-again" title={sayDate(on)} line={`About ${weeks === AGAIN / 7 ? 'five' : weeks === 4 ? 'four' : 'six'} weeks on. The same checks, seen the same way, so you can put then beside now.`} high={high} pictures={<Duo high={high}><AnswerShot near check="hips" side="right" answer={k.said.hips?.right ?? 'level'} /><AnswerShot near check="hips" side="right" /></Duo>}
    captions={<Captions items={[{ title: 'Then', sub: shortDate(from) }, { title: 'Now', sub: `Waits for ${shortDate(on)}` }]} />} tight footer={<><Button testID="again-keep" label="Keep this day" onPress={() => { k.setAgain(on, `Next check on ${sayDate(on)}.`); back(); }} /><Button kind="plain" testID="again-see" label="See what then and now looks like" onPress={() => go('check-then')} /></>}>
    <Segments testID="again" label="How many weeks from now" value={String(weeks)} options={[{ id: '4', label: '4 weeks' }, { id: '5', label: '5 weeks' }, { id: '6', label: '6 weeks' }]} onChange={(w) => k.setAgain(addDays(from, Number(w) * 7))} /></Screen>;
}
/** Made up: the same side on two days, filmed from the same spot. */
export function Then({ p }: { p: Params }) {
  const k = useCheck(), { back } = useForm(), high = useHigh('mid'), [side, setSide] = useState<Side>((p.side as Side) ?? 'right'), [t, setT] = useState(0.5), who = k.camera && !k.more.dropped ? 'you' : 'guide', was = side === 'left' ? 'touch' : 'near', now = 'touch';
  return <Screen testID="check-then" title={`Your ${side} arm, then and now`} line="A made-up example. Yours may look different, or just the same." high={high} tight pictures={<><Duo high={high}><AnswerShot near check="shoulders" side={side} who={who} answer={was} phase={phaseAt('shoulders', t)} /><AnswerShot near check="shoulders" side={side} who={who} answer={now} phase={phaseAt('shoulders', t)} /></Duo><Sample words="Sample pictures" /></>}
    captions={<Captions items={[{ title: 'Then', sub: shortDate(k.finished ?? TODAY) }, { title: 'Now', sub: shortDate(k.again ?? againOn()) }]} />} footer={<Button testID="then-back" label="Back" onPress={back} />}>
    <Slide testID="then-slide" label="Move through both pictures" value={t} min={0} max={1} step={0.02} say={part.way} onChange={setT} />
    <Segments testID="then-side" label="Side" value={side} options={[{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }]} onChange={setSide} /></Screen>;
}
type ScanStep = 'start' | 'height' | 'front' | 'side' | 'wall' | 'result' | 'none';
const feet = (inches: number) => `${Math.floor(inches / 12)} ft ${inches % 12} in`;
/** Feet and inches, two small numbers beside each other. */
function Tall({ name, value, onChange }: { name: string; value: number; onChange: (inches: number) => void }) {
  const styles = useStyles(); return <View style={styles.tall}><View style={styles.grow}><Amount testID="scan-ft" label={`${name}, feet`} value={Math.floor(value / 12)} min={4} max={7} unit="feet" onChange={(n) => onChange(n * 12 + (value % 12))} /></View><View style={styles.grow}><Amount testID="scan-in" label={`${name}, inches`} value={value % 12} max={11} unit="inches" onChange={(n) => onChange(Math.floor(value / 12) * 12 + n)} /></View></View>;
}
/** Two photos, two lengths, each a range. Sometimes nothing. It changes nothing in the plan. */
export function Scan({ p }: { p: Params }) {
  const k = useCheck(), { back } = useForm(), { roomy, short } = useLook(), high = useHigh(roomy || short ? 'low' : 'mid'), tallest = useHigh(roomy || short ? 'low' : 'tall'), styles = useStyles(), spot = useSpot(), [step, setStep] = useState<ScanStep>((p.step as ScanStep) ?? 'start'), past = useRef<ScanStep[]>([]), [height, setHeight] = useState(68), [mark, setMark] = useState<number | null>(p.mark ? Number(p.mark) : null);
  const to = (next: ScanStep) => { past.current.push(step); setStep(next); }, undoStep = () => { const last = past.current.pop(); if (last) setStep(last); else back(); };
  const front = <Shot key="f" id={stood('ahead')} who="you" phase={0.37} label="Sample picture, facing the phone" />, turned = <Shot key="t" id={stood('aside')} who="you" phase={0.001} label="Sample picture, turned to the side" />, frame = { testID: 'check-scan', step, onBack: undoStep };
  const skip = () => { k.remember({ scan: step === 'result' ? 'kept' : 'skipped' }); back(); }, leave = <Button kind="plain" testID="scan-skip" label="Skip it" onPress={skip} />;
  if (step === 'start') return <Screen {...frame} high={high} title="Two photos, two lengths" line="Your arm span, and your hip to ankle, to look back on over time. It says nothing about your form and changes nothing in your plan." pictures={<><Duo high={high}>{[front, turned]}</Duo><Sample words="Sample pictures" /></>} footer={<><Button testID="scan-go" label="Start with your height" onPress={() => to('height')} /><Button kind="quiet" testID="scan-skip" label="Skip it" onPress={skip} /></>}><Txt role="meta" tone="soft">Photos stay on this phone. Delete them any time.</Txt></Screen>;
  if (step === 'height') return <Ask {...frame} tone="found" title="How tall are you?" line={SCAN.before} person={stood('aside')} replies={[{ testID: 'scan-height', label: 'That’s my height', look: 'main', onPress: () => to('front') }, { testID: 'scan-skip', label: 'Skip it', onPress: skip }]}><View style={styles.gapped}><Tall name="Height" value={height} onChange={setHeight} /></View></Ask>;
  if (step === 'front' || step === 'side') return <Screen {...frame} high={tallest} title={step === 'front' ? 'Face the phone, arms wide' : 'Now turn to the side'} line={step === 'front' ? 'Photo one of two.' : 'Photo two of two. Arms by your sides.'} pictures={<>{step === 'front' ? front : turned}<Sample /></>} footer={<><Button testID="scan-take" icon="camera" label="Take the photo" onPress={() => to(step === 'front' ? 'side' : 'result')} />{leave}</>} />;
  if (step === 'wall') return <Ask {...frame} tone="room" title="Mark your reach on a wall" line="Stand with your back to it, arms wide. Mark each fingertip and measure between the marks." replies={[{ testID: 'scan-mark', label: 'Use my marks', look: 'main', onPress: () => { setMark(mark ?? height); to('result'); } }, { testID: 'scan-skip', label: 'Leave it as a range', onPress: () => { setMark(null); to('result'); } }]}><View style={styles.gapped}><Tall name="Arm span" value={mark ?? height} onChange={setMark} /></View></Ask>;
  if (step === 'none') return <Screen {...frame} title="No result this time" line="That happens. Loose clothes or low light can be enough. Nothing is missing from your plan." footer={<><Button testID="scan-skip" label="Leave it" onPress={skip} /><Button kind="quiet" testID="scan-again" label="Take them again" onPress={() => to('front')} /></>}><View style={{ height: Math.round(high * 0.8) }}><Unknown words="No lengths to show" /></View></Screen>;
  const figure = roomy || short ? at.scanFigureShort : at.scanFigure, lengths = [{ ...scanSample.armSpan, said: mark ? `${feet(mark)}, by your own marks` : undefined }, { ...scanSample.hipToAnkle, said: undefined }];
  return <View testID="check-scan" style={styles.page}><ScrollView testID="check-scan-scroll" contentContainerStyle={{ paddingBottom: space.s16 }}>
    <View style={[styles.hero, styles.scan, { paddingTop: spot.top + size.target + space.s8 }]}><Txt role="display" accessibilityRole="header">Your two lengths</Txt>
      <View style={[styles.figure, { height: figure }]}><Shot bare id={stood('ahead')} phase={0.37} label="A person with arms wide, and a line along each length" /><Lines high={figure} /></View></View>
    <View style={styles.lengths}>{lengths.map((x, i) => <View key={x.name} style={roomy ? undefined : i ? styles.grow : styles.wider}><Txt role="bodyStrong">{x.name}</Txt><Txt role="sectionTitle">{x.said ?? `${x.from} to ${x.to}`}</Txt></View>)}</View>
    <View style={styles.more}><Txt>{SCAN.ranges}</Txt>{mark ? null : <Button kind="quiet" small testID="scan-wall" label="Mark my reach for a closer range" onPress={() => to('wall')} style={styles.start} />}<Txt role="meta" tone="soft">Made-up numbers. Nothing in your plan changes.</Txt></View>
  </ScrollView><View style={[styles.foot, { paddingBottom: spot.bottom }]}><Button testID="scan-keep" label="Keep it" onPress={skip} /><Button kind="plain" testID="scan-again" label="Take them again" onPress={() => to('front')} /></View><Bar onBack={undoStep} /></View>;
}
/** A line along the arms, and one from hip to ankle. Rough: the person is the same for everyone. */
function Lines({ high }: { high: number }) {
  const styles = useStyles(), x = at.scanLines;
  return <View pointerEvents="none" aria-hidden style={styles.lines}><View style={{ width: high * x.wide, height: high }}>
    <View style={[styles.across, { top: high * x.arms, height: high * (x.hands - x.arms) }]} /><View style={[styles.down, { left: high * x.leg, top: high * x.hip, height: high * (x.ankle - x.hip) }]} /></View></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, head: { paddingHorizontal: size.gutter, gap: space.s4, paddingBottom: space.s12 }, start: { alignSelf: 'flex-start' as const },
  change: { paddingHorizontal: size.gutter }, changeOn: { backgroundColor: field.plan, paddingBottom: space.s12 }, changeRow: { flexDirection: 'row', alignItems: 'center', ...at.change }, pics: { flexDirection: 'row', gap: space.s4 }, duo: { ...at.pill, overflow: 'hidden', backgroundColor: c.panel }, why: { paddingTop: space.s8 }, rest: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s4 },
  top: { position: 'absolute', ...at.top, flexDirection: 'row', justifyContent: 'space-between' }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s4 },
  hero: { backgroundColor: field.plan, paddingHorizontal: size.gutter, paddingBottom: space.s24, gap: space.s8, ...at.signs }, scan: { backgroundColor: field.move, paddingBottom: space.s12 }, date: { marginTop: space.s12, marginHorizontal: space.s12, padding: space.s20, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: field.steady, ...at.pill }, more: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s8 },
  wider: { flex: 1.5 }, lengths: { flexDirection: roomy ? 'column' : 'row', gap: space.s16, paddingHorizontal: size.gutter, paddingTop: space.s16 }, tall: { flexDirection: roomy ? 'column' : 'row', gap: space.s12 }, gapped: { paddingBottom: space.s20 },
  figure: { marginTop: space.s16 }, lines: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center' }, across: { position: 'absolute', left: 0, right: 0, borderLeftWidth: at.rule, borderRightWidth: at.rule, borderTopWidth: at.rule, borderColor: c.ink }, down: { position: 'absolute', ...at.ruler, borderTopWidth: at.rule, borderBottomWidth: at.rule, borderRightWidth: at.rule, borderColor: c.ink },
}));
