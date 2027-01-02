// Back through what you did, one thing at a time, then what it changes in the plan, then when to look again.
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { daysBetween, TODAY } from '../../whole/core/dates';
import { nameOf, sayMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { Icon, Row, Rows, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { lifeFor } from '../../daylight/shared/training/life';
import { checkById, figureOf, type CheckId, type Side } from '../checks';
import { useLesson } from '../Lesson';
import { field } from '../tokens';
import { AGAIN_FROM, AGAIN_TO, againOn, BOTH_SIDES, NOT_A_GRADE, ONE_TRY, sayAnswer, SCAN, scanSample, type Change, type Result } from '../results';
import { useCheck, type UseCheck } from '../useCheck';
import { Lead } from './Lead';
import { Both, CheckLine, Quiet, sayOne } from './parts';
import { agreed, answersMoved, chosenOf, decides, moreOf, poseFor, sayDate, startOf, weeksFrom } from './plan';
import { Main, Scene } from './Scene';
import { at, halves, sized } from './tokens';

/** A result in this version's words. */
const wordsOf = (c: UseCheck, r: Result) => (r.state === 'hurt' ? `You stopped because your ${c.said[r.id]?.where || 'body'} hurt. We’ll leave it alone.` : c.out[r.id] && r.state === 'notyet' ? `We left this one out. ${c.out[r.id]}.` : r.words);
const capital = (w: string) => w[0].toUpperCase() + w.slice(1);
/** Left out for this person. Standing on one leg always says so beside the results, never as one. */
const isOut = (c: UseCheck, id: CheckId) => !!c.out[id] && (id === 'balance' || !c.said[id]);

export function Results({ p }: { p: Params }) {
  const { s, go, back, home } = useForm(), c = useCheck(), { scale, roomy, short } = useLook(), { height } = useWindowDimensions(), styles = useStyles(), lesson = useLesson();
  const list = c.results.filter((x) => !isOut(c, x.id)), left = c.results.filter((x) => isOut(c, x.id)), on = c.applied && !answersMoved(s), [i, setI] = useState(p.step === 'all' ? list.length : Math.max(0, list.findIndex((r) => r.id === p.id))), r = list[i], end = { label: 'See all', testID: 'see-all', onPress: () => setI(list.length) };
  if (r) {
    const said = c.said[r.id], check = checkById[r.id], known = said?.state === 'done', two = known && check.sided && r.id !== 'shoulders', flat = figureOf(s, r.id).startsWith('check-side'), starts = said?.state === 'hurt' || c.unwell ? undefined : startOf(s, c.changes, r.id), one = (side: Side) => <Lead id={figureOf(s, r.id, side)} mode={known ? 'holds' : 'starts'} peak={poseFor(r.id, said?.[side])} label={`${check.name}, ${side} side`} />;
    const high = height * (roomy ? 0.24 : short ? 0.22 : 0.31), told = (side: Side) => <View style={styles.told}><Txt role="bodyStrong" tone="action" style={sized('kicker', scale)}>{side === 'left' ? 'Left' : 'Right'}</Txt><Txt role="bodyStrong" style={sized('side', scale)}>{capital(sayAnswer(r.id, said?.[side]))}</Txt></View>;
    // Two sides, two fields of color: beside each other standing up, above each other lying down.
    const hero = <View key={`picture-${r.id}`} testID="result-picture" style={two ? (flat ? undefined : styles.split) : styles.single}>{two ? (['left', 'right'] as const).map((side) => <View key={side} style={[flat ? styles.band : styles.halfOf, { backgroundColor: halves[side] }]}><View style={flat ? [styles.lying, { height: high * 0.6 }] : { height: high }}><View style={flat ? at.grow : at.inHalf}>{one(side)}</View></View>{flat ? <View style={roomy ? undefined : at.grow}>{told(side)}</View> : told(side)}</View>)
      : <><View style={{ height: high }}>{one('left')}</View>{known && check.sided ? <View style={styles.split}>{(['left', 'right'] as const).map((side) => <View key={side} style={[styles.halfOf, { backgroundColor: halves[side] }]}>{told(side)}</View>)}</View> : null}</>}</View>;
    return <Scene testID="check-results" wash="found" beat={r.id} onBack={() => (i ? setI(i - 1) : back())} beside={r.name} end={end} line={<CheckLine of={list.length} done={i + 1} />} hero={hero} kicker={starts ? (on ? 'You start with' : 'You could start with') : undefined} say={starts ?? wordsOf(c, r)} sentence more={starts ? wordsOf(c, r) : undefined}
      foot={<Main label={i === list.length - 1 ? 'All together' : 'Next'} testID="result-next" onPress={() => setI(i + 1)} />} />;
  }
  const open = (r: Result) => r.state === 'known', known = list.filter(open), differs = known.some((x) => x.further === 'left' || x.further === 'right');
  const line = (x: Result) => { const said = c.said[x.id], free = !c.out[x.id] && !c.unwell && x.state !== 'hurt', check = checkById[x.id]; return <Tap key={x.id} testID={`result-${x.id}`} disabled={!free} label={`${x.name}. ${wordsOf(c, x)}${free ? ' Change' : ''}`} onPress={() => go('check-do', { id: x.id, ...(said?.state === 'done' ? { step: 'answer', ask: check.sided ? 'left' : 'count', edit: '1' } : { step: 'intro' }) })} style={styles.found}>
    <View style={at.grow}><Txt role="meta" tone="soft">{x.name}</Txt>{said?.state === 'done' ? check.sided ? <Both id={x.id} said={said} small /> : <Txt>{sayOne(x.id, said)}</Txt> : <Txt>{wordsOf(c, x)}</Txt>}</View>{free ? <Icon name="pencil" tone="soft" box={size.iconSmall} /> : null}</Tap>; };
  // One movement at a time: where it starts, then what someone did that decides it.
  const said = new Set<CheckId>(), groups = c.changes.map((x) => { const mine = list.filter((r) => decides(x).includes(r.id)); mine.forEach((r) => said.add(r.id)); return { x, mine }; }).filter((g) => g.mine.length), rest = list.filter((r) => !said.has(r.id));
  const some = c.left.length > 0 && !c.finished;
  return <Scene testID="check-all" beat="all" onBack={() => (p.step === 'all' ? back() : setI(list.length - 1))} wash="found" say={known.length ? (on ? 'Here’s where you start' : 'Here’s where you could start') : 'Your plan starts easy'} sentence more={known.length ? ONE_TRY : 'Nothing is known yet, and that’s fine. Do any check on any day.'}
    foot={some ? <Main label="Carry on with the checks" testID="check-go" onPress={() => { const n = c.next; if (n) go('check-do', { id: n.id }); }} /> : c.unwell ? <Main label="Go to Today" testID="to-today" onPress={() => home()} /> : <Main label={c.applied && !answersMoved(s) ? 'See your plan' : 'See what changes'} testID="to-plan" onPress={() => go('check-plan')} />}>
    {left.map((x) => <Txt key={x.id} testID={`out-${x.id}`} tone="soft">{`Left out: ${x.name.toLowerCase()}. ${c.out[x.id]}.`}</Txt>)}
    {groups.map(({ x, mine }) => { const to = chosenOf(s, x); return <View key={x.from.key} testID={`start-${x.check}`} style={styles.group}><View style={styles.head}>{roomy ? null : <Pic id={to.id} box={at.rowPic} plain playing={false} />}<View style={at.grow}><Txt role="bodyStrong" accessibilityRole="header" style={sized('side', scale)}>{nameOf(to.id)}</Txt><Txt role="bodyStrong" tone="action">{sayMove({ ...to, find: undefined })}</Txt></View></View>{mine.map(line)}</View>; })}
    {rest.length ? <View style={styles.group}>{rest.map(line)}</View> : null}
    {known.length ? <Txt tone="soft">{`${differs ? `${BOTH_SIDES} ` : ''}${NOT_A_GRADE}`}</Txt> : null}
    {some || !c.lessons.length ? null : <View style={styles.part}><Txt role="sectionTitle" accessibilityRole="header">{c.lessons.length > 1 ? 'Two short lessons, if you’d like' : 'A short lesson, if you’d like'}</Txt><Rows>{c.lessons.map((x) => <Row key={x.id} testID={`lesson-${x.id}`} title={x.title} sub={`${x.because} ${x.minutes} minutes.`} onPress={() => lesson(x.id)} />)}</Rows></View>}
  </Scene>;
}

/** The everyday thing a movement is like: a check's own, or the one for the life they chose. */
const lifeOf = (f: Facts, id: string) => (id === 'check-pushup' ? checkById.pushup.life : /^check-(side|lean)/.test(id) ? checkById.side.life : lifeFor(f, id).words);
/** A check that was left out was never a question, so its reason doesn't say we don't know. */
const whyOf = (c: UseCheck, x: Change) => (x.check === 'balance' && c.out.balance ? 'Do these beside a counter, with a hand close to it.' : x.why);
/** Before and after for each movement. Nothing changes until they say so. */
export function PlanChange(_: { p: Params }) {
  const { s, go, back, change } = useForm(), c = useCheck(), { scale, roomy } = useLook(), styles = useStyles(), list = c.changes, moved = answersMoved(s), on = c.applied && !moved;
  const [stays, setStays] = useState<string[]>(moreOf(s).stays ?? []), [pick, setPick] = useState(Math.max(0, list.findIndex((x) => x.kind !== 'same'))), kept = (x: Change) => stays.includes(x.from.id);
  const keep = (x: Change) => setStays(kept(x) ? stays.filter((y) => y !== x.from.id) : [...stays, x.from.id]), say = (m: Change['to']) => `${nameOf(m.id)}, ${sayMove({ ...m, find: undefined })}`;
  return <Scene testID="check-plan" wash="plan" full beat={on ? 'on' : 'off'} onBack={back} beside={on ? 'In your plan now' : 'Nothing has changed yet'} say={on ? 'Your plan starts where you are' : moved ? 'Your answers changed. Your plan can too.' : 'Here’s what your plan could be'} sentence
    foot={on ? <Main label="When to check again" testID="to-again" onPress={() => go('check-again')} /> : <Main label="Use this plan" testID="plan-apply" onPress={() => change('Your plan starts where you are.', (f) => agreed(f, stays))} />}
    also={on ? <Quiet label="Put my old plan back" testID="plan-undo" onPress={c.undoPlan} /> : <Quiet label={moved ? 'Leave my plan as it is' : 'Keep my first plan'} testID="plan-keep" onPress={() => go('check-again')} />}>
    <View>{list.map((x, i) => { const same = x.kind === 'same' || kept(x), swap = x.from.id !== x.to.id; return <View key={x.from.key} style={[styles.change, i === pick && styles.picked]}>
      <Tap testID={`change-${x.from.id}`} chosen={i === pick} label={`${same ? `Stays, ${say(x.from)}` : `Before, ${say(x.from)}. Now, ${say(x.to)}`}. ${whyOf(c, x)}`} onPress={() => setPick(i)} style={[styles.row, i === pick && styles.opened]}>
        {i === pick ? <View style={styles.pics}>{swap && !kept(x) ? <><Pic id={x.from.id} box={at.pairPic} plain playing={false} /><Icon name="chevron-right" tone="action" /></> : null}<Pic id={kept(x) ? x.from.id : x.to.id} box={at.pairPic} plain /></View> : null}
        {roomy || i === pick ? null : <Pic id={kept(x) ? x.from.id : x.to.id} box={at.rowPic} plain playing={false} />}<View style={i === pick ? at.whole : at.grow}>
          {same ? null : <View style={styles.was}><Txt role="meta" tone="soft">{`Before: ${swap ? say(x.from) : sayMove({ ...x.from, find: undefined })}`}</Txt></View>}
          <Txt role="bodyStrong" style={sized('side', scale)}>{nameOf(kept(x) ? x.from.id : x.to.id)}</Txt><Txt role="bodyStrong" tone={same ? 'soft' : 'action'}>{same ? `${sayMove({ ...x.from, find: undefined })}, as it was` : x.kind === 'how' ? `${sayMove({ ...x.to, find: undefined })}, done a new way` : sayMove({ ...x.to, find: undefined })}</Txt><Txt>{kept(x) ? 'You kept this one.' : whyOf(c, x)}</Txt>{i === pick ? <Txt role="meta" tone="soft" testID="change-life">{lifeOf(s, kept(x) ? x.from.id : x.to.id)}</Txt> : null}</View></Tap>
      {!on && x.kind !== 'same' && i === pick ? <View style={styles.keep}><Quiet label={kept(x) ? 'Use the change after all' : 'Leave this one as it was'} testID={`keep-${x.from.id}`} onPress={() => keep(x)} /></View> : null}</View>; })}</View>
    <Txt tone="soft">The amounts are a draft. A trainer hasn’t looked at them yet.</Txt>
  </Scene>;
}

/** About five weeks on, and easy to move. */
export function Again(_: { p: Params }) {
  const { s, go, back, home } = useForm(), c = useCheck(), { scale } = useLook(), styles = useStyles(), date = c.again ?? againOn(), days = Math.max(AGAIN_FROM, Math.min(AGAIN_TO, daysBetween(TODAY, date)));
  return <Scene testID="check-again" wash="plan" onBack={back} person={<Lead id="check-balance-left" mode="holds" label="A person standing on one leg beside a counter" />} look="head" kicker="Check again around" say={sayDate(date)} sentence more={`The same checks, left beside right, next to ${s.sessions.length ? 'this time' : 'what you did today'}.`}
    foot={<Main label="Done" testID="again-done" onPress={() => { c.setAgain(date); home(); }} />}>
    <View><Slide testID="again-slide" label="When to check again" value={days} min={AGAIN_FROM} max={AGAIN_TO} step={1} say={(n) => sayDate(weeksFrom(n))} onChange={(n) => c.setAgain(weeksFrom(n))} /><View style={styles.ends}><Txt tone="soft">4 weeks</Txt><Txt tone="soft">6 weeks</Txt></View></View>
    <Tap testID="to-scan" onPress={() => go('check-scan')} style={styles.row}><View style={at.grow}><Txt role="bodyStrong" style={sized('side', scale)}>Body scan</Txt><Txt tone="soft">Optional. It changes nothing in your plan.</Txt></View><Icon name="chevron-right" tone="soft" /></Tap>
  </Scene>;
}

/** Two lengths, each as a range. Sometimes nothing, and that is fine too. */
export function Scan({ p }: { p: Params }) {
  const { back } = useForm(), { scale } = useLook(), styles = useStyles(), [step, setStep] = useState(p.step ?? 'intro'), person = <Lead id="calf-raise" mode="starts" turnBy={step === 'found' ? 62 : 0} label="A sample picture of a person standing" />, shared = { testID: 'check-scan', wash: 'moving' as const, onBack: () => (step === 'intro' ? back() : setStep('intro')), beside: step === 'intro' ? 'Body scan' : 'Body scan, a sample', beat: step, person };
  if (step === 'height') return <Scene {...shared} say="First, your height" sentence more={SCAN.before} foot={<Main label="My height is right" testID="scan-height" onPress={() => setStep('found')} />}>
    <View><Txt role="bodyStrong">{SCAN.wall}</Txt><Txt tone="soft">Only if you’d like to.</Txt></View></Scene>;
  if (step === 'none') return <Scene {...shared} say="No clear answer this time" sentence more="That happens. Nothing is missing from your plan, so you can leave it here." foot={<Main label="Leave it" testID="scan-leave" onPress={back} />} also={<Quiet label="Try again" testID="scan-retry" onPress={() => setStep('found')} />} />;
  if (step === 'found') return <Scene {...shared} say="Two lengths, roughly" sentence more={`${SCAN.ranges} Your plan stays the same.`} foot={<Main label="Done" testID="scan-leave" onPress={back} />} also={<Quiet label="When it can’t tell" testID="scan-none" onPress={() => setStep('none')} />}>
    {[scanSample.armSpan, scanSample.hipToAnkle].map((x) => <View key={x.name} style={styles.length}><Txt tone="soft">{x.name}</Txt><Txt role="display" digits style={sized('pick', scale)}>{`${x.from} to ${x.to}`}</Txt></View>)}</Scene>;
  return <Scene {...shared} say="Want a body scan too?" sentence more="Photos give a rough range for two lengths. This one is a sample, and no camera opens." foot={<Main label="See how it goes" testID="scan-go" onPress={() => setStep('height')} />} also={<Quiet label="Not now" testID="scan-leave" onPress={back} />} />;
}

const useStyles = makeStyles(({ c, roomy }) => ({
  split: { flexDirection: 'row' }, halfOf: { flex: 1, minWidth: 0, overflow: 'hidden' }, band: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'center' }, lying: roomy ? { alignSelf: 'stretch' } : at.lying, single: { backgroundColor: field.strong }, told: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: size.gutter, paddingVertical: space.s12 }, opened: { flexDirection: 'column', alignItems: 'stretch', gap: space.s4 }, pics: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s12 }, part: { gap: space.s12, paddingTop: space.s12 }, was: { flexDirection: 'row' },
  group: { gap: space.s4, paddingBottom: space.s8 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, found: { ...at.found, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: roomy ? 0 : at.rowPic + space.s12 },
  row: { ...at.row, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, change: { ...at.changeRow, paddingHorizontal: space.s12, marginHorizontal: -space.s12 }, picked: { backgroundColor: c.panel }, keep: { paddingBottom: space.s8, alignItems: 'flex-start' },
  ends: { flexDirection: 'row', justifyContent: 'space-between' }, length: { flexDirection: roomy ? 'column' : 'row', justifyContent: 'space-between', alignItems: roomy ? 'flex-start' : 'center' },
}));
