// The app's own workout page with room for one lesson. It adds the thing to look for before a first set, its line among the cues, and the
// question and the reason in the rest after. Everything else is `daylight/open/Workout.tsx` as it was, so the set and the button never move.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { callOutAt, slowFor, slowLength, useLiveCoach } from '../../whole/areas/people/live';
import { answerFor } from '../../whole/core/care';
import { longDay, shortDate } from '../../whole/core/dates';
import { countSets, cuesFor, lastTime, lifted, nameOf, perSide, plural, sayAmount, sayLoad, saySet, setsDone, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Buttons, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Captions, Over, Talk, useWalkThrough } from '../../daylight/stage/Live';
import { useTraining, useTurns, type Training } from '../../daylight/shared/useTraining';
import { Dial } from '../../daylight/stage/parts';
import { Curve, Glass, Mat } from '../../daylight/open/Mat';
import { WarmUp } from '../../daylight/open/WarmUp';
import { useKept } from '../../whole/areas/workout/Reading';
import { warmNow } from '../../whole/areas/workout/moves';
import { partsOf, SetDots, Steps } from '../../daylight/open/parts';
import { InRest, LookBeside, LookFor, LookPill, LookRow, LookStop, useMoment, type Moment } from './Moment';
import { Stage } from './person';
import { Ground } from '../../daylight/open/Mat';
import { k, SAFE, sizes } from '../../daylight/open/tokens';
import { sizes as own } from './tokens';

/** The person starts moving again for the last seconds of a rest. */
const READY = 10_000;

export function Workout(_: { p: Params }) {
  const t = useTraining(), { s, home, go } = useForm(), { showing } = useSpot(), { live, paused, held, resume } = t, hold = s.profile.onHold, [kept] = useKept();
  // Coming back to a paused workout carries on with it.
  useEffect(() => { if (showing && paused && !held) resume(); }, [held, paused, resume, showing]);
  if (!live) return <Alone title={hold ? 'Check with a doctor first' : 'No workout is open'} line={hold ? 'One of your answers means it’s safest to ask before you start.' : 'Start one from Today.'} foot={<>{hold ? <Button testID="to-hold" label="What to do" onPress={() => go('safety')} /> : null}<Button testID="to-today" kind={hold ? 'quiet' : 'main'} label="Go to Today" onPress={() => home('today')} /></>} />;
  if (!t.move) return <Alone id={live.moves[live.moves.length - 1].id} title="That’s every set" line={live.name} foot={<Button testID="finish" label="Finish" onPress={t.finish} />} />;
  if (warmNow(s, kept.skips)) return <WarmUp t={t} onPause={() => { t.pause(); go('pause'); }} />;
  return <Doing key={t.move.key} t={t} />;
}
function Alone({ id = 'calf-raise', title, line, foot }: { id?: string; title: string; line: string; foot: ReactNode }) {
  const styles = useStyles(), { height } = useWindowDimensions(), { back } = useForm();
  return <View testID="workout" style={styles.page}><Mat id={id} h={height * 0.55} top={SAFE.top} controls={false} pose="stands"><View style={styles.bar}><Glass icon="x" label="Close" testID="back" onPress={back} /></View></Mat><View style={styles.alone}><Txt role="pageTitle" accessibilityRole="header">{title}</Txt><Txt tone="soft">{line}</Txt>{foot}</View></View>;
}
/** Seconds since slow reps began, or null. It stops with the set, a pause, or the last rep. */
function usePace(key: string, running: boolean, long: number) {
  const [from, setFrom] = useState<number | null>(null), [now, setNow] = useState(0), sec = from === null ? null : Math.floor((now - from) / 1000);
  useEffect(() => { setFrom(null); }, [key]); useEffect(() => { if (!running) setFrom(null); }, [running]);
  useEffect(() => { if (from === null) return undefined; const timer = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(timer); }, [from]);
  useEffect(() => { if (sec !== null && sec > long + 2) setFrom(null); }, [long, sec]);
  return { sec, start: () => { setNow(Date.now()); setFrom(Date.now()); }, stop: () => setFrom(null) };
}

function Doing({ t }: { t: Training }) {
  const { s, go } = useForm(), styles = useStyles(), { short, roomy, width, calm } = useLook(), { height } = useWindowDimensions(), live = t.live!, m = t.move!, name = nameOf(m.id), { resting, hold } = t, fresh = live.set === 0;
  const slow = t.timed ? null : slowFor(m.id), long = slowLength({ reps: t.draft.reps, slow }), pace = usePace(`${m.key}-${live.set}-${live.phase}`, !t.paused && !t.held && !resting, long), counting = pace.sec !== null || hold.on;
  const coach = useLiveCoach({ ...(resting ? { ready: t.rest.skip } : { log: () => t.log() }), ...(slow && !resting ? { pace: pace.start } : null) }), walk = useWalkThrough(coach, m.id), walking = !!coach.walk, lesson = useMoment(t, walking || coach.on || counting), looking = lesson?.part === 'before', turns = useTurns(m.id, m.key, t.held || t.paused || resting || walking || counting || looking), [put, setPut] = useState<string | null>(null), [foot, setFoot] = useState(0), [cardHigh, setCardHigh] = useState(0), led = useRef(false);
  // Once the thing to look for has led, the cues take over, with its line first among them.
  const { showCues } = turns; useEffect(() => { if (led.current && !looking) showCues(); led.current = looking; }, [looking]); // eslint-disable-line react-hooks/exhaustive-deps
  const { showPerson } = turns; useEffect(() => { if (walking || counting) showPerson(); }, [counting, walking]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = pace.sec !== null ? { set: { reps: t.draft.reps, slow }, at: pace.sec } : hold.on ? { set: { secs: t.draft.secs }, at: (t.draft.secs ?? 0) - hold.left } : null, call = count ? callOutAt(count.set, count.at) : null, heard = useRef<string | null>(null), said = call?.words ?? null; if (said) heard.current = said; if (!count) heard.current = null;
  const { callOut } = coach; useEffect(() => { if (call) callOut(call); }, [count?.at, said]); // eslint-disable-line react-hooks/exhaustive-deps

  const h = Math.max(k.least, height - (foot || height * 0.34)), cues = !resting && !turns.person && !looking, tightLook = short || roomy, inRest = lesson && (lesson.part === 'ask' || lesson.part === 'why' || lesson.part === 'hurt') ? lesson : null, covers = !!inRest && tightLook, side = short || roomy ? k.miniShort : k.mini, tuck = resting && short, headH = SAFE.top + sizes.glass.height + space.s8 + (tuck ? 0 : size.buttonSmall + space.s8), ended = (coach.ended === 'time' || coach.ended === 'offline') && !coach.on && put !== coach.ended ? coach.line : null;
  const pause = () => { t.pause(); go('pause'); }, last = lastTime(s, m.id), answer = answerFor(s, m.id), talking = walking ? <Captions coach={coach} /> : coach.on ? <Talk coach={coach} /> : ended ? <Over line={ended} onClose={() => setPut(coach.ended)} /> : null, pages = resting && !talking && !inRest && !(short && roomy), low = tuck ? 0 : talking ? k.talk : inRest || looking ? cardHigh + space.s20 : resting ? k.pager : 0;
  const big = covers ? null : resting ? { n: t.rest.words, of: '' } : hold.on ? { n: `${hold.left}`, of: call?.long ?? 'seconds left' } : pace.sec !== null && slow ? { n: heard.current ?? 'Ready', of: pace.sec >= long ? 'Log it when you’re ready' : `Rep ${Math.min(t.draft.reps ?? 1, Math.floor(pace.sec / (slow.down + slow.up)) + 1)} of ${t.draft.reps}` } : null;
  const bar = <View style={styles.bar}><Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={pause} style={styles.time}><Icon name={t.paused ? 'play' : 'pause'} box={size.iconSmall} /><Txt role="button" digits maxFontSizeMultiplier={1.4}>{t.elapsed}</Txt></Tap><View style={styles.barEnd}><Glass icon={coach.on ? 'mic' : 'message-circle'} on={coach.on} label={coach.on ? 'Coach is with you. Change how it hears you' : 'Coach me live'} testID="coach-button" onPress={() => (coach.on ? go('live-mic') : coach.start())} /><Glass icon="ellipsis" label="Change this workout" testID="change" onPress={() => go('change')} /></View></View>;
  const head = <>{bar}
      {tuck ? null : <View style={styles.steps}><Steps moves={live.moves.map((x) => ({ id: x.id, sets: x.sets.length, done: live.done[x.key]?.length ?? 0 }))} at={live.at} set={live.set} resting={resting} onPress={() => go('change', { part: 'all' })} /></View>}
  </>;
  const clockPart = big ? <View pointerEvents="box-none" style={[styles.big, { top: headH }, tuck && styles.bigTuck]}>{resting && !tuck ? <Tap testID="less-rest" label="15 seconds less rest" onPress={() => t.rest.more(-15)} disabled={t.rest.left < 16_000} style={styles.by}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.2}>−15</Txt></Tap> : null}
        <View accessible accessibilityRole="timer" accessibilityLabel={resting ? `Rest, ${t.rest.words} left` : `${big.n} ${big.of}`} style={styles.bigWords}><Txt digits maxFontSizeMultiplier={1.15} style={[styles.bigText, short ? sizes.bigShort : sizes.big]}>{big.n}</Txt>{big.of ? <Txt role="bodyStrong" maxFontSizeMultiplier={1.3}>{big.of}</Txt> : null}</View>
        {resting ? <View style={styles.byBoth}>{tuck ? <Tap testID="less-rest" label="15 seconds less rest" onPress={() => t.rest.more(-15)} disabled={t.rest.left < 16_000} style={styles.by}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.2}>−15</Txt></Tap> : null}<Tap testID="more-rest" label="15 more seconds of rest" onPress={() => t.rest.more(15)} style={styles.by}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.2}>+15</Txt></Tap></View> : null}</View> : null;
  const card = inRest ? <View style={[styles.lesson, covers ? { top: headH } : null]}><InRest m={inRest} t={t} tight={covers} onHigh={setCardHigh} /></View> : null;
  // While the lesson leads, its own person stands in the same place. At all other times the page is the app's.
  const stage = looking && lesson && !tightLook ? <Stage shown={lesson.shown} words={lesson.words} h={h} top={headH} low={low}>{head}<View style={styles.lookCard} onLayout={(e) => setCardHigh(Math.round(e.nativeEvent.layout.height))}><Arrive rise={16}><LookFor m={lesson} /></Arrive></View></Stage>
    : looking && lesson ? <View style={[styles.plain, { height: h }]}><Ground w={width} h={h} />{bar}<LookBeside m={lesson} top={SAFE.top + sizes.glass.height + space.s4} h={h} /></View>
    : covers ? <View style={[styles.plain, { height: h }]}><Ground w={width} h={h} />{head}{card}</View>
    : inRest?.part === 'why' && !covers && !tuck ? <Stage shown={inRest.shown} h={h} top={headH + k.bigRoom} low={low} ring={t.rest.share}>{head}{clockPart}{card}</Stage> : null;
  return <View testID="workout" style={styles.page}>
    {stage ?? <Mat bare id={m.id} h={h} top={headH + (big && !tuck ? k.bigRoom : 0)} low={low} tags={!resting && !counting} warm={counting} pose={resting && t.rest.left > READY ? 'stands' : 'plays'} held={t.paused || t.held} ring={resting ? t.rest.share : hold.on ? hold.left / Math.max(1, t.draft.secs ?? 1) : undefined} small={cues ? { x: size.gutter, y: headH, side } : tuck && !covers ? { x: size.gutter, y: headH, side: k.miniRest } : null} onSmall={cues ? turns.showPerson : undefined} onTap={resting ? undefined : turns.showCues} controls={!resting && !talking && !counting && lesson?.part !== 'during'}>
      {head}
      {clockPart}
      {cues ? <CueSheet id={m.id} top={headH} side={side} h={h} answer={answer} lesson={lesson?.part === 'during' ? lesson : null} below={<>{talking ? <View style={styles.talkIn}>{talking}</View> : null}{last ? <View testID="last-time" style={styles.last}><Txt role="bodyStrong">{`Last time, ${longDay(last.date)}, ${shortDate(last.date)}`}</Txt><SetDots id={m.id} sets={last.sets} now={live.set} /></View> : null}
        <View style={styles.tools}>{walk.can && !walking ? <Button small kind="quiet" icon="volume-2" testID="talk-me" label="Talk me through it" onPress={walk.start} style={styles.white} /> : null}{slow ? <Button small kind="quiet" icon="timer" testID="pace" label="Count slow reps" onPress={pace.start} style={styles.white} /> : null}<Button small kind="quiet" icon="repeat" testID="swap" label="Swap it" onPress={() => go('change', { part: 'swap' })} style={styles.white} /></View></>} /> : null}
      {!cues && talking ? <View style={styles.talk}>{talking}</View> : null}
      {pages ? <Between t={t} /> : null}{card}
      {lesson?.part === 'during' && !cues && !counting && !talking ? <View style={styles.stop}><LookPill m={lesson} /></View> : null}
      {counting && !hold.on ? <View style={styles.stop}><Button small kind="quiet" testID="pace-stop" label="Stop counting" onPress={pace.stop} style={styles.white} /></View> : null}
      {calm && !cues && !resting && !counting && !talking && roomy ? <View style={styles.stop}><Button small kind="quiet" testID="to-cues" label="Show the cues" onPress={turns.showCues} style={styles.white} /></View> : null}
    </Mat>}
    <View onLayout={(e) => { const n = Math.round(e.nativeEvent.layout.height) - k.curve; if (Math.abs(n - foot) > 1) setFoot(n); }} style={styles.foot}><View style={styles.curve}><Curve /></View><Controls t={t} name={name} fresh={fresh} /></View>
  </View>;
}
/** Every cue at once, beside the small person and then below them. Tap the words to change them. */
function CueSheet({ id, top, side, h, below, answer, lesson }: { lesson: Moment | null; id: string; top: number; side: number; h: number; below: ReactNode; answer: ReturnType<typeof answerFor> }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), list = cuesFor(s, id).filter((c) => !c.hidden), [beside, setBeside] = useState(roomy ? (short ? 1 : 0) : 2), most = roomy && short ? k.tightWords : undefined, edit = () => go('cues', { id }), row = (text: string, i: number) => <Arrive key={text} side={18} rise={0}><Tap testID={`cue-${i}`} label={`Cue ${i + 1}. ${text}`} hint="Change your cues" onPress={edit} style={styles.cue}><View style={styles.cueMark}><Txt role="caption" digits tone="action" maxFontSizeMultiplier={1.2}>{i + 1}</Txt></View><Txt role={roomy || short ? 'bodyStrong' : 'button'} maxFontSizeMultiplier={most} style={styles.grow}>{text}</Txt></Tap></Arrive>;
  const first = lesson ? Math.max(0, beside - 1) : beside, care = answer.is === 'help' ? answer.help : answer.is === 'yes' ? null : answer.why;
  return <ScrollView testID="cues" style={[styles.cues, { top, height: h - top }]} contentContainerStyle={styles.cuesIn} showsVerticalScrollIndicator={false} pointerEvents="box-none">
    <View pointerEvents="box-none" style={[styles.beside, { minHeight: side }]}><View pointerEvents="none" style={{ width: side }} /><View onLayout={(e) => { if (beside > 1 && !lesson && e.nativeEvent.layout.height > side * 1.35) setBeside(1); }} style={styles.grow}>{roomy && !short ? <Txt role="sectionTitle">{nameOf(id)}</Txt> : null}{lesson ? <LookRow m={lesson} /> : null}{list.slice(0, first).map((c, i) => row(c.text, i))}</View></View>
    {list.slice(first).map((c, i) => row(c.text, i + first))}{lesson ? <LookStop m={lesson} /> : null}
    {care ? <Txt tone="care" role="bodyStrong">{care}</Txt> : null}{below}
  </ScrollView>;
}
/** Small pages for a rest: what's next, the set just done, how far along, and one thing to remember. */
function Between({ t }: { t: Training }) {
  const { s, go } = useForm(), styles = useStyles(), { width, roomy } = useLook(), wide = width - space.s16 * 2, live = t.live!, m = t.move!, units = s.profile.units, [at, setAt] = useState(0), strip = useRef<ScrollView>(null), fresh = live.set === 0, before = fresh ? live.moves[live.at - 1] : m, just = before ? live.done[before.key]?.at(-1) : undefined, then = before && lastTime(s, before.id)?.sets[(live.done[before.key]?.length ?? 1) - 1];
  const more = just && then && before ? ((just.load ?? 0) > (then.load ?? 0) ? `${sayLoad({ load: (just.load ?? 0) - (then.load ?? 0) }, before.id, units)} more than last time` : (just.load ?? 0) === (then.load ?? 0) && (just.reps ?? just.secs ?? 0) > (then.reps ?? then.secs ?? 0) ? `${plural((just.reps ?? just.secs ?? 0) - (then.reps ?? then.secs ?? 0), just.secs === undefined ? 'rep' : 'second')} more than last time` : (just.load ?? 0) === (then.load ?? 0) && (just.reps ?? just.secs) === (then.reps ?? then.secs) ? 'The same as last time' : `Last time: ${saySet(then, before.id, units)}`) : just?.load && before ? `${lifted(just, before.id).toLocaleString('en-US')} lb in that set` : 'Logged';
  const lb = totalLifted(Object.entries(live.done).map(([key, sets]) => ({ id: live.moves.find((x) => x.key === key)?.id ?? '', sets }))), cue = cuesFor(s, m.id).find((c) => !c.hidden)?.text;
  const pages = [{ id: 'next', title: fresh ? `Next: ${nameOf(m.id)}` : `Next: set ${live.set + 1} of ${m.sets.length}`, sub: fresh ? `${partsOf(m.id)}. ${saySet(m.sets[0], m.id, units)}` : `${saySet(t.draft, m.id, units)}${perSide(m.id) ? ', each side' : ''}` }, ...(just && before ? [{ id: 'just', title: `You did ${saySet(just, before.id, units)}`, sub: more, on: () => go('change', { part: 'sets' }) }] : []), ...(cue ? [{ id: 'cue', title: 'Remember', sub: cue }] : []), { id: 'far', title: `${setsDone(live)} of ${plural(countSets(live.moves), 'set')} done`, sub: lb ? `${lb.toLocaleString('en-US')} lb lifted so far` : live.name }];
  const to = (i: number) => { const n = Math.max(0, Math.min(pages.length - 1, i)); setAt(n); strip.current?.scrollTo({ x: n * wide, animated: true }); };
  return <View testID="between" style={styles.between}>
    <ScrollView ref={strip} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { const n = Math.round(e.nativeEvent.contentOffset.x / wide); if (n !== at) setAt(n); }}>{pages.map((p) => { const inside = <><View style={styles.grow}><Txt role="bodyStrong" digits numberOfLines={1} maxFontSizeMultiplier={1.5}>{p.title}</Txt><Txt role="meta" tone="soft" numberOfLines={roomy ? 1 : 2} maxFontSizeMultiplier={1.5}>{p.sub}</Txt></View>{'on' in p && p.on ? <Icon name="pencil" tone="soft" box={size.iconSmall} /> : null}</>; return 'on' in p && p.on ? <Tap key={p.id} testID="fix-set" label={`${p.title}. ${p.sub}. Change it`} onPress={p.on} style={[styles.card, { width: wide }]}>{inside}</Tap> : <View key={p.id} accessible accessibilityLabel={`${p.title}. ${p.sub}`} style={[styles.card, { width: wide }]}>{inside}</View>; })}</ScrollView>
    <View style={styles.dots}>{pages.map((p, i) => <Tap key={p.id} testID={`page-${p.id}`} label={`Page ${i + 1} of ${pages.length}`} chosen={i === at} onPress={() => to(i)} style={styles.dotTap}><View style={[styles.dot, i === at && styles.dotOn]} /></Tap>)}</View>
  </View>;
}
/** The part that never moves: which set, the numbers, the button. */
function Controls({ t, name, fresh }: { t: Training; name: string; fresh: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), { bottom } = useSpot(), tight = short && roomy, live = t.live!, m = t.move!, units = s.profile.units, last = lastTime(s, m.id), then = last?.sets[Math.min(live.set, last.sets.length - 1)], [amount, ...unit] = sayLoad(t.draft, m.id, units).split(' '), [timed, setTimed] = useState(false), { hold } = t, key = `${m.key}-${live.set}`;
  useEffect(() => { setTimed(false); }, [key]);
  return <View testID="controls" style={[styles.controls, { paddingBottom: bottom }]}>
    <View style={styles.where}><View style={styles.grow}><Txt role={roomy || short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" numberOfLines={roomy ? 2 : 1} maxFontSizeMultiplier={tight ? 1.1 : 1.35}>{name}</Txt>
      {tight ? null : last && then ? <Tap testID="see-last" label={`Last time, ${longDay(last.date)}: ${saySet(then, m.id, units)}. See all of it`} onPress={() => go('session', { id: last.session, open: m.id })} style={styles.lastTap}><Txt role="meta" tone="action" digits numberOfLines={1}>{roomy ? `Last ${[then.secs ? `${then.secs} sec` : then.reps, sayLoad(then, m.id, units).replace(' each', '')].filter(Boolean).join(' × ')}` : `Last time ${saySet(then, m.id, units)}, ${shortDate(last.date)}`}</Txt></Tap> : <Txt role="meta" tone="soft">{t.loaded && !t.draft.load ? 'Start light, with reps to spare' : 'Your first time'}</Txt>}</View>
      <View accessible accessibilityLabel={`Set ${live.set + 1} of ${m.sets.length}`} style={styles.setNo}><Txt role="caption" tone="soft" maxFontSizeMultiplier={1.2}>Set</Txt><Txt role="exerciseTitle" digits maxFontSizeMultiplier={1.1}>{`${Math.min(live.set + 1, m.sets.length)}/${m.sets.length}`}</Txt></View></View>
    <View style={[styles.dials, roomy && !tight && styles.tall]}>
      {t.timed ? <Dial tight={tight} testID="secs" label="seconds" unit="seconds" value={`${hold.on ? hold.left : t.draft.secs}`} less={t.lessTime} more={t.moreTime} lessOff={hold.on || (t.draft.secs ?? 0) <= 5} onType={() => go('seconds')} /> : <Dial tight={tight} testID="reps" label="reps" unit={perSide(m.id) ? 'reps a side' : 'reps'} value={`${t.draft.reps ?? 0}`} less={t.lessReps} more={t.moreReps} lessOff={(t.draft.reps ?? 0) <= 1} onType={() => go('reps')} />}
      {t.loaded ? <Dial tight={tight} testID="load" label="weight" unit={t.draft.load ? unit.join(' ') : 'weight'} value={t.draft.load ? amount : 'Pick'} less={t.lessLoad} more={t.moreLoad} lessOff={!t.draft.load || t.draft.load <= 5} onType={() => go('weight')} /> : null}
    </View>
    {t.resting ? <Button testID="skip-rest" icon="play" label={fresh ? 'Start now' : `Start set ${live.set + 1}`} onPress={t.rest.skip} />
      : t.timed && hold.on ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={hold.stop} />
      : t.timed && !timed ? <Buttons><Button fill testID="hold-start" icon={roomy ? undefined : 'timer'} label={roomy ? 'Start' : 'Start timer'} onPress={() => { setTimed(true); hold.start(); }} /><Button fill kind="quiet" testID="log" label="Log it" onPress={() => t.log()} /></Buttons>
      : <Button testID="log" icon="check" label={`Log set ${live.set + 1}`} spoken={`Log set ${live.set + 1}, ${sayAmount(t.draft)}${t.draft.load ? `, ${sayLoad(t.draft, m.id, units)}` : ''}`} onPress={() => t.log()} />}
  </View>;
}
const useStyles = makeStyles(({ c, short, narrow }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, alone: { flex: 1, paddingHorizontal: size.gutter, paddingTop: space.s16, gap: space.s16 },
  bar: { position: 'absolute', left: space.s16, right: space.s16, top: SAFE.top - space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, barEnd: { flexDirection: 'row', gap: space.s8 }, time: { ...sizes.pill, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s16 }, steps: { position: 'absolute', left: space.s20, right: space.s20, top: SAFE.top + sizes.glass.height + space.s4 },
  big: { position: 'absolute', left: space.s24, right: space.s24, height: k.bigRoom, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: narrow ? space.s12 : space.s24 }, bigTuck: { height: k.miniRest, left: size.gutter + k.miniRest + space.s8, right: size.gutter, gap: space.s8, justifyContent: 'space-between' }, byBoth: { gap: space.s2 }, bigWords: { alignItems: 'center', minWidth: sizes.clock.minWidth }, bigText: { ...sizes.bigFont }, by: { ...sizes.by, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  cues: { position: 'absolute', left: 0, right: 0 }, cuesIn: { paddingHorizontal: size.gutter, paddingBottom: k.curve + space.s16, gap: space.s4 }, beside: { flexDirection: 'row', gap: space.s16, alignItems: 'flex-start' }, cue: { flexDirection: 'row', gap: space.s12, paddingVertical: space.s8, minHeight: size.buttonSmall, alignItems: 'flex-start' }, cueMark: { ...sizes.cue, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  last: { gap: space.s8, paddingTop: space.s12 }, tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingTop: space.s12 },
  talk: { position: 'absolute', left: space.s12, right: space.s12, bottom: k.curve + space.s8, backgroundColor: c.panel, ...sizes.talk, paddingVertical: space.s12 }, talkIn: { backgroundColor: c.panel, ...sizes.talk, paddingVertical: space.s12, marginTop: space.s8, marginHorizontal: -space.s8 }, stop: { position: 'absolute', left: 0, right: 0, bottom: k.curve + space.s8, alignItems: 'center' }, white: { backgroundColor: c.panel },
  lesson: { position: 'absolute', left: space.s16, right: space.s16, bottom: k.curve, backgroundColor: c.panel, ...own.card, overflow: 'hidden' }, lookCard: { position: 'absolute', left: space.s16, right: space.s16, bottom: k.curve }, plain: { overflow: 'hidden', backgroundColor: c.stage },
  between: { position: 'absolute', left: space.s16, right: space.s16, bottom: k.curve, backgroundColor: c.panel, ...sizes.note, overflow: 'hidden' }, card: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s20, paddingTop: space.s12, ...sizes.pager }, dots: { flexDirection: 'row', justifyContent: 'center' }, dotTap: { paddingHorizontal: space.s4, paddingVertical: space.s8 }, dot: { ...sizes.pagerDot, backgroundColor: c.line }, dotOn: { ...sizes.pagerOn, backgroundColor: c.action },
  foot: { marginTop: -k.curve, zIndex: 1 }, curve: { height: k.curve }, controls: { backgroundColor: c.page, paddingHorizontal: size.gutter, gap: short ? space.s8 : space.s12 }, where: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, lastTap: { minHeight: space.s24, justifyContent: 'center' }, setNo: { alignItems: 'flex-end' }, dials: { flexDirection: 'row', gap: narrow ? space.s12 : space.s24 }, tall: { flexDirection: 'column', gap: 0 },
}));
