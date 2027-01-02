// The workout. Person and cues side by side from the first second. Then the person steps into the corner and the cues take the width;
// a tap brings either one back. The set, the numbers and the button are at the foot and never move.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { callOutAt, slowFor, slowLength, useLiveCoach } from '../../whole/areas/people/live';
import { warmAgain, warmNow, warmUpFor } from '../../whole/areas/workout/moves';
import { useKept } from '../../whole/areas/workout/Reading';
import { answerFor } from '../../whole/core/care';
import { shortDate, shortDay } from '../../whole/core/dates';
import { cuesFor, lastTime, nameOf, sayAmount, sayLoad, saySet, setsDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { lifeFor } from '../shared/training/life';
import { useCues } from '../shared/training/useCues';
import { Captions, Over, Talk, useWalkThrough } from '../stage/Live';
import { CueList, OneCue } from './Cues';
import { fitIn } from './fit';
import { Amounts } from './Pair';
import { Big, fitted, Line, Log, PartNames, partsOf, Steady, Ticks, Top, Word } from './parts';
import { Stand, useSeam } from './Stand';
import { k, sizes, tone } from './tokens';
import { WarmUp } from './WarmUp';

export function Workout(_: { p: Params }) {
  const t = useTraining({ anyOrder: true }), { s, home, go } = useForm(), { showing } = useSpot(), [kept] = useKept(), { live, paused, held, resume } = t;
  // Coming back to a paused workout carries on with it.
  useEffect(() => { if (showing && paused && !held) resume(); }, [held, paused, resume, showing]);
  if (!live) { const hold = s.profile.onHold; return <Alone title={hold ? 'Check with a doctor first' : 'No workout is open'} line={hold ? 'One of your health answers means it is safest to ask before you start. Your plan waits for you.' : 'Start one from Today or your plan.'} foot={<>{hold ? <Button testID="to-hold" label="What to do" onPress={() => go('safety')} /> : null}<Button kind={hold ? 'quiet' : 'main'} testID="to-today" label="Go to Today" onPress={() => home('today')} /></>} />; }
  if (!t.move) return <Alone title="That’s every set" line={`${setsDone(live)} sets in ${t.elapsed}.`} id={live.moves.at(-1)!.id} top={<Track t={t} />} foot={<Button testID="finish" label="Finish" onPress={t.finish} />} />;
  return warmNow(s, kept.skips) ? <WarmUp t={t} onPause={() => { t.pause(); go('pause'); }} /> : <Doing t={t} />;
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
  const { s, go, set, coach: openCoach } = useForm(), styles = useStyles(), { short, roomy, narrow } = useLook(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { width, seam, gap, edge } = useSeam(), live = t.live!, m = t.move!, name = nameOf(m.id), { resting, hold } = t, units = s.profile.units, fresh = live.set === 0;
  const slow = t.timed ? null : slowFor(m.id), long = slowLength({ reps: t.draft.reps, slow }), pace = usePace(`${m.key}-${live.set}-${live.phase}`, !t.paused && !t.held && !resting, long);
  const coach = useLiveCoach({ ...(resting ? { ready: t.rest.skip } : { log: () => t.log() }), ...(slow && !resting ? { pace: pace.start } : null) }), walk = useWalkThrough(coach, m.id), walking = !!coach.walk, [was, setWas] = useState(false), [ways, setWays] = useState(false), [put, setPut] = useState<string | null>(null), [low, setLow] = useState(190);
  const turns = useTurns(m.id, m.key, t.held || t.paused || resting || walking || pace.sec !== null || hold.on), { showPerson } = turns; useEffect(() => { if (walking) showPerson(); }, [walking]); // eslint-disable-line react-hooks/exhaustive-deps
  /* ---------------- called out while it counts ---------------- */
  const count = pace.sec !== null ? { set: { reps: t.draft.reps, slow }, at: pace.sec } : hold.on ? { set: { secs: t.draft.secs }, at: (t.draft.secs ?? 0) - hold.left } : null, call = count ? callOutAt(count.set, count.at) : null, said = call?.words ?? null, heard = useRef<string | null>(null), { callOut } = coach; if (said) heard.current = said; if (!count) heard.current = null;
  useEffect(() => { if (call) callOut(call); }, [count?.at, said]); // eslint-disable-line react-hooks/exhaustive-deps

  const big = resting || turns.person || !!count, h = Math.max(short ? k.liveLeast : 150, height - top - k.row - k.track - low), side = roomy || short ? k.cornerRoomy : narrow ? k.cornerNarrow : k.corner, corner = { x: edge, y: space.s8, w: side, h: side, r: k.cornerRound };
  const [row, setRow] = useState<{ id: string; x: number; y: number } | null>(null), lies = fitIn(m.id, width, h, seam, { band: bandFor(h) }).way === 'lie', answer = answerFor(s, m.id), misfit = fresh && !resting && (answer.is === 'never' || answer.is === 'rather') ? answer.why : null, last = lastTime(s, m.id);
  const ended = (coach.ended === 'time' || coach.ended === 'offline') && !coach.on && put !== coach.ended ? coach.line : null, room = width - seam - gap - edge, type = fitted(name, roomy && lies ? width - edge * 2 : room, sizes.name.fontSize * (roomy ? k.big : 1)), cues = cuesFor(s, m.id).filter((x) => !x.hidden);
  const naming = <><Big as={{ fontSize: type, lineHeight: type * 1.1, letterSpacing: -type / 32 }} cap={1} accessibilityRole="header">{name}</Big>{roomy && h < 150 ? null : <PartNames id={m.id} show={roomy ? 'short' : 'all'} onRow={(end) => setRow((was) => (was && was.id === m.id && was.x === end.x && was.y === end.y ? was : { id: m.id, ...end }))} />}</>;
  const words = { left: edge, right: roomy && lies ? edge : seam + gap }, other = { right: edge, width: seam - edge - space.s8 };
  const most = roomy ? (short ? 1 : 2) : short ? 2 : lies ? 3 : 4, life = short || roomy ? null : <View testID="life"><Txt role="caption" tone="soft">Helps with</Txt><Txt role="bodyStrong" tone="action">{lifeFor(s, m.id).words}</Txt></View>;

  return <View testID="workout" style={styles.page}>
    <Top><Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={() => { t.pause(); go('pause'); }} style={styles.time}><View style={styles.stops}><View style={styles.stop} /><View style={styles.stop} /></View><Ticks as={sizes.time}>{t.elapsed}</Ticks></Tap></Top>
    <Track t={t} />
    <View style={{ height: h }}>
      <Stand mirror={!resting} tint={resting ? tone.rest : tone.work} fill={resting ? tone.restFull : tone.today} id={m.id} w={width} h={h} band={bandFor(h)} small={big ? null : corner} onSmall={turns.showPerson} onTap={resting || count ? undefined : turns.showCues} tapLabel={`Show every cue for ${name}`} playing={!t.paused && !t.held} full={resting ? t.rest.share : hold.on ? hold.left / Math.max(1, t.draft.secs ?? 1) : undefined} muscle={resting || count ? undefined : partsOf(m.id)[0]} to={big && row?.id === m.id && !roomy ? { x: edge + row.x, y: space.s8 + row.y } : null} />
      {resting ? <Rest key={`${m.key}-${live.set}`} t={t} h={h} lies={lies} />
        : count ? <View style={[styles.words, words]}><Txt role="bodyStrong" tone="soft">{hold.on ? 'Hold' : `Rep ${Math.min(t.draft.reps ?? 1, Math.floor((pace.sec ?? 0) / (slow ? slow.down + slow.up : 1)) + 1)} of ${t.draft.reps}`}</Txt><Big as={hold.on ? (narrow ? sizes.clockNarrow : sizes.clock) : sizes.totalNarrow} cap={1.1} digits>{hold.on ? `${hold.left}` : heard.current ?? 'Ready'}</Big><Txt>{hold.on ? call?.long ?? 'seconds left' : `${slow!.down} seconds down, ${slow!.up} up`}</Txt>{hold.on ? null : <Word testID="pace-stop" label="Stop counting" onPress={pace.stop} />}</View>
        : big ? <><Arrive key={`${m.key}-words`} fast rise={0} side={-24} style={[styles.words, words]}><Steady to={k.words}><View>{naming}</View>
          {misfit ? <View style={styles.misfit}><Txt tone="care">{`${misfit}.`}</Txt><Word testID="swap-misfit" icon="repeat" label="Swap it" onPress={() => go('change', { part: 'swap' })} /></View> : answer.is === 'help' && answer.help ? <Txt tone="care" style={styles.under}>{answer.help}</Txt> : null}
          <Tap testID="peek" label={`Every cue. ${cues[0]?.text ?? ''}`} onPress={turns.showCues} style={styles.peek}>{((short && roomy) || h < 150 ? [] : cues.slice(0, misfit ? 1 : most)).map((x) => <Txt key={x.text}>{x.text}</Txt>)}</Tap></Steady></Arrive>
          {life ? <View pointerEvents="none" style={lies ? [styles.words, other] : [styles.atFoot, words]}>{life}</View> : null}</>
        : roomy && short && coach.on ? <View testID="cues" style={[styles.close, { left: edge + side + gap, right: edge }]}><Steady to={1.2}><Txt role="sectionTitle" accessibilityRole="header">{name}</Txt><OneCue id={m.id} lit={coach.walk?.cue ?? undefined} /></Steady></View>
        : <><View style={[styles.beside, { left: edge + side + gap, right: edge, height: side, top: space.s8 }]}><Steady to={short ? 1.2 : k.cue}><Txt role={short && roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header">{name}</Txt><PartNames id={m.id} show={roomy ? 'short' : 'all'} /></Steady></View>
          <Arrive key={`${m.key}-cues`} side={seam / 2} rise={0} style={[styles.scroll, { top: side + space.s16 }]}><ScrollView testID="cues" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: edge, paddingBottom: space.s24 }}>
            <CueList id={m.id} lit={coach.walk?.cue ?? undefined} />
            <View style={styles.log}>{last ? <Line first testID="last-time" icon="clock" title="Last time" sub={`${shortDay(last.date)}, ${shortDate(last.date)}`} open={was} onPress={() => setWas(!was)} /> : null}{was && last ? <View style={styles.logged}><Log heads={['Then', 'Today']} id={m.id} sets={last.sets} than={m.sets} units={units} now={live.set} /></View> : null}
              <Line first={!last} testID="change-set" icon="repeat" title="Swap or change it" onPress={() => go('change')} /><Line testID="ways" icon="message-circle" title="Get coached" open={ways} onPress={() => setWays(!ways)} />
              {ways ? <>{!coach.on ? <Line testID="go-live" icon="mic" title="Talk with Coach" sub="On this screen, out loud" onPress={() => { turns.showPerson(); coach.start(); }} /> : null}{walk.can && !walking ? <Line testID="talk-me" icon="volume-2" title="Talk me through it" onPress={walk.start} /> : null}{slow ? <Line testID="pace" icon="timer" title="Count slow reps" sub={`${slow.down} seconds down, ${slow.up} up`} onPress={pace.start} /> : null}<Line testID="type-coach" icon="pencil" title="Type to Coach" onPress={() => openCoach(true)} /></> : null}
              {!live.at && fresh && warmUpFor(s, live.moves).length ? <Line testID="go-warm" icon="footprints" title="Warm up first" onPress={() => set(warmAgain)} /> : null}</View>
          </ScrollView></Arrive></>}
    </View>
    <View onLayout={(e) => { const n = Math.round(e.nativeEvent.layout.height); if (n) setLow(n); }} style={[styles.foot, { paddingBottom: bottom }]}>
      {walking ? <Captions coach={coach} brief={short} /> : coach.on ? <Talk coach={coach} brief={short} /> : ended ? <Over line={ended} onClose={() => setPut(coach.ended)} /> : null}
      <Controls t={t} />
    </View>
  </View>;
}
const bandFor = (h: number) => Math.round(Math.max(k.bandShort, Math.min(k.bandMost, h * 0.43)));
/** The part that never moves: which set, its numbers on both sides of the seam, and the button. */
function Controls({ t }: { t: Training }) {
  const { s } = useForm(), styles = useStyles(), { roomy, short } = useLook(), { edge } = useSeam(), live = t.live!, m = t.move!, units = s.profile.units, last = lastTime(s, m.id)?.sets[live.set], [timed, setTimed] = useState(false), { hold } = t, key = `${m.key}-${live.set}`, n = live.set + 1;
  useEffect(() => { setTimed(false); }, [key]);
  return <View testID="controls" style={[styles.controls, { paddingHorizontal: edge }]}>
    <View style={styles.row}><Steady to={k.big}><Txt role="bodyStrong" numberOfLines={1} style={styles.grow}>{`Set ${n} of ${m.sets.length}`}</Txt></Steady>{last && !roomy ? <Txt role="meta" tone="soft" numberOfLines={1}>{`Last time ${saySet(last, m.id, units)}`}</Txt> : roomy ? null : <Txt role="meta" tone="soft" numberOfLines={1}>{t.loaded && !t.draft.load ? 'Start light' : 'First time'}</Txt>}</View>
    <Amounts id={m.id} set={t.draft} onChange={t.change} off={hold.on} loaded={t.loaded} />
    {t.resting ? <Button testID="skip-rest" label={roomy ? 'Start' : `Start set ${n}`} spoken={`Start set ${n}`} onPress={t.rest.skip} style={short ? styles.tight : undefined} />
      : t.timed && hold.on ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={hold.stop} />
      : t.timed && !timed ? <View style={styles.two}><Button fill testID="hold-start" label={roomy ? 'Start' : 'Start the timer'} onPress={() => { setTimed(true); hold.start(); }} /><Button fill kind="quiet" testID="log" label={`Log set ${n}`} onPress={() => t.log()} /></View>
      : <Button testID="log" icon="check" label={`Log set ${n}`} spoken={`Log set ${n}, ${sayAmount(t.draft)}${t.draft.load ? `, ${sayLoad(t.draft, m.id, units)}` : ''}`} onPress={() => t.log()} style={short ? styles.tight : undefined} />}
  </View>;
}

/** Between sets: the time large, then the cues of what comes next, one at a time. The set and its weight stay at the foot, ready to change. */
function Rest({ t, h, lies }: { t: Training; h: number; lies: boolean }) {
  const { s, go } = useForm(), styles = useStyles(), { narrow, roomy, short } = useLook(), { seam, gap, edge } = useSeam(), live = t.live!, m = t.move!, units = s.profile.units, fresh = live.set === 0, cues = useCues(m.id), many = cues.list.length;
  const done = live.moves.filter((x) => live.done[x.key]?.length), lately = fresh ? done.filter((x) => x.key !== m.key).at(-1) ?? done.at(-1) : m, just = lately ? live.done[lately.key]?.at(-1) : undefined, step = (by: number) => cues.pick((cues.at + by + many) % many);
  const clock = <View><Txt role="bodyStrong" tone="soft">Rest</Txt><Ticks testID="rest-time" as={narrow || roomy ? sizes.clockNarrow : sizes.clock} cap={1.1}>{t.rest.words}</Ticks><View style={styles.more}><Word testID="less-rest" tone="ink" label="−15" spoken="15 seconds less" disabled={t.rest.left < 16_000} onPress={() => t.rest.more(-15)} /><Word testID="more-rest" tone="ink" label="+30 sec" spoken="30 more seconds of rest" onPress={() => t.rest.more(30)} /></View></View>;
  const card = <View>{fresh ? <View testID="rest-next"><Txt role="meta" tone="soft">Next</Txt><Txt role="sectionTitle">{nameOf(m.id)}</Txt><PartNames id={m.id} /></View> : null}
    {cues.text ? <View style={fresh ? styles.cueNext : undefined}><Arrive key={cues.at} fast rise={0} side={14}><View testID="rest-cue" accessibilityLiveRegion="polite" style={roomy || short ? undefined : sizes.restPage}><Txt role={fresh || roomy || short ? 'body' : 'sectionTitle'}>{cues.text}</Txt></View></Arrive>
      {many > 1 ? <View style={styles.pages}><IconButton bare icon="chevron-left" testID="rest-back" label="The cue before" onPress={() => step(-1)} /><View style={styles.dots}>{cues.list.map((x, i) => <View key={x} style={[styles.dot, i === cues.at && styles.dotOn]} />)}</View><IconButton bare icon="chevron-right" testID="rest-more" label="The next cue" onPress={() => step(1)} /></View> : null}</View> : null}</View>;
  const fix = just && lately && !roomy && !short ? <View><Txt role="meta" tone="soft">{`You did ${saySet(just, lately.id, units)}`}</Txt><Word testID="fix-set" label="Fix it" spoken="Fix the set you just did" onPress={() => go('change', { part: 'sets' })} /></View> : null;
  const right = { left: seam + gap, right: edge }, split = lies && !(roomy && !short);
  return <Steady to={short ? 1.15 : k.big}><View pointerEvents="box-none" style={[styles.words, split ? { left: edge, width: seam - edge } : right, split ? null : { height: h }]}>{clock}{split ? fix : <><View style={styles.card}>{card}</View>{fix ? <View style={styles.fix}>{fix}</View> : null}</>}</View>{split ? <View style={[styles.words, right]}>{card}</View> : null}</Steady>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, time: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, paddingRight: space.s16 }, stops: { flexDirection: 'row', ...sizes.stops }, stop: { ...sizes.stop, backgroundColor: c.ink },
  track: { height: k.track, flexDirection: 'row', ...sizes.groupGap }, group: { flexBasis: 0, flexDirection: 'row', alignItems: 'center', ...sizes.markGap, height: k.track - space.s4 }, mark: { flex: 1, ...sizes.mark, backgroundColor: tone.hair }, markDone: { backgroundColor: c.action }, markNow: { backgroundColor: c.ink },
  words: { position: 'absolute', top: space.s8 }, under: { marginTop: space.s8 }, misfit: { marginTop: space.s8 }, peek: { marginTop: space.s12, gap: space.s12 }, atFoot: { position: 'absolute', bottom: space.s8 }, beside: { position: 'absolute', justifyContent: 'center' }, close: { position: 'absolute', top: space.s4, bottom: 0 }, scroll: { position: 'absolute', left: 0, right: 0, bottom: 0 }, log: { marginTop: space.s8 },
  foot: { gap: space.s12, backgroundColor: c.page, paddingTop: space.s12 }, controls: { gap: short ? space.s8 : space.s12 }, row: { flexDirection: 'row', alignItems: 'center' }, two: { flexDirection: 'row', gap: space.s12 }, tight: { minHeight: size.target },
  more: { flexDirection: 'row', gap: space.s20 }, logged: { paddingBottom: space.s8 }, cueNext: { marginTop: space.s12 }, fix: { position: 'absolute', bottom: space.s16, left: 0, right: 0 }, card: { marginTop: short ? space.s4 : space.s16 }, pages: { flexDirection: 'row', alignItems: 'center', marginLeft: -space.s12 }, dots: { flexDirection: 'row', gap: space.s8 }, dot: { ...sizes.dotPage, backgroundColor: tone.hair }, dotOn: { backgroundColor: c.ink },
}));
