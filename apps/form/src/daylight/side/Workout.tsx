// The workout. Person and cues side by side from the first second. Then the person steps into the corner and the cues take the width;
// a tap brings either one back. The set, the numbers and the button are at the foot and never move.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { callOutAt, slowFor, slowLength, useLiveCoach } from '../../whole/areas/people/live';
import { warmUpFor } from '../../whole/areas/workout/moves';
import { answerFor } from '../../whole/core/care';
import { shortDate, shortDay } from '../../whole/core/dates';
import { cuesFor, lastTime, nameOf, perSide, sayAmount, sayLoad, saySet, setsDone, setsPlanned } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, SetGoal } from '../../whole/core/types';
import { Arrive, Button, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { Captions, Over, Talk, useWalkThrough } from '../stage/Live';
import { CueList } from './Cues';
import { fitIn } from './fit';
import { Big, Dial, fitted, Line, loadOf, Log, partsOf, sayParts, shortSets, Steady, Ticks, Top, useLater, Word } from './parts';
import { Stand, useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

export function Workout(_: { p: Params }) {
  const t = useTraining({ anyOrder: true }), { s, home, go } = useForm(), { showing } = useSpot(), { live, paused, held, resume } = t;
  // Coming back to a paused workout carries on with it.
  useEffect(() => { if (showing && paused && !held) resume(); }, [held, paused, resume, showing]);
  if (!live) { const hold = s.profile.onHold; return <Alone title={hold ? 'Check with a doctor first' : 'No workout is open'} line={hold ? 'One of your health answers means it is safest to ask before you start. Your plan waits for you.' : 'Start one from Today or your plan.'} foot={<>{hold ? <Button testID="to-hold" label="What to do" onPress={() => go('safety')} /> : null}<Button kind={hold ? 'quiet' : 'main'} testID="to-today" label="Go to Today" onPress={() => home('today')} /></>} />; }
  if (!t.move) return <Alone title="That’s every set" line={`${setsDone(live)} sets in ${t.elapsed}.`} id={live.moves.at(-1)!.id} top={<Track t={t} />} foot={<Button testID="finish" label="Finish" onPress={t.finish} />} />;
  return <Doing t={t} />;
}
/** One plain message beside the person. */
function Alone({ title, line, foot, id = 'calf-raise', top: track }: { title: string; line: string; foot: ReactNode; id?: string; top?: ReactNode }) {
  const styles = useStyles(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { width, seam, gap, edge } = useSeam(), [low, setLow] = useState(120), h = height - top - k.row - (track ? k.track : 0) - low;
  return <View testID="workout" style={styles.page}><Top />{track}<View style={{ height: h }}><Stand id={id} w={width} h={h} upright phase={0} playing={false} warm={false} /><View style={[styles.words, { left: seam + gap, right: edge }]}><Steady to={k.words}><Txt role="exerciseTitle">{title}</Txt><Txt style={styles.under}>{line}</Txt></Steady></View></View><View onLayout={(e) => setLow(e.nativeEvent.layout.height)} style={[styles.foot, { paddingHorizontal: edge, paddingBottom: bottom }]}>{foot}</View></View>;
}
/** Seconds since slow reps began, or null. */
function usePace(key: string, running: boolean, long: number) {
  const [from, setFrom] = useState<number | null>(null), [now, setNow] = useState(0), sec = from === null ? null : Math.floor((now - from) / 1000);
  useEffect(() => { setFrom(null); }, [key]); useEffect(() => { if (!running) setFrom(null); }, [running]);
  useEffect(() => { if (from === null) return undefined; const timer = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(timer); }, [from]);
  useEffect(() => { if (sec !== null && sec > long + 2) setFrom(null); }, [long, sec]);
  return { sec, start: () => { setNow(Date.now()); setFrom(Date.now()); }, stop: () => setFrom(null) };
}
/** Every movement of the workout as a run of small marks, one for each set. A tap goes there. */
function Track({ t }: { t: Training }) {
  const styles = useStyles(), { edge } = useSeam(), live = t.live!;
  return <View testID="track" style={[styles.track, { paddingHorizontal: edge }]}>{live.moves.map((m, i) => { const done = live.done[m.key]?.length ?? 0, here = i === live.at; return <Tap key={m.key} testID={`track-${i}`} label={`${nameOf(m.id)}. ${done} of ${m.sets.length} sets done${here ? '. Now' : '. Go to it'}`} chosen={here} disabled={here || done >= m.sets.length} onPress={() => t.goTo(i)} style={[styles.group, { flexGrow: m.sets.length }]}>{m.sets.map((_, n) => <View key={n} style={[styles.mark, n < done ? styles.markDone : here && n === live.set ? styles.markNow : null]} />)}</Tap>; })}</View>;
}

function Doing({ t }: { t: Training }) {
  const { s, go, coach: openCoach } = useForm(), styles = useStyles(), { short, roomy, narrow } = useLook(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { width, seam, gap, edge } = useSeam(), live = t.live!, m = t.move!, name = nameOf(m.id), { resting, hold } = t, units = s.profile.units, fresh = live.set === 0;
  const slow = t.timed ? null : slowFor(m.id), long = slowLength({ reps: t.draft.reps, slow }), pace = usePace(`${m.key}-${live.set}-${live.phase}`, !t.paused && !t.held && !resting, long);
  const coach = useLiveCoach({ ...(resting ? { ready: t.rest.skip } : { log: () => t.log() }), ...(slow && !resting ? { pace: pace.start } : null) }), walk = useWalkThrough(coach, m.id), walking = !!coach.walk, [put, setPut] = useState<string | null>(null), [low, setLow] = useState(190);
  const turns = useTurns(m.id, m.key, t.held || t.paused || resting || walking || pace.sec !== null || hold.on), { showPerson } = turns; useEffect(() => { if (walking) showPerson(); }, [walking]); // eslint-disable-line react-hooks/exhaustive-deps
  /* ---------------- called out while it counts ---------------- */
  const count = pace.sec !== null ? { set: { reps: t.draft.reps, slow }, at: pace.sec } : hold.on ? { set: { secs: t.draft.secs }, at: (t.draft.secs ?? 0) - hold.left } : null, call = count ? callOutAt(count.set, count.at) : null, said = call?.words ?? null, heard = useRef<string | null>(null), { callOut } = coach; if (said) heard.current = said; if (!count) heard.current = null;
  useEffect(() => { if (call) callOut(call); }, [count?.at, said]); // eslint-disable-line react-hooks/exhaustive-deps

  const big = resting || turns.person || !!count, h = Math.max(150, height - top - k.row - k.track - low), side = roomy || short ? k.cornerRoomy : narrow ? k.cornerNarrow : k.corner, corner = { x: edge, y: space.s8, w: side, h: side, r: k.cornerRound };
  const [wordsLow, setWordsLow] = useState(0), [partsWide, setPartsWide] = useState(0), lies = fitIn(m.id, width, h, seam, { band: bandFor(h) }).way === 'lie', answer = answerFor(s, m.id), misfit = fresh && !resting && (answer.is === 'never' || answer.is === 'rather') ? answer.why : null, last = lastTime(s, m.id);
  const ended = (coach.ended === 'time' || coach.ended === 'offline') && !coach.on && put !== coach.ended ? coach.line : null, room = width - seam - gap - edge, type = fitted(name, roomy && lies ? width - edge * 2 : room, sizes.name.fontSize * (roomy ? k.big : 1)), cues = cuesFor(s, m.id).filter((x) => !x.hidden);
  const naming = <><Big as={{ fontSize: type, lineHeight: type * 1.1, letterSpacing: -type / 32 }} cap={1} accessibilityRole="header">{name}</Big><View style={styles.start}><Txt role="meta" tone="soft" onLayout={(e) => setPartsWide(e.nativeEvent.layout.width)} style={styles.parts}>{sayParts(m.id)}</Txt></View></>;
  const words = { left: edge, right: roomy && lies ? edge : seam + gap }, other = { right: edge, width: seam - edge - space.s8 };
  const most = roomy ? (short ? 1 : 2) : short ? 2 : lies ? 3 : 4, before = last && !short && !roomy ? <LastLog id={m.id} date={last.date} sets={last.sets} /> : null;

  return <View testID="workout" style={styles.page}>
    <Top><Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={() => { t.pause(); go('pause'); }} style={styles.time}><View style={styles.stops}><View style={styles.stop} /><View style={styles.stop} /></View><Ticks as={sizes.time}>{t.elapsed}</Ticks></Tap></Top>
    <Track t={t} />
    <View style={{ height: h }}>
      <Stand mirror={!resting} tint={resting ? tone.rest : tone.work} fill={resting ? tone.restFull : tone.today} id={m.id} w={width} h={h} band={bandFor(h)} small={big ? null : corner} onSmall={turns.showPerson} onTap={resting || count ? undefined : turns.showCues} tapLabel={`Show every cue for ${name}`} playing={!t.paused && !t.held} full={resting ? t.rest.share : hold.on ? hold.left / Math.max(1, t.draft.secs ?? 1) : undefined} muscle={resting || count ? undefined : partsOf(m.id)[0]} to={big && wordsLow && partsWide && !roomy ? { x: edge + partsWide, y: wordsLow - 9 } : null} />
      {resting ? <Rest key={`${m.key}-${live.set}`} t={t} h={h} lies={lies} />
        : count ? <View style={[styles.words, words]}><Txt role="bodyStrong" tone="soft">{hold.on ? 'Hold' : `Rep ${Math.min(t.draft.reps ?? 1, Math.floor((pace.sec ?? 0) / (slow ? slow.down + slow.up : 1)) + 1)} of ${t.draft.reps}`}</Txt><Big as={hold.on ? (narrow ? sizes.clockNarrow : sizes.clock) : sizes.totalNarrow} cap={1.1} digits>{hold.on ? `${hold.left}` : heard.current ?? 'Ready'}</Big><Txt>{hold.on ? call?.long ?? 'seconds left' : `${slow!.down} seconds down, ${slow!.up} up`}</Txt>{hold.on ? null : <Word testID="pace-stop" label="Stop counting" onPress={pace.stop} />}</View>
        : big ? <><Arrive key={`${m.key}-words`} fast rise={0} side={-24} style={[styles.words, words]}><Steady to={k.words}><View onLayout={(e) => setWordsLow(e.nativeEvent.layout.height)}>{naming}</View>
          {misfit ? <View style={styles.misfit}><Txt tone="care">{`${misfit}.`}</Txt><Word testID="swap-misfit" icon="repeat" label="Swap it" onPress={() => go('change', { part: 'swap' })} /></View> : answer.is === 'help' && answer.help ? <Txt tone="care" style={styles.under}>{answer.help}</Txt> : null}
          <Tap testID="peek" label={`Every cue. ${cues[0]?.text ?? ''}`} onPress={turns.showCues} style={styles.peek}>{cues.slice(0, misfit ? 1 : most).map((x) => <Txt key={x.text}>{x.text}</Txt>)}</Tap></Steady></Arrive>
          {before ? <View pointerEvents="none" style={lies ? [styles.words, other] : [styles.atFoot, words]}>{before}</View> : null}</>
        : <><View style={[styles.beside, { left: edge + side + gap, right: edge, height: side, top: space.s8 }]}><Steady to={short ? 1.2 : k.cue}><Txt role={short && roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{name}</Txt><Txt role="meta" tone="soft">{sayParts(m.id)}</Txt></Steady></View>
          <Arrive key={`${m.key}-cues`} side={seam / 2} rise={0} style={[styles.scroll, { top: side + space.s16 }]}><ScrollView testID="cues" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: edge, paddingBottom: space.s24 }}>
            <CueList id={m.id} lit={coach.walk?.cue ?? undefined} />
            <View testID="last-time" style={styles.log}><Txt role="sectionTitle" style={styles.logHead}>{last ? (roomy ? `Last time, ${shortDate(last.date)}` : 'Last time') : 'Your first time'}</Txt><Log heads={last ? [`${shortDay(last.date)}, ${shortDate(last.date)}`, 'Today'] : undefined} id={m.id} sets={last?.sets ?? m.sets} than={last ? m.sets : undefined} units={units} now={live.set} /></View>
            <View><Line first testID="swap" icon="repeat" title="Swap this movement" onPress={() => go('change', { part: 'swap' })} /><Line testID="change-set" icon="settings-2" title="Lighter, fewer sets or skip" onPress={() => go('change')} />
              {walk.can && !walking ? <Line testID="talk-me" icon="volume-2" title="Talk me through it" onPress={walk.start} /> : null}{!coach.on ? <Line testID="go-live" icon="mic" title="Coach me while I train" sub="By voice, on this screen" onPress={() => { turns.showPerson(); coach.start(); }} /> : null}
              {slow ? <Line testID="pace" icon="timer" title="Count slow reps" sub={`${slow.down} seconds down, ${slow.up} up`} onPress={pace.start} /> : null}{!live.at && fresh && warmUpFor(s, live.moves).length ? <Line testID="go-warm" icon="footprints" title="Warm up first" onPress={() => go('warm-up')} /> : null}<Line testID="type-coach" icon="message-circle" title="Type to Coach" onPress={() => openCoach(true)} /></View>
          </ScrollView></Arrive></>}
    </View>
    <View onLayout={(e) => { const n = Math.round(e.nativeEvent.layout.height); if (n) setLow(n); }} style={[styles.foot, { paddingBottom: bottom }]}>
      {walking ? <Captions coach={coach} /> : coach.on ? <Talk coach={coach} /> : ended ? <Over line={ended} onClose={() => setPut(coach.ended)} /> : null}
      <Controls t={t} />
    </View>
  </View>;
}
const bandFor = (h: number) => Math.round(Math.max(k.bandShort, Math.min(k.bandMost, h * 0.43)));
/** What was done last time, set by set, small. */
function LastLog({ id, date, sets }: { id: string; date: string; sets: readonly SetGoal[] }) {
  const { s } = useForm(); return <View testID="last-small"><Txt role="caption" tone="soft">{`Last time, ${shortDate(date)}`}</Txt>{sets.slice(0, 5).map((x, i) => <Txt key={i} role="bodyStrong">{saySet(x, id, s.profile.units)}</Txt>)}</View>;
}

/** The part that never moves: which set, its numbers on both sides of the seam, and the button. */
function Controls({ t }: { t: Training }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, short, narrow } = useLook(), { seam, gap, edge } = useSeam(), live = t.live!, m = t.move!, units = s.profile.units, last = lastTime(s, m.id)?.sets[live.set], [amount, ...unit] = sayLoad(t.draft, m.id, units).split(' '), [timed, setTimed] = useState(false), { hold } = t, key = `${m.key}-${live.set}`, n = live.set + 1;
  useEffect(() => { setTimed(false); }, [key]);
  return <View testID="controls" style={[styles.controls, { paddingHorizontal: edge }]}>
    <View style={styles.row}><View style={roomy ? styles.grow : { width: seam + gap - edge }}><Steady to={k.big}><Txt role="bodyStrong" numberOfLines={1}>{`Set ${n} of ${m.sets.length}${perSide(m.id) && !narrow ? ', each side' : ''}`}</Txt></Steady></View>{last && !roomy ? <Txt role="meta" tone="soft" numberOfLines={1} style={styles.grow}>{`Last time ${saySet(last, m.id, units)}`}</Txt> : roomy ? null : <Txt role="meta" tone="soft" numberOfLines={1} style={styles.grow}>{t.loaded && !t.draft.load ? 'Start light' : 'First time'}</Txt>}</View>
    <View style={styles.row}>
      {t.timed ? <Dial testID="secs" label="seconds" unit="seconds" value={`${hold.on ? hold.left : t.draft.secs}`} less={t.lessTime} more={t.moreTime} lessOff={hold.on || (t.draft.secs ?? 0) <= 5} onType={() => go('seconds')} style={t.loaded ? { width: seam - edge - space.s4 } : styles.grow} /> : <Dial testID="reps" label="reps" unit={narrow && perSide(m.id) ? 'each side' : 'reps'} value={`${t.draft.reps ?? 0}`} less={t.lessReps} more={t.moreReps} lessOff={(t.draft.reps ?? 0) <= 1} onType={() => go('reps')} style={t.loaded ? roomy ? styles.grow : { width: seam - edge - space.s4 } : styles.grow} />}
      {t.loaded ? <Dial testID="load" label="weight" unit={t.draft.load ? unit.join(' ') : 'weight'} value={t.draft.load ? amount : 'Pick'} small={!t.draft.load} less={t.lessLoad} more={t.moreLoad} lessOff={!t.draft.load || t.draft.load <= 5} onType={() => go('weight')} style={[styles.grow, !roomy && { marginLeft: gap + space.s4 }]} /> : null}
    </View>
    {t.resting ? <Button testID="skip-rest" label={roomy ? 'Start' : `Start set ${n}`} spoken={`Start set ${n}`} onPress={t.rest.skip} style={short ? styles.tight : undefined} />
      : t.timed && hold.on ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={hold.stop} />
      : t.timed && !timed ? <View style={styles.two}><Button fill testID="hold-start" label={roomy ? 'Start' : 'Start the timer'} onPress={() => { setTimed(true); hold.start(); }} /><Button fill kind="quiet" testID="log" label={`Log set ${n}`} onPress={() => t.log()} /></View>
      : <Button testID="log" icon="check" label={`Log set ${n}`} spoken={`Log set ${n}, ${sayAmount(t.draft)}${t.draft.load ? `, ${sayLoad(t.draft, m.id, units)}` : ''}`} onPress={() => t.log()} style={short ? styles.tight : undefined} />}
  </View>;
}

/** Between sets: the time large, and small pages to go back and forth through. The field behind the person empties as it runs. */
function Rest({ t, h, lies }: { t: Training; h: number; lies: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { narrow, roomy, short, calm } = useLook(), { seam, gap, edge } = useSeam(), live = t.live!, m = t.move!, units = s.profile.units, fresh = live.set === 0;
  const was = [...live.moves].filter((x) => live.done[x.key]?.length), lately = fresh ? was.filter((x) => x.key !== m.key).at(-1) ?? was.at(-1) : m, just = lately ? live.done[lately.key]?.at(-1) : undefined, n = lately ? (live.done[lately.key]?.length ?? 1) - 1 : 0, then = lately ? lastTime(s, lately.id)?.sets[n] : undefined, [page, setPage] = useState(0), [touched, setTouched] = useState(false);
  const word = !just || !then ? 'Saved.' : (just.load ?? 0) > (then.load ?? 0) ? `${(just.load ?? 0) - (then.load ?? 0)} lb more than last time.` : (just.reps ?? just.secs ?? 0) > (then.reps ?? then.secs ?? 0) ? `${(just.reps ?? just.secs ?? 0) - (then.reps ?? then.secs ?? 0)} more than last time.` : (just.load ?? 0) === (then.load ?? 0) && just.reps === then.reps && just.secs === then.secs ? 'The same as last time.' : 'A little less than last time. That’s fine.';
  const cue = cuesFor(s, m.id).find((x) => !x.hidden)?.text, last = lastTime(s, m.id), { sets, each, unit } = shortSets(m.sets);
  const pages = [
    just && lately ? { id: 'just', over: `You just did`, title: saySet(just, lately.id, units), line: word, act: { label: 'Change it', run: () => go('change', { part: 'sets' }) } } : null,
    fresh ? { id: 'next', over: 'Next', title: nameOf(m.id), line: `${sayParts(m.id)}. ${sets} sets of ${each} ${unit}, ${loadOf(m.sets, m.id, units, m.find).toLowerCase()}.` } : { id: 'next', over: 'Next', title: `Set ${live.set + 1} of ${m.sets.length}`, line: saySet(t.draft, m.id, units) },
    cue ? { id: 'cue', over: 'Remember', title: '', line: cue } : null,
    last ? { id: 'last', over: `Last time, ${shortDate(last.date)}`, title: '', line: last.sets.map((x) => saySet(x, m.id, units)).join('\n') } : null,
    { id: 'far', over: 'So far', title: `${setsDone(live)} of ${setsPlanned(live)} sets`, line: `${t.elapsed} on the clock.` },
  ].filter((x): x is NonNullable<typeof x> => !!x), at = pages[Math.min(page, pages.length - 1)], step = (by: number) => { setTouched(true); setPage((x) => (x + by + pages.length) % pages.length); };
  // It opens with the set just done and turns to what is next by itself, once.
  useLater(() => setPage(1), touched || calm || pages.length < 2 || page > 0 || t.held ? null : 5200);
  const clock = <View><Txt role="bodyStrong" tone="soft">Rest</Txt><Ticks testID="rest-time" as={narrow || roomy ? sizes.clockNarrow : sizes.clock} cap={1.1}>{t.rest.words}</Ticks><View style={styles.more}><Word testID="less-rest" tone="ink" label="−15" spoken="15 seconds less" disabled={t.rest.left < 16_000} onPress={() => t.rest.more(-15)} /><Word testID="more-rest" tone="ink" label="+30 sec" spoken="30 more seconds of rest" onPress={() => t.rest.more(30)} /></View></View>;
  const card = <View><Arrive key={at.id} fast rise={0} side={14}><View testID={`rest-${at.id}`} style={sizes.restPage}><Txt role="meta" tone="soft">{at.over}</Txt>{at.title ? <Txt role="sectionTitle">{at.title}</Txt> : null}<Txt numberOfLines={roomy ? 3 : undefined}>{at.line}</Txt>{at.act && !roomy ? <Word testID="fix-set" label={at.act.label} onPress={at.act.run} /> : null}</View></Arrive>
    <View style={styles.pages}><IconButton bare icon="chevron-left" testID="rest-back" label="The page before" onPress={() => step(-1)} /><View style={styles.dots}>{pages.map((x, i) => <View key={x.id} style={[styles.dot, i === Math.min(page, pages.length - 1) && styles.dotOn]} />)}</View><IconButton bare icon="chevron-right" testID="rest-next" label="The next page" onPress={() => step(1)} /></View></View>;
  const right = { left: seam + gap, right: edge }, split = lies && !(roomy && !short);
  return <Steady to={short ? 1.15 : k.big}><View pointerEvents="box-none" style={[styles.words, split ? { left: edge, width: seam - edge } : right, split ? null : { height: h }]}>{clock}{split ? null : <View style={styles.card}>{card}</View>}</View>{split ? <View style={[styles.words, right]}>{card}</View> : null}</Steady>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, time: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, paddingRight: space.s16 }, stops: { flexDirection: 'row', ...sizes.stops }, stop: { ...sizes.stop, backgroundColor: c.ink },
  track: { height: k.track, flexDirection: 'row', ...sizes.groupGap }, group: { flexBasis: 0, flexDirection: 'row', alignItems: 'center', ...sizes.markGap, height: k.track - space.s4 }, mark: { flex: 1, ...sizes.mark, backgroundColor: tone.hair }, markDone: { backgroundColor: c.action }, markNow: { backgroundColor: c.ink },
  words: { position: 'absolute', top: space.s8 }, parts: { marginTop: space.s2 }, start: { alignItems: 'flex-start' }, under: { marginTop: space.s8 }, misfit: { marginTop: space.s8 }, peek: { marginTop: space.s12, gap: space.s12 }, atFoot: { position: 'absolute', bottom: space.s8 }, beside: { position: 'absolute', justifyContent: 'center' }, scroll: { position: 'absolute', left: 0, right: 0, bottom: 0 }, log: { marginTop: space.s16, marginBottom: space.s16 }, logHead: { marginBottom: space.s2 },
  foot: { gap: space.s12, backgroundColor: c.page, paddingTop: space.s12 }, controls: { gap: short ? space.s8 : space.s12 }, row: { flexDirection: 'row', alignItems: 'center' }, two: { flexDirection: 'row', gap: space.s12 }, tight: { minHeight: size.target },
  more: { flexDirection: 'row', gap: space.s20 }, card: { marginTop: short ? space.s4 : space.s16 }, pages: { flexDirection: 'row', alignItems: 'center', marginLeft: -space.s12 }, dots: { flexDirection: 'row', gap: space.s8 }, dot: { ...sizes.dotPage, backgroundColor: tone.hair }, dotOn: { backgroundColor: c.ink },
}));
