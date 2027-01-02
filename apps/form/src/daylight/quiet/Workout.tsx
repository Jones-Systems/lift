// A workout. The movement, its cues and the last time are pages you slide between, and one person belongs to all of them: as the first
// page slides away they shrink into the corner under your finger. The set, the numbers and the button under them never move.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useKept } from '../../whole/areas/workout/Reading';
import { answerTry, warmNow, type Tried } from '../../whole/areas/workout/moves';
import { sayDay, shortDate } from '../../whole/core/dates';
import { cuesFor, lastTime, nameOf, plural, sayLoad, saySet, setsDone, timesDone } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import { helpFor, limits } from '../../whole/core/care';
import { movementById } from '../../movements/data/movements';
import { Arrive, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Amounts } from '../shared/training/Amount';
import { lifeFor } from '../shared/training/life';
import { useCues } from '../shared/training/useCues';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { Figure, cornerSide } from './Figure';
import { CoachWord } from './CoachWord';
import { Act, Enter, Ground, Link, Links, Rule, Serif, SetTable, sides, Slides, Steady, useGutter, Words, Works } from './parts';
import { fade, hair, k, line, paper, rail } from './tokens';
import { useVoice, Voice } from './Voice';
import { WarmUp } from './WarmUp';

type PageId = 'rest' | 'movement' | 'cues' | 'last';
const pageNames: Record<PageId, string> = { rest: 'Rest', movement: 'Movement', cues: 'Cues', last: 'Last time' };

export function Workout() {
  const t = useTraining(), { s, go, home } = useForm(), { finish } = useWorkout(), styles = useStyles(), { top, bottom } = useSpot(), edge = useGutter(), { live, move: m } = t, [kept] = useKept(), [warm] = useState(() => new Animated.Value(t.resting ? 1 : 0));
  if (!live) return <View testID="workout" style={[styles.page, styles.none, { paddingTop: top, paddingHorizontal: edge }]}><View style={styles.endTop}><CoachWord /></View><Serif as="title">{s.profile.onHold ? 'See a doctor first' : 'No workout is open'}</Serif><Txt>{s.profile.onHold ? 'One of your health answers means it is safest to ask before you start. Your plan waits for you.' : 'Start one from Today, or from any day in Plan.'}</Txt><Act label="Go to Today" testID="to-today" onPress={() => home('today')} /></View>;
  const count = setsDone(live), warming = !!warmNow(s, kept.skips);
  return <View testID="workout" style={styles.page}><Ground tone={warming ? paper.people : undefined} /><Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: warm }]}><Ground tone={paper.rest} /></Animated.View><View style={{ paddingTop: top, paddingHorizontal: edge }}>
    <View style={styles.top}><Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={() => { t.pause(); go('pause'); }} style={styles.pause}><Steady to={1.3}><View style={styles.pauseMark}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View><Txt role="bodyStrong">Pause</Txt></Steady></Tap><Steady to={1.3}><Txt role="button" digits testID="clock">{t.elapsed}</Txt></Steady><CoachWord /></View>
    {warming ? null : <Track t={t} />}</View>
    {warming ? <WarmUp t={t} /> : m ? <><Stage t={t} warm={warm} /><Numbers t={t} low={bottom} /></> : <View style={[styles.none, styles.ended, { paddingHorizontal: edge, paddingBottom: bottom + space.s8 }]}><Serif as="title">{count ? 'That was the last set' : 'Nothing logged'}</Serif><Txt>{count ? `${plural(count, 'set')} in ${t.elapsed}.` : 'You skipped every movement. Nothing will be saved.'}</Txt><Act testID="finish-now" label={count ? 'Finish' : 'Close'} onPress={count ? t.finish : finish} /></View>}</View>;
}

/** The whole workout as one line: a piece for each set, grouped by movement. */
function Track({ t }: { t: Training }) {
  const { go } = useForm(), styles = useStyles(), live = t.live!, n = Math.min(live.at + 1, live.moves.length);
  return <Tap testID="all" label={`Movement ${n} of ${live.moves.length}. See the whole workout`} onPress={() => go('change', { part: 'all' })} style={styles.track}><View style={styles.trackLine}>{live.moves.map((m, i) => <View key={m.key} style={[styles.group, { flex: Math.max(1, m.sets.length) }]}>{m.sets.map((_, n2) => { const done = n2 < (live.done[m.key]?.length ?? 0), now = i === live.at && n2 === live.set; return <View key={n2} style={[styles.piece, i < live.at && !done && styles.skipped, done && styles.pieceDone, now && styles.pieceNow]} />; })}</View>)}</View></Tap>;
}

/* ---------------- the pages ---------------- */

function Stage({ t, warm }: { t: Training; /** 1 on the rest page, 0 on the others. */ warm: Animated.Value }) {
  const { s, go } = useForm(), styles = useStyles(), look = useLook(), { short, calm, roomy, narrow } = look, { width } = useWindowDimensions(), edge = useGutter(), m = t.move!, live = t.live!, turns = useRef<ReturnType<typeof useTurns> | null>(null), [person, setPerson] = useState(() => !live.seen.includes(m.key)), voice = useVoice(t);
  const ids: PageId[] = t.resting ? ['rest', 'movement', 'cues', 'last'] : ['movement', 'cues', 'last'], [page, setPage] = useState<PageId>(t.resting ? 'rest' : person ? 'movement' : 'cues'), at = Math.max(0, ids.indexOf(page)), [h, setH] = useState(0), [nameH, setNameH] = useState(0), big = ids.indexOf('movement');
  // A new movement plays twice in full; then, or for a later set, the cues come forward by themselves.
  const resting = t.resting, was = useRef({ person, resting, key: m.key });
  useEffect(() => { const before = was.current; was.current = { person, resting, key: m.key }; if (resting) { if (!before.resting) setPage('rest'); return; } if (before.resting || before.person !== person || before.key !== m.key) setPage(person ? 'movement' : 'cues'); }, [person, resting, m.key]);
  const to = (id: PageId) => { setPage(id); if (!t.resting) { if (id === 'movement') turns.current?.showPerson(); else if (person) turns.current?.showCues(); } };

  /* One person for all pages. `x` is where the pages are; the pose follows it, and eases over when the pages themselves change. */
  const item = movementById[m.id], wide = item && (limits.floor.out(item) || item.gear.includes('bench')) ? k.long : k.upright, large = Math.max(k.personLeast, h - nameH), side = short && voice.on ? k.picMid : cornerSide(short), [restH, setRestH] = useState(0), row = short, restSide = row ? Math.max(k.pic, Math.min(h - restH - space.s4, k.cornerShort + space.s16)) : Math.min(h - restH, k.restFigure);
  const pose = useCallback((v: number) => {
    const fit = (box: number) => Math.min(box / large, box / Math.min(width, large * wide)) * k.close, put = (x: number, y: number, box: number) => ({ x: x + box / 2 - width / 2, y: y + box / 2 - large / 2, z: fit(box) }), full = { x: 0, y: 0, z: 1 }, corner = put(edge, 0, side), rest = row ? put(edge, h - restSide - space.s4, restSide) : put((width - restSide) / 2, h - restSide, restSide);
    const from = v < big ? rest : full, end = v < big ? full : corner, p = Math.max(0, Math.min(1, v < big ? v - big + 1 : v - big)), mix = (a: number, b: number) => a + (b - a) * p; return { x: mix(from.x, end.x), y: mix(from.y, end.y), z: mix(from.z, end.z) };
  }, [big, edge, h, large, restSide, row, side, wide, width]);
  const [x] = useState(() => new Animated.Value(at)), [tx] = useState(() => new Animated.Value(0)), [ty] = useState(() => new Animated.Value(0)), [z] = useState(() => new Animated.Value(1)), key = `${ids.join()}-${Math.round(h)}-${Math.round(large)}-${Math.round(restSide)}-${wide}`, last = useRef(''), easing = useRef(false), now = useRef(pose); now.current = pose; const rests = useRef(t.resting), ground = page === 'rest' ? 1 : 0; rests.current = t.resting;
  useEffect(() => { const ear = x.addListener(({ value }) => { if (easing.current) return; const p = now.current(value); tx.setValue(p.x); ty.setValue(p.y); z.setValue(p.z); warm.setValue(rests.current ? Math.max(0, Math.min(1, 1 - value)) : 0); }); return () => x.removeListener(ear); }, [x, tx, ty, z, warm]);
  useEffect(() => () => { warm.setValue(0); }, [warm]);
  useEffect(() => {
    if (!h) return undefined; const p = pose(at), swap = last.current && last.current.split('-')[0] !== key.split('-')[0]; const quick = !swap || calm; last.current = key; if (quick) { tx.setValue(p.x); ty.setValue(p.y); z.setValue(p.z); warm.setValue(ground); return undefined; }
    easing.current = true; const go = (v: Animated.Value, n: number) => Animated.timing(v, { toValue: n, duration: k.moves, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }), run = Animated.parallel([go(tx, p.x), go(ty, p.y), go(z, p.z), go(warm, ground)]); run.start(() => { easing.current = false; }); return () => run.stop();
  }, [key, calm]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = nameOf(m.id), set = `Set ${live.set + 1} of ${m.sets.length}`, says = [set, sides(m.id)].filter(Boolean).join(', '), help = helpFor(s, m.id), cues = cuesFor(s, m.id).filter((c) => !c.hidden), before = lastTime(s, m.id), times = timesDone(s, m.id).slice(1, 4), units = s.profile.units;
  const beside = (title: string, under: string) => <View style={styles.cornerRow}><Tap testID="person-small" label={`Show ${name} large`} onPress={() => to('movement')} style={{ width: side, height: side }}><View /></Tap><View style={styles.grow}><Serif as={short ? 'cue' : 'lead'} cap={narrow ? 1.05 : 1.2}>{title}</Serif>{short && voice.on ? null : <Txt tone="soft">{under}</Txt>}</View></View>;
  const scroll = (children: ReactNode, testID: string) => <ScrollView testID={testID} style={styles.grow} contentContainerStyle={[styles.pageBody, { paddingHorizontal: edge }]}>{children}</ScrollView>;
  const body: Record<PageId, ReactNode> = {
    rest: <Rest t={t} h={h} side={restSide} row={row} onTop={setRestH} onPerson={() => to('movement')} />,
    movement: <Pressable testID="person" accessibilityRole="button" accessibilityLabel={`${name}. Show the cues`} onPress={() => to('cues')} style={styles.grow}><View style={styles.grow} /><View onLayout={(e) => setNameH(Math.round(e.nativeEvent.layout.height))} style={[styles.named, { paddingHorizontal: edge }]}><Serif as={short ? 'leadShort' : 'title'} cap={narrow ? 1.05 : 1.2} accessibilityRole="header">{name}</Serif><Steady to={short ? 1.15 : 1.4}><Works id={m.id} helps={short ? 1 : 2} />{short ? null : <Txt role="bodyStrong" tone="action" testID="life">{lifeFor(s, m.id).words}</Txt>}</Steady></View></Pressable>,
    cues: scroll(<>{beside(name, says)}{help ? <Txt style={styles.help}>{help}</Txt> : null}<View>{short && voice.coach.walk ? null : <Rule ink />}{/* On a small phone Coach's words take the cues' place while they are about them. */}{short && voice.coach.walk ? null : short && voice.on && cues.length ? <Turns id={m.id} onPress={() => go('cues', { id: m.id })} /> : cues.length ? cues.map((c, i) => <Tap key={`${i}-${c.text}`} testID={`cue-${i + 1}`} label={`${c.text} Change your cues`} onPress={() => go('cues', { id: m.id })} style={styles.cue}><Serif as={short ? 'cueShort' : 'cue'} cap={1.35}>{c.text}</Serif></Tap>) : <Txt tone="soft" style={styles.help}>All of your cues are hidden.</Txt>}</View>{voice.on ? null : <Links>{voice.canWalk ? <Link testID="walk-me" label="Talk me through it" onPress={voice.walk} /> : null}<Link testID="live-start" label="Coach me live" onPress={voice.start} /><Link testID="swap-now" label="Swap" spoken={`Swap ${name}`} onPress={() => go('change', { part: 'swap' })} /></Links>}</>, 'cues'),
    last: scroll(<>{beside(before ? sayDay(before.date) : 'Your first time', before ? `${name}, last time` : name)}<View><Rule ink />{before ? <><View style={styles.table}><SetTable id={m.id} sets={before.sets} /></View>{times.length ? <><Rule /><Txt role="bodyStrong" style={styles.earlier}>Before that</Txt>{times.map((x) => <View key={x.session} style={styles.past}><Txt tone="soft" digits style={roomy ? undefined : styles.date}>{shortDate(x.date)}</Txt><Txt digits style={styles.grow}>{x.sets.map((y) => saySet(y, m.id, units).replace(/ reps?,?/, y.load ? ' x' : ' reps').replace(' each', '')).join(',  ')}</Txt></View>)}</> : null}</> : <Txt style={styles.help}>There is nothing to compare with yet. What you log today shows here next time.</Txt>}</View></>, 'last-time'),
  };
  return <View style={styles.grow}><Turning key={`${m.key}-${m.id}`} t={t} api={turns} onPerson={setPerson} /><View style={{ paddingHorizontal: edge }}><Words fits label="Pages of this movement" testID="page" options={ids.map((id) => ({ id, label: pageNames[id] }))} value={page} onChange={to} /></View>
    <View testID="stage" style={styles.stage} onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))}>
      {h ? <Animated.View pointerEvents="none" style={[styles.figure, { width, height: large, transform: [{ translateX: tx }, { translateY: ty }, { scale: z }] }]}><Figure id={m.id} h={large} w={width} playing={!t.held && !t.paused} /></Animated.View> : null}
      <View style={StyleSheet.absoluteFill}><Slides testID="slides" at={at} onAt={(i) => to(ids[i])} width={width} x={x} pages={ids.map((id) => ({ id, body: body[id] }))} /></View></View>
    <Voice voice={voice} /></View>;
}

/** One cue at a time, whole, while Coach's line takes the rest of a small phone. */
function Turns({ id, onPress }: { id: string; onPress: () => void }) {
  const styles = useStyles(), cues = useCues(id);
  return <View><Tap testID="cue-now" label={`${cues.text} Change your cues`} onPress={onPress}><Enter key={cues.at} from={k.slide}><Serif as="cueShort" cap={1.2}>{cues.text}</Serif></Enter></Tap>{cues.list.length > 1 ? <View style={styles.turns}>{cues.list.map((x, i) => <Tap key={x} testID={`cue-turn-${i + 1}`} label={`Cue ${i + 1}: ${x}`} chosen={i === cues.at} onPress={() => cues.pick(i)} style={styles.turnTap}><View style={[styles.turnBar, i === cues.at && styles.turnOn]} /></Tap>)}</View> : null}</View>;
}
/** Two full movements, then the cues. It starts over with each movement, while the person on screen stays and moves on to the next one. */
function Turning({ t, api, onPerson }: { t: Training; api: { current: ReturnType<typeof useTurns> | null }; onPerson: (on: boolean) => void }) { const m = t.move!, turns = useTurns(m.id, m.key, t.held || t.paused || t.resting); api.current = turns; useEffect(() => { onPerson(turns.person); }, [onPerson, turns.person]); return null; }

/** Between sets. The time is very large, and the line under it runs out. */
function Rest({ t, h, side, row, onTop, onPerson }: { t: Training; h: number; side: number; /** The person stands beside the words, where there is little room. */ row: boolean; /** How much the words take, so the person gets the rest. */ onTop: (height: number) => void; onPerson: () => void }) {
  const { s, go, set } = useForm(), styles = useStyles(), { short, roomy, narrow } = useLook(), edge = useGutter(), live = t.live!, m = t.move!, fresh = live.set === 0, units = s.profile.units, doneMove = fresh ? live.moves[live.at - 1] : m, sets = doneMove ? live.done[doneMove.key] ?? [] : [], just = sets.at(-1), last = doneMove ? lastTime(s, doneMove.id)?.sets[sets.length - 1] : undefined, [tried, setTried] = useState<Tried | null>(null), ask = !fresh && m.find && !!just?.load;
  const says = fresh ? 'Next' : `Next, set ${live.set + 1} of ${m.sets.length}`, cues = useCues(m.id);
  return <View testID="rest" style={[styles.grow, { paddingHorizontal: edge, minHeight: h }, row && styles.apart]}><View onLayout={(e) => onTop(Math.round(e.nativeEvent.layout.height))} ><Arrive rise={0}>
    <View style={styles.restTop}><Serif as={short || roomy ? 'clockShort' : 'clock'} cap={narrow ? 1 : 1.1} digits testID="rest-clock" accessibilityLabel={`${Math.ceil(t.rest.left / 1000)} seconds of rest left`}>{t.rest.words}</Serif><View style={styles.restWords}><Steady to={narrow ? 1.1 : 1.3}><Link testID="less-rest" label="15 less" spoken="15 seconds less" onPress={() => t.rest.more(-15)} /><Link testID="more-rest" label="30 more" spoken="30 more seconds" onPress={() => t.rest.more()} /></Steady></View></View>
    <View style={styles.restLine}><View style={styles.restThin} /><View style={[styles.restOn, { width: `${t.rest.share * 100}%` }]} /></View>
    {ask ? <View style={styles.ask}><Txt role="bodyStrong">{`How was ${sayLoad(just!, m.id, units)}?`}</Txt><Words label="How the weight felt" testID="tried" options={[{ id: 'light', label: 'Too light' }, { id: 'right', label: 'About right' }, { id: 'heavy', label: 'Too heavy' }]} value={tried} onChange={(how) => { setTried(how); set((f) => answerTry(f, how)); }} /></View>
      : just && doneMove ? <Tap testID="fix-set" label={`You did ${saySet(just, doneMove.id, units)}. Correct it`} onPress={() => go('change', { part: 'all', open: doneMove.key })} style={styles.just}><Icon name="check" tone="action" box={k.tick} /><Steady to={1.5}><Txt style={styles.grow}>{[saySet(just, doneMove.id, units), row ? '' : against(just, last)].filter(Boolean).join('. ')}</Txt><Txt role="bodyStrong" tone="soft">Fix</Txt></Steady></Tap> : null}</Arrive>
      {row ? null : <View style={styles.nextWords}>{ask ? null : <Rule />}<Steady to={1.35}><Txt tone="soft" style={styles.nextLine}>{says}</Txt></Steady><Serif as="lead" cap={1.15}>{nameOf(m.id)}</Serif>{cues.text && !roomy ? <View><Enter key={cues.at} from={k.slide}><Serif as="step" cap={1.2} testID="rest-cue">{cues.text}</Serif></Enter><View style={styles.turns}>{cues.list.length > 1 ? cues.list.map((x, i) => <Tap key={x} testID={`rest-cue-${i + 1}`} label={`Cue ${i + 1}: ${x}`} chosen={i === cues.at} onPress={() => cues.pick(i)} style={styles.turnTap}><View style={[styles.turnBar, i === cues.at && styles.turnOn]} /></Tap>) : null}</View></View> : null}</View>}</View>
    {row ? <View style={[styles.nextRow, { height: side }]}><Tap testID="person-rest" label={`Show ${nameOf(m.id)} large`} onPress={onPerson} style={{ width: side, height: side }}><View /></Tap><View style={styles.grow}><Steady to={1.35}><Txt tone="soft">{says}</Txt></Steady><Serif as="cue" cap={1.15}>{nameOf(m.id)}</Serif></View></View> : <Tap testID="person-rest" label={`Show ${nameOf(m.id)} large`} onPress={onPerson} style={styles.grow}><View /></Tap>}</View>;
}
/** How a set compares with the same set the last time. Said only when it is more, or the same. */
export function against(now: SetGoal, then?: SetGoal): string {
  if (!then) return ''; const load = (now.load ?? 0) - (then.load ?? 0), amount = (now.secs ?? now.reps ?? 0) - (then.secs ?? then.reps ?? 0), unit = now.secs !== undefined ? 'second' : 'rep';
  return load > 0 ? `${load} lb more than last time` : load === 0 && amount > 0 ? `${plural(amount, unit)} more than last time` : load === 0 && amount === 0 ? 'The same as last time' : '';
}

/* ---------------- what never moves ---------------- */

function Numbers({ t, low }: { t: Training; low: number }) {
  const { s, go } = useForm(), styles = useStyles(), { short, narrow } = useLook(), edge = useGutter(), live = t.live!, m = t.move!, { draft } = t, units = s.profile.units, [timed, setTimed] = useState(false), n = live.set + 1;
  useEffect(() => { setTimed(false); }, [m.key, live.set]);
  const button = t.paused ? <Act fill testID="resume-here" label="Keep going" onPress={t.resume} /> : t.resting ? <Act fill testID="skip-rest" label={`Start set ${n}`} onPress={t.rest.skip} /> : t.hold.on ? <Act fill kind="line" testID="hold-stop" label="Stop here" onPress={t.hold.stop} /> : t.timed && !timed ? <><Act fill testID="hold-start" label={narrow ? 'Start' : 'Start the time'} spoken="Start the time" onPress={() => { setTimed(true); t.hold.start(); }} /><Act fill kind="line" testID="log" label="Log it" onPress={() => t.log()} /></> : <Act fill testID="log" label={`Log set ${n}`} spoken={`Log set ${n}, ${saySet(draft, m.id, units)}`} onPress={() => t.log()} />;
  const before = lastTime(s, m.id)?.sets[live.set];
  return <View testID="numbers" style={{ paddingHorizontal: edge, paddingBottom: low + (short ? 0 : space.s8) }}>
    <Tap testID="sets" label={`Set ${n} of ${m.sets.length}.${before ? ` Last time ${saySet(before, m.id, units)}.` : ''} See every set`} onPress={() => go('change', { part: 'all' })} style={styles.setLine}><Steady to={short ? 1.15 : 1.3}><Txt role="bodyStrong" digits style={styles.grow}>{`Set ${n} of ${m.sets.length}`}</Txt>{before ? <Txt role="meta" tone="soft" digits numberOfLines={1}>{`Last time ${brief(before)}${before.load && !short ? ` ${units}` : ''}`}</Txt> : null}</Steady><Icon name="chevron-up" tone="action" box={k.tick} /></Tap>
    {t.hold.on ? <View style={styles.held}><Serif as="count" cap={1.1} digits testID="hold-left">{`${t.hold.left}`}</Serif><Txt tone="soft">seconds left</Txt></View> : <View style={styles.counts}><View style={styles.grow}><Amounts id={m.id} set={draft} onChange={t.change} loaded={t.loaded} /></View>{t.loaded || t.timed ? null : <Link testID="add-weight" label="Add weight" onPress={() => t.change({ load: 5 })} />}</View>}
    <View style={styles.acts}>{button}</View></View>;
}
const brief = (x: SetGoal) => (x.secs !== undefined ? `${x.secs} sec` : x.load ? `${x.reps} x ${x.load}` : `${x.reps} reps`);

const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1, backgroundColor: c.panel }, grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, none: { gap: space.s16 }, endTop: { alignItems: 'flex-end' }, ended: { flex: 1, justifyContent: 'flex-end' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: k.head }, pause: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: k.head, paddingRight: space.s16 }, pauseMark: { flexDirection: 'row', gap: space.s4 }, pauseBar: { width: line.heavy, height: k.tick - space.s4, backgroundColor: c.ink },
  track: { paddingTop: space.s8, paddingBottom: short ? space.s4 : space.s12 }, trackLine: { flexDirection: 'row', gap: space.s12, height: k.segOn, alignItems: 'center' }, group: { flexDirection: 'row', gap: space.s2, alignItems: 'center' }, piece: { flex: 1, height: line.mid, backgroundColor: rail }, skipped: { opacity: fade.off }, pieceDone: { height: k.seg, backgroundColor: c.ink }, pieceNow: { height: k.segOn, backgroundColor: c.action },
  stage: { flex: 1, overflow: 'hidden' }, figure: { position: 'absolute', left: 0, top: 0 }, named: { paddingBottom: short ? space.s4 : space.s12 }, pageBody: { paddingBottom: space.s16, gap: space.s8 }, cornerRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  cue: { paddingVertical: short ? space.s8 : space.s12, borderBottomWidth: line.thin, borderBottomColor: hair, minHeight: k.small, justifyContent: 'center' }, help: { paddingVertical: space.s8 }, table: { paddingVertical: space.s8 }, earlier: { paddingTop: space.s12 }, past: { flexDirection: roomy ? 'column' : 'row', gap: roomy ? 0 : space.s12, paddingVertical: space.s4 }, date: { width: k.dateWide },
  restTop: { paddingTop: short ? space.s4 : space.s16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }, apart: { justifyContent: 'space-between' }, restWords: { alignItems: 'flex-end' }, restLine: { height: line.heavy, justifyContent: 'center' }, restThin: { height: line.thin, backgroundColor: rail }, restOn: { position: 'absolute', left: 0, height: line.heavy, backgroundColor: c.action }, just: { minHeight: short ? k.slide : k.tap, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, ask: { paddingTop: space.s8 }, nextWords: { paddingTop: space.s4 }, nextLine: { paddingTop: space.s8 }, nextRow: { flexDirection: 'row', alignItems: 'center', gap: space.s4, marginBottom: space.s4 },
  turns: { flexDirection: 'row', gap: space.s8 }, turnTap: { width: k.slide, height: k.slide - space.s8, justifyContent: 'center' }, turnBar: { height: line.mid, backgroundColor: rail }, turnOn: { height: line.heavy, backgroundColor: c.action },
  setLine: { minHeight: short ? k.slide : k.small, flexDirection: 'row', alignItems: 'center', gap: space.s8, borderTopWidth: line.thin, borderTopColor: rail }, held: { flexDirection: 'row', alignItems: 'baseline' as const, justifyContent: 'center', gap: space.s8 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: space.s16, paddingBottom: short ? space.s8 : space.s12, zIndex: 2 }, acts: { flexDirection: 'row', gap: space.s12 },
}));
