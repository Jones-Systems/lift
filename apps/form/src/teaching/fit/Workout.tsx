// The app's own workout page with room for one lesson. It adds the thing to look for before a first set, its line among the cues, and the
// question and the reason in the rest after. Everything else is `daylight/open/Workout.tsx` as it was, so the set and the button never move.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, type LayoutChangeEvent, useWindowDimensions, View } from 'react-native';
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
import { Amounts } from '../../daylight/shared/training/Amount';
import { lifeFor } from '../../daylight/shared/training/life';
import { useCues } from '../../daylight/shared/training/useCues';
import { Curve, Glass, Mat } from '../../daylight/open/Mat';
import { WarmUp } from '../../daylight/open/WarmUp';
import { useKept } from '../../whole/areas/workout/Reading';
import { warmNow } from '../../whole/areas/workout/moves';
import { Steps } from '../../daylight/open/parts';
import { InRest, LookBeside, LookFor, LookPill, LookRow, LookStop, useMoment, type Moment } from './Moment';
import { Stage } from './person';
import { Ground } from '../../daylight/open/Mat';
import { k, SAFE, sizes } from '../../daylight/open/tokens';
import { passHurt, waitsAfterPain } from './match';
import { sizes as own } from './tokens';

/** The person starts moving again for the last seconds of a rest. */
const READY = 10_000;

export function Workout(_: { p: Params }) {
  const t = useTraining(), { s, home, go } = useForm(), { showing } = useSpot(), { live, paused, held, pause, resume } = t, hold = s.profile.onHold, [kept] = useKept();
  // Coming back to a paused workout carries on with it.
  const sore = waitsAfterPain(s); useEffect(() => { if (showing && paused && !held && !sore) resume(); if (showing && !paused && sore) pause(); }, [held, pause, paused, resume, showing, sore]);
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
  const { s, go } = useForm(), styles = useStyles(), { short, roomy, width, calm } = useLook(), { height } = useWindowDimensions(), little = height < k.little, live = t.live!, m = t.move!, name = nameOf(m.id), { resting, hold } = t, fresh = live.set === 0;
  const slow = t.timed ? null : slowFor(m.id), long = slowLength({ reps: t.draft.reps, slow }), pace = usePace(`${m.key}-${live.set}-${live.phase}`, !t.paused && !t.held && !resting, long), counting = pace.sec !== null || hold.on;
  const coach = useLiveCoach({ ...(resting ? { ready: t.rest.skip } : { log: () => t.log() }), ...(slow && !resting ? { pace: pace.start } : null) }), walk = useWalkThrough(coach, m.id), walking = !!coach.walk, lesson = useMoment(t, walking || coach.on || counting), looking = lesson?.part === 'before', turns = useTurns(m.id, m.key, t.held || t.paused || resting || walking || counting || looking), [put, setPut] = useState<string | null>(null), [foot, setFoot] = useState(0), [card, setCard] = useState(0), [cardHigh, setCardHigh] = useState(0), led = useRef(false), sized = (e: LayoutChangeEvent) => { const n = Math.round(e.nativeEvent.layout.height); if (Math.abs(n - card) > 1) setCard(n); };
  const begun = useRef(false); useEffect(() => { begun.current = true; }, []);
  // Once the thing to look for has led, the cues take over, with its line first among them.
  const { showCues } = turns; useEffect(() => { if (led.current && !looking) showCues(); led.current = looking; }, [looking]); // eslint-disable-line react-hooks/exhaustive-deps
  const { showPerson } = turns; useEffect(() => { if (walking || counting) showPerson(); }, [counting, walking]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = pace.sec !== null ? { set: { reps: t.draft.reps, slow }, at: pace.sec } : hold.on ? { set: { secs: t.draft.secs }, at: (t.draft.secs ?? 0) - hold.left } : null, call = count ? callOutAt(count.set, count.at) : null, heard = useRef<string | null>(null), said = call?.words ?? null; if (said) heard.current = said; if (!count) heard.current = null;
  const { callOut } = coach; useEffect(() => { if (call) callOut(call); }, [count?.at, said]); // eslint-disable-line react-hooks/exhaustive-deps

  const ended = (coach.ended === 'time' || coach.ended === 'offline') && !coach.on && put !== coach.ended ? coach.line : null, talking = walking ? <Captions slim brief={little} coach={coach} /> : coach.on ? <Talk slim brief={little} coach={coach} /> : ended ? <Over line={ended} onClose={() => setPut(coach.ended)} /> : null;
  // On a small phone, or with large words, a rest or Coach's words take the place of the row of sets.
  const h = Math.max(k.least, height - (foot || height * 0.34)), cues = !resting && !turns.person && !looking, tightLook = short || roomy, inRest = lesson && (lesson.part === 'ask' || lesson.part === 'why' || lesson.part === 'hurt') ? lesson : null, hurt = inRest?.part === 'hurt', covers = !!inRest && tightLook, side = short || roomy ? k.miniShort : k.mini, tuck = resting && (short || roomy), plain = tuck || (!!talking && (short || roomy)) || (little && roomy), headH = SAFE.top + sizes.glass.height + space.s8 + (plain ? 0 : size.buttonSmall + space.s8);
  const pause = () => { t.pause(); go('pause'); }, last = lastTime(s, m.id), answer = answerFor(s, m.id), pages = resting && !talking && !inRest, low = tuck ? 0 : inRest || looking ? cardHigh + space.s20 : talking || resting ? (card || k.talk) + space.s16 : 0;
  const big = covers || hurt ? null : resting ? { n: t.rest.words, of: '' } : hold.on ? { n: `${hold.left}`, of: call?.long ?? 'seconds left' } : pace.sec !== null && slow ? { n: heard.current ?? 'Ready', of: pace.sec >= long ? 'Log it when you’re ready' : `Rep ${Math.min(t.draft.reps ?? 1, Math.floor(pace.sec / (slow.down + slow.up)) + 1)} of ${t.draft.reps}` } : null;
  const bar = <View style={styles.bar}><Tap testID="pause" label={hurt ? `Paused. ${t.elapsed} so far` : `Pause. ${t.elapsed} so far`} disabled={hurt} onPress={pause} style={styles.time}><Icon name={t.paused && !hurt ? 'play' : 'pause'} box={size.iconSmall} /><Txt role="button" digits maxFontSizeMultiplier={1.4}>{t.elapsed}</Txt></Tap>{hurt ? null : <View style={styles.barEnd}><Glass icon={coach.on ? 'mic' : 'message-circle'} on={coach.on} label={coach.on ? 'Coach is with you. Change how it hears you' : 'Coach me live'} testID="coach-button" onPress={() => (coach.on ? go('live-mic') : coach.start())} /><Glass icon="ellipsis" label="Change this workout" testID="change" onPress={() => go('change')} /></View>}</View>;
  const head = <>{bar}
      {plain ? null : <View style={styles.steps}><Steps moves={live.moves.map((x) => ({ id: x.id, sets: x.sets.length, done: live.done[x.key]?.length ?? 0 }))} at={live.at} set={live.set} resting={resting} onPress={() => { if (!hurt) go('change', { part: 'all' }); }} /></View>}
  </>;
  const clockPart = big ? <View pointerEvents="box-none" style={[styles.big, { top: headH }, tuck && styles.bigTuck, little && { top: headH - space.s8 }]}>{resting && !tuck ? <Tap testID="less-rest" label="15 seconds less rest" onPress={() => t.rest.more(-15)} disabled={t.rest.left < 16_000} style={styles.by}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.2}>−15</Txt></Tap> : null}
        <View accessible accessibilityRole="timer" accessibilityLabel={resting ? `Rest, ${t.rest.words} left` : `${big.n} ${big.of}`} style={styles.bigWords}><Txt digits maxFontSizeMultiplier={1.15} style={[styles.bigText, short ? sizes.bigShort : sizes.big]}>{big.n}</Txt>{big.of ? <Txt role="bodyStrong" maxFontSizeMultiplier={1.3}>{big.of}</Txt> : null}</View>
        {resting ? <View style={styles.byBoth}>{tuck ? <Tap testID="less-rest" label="15 seconds less rest" onPress={() => t.rest.more(-15)} disabled={t.rest.left < 16_000} style={styles.by}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.2}>−15</Txt></Tap> : null}<Tap testID="more-rest" label="15 more seconds of rest" onPress={() => t.rest.more(15)} style={styles.by}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.2}>+15</Txt></Tap></View> : null}</View> : null;
  const lessonCard = inRest ? <View style={[styles.lesson, covers ? { top: headH } : null]}><InRest m={inRest} t={t} tight={covers} onHigh={setCardHigh} /></View> : null;
  // While the lesson leads, its own person stands in the same place. At all other times the page is the app's.
  const stage = looking && lesson && !tightLook ? <Stage shown={lesson.shown} stands={lesson.stands} words={lesson.words} h={h} top={headH} low={low}>{head}<View style={styles.lookCard} onLayout={(e) => setCardHigh(Math.round(e.nativeEvent.layout.height))}><Arrive rise={16}><LookFor m={lesson} /></Arrive></View></Stage>
    : looking && lesson ? <View style={[styles.plain, { height: h }]}><Ground w={width} h={h} />{bar}<LookBeside m={lesson} top={SAFE.top + sizes.glass.height + space.s4} h={h} /></View>
    : covers ? <View style={[styles.plain, { height: h }]}><Ground w={width} h={h} />{head}{lessonCard}</View>
    : inRest?.part === 'why' && !covers && !tuck ? <Stage shown={inRest.shown} h={h} top={headH + k.bigRoom} low={low} ring={t.rest.share}>{head}{clockPart}{lessonCard}</Stage> : null;
  return <View testID="workout" style={styles.page}>
    {stage ?? <Mat bare quiet id={m.id} h={h} top={headH + (big && !tuck ? k.bigRoom : 0)} low={low} tags={!resting && !counting && lesson?.part !== 'during'} warm={counting} pose={resting && t.rest.left > READY ? 'stands' : 'plays'} held={t.paused || t.held} ring={hurt ? undefined : resting ? t.rest.share : hold.on ? hold.left / Math.max(1, t.draft.secs ?? 1) : undefined} small={cues ? { x: size.gutter, y: headH, side } : tuck && !covers ? { x: size.gutter, y: headH, side: k.miniRest } : null} onTap={resting ? undefined : turns.showCues} controls={!resting && !talking && !counting && lesson?.part !== 'during'}>
      {head}
      {clockPart}
      {cues ? <CueSheet lesson={lesson?.part === 'during' ? lesson : null} onPerson={turns.showPerson} wait={begun.current && !calm} id={m.id} top={headH} side={side} h={talking ? h - (card || k.talk) - space.s8 : h} answer={answer} below={<View style={styles.tools}>{walk.can && !walking ? <Button small kind="quiet" icon="volume-2" testID="talk-me" label="Guide me" spoken="Talk me through it" onPress={walk.start} style={styles.white} /> : null}{slow ? <Button small kind="quiet" icon="timer" testID="pace" label="Count slow" onPress={pace.start} style={styles.white} /> : null}{talking ? null : <Button small kind="quiet" icon="repeat" testID="swap" label="Swap" onPress={() => go('change', { part: 'swap' })} style={styles.white} />}</View>} /> : null}
      {!cues && !resting && !counting && !talking && !roomy && lesson?.part !== 'during' ? <View pointerEvents="none" style={styles.lifeTag}><Icon name="heart" tone="action" box={size.iconSmall} /><Txt role="meta" tone="action" testID="life" maxFontSizeMultiplier={1.2}>{lifeFor(s, m.id).words}</Txt></View> : null}
      {talking ? <View onLayout={sized} style={styles.talk}>{talking}</View> : null}
      {pages ? <Between t={t} onLayout={sized} /> : null}{lessonCard}
      {lesson?.part === 'during' && !cues && !counting && !talking ? <View style={styles.stop}><LookPill m={lesson} /></View> : null}
      {counting && !hold.on ? <View style={styles.stop}><Button small kind="quiet" testID="pace-stop" label="Stop counting" onPress={pace.stop} style={styles.white} /></View> : null}
      {calm && !cues && !resting && !counting && !talking && roomy ? <View style={styles.stop}><Button small kind="quiet" testID="to-cues" label="Show the cues" onPress={turns.showCues} style={styles.white} /></View> : null}
    </Mat>}
    <View onLayout={(e) => { const n = Math.round(e.nativeEvent.layout.height) - k.curve; if (Math.abs(n - foot) > 1) setFoot(n); }} style={styles.foot}><View style={styles.curve}><Curve /></View>{lesson?.part === 'hurt' ? <AfterPain m={lesson} t={t} /> : <Controls t={t} name={name} fresh={fresh} brief={little && (resting || !!talking)} />}</View>
  </View>;
}
/** Every cue at once, beside the small person and then below them. Tap the words to change them. */
function CueSheet({ id, top, side, h, below, answer, wait, onPerson, lesson }: { lesson: Moment | null; id: string; /** A tap on the small person. The list lies over them, so it takes the tap. */ onPerson: () => void; /** The person is still on the way into the corner, and the words wait for that. */ wait: boolean; top: number; side: number; h: number; below: ReactNode; answer: ReturnType<typeof answerFor> }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), list = cuesFor(s, id).filter((c) => !c.hidden), [beside, setBeside] = useState(roomy ? (short ? 1 : 0) : 2), most = roomy && short ? k.tightWords : undefined, edit = () => go('cues', { id }), row = (text: string, i: number) => <Arrive key={text} side={18} rise={0}><Tap testID={`cue-${i}`} label={`Cue ${i + 1}. ${text}`} hint="Change your cues" onPress={edit} style={styles.cue}><View style={styles.cueMark}><Txt role="caption" digits tone="action" maxFontSizeMultiplier={1.2}>{i + 1}</Txt></View><Txt role={roomy || short ? 'bodyStrong' : 'button'} maxFontSizeMultiplier={most} style={styles.grow}>{text}</Txt></Tap></Arrive>;
  const [seen] = useState(() => new Animated.Value(wait ? 0 : 1)); useEffect(() => { const run = Animated.timing(seen, { toValue: 1, delay: wait ? k.moves * 0.7 : 0, duration: k.moves / 2, useNativeDriver: false }); run.start(); return () => run.stop(); }, [seen]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = lesson ? Math.max(0, beside - 1) : beside, care = answer.is === 'help' ? answer.help : answer.is === 'yes' ? null : answer.why;
  return <Animated.ScrollView testID="cues" style={[styles.cues, { top, height: h - top, opacity: seen }]} contentContainerStyle={styles.cuesIn} showsVerticalScrollIndicator={false} pointerEvents="box-none">
    <View pointerEvents="box-none" style={[styles.beside, { minHeight: side }]}><Tap testID="person" label={`Show ${nameOf(id)} large`} onPress={onPerson} down={null} style={{ width: side, height: side }}><View /></Tap><View onLayout={(e) => { if (beside > 1 && !lesson && e.nativeEvent.layout.height > side * 1.35) setBeside(1); }} style={styles.grow}>{roomy && !short ? <Txt role="sectionTitle">{nameOf(id)}</Txt> : null}{lesson ? <LookRow m={lesson} /> : null}{list.slice(0, first).map((c, i) => row(c.text, i))}</View></View>
    {list.slice(first).map((c, i) => row(c.text, i + first))}
    {care ? <Txt tone="care" role="bodyStrong">{care}</Txt> : null}{lesson ? null : <View style={styles.lifeLine}><Icon name="heart" tone="action" box={size.iconSmall} /><Txt role="bodyStrong" tone="action" testID="life" style={styles.grow}>{lifeFor(s, id).words}</Txt></View>}{below}{lesson ? <LookStop m={lesson} /> : null}
  </Animated.ScrollView>;
}
/** A rest: what comes next and how heavy, which stays, and the cues under it, one after another. */
function Between({ t, onLayout }: { t: Training; onLayout: (e: LayoutChangeEvent) => void }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), tiny = roomy && short, little = useWindowDimensions().height < k.little, live = t.live!, m = t.move!, units = s.profile.units, fresh = live.set === 0, before = fresh ? live.moves[live.at - 1] : m, just = before ? live.done[before.key]?.at(-1) : undefined, cues = useCues(m.id);
  return <View testID="between" onLayout={onLayout} style={[styles.between, little && styles.betweenLow]}>
    {tiny ? null : <View style={styles.next}><View accessible style={styles.grow}><Txt role="meta" tone="soft" digits numberOfLines={1} maxFontSizeMultiplier={1.4}>{fresh ? `Next, ${nameOf(m.id).toLowerCase()}` : `Next, set ${live.set + 1} of ${m.sets.length}`}</Txt><Txt testID="next-set" role="sectionTitle" digits numberOfLines={roomy ? 2 : 1} maxFontSizeMultiplier={1.4}>{`${saySet(t.draft, m.id, units)}${perSide(m.id) ? ', each side' : ''}`}</Txt></View>
      {just && before ? <Button small kind="plain" testID="fix-set" label="Fix last set" spoken={`You did ${saySet(just, before.id, units)}. Change it`} onPress={() => go('change', { part: 'sets' })} /> : null}</View>}
    {cues.text ? <Tap testID="rest-cue" label={`Cue ${cues.at + 1} of ${cues.list.length}. ${cues.text}`} hint="Shows the next one" onPress={() => cues.pick((cues.at + 1) % cues.list.length)} down={null} style={styles.restCue}>
      <View key={cues.at} style={styles.grow}><Arrive fast side={14} rise={0}><Txt role={roomy ? 'bodyStrong' : 'button'} tone="action" numberOfLines={2} maxFontSizeMultiplier={1.5}>{cues.text}</Txt></Arrive></View></Tap> : null}
    {cues.list.length > 1 && !tiny && !little ? <View pointerEvents="none" style={styles.dots}>{cues.list.map((x, i) => <View key={x} style={[styles.dot, i === cues.at && styles.dotOn]} />)}</View> : null}
  </View>;
}
/** After pain, no set of that movement is offered. What hurts comes first, then going past it, or stopping here. */
function AfterPain({ m, t }: { m: Moment; t: Training }) {
  const { set, go } = useForm(), styles = useStyles(), { bottom } = useSpot(), { roomy } = useLook(), more = t.move?.key === m.run.key;
  return <View testID="after-pain" style={[styles.controls, { paddingBottom: bottom }]}><Button small={roomy} testID="hurt-sore" label="Something hurts" onPress={() => go('sore', { from: 'workout', id: m.run.move })} /><Button small={roomy} kind="quiet" testID="skip-move" label={more ? 'Skip this movement' : 'Go to the next movement'} onPress={() => set(passHurt)} /><Button small={roomy} kind="quiet" testID="end-workout" label="End my workout" onPress={t.finish} /></View>;
}
/** The part that never moves: which set, the numbers, the button. */
function Controls({ t, name, fresh, brief }: { t: Training; name: string; fresh: boolean; /** Very little room: last time is left out. */ brief: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), { bottom } = useSpot(), tight = short && roomy, live = t.live!, m = t.move!, units = s.profile.units, last = lastTime(s, m.id), then = last?.sets[Math.min(live.set, last.sets.length - 1)], [timed, setTimed] = useState(false), { hold } = t, key = `${m.key}-${live.set}`;
  useEffect(() => { setTimed(false); }, [key]);
  return <View testID="controls" style={[styles.controls, { paddingBottom: bottom }]}>
    <View style={styles.where}><View style={styles.grow}><Txt role={roomy || short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={tight ? 1.1 : 1.35}>{name}</Txt>
      {tight || brief ? null : last && then ? <Tap testID="see-last" label={`Last time, ${longDay(last.date)}: ${saySet(then, m.id, units)}. See all of it`} onPress={() => go('session', { id: last.session, open: m.id })} style={styles.lastTap}><Txt role="meta" tone="action" digits numberOfLines={1}>{roomy ? `Last ${[then.secs ? `${then.secs} sec` : then.reps, sayLoad(then, m.id, units).replace(' each', '')].filter(Boolean).join(' × ')}` : `Last time ${saySet(then, m.id, units)}, ${shortDate(last.date)}`}</Txt></Tap> : <Txt role="meta" tone="soft">{t.loaded && !t.draft.load ? 'Start light, with reps to spare' : 'Your first time'}</Txt>}</View>
      <View accessible accessibilityLabel={`Set ${live.set + 1} of ${m.sets.length}`} style={styles.setNo}><Txt role="caption" tone="soft" maxFontSizeMultiplier={1.2}>Set</Txt><Txt role="exerciseTitle" digits maxFontSizeMultiplier={1.1}>{`${Math.min(live.set + 1, m.sets.length)}/${m.sets.length}`}</Txt></View></View>
    <Amounts id={m.id} set={hold.on ? { ...t.draft, secs: hold.left } : t.draft} loaded={t.loaded} off={hold.on} onChange={t.change} />
    {t.resting ? <Button testID="skip-rest" icon="play" label={fresh ? 'Start now' : `Start set ${live.set + 1}`} onPress={t.rest.skip} />
      : t.timed && hold.on ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={hold.stop} />
      : t.timed && !timed ? <Buttons><Button fill testID="hold-start" icon={roomy || short ? undefined : 'timer'} label={roomy ? 'Start' : 'Start timer'} onPress={() => { setTimed(true); hold.start(); }} /><Button fill kind="quiet" testID="log" label="Log it" onPress={() => t.log()} /></Buttons>
      : <Button testID="log" icon="check" label={`Log set ${live.set + 1}`} spoken={`Log set ${live.set + 1}, ${sayAmount(t.draft)}${t.draft.load ? `, ${sayLoad(t.draft, m.id, units)}` : ''}`} onPress={() => t.log()} />}
  </View>;
}
const useStyles = makeStyles(({ c, short, narrow }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, alone: { flex: 1, paddingHorizontal: size.gutter, paddingTop: space.s16, gap: space.s16 },
  bar: { position: 'absolute', left: space.s16, right: space.s16, top: SAFE.top - space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, barEnd: { flexDirection: 'row', gap: space.s8 }, time: { ...sizes.pill, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s16 }, steps: { position: 'absolute', left: space.s20, right: space.s20, top: SAFE.top + sizes.glass.height + space.s4 },
  big: { position: 'absolute', left: space.s24, right: space.s24, height: k.bigRoom, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: narrow ? space.s12 : space.s24 }, bigTuck: { height: sizes.by.height * 2 + space.s2, left: size.gutter + k.miniRest + space.s8, right: size.gutter, gap: space.s8, justifyContent: 'space-between' }, byBoth: { gap: space.s2 }, bigWords: { alignItems: 'center', minWidth: sizes.clock.minWidth }, bigText: { ...sizes.bigFont }, by: { ...sizes.by, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  cues: { position: 'absolute', left: 0, right: 0 }, cuesIn: { paddingHorizontal: size.gutter, paddingBottom: k.curve + space.s16, gap: space.s4 }, beside: { flexDirection: 'row', gap: space.s16, alignItems: 'flex-start' }, cue: { flexDirection: 'row', gap: space.s12, paddingVertical: space.s8, minHeight: size.buttonSmall, alignItems: 'flex-start' }, cueMark: { ...sizes.cue, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingTop: space.s12 },
  lesson: { position: 'absolute', left: space.s16, right: space.s16, bottom: k.curve, backgroundColor: c.panel, ...own.card, overflow: 'hidden' }, lookCard: { position: 'absolute', left: space.s16, right: space.s16, bottom: k.curve }, plain: { overflow: 'hidden', backgroundColor: c.stage },
  talk: { position: 'absolute', left: space.s12, right: space.s12, bottom: k.curve + space.s8, backgroundColor: c.panel, ...sizes.talk, paddingVertical: space.s12 }, stop: { position: 'absolute', left: 0, right: 0, bottom: k.curve + space.s8, alignItems: 'center' }, white: { backgroundColor: c.panel },
  betweenLow: { paddingVertical: space.s8, gap: 0 }, between: { position: 'absolute', left: space.s16, right: space.s16, bottom: k.curve, backgroundColor: c.panel, ...sizes.note, paddingHorizontal: space.s20, paddingVertical: space.s12, gap: space.s4 }, next: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, restCue: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.buttonSmall }, dots: { flexDirection: 'row', gap: space.s4, justifyContent: 'center' }, dot: { ...sizes.pagerDot, backgroundColor: c.line }, dotOn: { ...sizes.pagerOn, backgroundColor: c.action },
  lifeTag: { position: 'absolute', left: space.s16, bottom: k.curve + space.s12, ...sizes.tag, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s12 }, lifeLine: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingTop: space.s8, paddingLeft: space.s4 },
  foot: { marginTop: -k.curve, zIndex: 1 }, curve: { height: k.curve }, controls: { backgroundColor: c.page, paddingHorizontal: size.gutter, gap: short ? space.s8 : space.s12 }, where: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, lastTap: { minHeight: space.s24, justifyContent: 'center' }, setNo: { alignItems: 'flex-end' },
}));
