// Doing the workout. The person fills the stage with the number of the set behind them; the set, the reps, the weight and Log stay
// in one place. Logging sends the green slab up over the whole screen: that is the rest, and it drops back to be Log again.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { callOutAt, slowFor, slowLength, useLiveCoach } from '../../whole/areas/people/live';
import { useKept } from '../../whole/areas/workout/Reading';
import { warmNow } from '../../whole/areas/workout/moves';
import { answerFor } from '../../whole/core/care';
import { longDay, shortDate } from '../../whole/core/dates';
import { lastTime, nameOf, pause, sayAmount, sayLoad, saySet, setDraft } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { wash } from '../shared/tokens';
import { useLightClock } from '../shared/clock';
import { Amounts } from '../shared/training/Amount';
import { useTraining, type Training } from '../shared/useTraining';
import type { Spots } from '../shared/person/MuscleNames';
import { useFoot } from './bar';
import { CueList } from './Cues';
import { Captions, Talk, useWalkThrough } from './Live';
import { Names } from './Names';
import { Rest } from './Rest';
import { reachOf } from './shape';
import { Stand } from './Stand';
import { big, gutter, k, sizes } from './tokens';
import { useTurns } from './turns';
import { WarmUp } from './WarmUp';
import { Act, Big, Title, Word } from './words';

export function Workout(_: { p: Params }) {
  const t = useTraining({ anyOrder: true }), { s, home, go, coach } = useForm(), { showing, top } = useSpot(), styles = useStyles(), { live, paused, held, resume } = t;
  // Coming back to a paused workout carries on with it.
  useEffect(() => { if (showing && paused && !held) resume(); }, [held, paused, resume, showing]);
  const [kept] = useKept(); if (live && t.move && warmNow(s, kept.skips)) return <WarmUp t={t} />;
  if (live && t.move) return <Doing t={t} />;
  const hold = s.profile.onHold;
  return <View testID="workout" style={[styles.page, styles.blank, { paddingTop: top + space.s32 }]}><Title>{live ? 'That’s every set' : hold ? 'Check with a doctor first' : 'No workout is open'}</Title><Txt>{live ? live.name : hold ? 'One of your health answers means it’s safest to ask before you start.' : 'Start one from Today or your plan.'}</Txt>
    {live ? <Act testID="finish" label="Finish" onPress={t.finish} /> : <Act testID="to-today" label="Go to Today" onPress={() => home('today')} />}{hold && !live ? <Word label="What to do" onPress={() => go('safety')} /> : null}<Word testID="coach-button" icon="message-circle" label="Ask Coach" onPress={() => coach(true)} /></View>;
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
  const { s, set, go, coach: openCoach } = useForm(), styles = useStyles(), { calm, short, roomy } = useLook(), { height: H, width: W } = useWindowDimensions(), { top, showing } = useSpot(), pin = useFoot(), live = t.live!, m = t.move!, { resting, hold } = t, [foot, setFoot] = useState(short ? 190 : 300);
  const slow = t.timed ? null : slowFor(m.id), long = slowLength({ reps: t.draft.reps, slow }), pace = usePace(`${m.key}-${live.set}-${live.phase}`, !t.paused && !t.held && !resting, long);
  const coach = useLiveCoach({ ...(resting ? { ready: t.rest.skip } : { log: () => t.log() }), ...(slow && !resting ? { pace: pace.start } : null) }), walk = useWalkThrough(coach, m.id), walking = !!coach.walk;
  const turns = useTurns(m.id, m.key, t.held || t.paused || resting || walking || pace.sec !== null || hold.on), { showPerson } = turns;
  useEffect(() => { if (walking || hold.on || pace.sec !== null) showPerson(); }, [walking, hold.on, pace.sec !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = pace.sec !== null ? { set: { reps: t.draft.reps, slow }, at: pace.sec } : hold.on ? { set: { secs: t.draft.secs }, at: (t.draft.secs ?? 0) - hold.left } : null, call = count ? callOutAt(count.set, count.at) : null, heard = useRef<string | null>(null), said = call?.words ?? null;
  if (said) heard.current = said; if (!count) heard.current = null;
  const { callOut } = coach; useEffect(() => { if (call) callOut(call); }, [count?.at, said]); // eslint-disable-line react-hooks/exhaustive-deps

  // The slab: 0 is the Log button, 1 covers the screen.
  const [rise] = useState(() => new Animated.Value(resting ? 1 : 0)), slab = short ? k.slabShort : k.slab;
  useEffect(() => { const run = Animated.timing(rise, { toValue: resting ? 1 : 0, duration: calm ? 1 : k.rise, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, resting, rise]);
  useLightClock(resting && showing);
  // Coach's words stand under the person, so all of them stays in view from head to foot.
  const [spoken, setSpoken] = useState(0), talking = coach.on || walking, head = top + k.line + k.trail, room = Math.max(k.leastStage, H - foot - head - (talking && !resting ? spoken : 0)), tone = resting ? 'onAction' : 'ink';
  return <View testID="workout" style={styles.page}>
    {/* One person for the whole workout. They wait under the green, and come back already on the next movement. */}
    <View style={[styles.stage, { top: head, height: room }]} aria-hidden={resting}><Stage t={t} w={W} h={room} large={turns.person} onSmall={turns.showCues} onLarge={turns.showPerson} held={resting} count={pace.sec !== null ? { big: heard.current ?? 'Ready', line: pace.sec >= long ? 'Log it when you’re ready' : `Rep ${Math.min(t.draft.reps ?? 1, Math.floor(pace.sec / ((slow?.down ?? 3) + (slow?.up ?? 1))) + 1)} of ${t.draft.reps}` } : hold.on ? { big: `${hold.left}`, line: call?.long ?? 'seconds left' } : null}
      onWalk={walk.can && !walking ? walk.start : undefined} onPace={slow ? pace.start : undefined} lit={coach.walk?.cue ?? undefined} talk={talking} /></View>
    <Animated.View pointerEvents="none" style={[styles.green, { height: rise.interpolate({ inputRange: [0, 1], outputRange: [slab, H] }) }]}>{resting ? <View style={[styles.gone, { height: `${(1 - t.rest.share) * 100}%` }]} /> : null}</Animated.View>
    {resting ? <View style={[styles.stage, { top: head, height: room }]}><Rest t={t} h={room} /></View> : null}
    <View style={[styles.top, { paddingTop: top }]}>
      <Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={() => { set((f) => pause(f, Date.now())); go('pause'); }} style={styles.time}><Icon name="pause" tone={tone} /><Big as={big.unit} cap={1.2} tone={tone}>{t.elapsed}</Big></Tap>
      <Tap testID="coach-button" label="Coach. Talk or type" onPress={() => openCoach(true)} style={styles.coach}><Icon name="message-circle" tone={tone} /><Txt role="bodyStrong" tone={tone} maxFontSizeMultiplier={1.2}>Coach</Txt></Tap>
    </View>
    <Trail t={t} top={top + k.line} />
    {talking ? <View onLayout={(e) => setSpoken(Math.round(e.nativeEvent.layout.height))} style={[styles.talk, { bottom: foot }]}>{walking ? <Captions coach={coach} /> : <Talk coach={coach} />}</View> : null}
    <View testID="controls" onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (h && Math.abs(h - foot) > 1) setFoot(h); if (h) pin(h); }} style={styles.foot}><Controls t={t} bare={short && walking} slab={slab} pace={pace.sec !== null ? pace.stop : undefined} big={!roomy && !short} /></View>
  </View>;
}

/** Every movement as a run of small marks, one for each set. A tap shows the whole workout. */
function Trail({ t, top }: { t: Training; top: number }) {
  const { go } = useForm(), styles = useStyles(), live = t.live!, on = t.resting;
  return <Tap testID="trail" label={`Movement ${live.at + 1} of ${live.moves.length}. See the whole workout`} onPress={() => go('line')} style={[styles.trail, { top }]}>{live.moves.map((m, i) => { const done = live.done[m.key]?.length ?? 0; return <View key={m.key} style={[styles.move, { flex: m.sets.length }]}>{m.sets.map((_, x) => { const had = x < done, now = i === live.at && x === done; return <View key={x} style={[styles.mark, on ? styles.markGreen : null, now && (on ? styles.nowGreen : styles.now), had && (on ? styles.hadGreen : styles.had)]} />; })}</View>; })}</Tap>;
}

/* ---------------- the stage ---------------- */

type Count = { big: string; line: string } | null;
function Stage({ t, w, h, large, onSmall, onLarge, held, count, onWalk, onPace, lit, talk }: { t: Training; w: number; h: number; large: boolean; onSmall: () => void; onLarge: () => void; held: boolean; count: Count; onWalk?: () => void; onPace?: () => void; lit?: string; /** Coach's words stand at the foot of the stage. */ talk: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { calm, short, roomy } = useLook(), m = t.move!, live = t.live!, id = m.id, name = nameOf(id), answer = answerFor(s, id), [at] = useState(() => new Animated.Value(large ? 0 : 1)), [y] = useState(() => new Animated.Value(0)), [settled, setSettled] = useState(large);
  const side = short ? (roomy ? k.smallTight : k.smallShort) : h > k.roomyStage && !roomy && !talk ? k.smallTall : k.small, [nameHigh, setNameHigh] = useState(short ? 40 : 66), tall = Math.max(80, h - size.buttonSmall), reach = useMemo(() => reachOf(id, w, tall), [id, w, tall]);
  useEffect(() => { if (large) { setSettled(true); y.setValue(0); } const run = Animated.timing(at, { toValue: large ? 0 : 1, duration: calm ? 1 : k.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(({ finished }) => { if (finished) setSettled(large); }); return () => run.stop(); }, [at, calm, large, y]);
  const [more, setMore] = useState(false); useEffect(() => { y.setValue(0); setMore(false); }, [m.key, y]);
  // Into a square at the top left: their own middle goes to its middle, as large as fits. They stand a little lower in the big box.
  const drop = Math.max(0, tall - reach.bottom), mid = { x: (reach.left + reach.right) / 2, y: (reach.top + reach.bottom) / 2 + drop }, by = (side - space.s8) / Math.max(reach.right - reach.left, reach.bottom - reach.top), to = { x: gutter - space.s4 + side / 2, y: nameHigh + side / 2 };
  const go1 = (from: number, far: number) => at.interpolate({ inputRange: [0, 1], outputRange: [from, far] }), fromTop = h - tall, spots: Spots = useRef(null), across = (reach.right - reach.left) / (reach.bottom - reach.top) > k.low;
  const person = { transform: [{ translateX: go1(0, to.x - w / 2 - (mid.x - w / 2) * by) }, { translateY: Animated.add(go1(0, to.y - fromTop - tall / 2 - (mid.y - tall / 2) * by), y) }, { scale: go1(1, by) }] };
  const number = count?.big ?? `${live.set + 1}`, words = /[a-z]/i.test(number), as = words ? big.large : short ? big.behindShort : Math.min(big.behind, h * 0.86);
  return <View style={styles.clip}>
    <Animated.View pointerEvents="none" style={[styles.behind, words || count ? styles.behindCount : null, { opacity: go1(1, 0) }]}><Big as={number.length > 2 && !words ? as * 0.7 : as} cap={1} style={count ? styles.counting : styles.pale}>{number}</Big></Animated.View>
    {large ? null : <Animated.View style={[styles.fill, { opacity: at.interpolate({ inputRange: [0.55, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]}><ScrollView key={m.key} testID="cues" style={styles.fill} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={16} onScroll={(e) => y.setValue(-e.nativeEvent.contentOffset.y)} contentContainerStyle={[styles.cues, { paddingTop: nameHigh, paddingBottom: space.s24 }]}>
      <CueList id={id} beside={side} lit={lit} large tools={more} tight={roomy && short && talk} />
      <View style={styles.tools}>{onWalk && !short ? <Word testID="talk-me" icon="volume-2" label="Talk me through it" onPress={onWalk} /> : null}{onPace && !short ? <Word testID="pace" icon="timer" label="Count slow reps" onPress={onPace} /> : null}<Word testID="cue-more" icon={more ? 'chevron-up' : 'ellipsis'} label={more ? 'Less' : 'More'} spoken={more ? 'Show less' : `More about ${name}`} onPress={() => setMore(!more)} />{more ? <Word testID="how-to" icon="book-open" label="All about it" spoken={`All about ${name}`} onPress={() => go('movement', { id })} /> : null}</View>
    </ScrollView></Animated.View>}
    <Animated.View pointerEvents="none" style={[styles.name, large ? (roomy ? null : styles.nameBeside) : short ? [styles.nameBeside, { transform: [{ translateY: y }] }] : { transform: [{ translateY: y }] }]} onLayout={(e) => { const high = Math.round(e.nativeEvent.layout.height); if (high) setNameHigh(high + space.s4); }}><Txt role="exerciseTitle" accessibilityRole="header" maxFontSizeMultiplier={short ? 1 : 1.25} style={styles.nameWords}>{name}</Txt>{count ? <Txt role="bodyStrong" tone="action">{count.line}</Txt> : <View style={styles.now1}><Big as={short ? big.tiny : big.unit} cap={1.2} tone="action" numberOfLines={1} style={styles.whole}>{`Set ${Math.min(live.set + 1, m.sets.length)} of ${m.sets.length}`}</Big></View>}</Animated.View>
    <Animated.View pointerEvents={large ? 'box-none' : 'none'} style={[styles.person, { height: tall }, person]}><Stand id={id} w={w} h={tall} playing={!held && !t.paused} warm spots={spots} plain onTap={large ? onSmall : undefined} tapLabel={`Show the cues for ${name}`} fixed={!large} foot={-k.slab} testID="stage-person" /></Animated.View>
    {large && !count && settled && !(short && talk) ? <View pointerEvents="none" style={styles.fill}><Names onWhite sides={!across} above={across} key={id} id={id} spots={spots} w={w} h={h} top={nameHigh + space.s4} across={across} map={([px, py]) => [px, py + fromTop + drop]} /></View> : null}
    {large ? null : <Animated.View style={[styles.small, { top: nameHigh, width: side + space.s8, height: side, transform: [{ translateY: y }] }]}><Tap testID="person-small" label={`Show ${name} large`} onPress={onLarge} style={styles.fill}><View /></Tap></Animated.View>}
    {!large && short && !talk ? <Animated.View pointerEvents="box-none" style={[styles.quick, { transform: [{ translateY: y }] }]}>{onWalk ? <Tap testID="talk-me" label="Talk me through it" onPress={onWalk} style={styles.quickOne}><Icon name="volume-2" tone="action" /></Tap> : null}{onPace ? <Tap testID="pace" label="Count slow reps" onPress={onPace} style={styles.quickOne}><Icon name="timer" tone="action" /></Tap> : null}</Animated.View> : null}
    {large && !count && answer.why ? <View style={styles.swap}><Txt role="bodyStrong" tone="care" style={styles.grow}>{`${answer.why}.`}</Txt><Act small kind="quiet" testID="swap-misfit" label="Swap it" onPress={() => go('change', { part: 'swap' })} /></View>
      : large && !count && !talk ? <View pointerEvents="box-none" style={[styles.corner, roomy && { top: nameHigh }]}><Act small kind="quiet" testID="show-cues" label="Cues" onPress={onSmall} style={styles.flat} /></View> : null}
    {answer.is === 'help' && answer.help && large && !short && !talk ? <View pointerEvents="none" style={[styles.helped, across && styles.helpedHigh]}><Txt role="meta">{answer.help}</Txt></View> : null}
  </View>;
}
/* ---------------- the part that never moves ---------------- */

function Controls({ t, slab, pace, big: wide, bare }: { /** Only the button, while Coach talks on a small phone. */ bare?: boolean; t: Training; slab: number; pace?: () => void; big: boolean }) {
  const { s, set, go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), live = t.live!, m = t.move!, { units } = s.profile, last = lastTime(s, m.id), was = last?.sets[Math.min(live.set, last.sets.length - 1)], [timed, setTimed] = useState(false), { hold } = t, key = `${m.key}-${live.set}`, on = t.resting, tone = on ? 'onAction' : 'ink';
  useEffect(() => { setTimed(false); }, [key]);
  const ready = t.timed && !timed && !hold.on, label = on ? `Start set ${live.set + 1}` : hold.on ? 'Stop here' : ready ? (roomy ? 'Start' : 'Start the timer') : `Log set ${live.set + 1}`;
  return <View>
    {bare ? null : <>
    <View style={styles.where}>{on ? <Big as={wide ? big.unit : big.tiny} cap={1.2} tone={tone} numberOfLines={1} style={styles.whole}>{`Set ${Math.min(live.set + 1, m.sets.length)} of ${m.sets.length}`}</Big> : null}
      {last && was ? <Tap testID="see-last" label={`Last time, ${longDay(last.date)}, ${shortDate(last.date)}: ${saySet(was, m.id, units)}. See it all`} onPress={() => go('last', { id: m.id })} style={styles.last}><Txt role="meta" tone={on ? 'onAction' : 'soft'} digits numberOfLines={1} maxFontSizeMultiplier={1.25}>{`${on ? shortDate(last.date) : 'Last time'}: ${saySet(was, m.id, units)}`}</Txt></Tap> : <Txt role="meta" tone={on ? 'onAction' : 'soft'} maxFontSizeMultiplier={1.25}>{t.loaded && !t.draft.load ? 'Start light' : 'First time'}</Txt>}</View>
    <View style={styles.dials}><Amounts id={m.id} set={t.draft} loaded={t.loaded} off={hold.on} onChange={(next) => set((f) => setDraft(f, next))} /></View></>}
    <View style={[styles.slab, { height: slab }]}>
      <Tap testID={on ? 'skip-rest' : hold.on ? 'hold-stop' : ready ? 'hold-start' : 'log'} label={on || ready || hold.on ? label : `${label}, ${sayAmount(t.draft)}${t.draft.load ? `, ${sayLoad(t.draft, m.id, units)}` : ''}`} down={on ? styles.slabWhiteDown : styles.slabDown} onPress={on ? t.rest.skip : hold.on ? () => { hold.stop(); } : ready ? () => { setTimed(true); hold.start(); } : () => { pace?.(); t.log(); }} style={[styles.slabTap, on && styles.slabWhite, short && styles.slabShort]}>
        <Icon name={on || ready ? 'play' : hold.on ? 'pause' : 'check'} tone={on ? 'ink' : 'onAction'} box={28} /><Big as={short ? big.unit : sizes.slab.fontSize} cap={1.25} tone={on ? 'ink' : 'onAction'}>{label}</Big></Tap>
      {ready && !on ? <Tap testID="log" label="Log it without the timer" down={styles.slabDown} onPress={() => t.log()} style={styles.slabSide}><Txt role="bodyStrong" tone="onAction" maxFontSizeMultiplier={1.2}>Log it</Txt></Tap> : null}</View>
  </View>;
}
const useStyles = makeStyles(({ c, short, narrow }) => ({
  page: { flex: 1, backgroundColor: c.panel, overflow: 'hidden' }, blank: { paddingHorizontal: gutter, gap: space.s16 }, whole: { flexShrink: 0 }, grow: { flex: 1, minWidth: 0 }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, /* Nothing may slide inside it, not even when the browser brings a button into view. */ clip: { flex: 1, overflow: (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden' },
  stage: { position: 'absolute', left: 0, right: 0 }, green: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.action }, gone: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: c.actionDown },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: gutter }, time: { flexDirection: 'row', alignItems: 'center', gap: space.s8, height: k.line, paddingRight: space.s16 }, coach: { flexDirection: 'row', alignItems: 'center', gap: space.s8, height: k.line, paddingLeft: space.s16 },
  trail: { position: 'absolute', left: gutter, right: gutter, height: k.trail, flexDirection: 'row', alignItems: 'center', gap: sizes.moveGap }, move: { flexDirection: 'row', gap: sizes.markGap }, mark: { flex: 1, ...sizes.mark, backgroundColor: wash.leafDeep }, had: { backgroundColor: c.action }, now: { backgroundColor: c.ink }, markGreen: { backgroundColor: c.onAction, ...sizes.markFaint }, hadGreen: { ...sizes.markFull }, nowGreen: { ...sizes.markFull, backgroundColor: wash.leafDeep },
  behind: { position: 'absolute', left: gutter, bottom: 0 }, behindCount: { top: short ? space.s40 : size.target + space.s24, bottom: undefined }, pale: { color: wash.leafDeep }, counting: { color: c.action }, name: { position: 'absolute', left: gutter, right: gutter, top: 0 }, nameWords: {}, /** Beside the Cues button. */ nameBeside: { paddingRight: sizes.cuesButton.width }, person: { position: 'absolute', left: 0, right: 0, bottom: 0 }, small: { position: 'absolute', left: gutter - space.s8 },
  cues: { paddingHorizontal: gutter, gap: space.s20 }, tools: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s20 }, corner: { position: 'absolute', right: gutter, top: short ? 0 : space.s4 }, quick: { position: 'absolute', right: space.s12, top: 0, flexDirection: 'row' }, quickOne: { width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' }, flat: {}, swap: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter, paddingVertical: space.s8, backgroundColor: c.careSoft }, helped: { position: 'absolute', left: gutter, ...sizes.half2, bottom: space.s8 }, helpedHigh: { bottom: space.s48 },
  talk: { position: 'absolute', left: 0, right: 0 }, foot: { position: 'absolute', left: 0, right: 0, bottom: 0 }, where: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s12, paddingHorizontal: gutter, minHeight: short ? space.s32 : space.s40 }, last: { flexShrink: 1, minHeight: short ? space.s32 : size.buttonSmall, justifyContent: 'center' },
  dials: { paddingHorizontal: narrow ? space.s2 : gutter, paddingBottom: short ? space.s8 : space.s16 }, now1: { flexDirection: 'row', alignItems: 'baseline', gap: space.s12 }, shrink: { flexShrink: 1 },
  slab: { flexDirection: 'row' }, slabTap: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s12, paddingBottom: space.s24 }, slabShort: { paddingBottom: space.s12 }, slabDown: { backgroundColor: c.actionDown }, slabWhite: { backgroundColor: c.panel }, slabWhiteDown: { backgroundColor: wash.leafDeep }, slabSide: { ...sizes.slabSide, alignItems: 'center', justifyContent: 'center', paddingBottom: short ? space.s12 : space.s24, borderLeftWidth: sizes.hair, borderLeftColor: c.onAction },
}));
