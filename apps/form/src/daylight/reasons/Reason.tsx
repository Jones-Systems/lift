// Inside one reason: where someone is, what serves it, what is next and everything logged for it. Also choosing reasons, and the check-in.
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { helpFor } from '../../whole/core/care';
import { nameOf, sayAmount, sayLoad, sayMove, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, SetGoal } from '../../whole/core/types';
import { Button, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person, Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { clock } from '../shared/useTraining';
import { BandHead } from './Band';
import { Climb, ClimbDates, Leaf, Line, MenuButton, MoveLine, Part, Pill, Pills, Sets, Slider, useGrow, useTone } from './parts';
import { at, gutter } from './tokens';
import { addCheck, adds, againOn, around, behind, checkFor, keep, keptBy, kinds, leadOf, line, logFor, mainFor, MOST, Name, nextFor, options, reasonById, reasonsOf, sayLine, type Pick, type Reason as Why } from './why';

const top = (x: SetGoal, id: string, units: 'lb' | 'kg') => sayLoad(x, id, units) || sayAmount(x);
/** "From 10 lb to 30 lb", or only where it is now. */
export const sayGain = (x: { id: string; from: SetGoal; to: SetGoal }, units: 'lb' | 'kg') => { const a = top(x.from, x.id, units), b = top(x.to, x.id, units); return a === b ? `${b} each set` : `${a} at first, ${b} now`; };

export function Reason({ p }: { p: Params }) {
  const { s, go } = useForm(), r = reasonById(s, p.id); if (!r) return <Leaf title="Not one of your reasons now"><Button label="See your reasons" onPress={() => go('reasons')} /></Leaf>;
  return <Open r={r} />;
}
function Open({ r }: { r: Why }) {
  const { s, go, back } = useForm(), styles = useStyles(), spot = useSpot(), grow = useGrow(), { narrow } = useLook(), tone = useTone(r), scroller = useRef<ScrollView>(null), still = useRef(new Animated.Value(1)).current, t = grow?.from ? grow.t : still, [all, setAll] = useState(false), [under, setUnder] = useState(false);
  const check = checkFor(s, r), points = line(s, r), last = points.at(-1), w = todays(s), now = w && !w.done ? w.moves.filter((m) => mainFor(s, m.id)?.id === r.id) : [], next = nextFor(s, r), easy = around(s, r), done = behind(s, r), log = logFor(s, r), known = new Set(done.map((x) => x.id));
  const fresh = options(s, r, [...known]).slice(0, 2), units = s.profile.units, rise = spot.top + size.target - at.band.paddingTop + space.s12;
  useEffect(() => { if (!spot.showing) return; scroller.current?.scrollTo({ y: 0, animated: false }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const wait = last ? againOn(last.date) : TODAY, ready = wait <= TODAY;
  return <View testID="reason" style={[styles.page, { backgroundColor: tone }]}>
    <ScrollView ref={scroller} testID="reason-scroll" scrollEventThrottle={32} onScroll={(e) => { const on = e.nativeEvent.contentOffset.y > 120; if (on !== under) setUnder(on); }}>
      <BandHead reason={r} live={spot.showing} t={t} rise={rise} />
      <Animated.View style={[styles.white, { paddingBottom: spot.bottom + space.s24, opacity: t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0, 1] }) }]}>
        {easy ? <Txt>{easy}</Txt> : null}
        <Part title="Where you are" testID="reason-where">
          {last ? <><Txt role="button">{`${check.name}: ${sayLine(s, r)}.`}</Txt><Climb points={points} tone={r} /><ClimbDates points={points} /></> : <Txt>{`Nothing counted yet. ${check.name} is a good one for this.`}</Txt>}
          {s.profile.onHold ? null : <Pills><Pill testID="check-now" label={last ? (ready ? 'Count it again' : 'Count it now') : 'Count it for the first time'} onPress={() => go('check-in', { reason: r.id })} /></Pills>}
          <Txt role="meta" tone="soft">{`${last && !ready ? `Form asks again around ${shortDate(wait)}. ` : ''}This is your own measure, not a medical test.`}</Txt>
        </Part>
        <Part title="Coming up">
          <View>{now.map((m) => <MoveLine key={m.key} id={m.id} testID={`now-${m.id}`} sub={`Today. ${sayMove(m, units)}`} onPress={() => go('planned', { id: w!.id, key: m.key })} />)}
            {next ? <Line testID="reason-next" title={longDay(next.workout.date)} sub={next.moves.map((m) => `${nameOf(m.id)}, ${sayMove(m, units)}`).join('\n')} onPress={() => go('day', { id: next.workout.id })} last /> : now.length ? null : <Line title="Nothing planned" sub="Add a movement to any day" last />}</View>
          <Pills><Pill testID="reason-add" icon="plus" label="Add a movement for this" onPress={() => go('add-move', { reason: r.id })} /></Pills>
        </Part>
        <Part title="What serves it">
          <View>{done.map((x) => <MoveLine key={x.id} id={x.id} testID={`serves-${x.id}`} sub={`${adds(r, x.id) ?? ''}\n${sayGain(x, units)}`} onPress={() => go('movement', { id: x.id })} />)}
            {fresh.map((m, i) => <MoveLine key={m.id} id={m.id} testID={`serves-${m.id}`} sub={[adds(r, m.id), 'New to you', helpFor(s, m.id)].filter(Boolean).join(' ')} last={i === fresh.length - 1} onPress={() => go('movement', { id: m.id })} />)}</View>
        </Part>
        {log.length ? <Part title="Everything logged for this" testID="reason-log">
          <View style={styles.log}>{(all ? log : log.slice(0, 2)).map((x) => <View key={x.session} style={styles.entry}><Tap label={`${sayDay(x.date)}, ${x.name}. Open the whole workout`} onPress={() => go('session', { id: x.session })} style={styles.when}><Txt role="bodyStrong" style={styles.grow}>{sayDay(x.date)}</Txt><Txt role="meta" tone="soft">{narrow ? '' : x.name}</Txt><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>
            {x.moves.map((m, i) => <View key={`${m.id}-${i}`}><Txt tone="soft">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} /></View>)}</View>)}</View>
          {log.length > 2 ? <Pills><Pill testID="log-all" label={all ? 'Show less' : `All ${log.length} days`} onPress={() => setAll(!all)} /></Pills> : null}
        </Part> : null}
        <Pills><Pill testID="reason-change" icon="pencil" label="Change your reasons" onPress={() => go('reasons')} /></Pills>
      </Animated.View>
    </ScrollView>
    <Animated.View pointerEvents="box-none" style={[styles.bar, { paddingTop: spot.top, opacity: t }, under && { backgroundColor: tone }]}><IconButton bare icon="chevron-left" label="Back" testID="back" onPress={back} />{under ? <Txt role="bodyStrong" numberOfLines={1} style={styles.barName}>{Name(r)}</Txt> : null}<MenuButton /></Animated.View>
  </View>;
}

/* ---------------- choosing ---------------- */

/** Up to three. Tapping one puts it in or takes it out; nothing else changes until they say so. */
export function Reasons() {
  const { s, change, back } = useForm(), styles = useStyles(), now = keptBy(s).picks, [picks, setPicks] = useState<Pick[]>(now), [own, setOwn] = useState(''), full = picks.length >= MOST;
  const has = (kind: string) => picks.some((x) => x.kind === kind && !x.title), flip = (kind: string) => setPicks(has(kind) ? picks.filter((x) => x.kind !== kind || x.title) : full ? picks : [...picks, { id: kind, kind }]);
  const same = JSON.stringify(picks) === JSON.stringify(now), addOwn = (kind: string) => { const title = own.trim(); if (!title || full) return; setPicks([...picks, { id: `own-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, kind, title }]); setOwn(''); };
  const first = (i: number) => setPicks([picks[i], ...picks.filter((_, n) => n !== i)]);
  return <Leaf testID="reasons" title="What would you like to be able to do?" foot={same ? undefined : <Button testID="reasons-save" label={picks.length ? 'Keep these' : 'Go on without any'} onPress={() => { back(); change(picks.length ? 'Your reasons are changed.' : 'No reasons for now.', (f) => keep(f, { picks })); }} style={styles.save} />}>
    <Txt tone="soft">{`Up to three. Every movement in your plan then says which one it is for. This says what you are working toward. It is not a promise.`}</Txt>
    {picks.length ? <Part title="Yours"><View>{picks.map((x, i) => <Line key={x.id} big title={x.title ?? kinds[x.kind].title} sub={x.title ? `Works like “${kinds[x.kind].title}”` : undefined} last={i === picks.length - 1} right={<View style={styles.tools}>{i ? <IconButton bare icon="arrow-up" label={`Put ${x.title ?? kinds[x.kind].title} first`} testID={`first-${x.id}`} onPress={() => first(i)} /> : null}<IconButton bare icon="x" label={`Take out ${x.title ?? kinds[x.kind].title}`} testID={`out-${x.id}`} onPress={() => setPicks(picks.filter((y) => y.id !== x.id))} /></View>} />)}</View></Part> : null}
    <Part title={full ? 'Take one out to choose another' : picks.length ? 'Others people choose' : 'Things people choose'}><View>{Object.keys(kinds).filter((k) => !has(k)).map((k, i, list) => { const r = { id: k, kind: k } as Why; return <Line key={k} testID={`pick-${k}`} title={kinds[k].title} left={<Pic id={leadOf(s, r)} box={at.dockRound} />} last={i === list.length - 1} right={full ? undefined : <Icon name="plus" tone="action" />} plain onPress={full ? undefined : () => flip(k)} />; })}</View></Part>
    {full ? null : <Part title="In your own words">
      <Field hideLabel label="Something you want to be able to do" placeholder="Dance at my daughter’s wedding" value={own} onChangeText={(x) => { setOwn(x); }} testID="own-words" />
      {own.trim().length > 2 ? <><Txt>What is it most like? That tells Form which movements help.</Txt><Pills>{(['stairs', 'carry', 'floor', 'tennis', 'steady', 'reach'] as const).map((k) => <Pill key={k} testID={`like-${k}`} label={{ stairs: 'Climbing', carry: 'Carrying', floor: 'Getting down and up', tennis: 'Moving quickly', steady: 'Balance', reach: 'Reaching and lifting' }[k]} onPress={() => addOwn(k)} />)}</Pills></> : null}
    </Part>}
  </Leaf>;
}

/* ---------------- the check-in ---------------- */

/** One thing to count, a clock when it needs one, and a number. About a minute, and easy to leave. */
export function CheckIn({ p }: { p: Params }) {
  const { s, back, change, go } = useForm(), styles = useStyles(), spot = useSpot(), { roomy, short, narrow } = useLook(), r = reasonById(s, p.reason) ?? reasonsOf(s)[0], tone = useTone(r), [step, setStep] = useState<'how' | 'go' | 'say'>(p.step === 'say' ? 'say' : 'how'), last = r ? line(s, r).at(-1) : undefined, check = r ? checkFor(s, r) : null, [n, setN] = useState<number>(last?.n ?? check?.start ?? 10), [ends, setEnds] = useState(0), [now, setNow] = useState(0);
  useEffect(() => { if (step !== 'go') return undefined; const timer = setInterval(() => { setNow(Date.now()); if (Date.now() >= ends) setStep('say'); }, 200); return () => clearInterval(timer); }, [step, ends]);
  if (!r || !check) return null;
  const begin = () => { if (!check.secs) { setStep('say'); return; } const at0 = Date.now(); setNow(at0); setEnds(at0 + check.secs * 1000 + 3000); setStep('go'); }, left = ends - now, soon = check.secs && left > check.secs * 1000;
  const leave = () => { back(); if (p.then) go('ready', { id: p.then }); };
  const save = () => { leave(); change(`${check.say(n)[0].toUpperCase()}${check.say(n).slice(1)}, kept for ${r.about}.`, (f) => addCheck(f, r, n)); };
  return <View testID="check-in" style={[styles.page, { backgroundColor: tone, paddingTop: spot.top }]}>
    <View style={styles.checkBar}><Txt role="bodyStrong" style={styles.grow} numberOfLines={1}>{roomy ? '' : narrow ? 'Check-in' : `A check-in for ${r.about}`}</Txt><Pill ground label="Not now" testID="back" onPress={() => { change('No check-in today. Form asks another day.', (f) => keep(f, { later: TODAY })); leave(); }} /></View>
    {(step === 'say' && short) || roomy ? null : <View style={short ? at.stageShort : at.stage}><Person id={check.move} /></View>}
    <View style={[styles.checkPanel, { paddingBottom: spot.bottom + space.s8 }]}><ScrollView contentContainerStyle={styles.checkBody}>
      <Txt role={short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{step === 'say' ? `How many ${check.unit}?` : check.name}</Txt>
      {step === 'how' ? <View style={styles.hows}>{check.how.map((x) => <View key={x} style={styles.how}><View style={[styles.dot]} /><Txt style={styles.grow}>{x}</Txt></View>)}</View> : null}
      {step === 'go' ? <><Txt role="stat" digits testID="check-clock">{soon ? 'Ready' : clock(left + 999)}</Txt><Txt tone="soft">Count as you go. Stop any time.</Txt></> : null}
      {step === 'say' ? <><Slider testID="count" label={check.name} unit={check.unit} value={n} step={check.id === 'bags' ? 5 : 1} least={0} most={check.most} onChange={setN} />
        <Txt>{last ? `${check.say(last.n)[0].toUpperCase()}${check.say(last.n).slice(1)} on ${shortDate(last.date)}. ${n > last.n ? 'More this time.' : n === last.n ? 'The same this time.' : 'Fewer this time. Sleep, a busy week or a sore spot can all do that.'}` : 'This is your first one. The next one has something to stand beside.'}</Txt></> : null}
      <Txt role="meta" tone="soft">{step === 'how' ? `About ${check.secs === 30 ? 'a minute' : 'two minutes'}. Stop if anything hurts or you feel dizzy.` : 'Your own measure, not a medical test.'}</Txt>
    </ScrollView>
      {step === 'how' ? <Button testID="check-begin" label={check.secs ? `Start ${check.secs} seconds` : 'I have my number'} onPress={begin} /> : step === 'go' ? <Button kind="quiet" testID="check-stop" label="Stop here" onPress={() => setStep('say')} /> : <Button testID="check-save" label="Keep it" onPress={save} />}
    </View>
  </View>;
}

const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, white: { backgroundColor: c.panel, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, paddingHorizontal: gutter, paddingTop: space.s32, paddingBottom: space.s32, gap: space.s40 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: gutter - space.s12, paddingBottom: space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, barName: { flex: 1, textAlign: 'center' as const },
  log: { gap: space.s24 }, entry: { gap: space.s8 }, when: { minHeight: size.buttonSmall, flexDirection: 'row', alignItems: 'center', gap: space.s8, borderBottomWidth: at.line, borderBottomColor: c.line },
  tools: { flexDirection: 'row' }, save: { alignSelf: 'stretch' },
  checkBar: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter }, checkPanel: { flex: 1, marginTop: space.s8, backgroundColor: c.panel, borderTopLeftRadius: at.shoulder, borderTopRightRadius: at.shoulder, paddingHorizontal: gutter, paddingTop: space.s24 }, checkBody: { gap: space.s16, paddingBottom: space.s16 }, hows: { gap: space.s12 }, how: { flexDirection: 'row', gap: space.s12 }, dot: { ...at.dot, backgroundColor: c.action, marginTop: space.s8 },
}));
