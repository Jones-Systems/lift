// Doing the workout. What to look at changes in the middle; the set, the weight and the button never move.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { allDone, countSets, cuesFor, endRest, logSet, markSeen, nameOf, pause, plural, resume, setDraft, setsDone } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { helpFor } from '../../core/care';
import { useForm } from '../../core/store';
import type { Live } from '../../core/types';
import { Button, Empty, Icon, Note, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { CoachButton } from '../../Shell';
import { shows } from '../account';
import { slowFor, useLiveCoach } from '../people/live';
import { Mark, usePartColors } from '../colors/Mark';
import { partOf, sayParts, countParts } from '../colors/keep';
import { sizes as colorSizes } from '../colors/tokens';
import { CheckInSpot } from './CheckInSpot';
import { callSet, callSince, countAt, LEAD, nextCall, phaseAt, shownAt, type Count } from './calls';
import { LiveBand, LiveButton, PaceRail, picksOf, useEnding, useTalk, WalkRail } from './Live';
import { canWarm, firstTry, notToday, takesWeight, WARM, warmAgain, warmMinutes, warmNext, warmNow, warmOver, warmUpFor } from './moves';
import { Panel } from './Panel';
import { clock, Fitted, useNow } from './parts';
import { CheckBody, CueHead, CueLines, HoldHead, PaceHead, RestBody, RestHead, useEndWarm, useKept, WalkHead, WarmHead } from './Reading';
import { Stage, type StageMode } from './Stage';
import { LONG, sizes, WORDY } from './tokens';

/** How long "Done" stays large after a count. */
const DONE = 3000;

export function Workout() {
  const { s, home } = useForm(), styles = useStyles(), { top, showing } = useSpot();
  if (s.live) return <Fitted><Under live={s.live} /></Fitted>;
  // Under the finish there is nothing to say.
  if (!showing) return <View testID="workout" style={styles.stage} />;
  return <View testID="workout" style={[styles.stage, styles.none, { paddingTop: top }]}>{s.profile.onHold ? <><Note kind="care" icon="shield-check" title="Check with a doctor first">One of your health answers means it is safest to ask before you start. Your plan waits for you.</Note><Button label="Go to Today" onPress={() => home('today')} /></>
    : <Empty title="No workout is open" action="Go to Today" onAction={() => home('today')}>Start one from Today or your plan.</Empty>}</View>;
}

function Under({ live }: { live: Live }) {
  const { s, set, go, hush, change } = useForm(), { finish } = useWorkout(), styles = useStyles(), { top, showing } = useSpot(), { short, narrow, roomy, scale } = useLook(), tiny = short && narrow, [kept, keep] = useKept();
  const held = !!s.nav.sheet || s.nav.coach, paused = live.pausedAt !== null, now = useNow(showing && !paused), away = live.pausedAt ?? now, done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)], slot = `${m.key}-${live.set}`, count = setsDone(live);

  // Coming back from a pause, by any way, starts both clocks again. A new one that comes while nothing covers the
  // workout was asked for out loud, so it opens the pause sheet as the button does. Undo can bring an old pause back, and that one is over.
  const facing = showing && !held, { pausedAt } = live, ran = useRef(false), met = useRef(new Set<number>());
  useEffect(() => { if (pausedAt !== null) { if (facing) { if (ran.current && !met.current.has(pausedAt)) go('pause'); else set((f) => resume(f, Date.now())); } met.current.add(pausedAt); } ran.current = facing && pausedAt === null; }, [facing, pausedAt, go, set]);
  // A rest that has run out moves on by itself. Nothing is logged for anyone.
  const over = live.phase === 'rest' && live.restEnds !== null && !paused && now >= live.restEnds;
  useEffect(() => { if (over && !held) { haptic('medium'); set(endRest); } }, [over, held, set]);
  // A first weight starts from something light to try, once, so nobody faces an empty number.
  const unsure = !done && !!m.find && takesWeight(m.id) && live.draft.load === null && !kept.tried.includes(m.key);
  useEffect(() => { if (unsure) { keep({ tried: [...kept.tried, m.key] }); set((f) => setDraft(f, { load: firstTry(m.id) })); } }, [unsure, keep, kept.tried, m.key, m.id, set]);

  // A hold, or slow reps counted together. One clock for the screen, the coach and the person.
  // Asked out loud, the coach does these the way this screen does them. Each is left out while it makes no sense.
  const warm = warmNow(s, kept.skips), moving = !done && !warm && live.phase === 'move', asked = useRef({ log: () => {}, ready: () => {}, pace: () => {} }), spoken = { ...(moving && { log: () => asked.current.log() }), ...(!done && !moving && { ready: () => asked.current.ready() }), ...(moving && live.draft.reps && slowFor(m.id) && { pace: () => asked.current.pace() }) };
  const coach = useLiveCoach(spoken), talk = useTalk(coach), { ending, close, start } = useEnding(coach), [hold, setHold] = useState<Count | null>(() => (kept.count ? { slot, kind: kept.count.kind, from: Date.now() - (LEAD + kept.count.secs) * 1000 } : null)), [timed, setTimed] = useState(''), [finished, setFinished] = useState(0);
  const holdOn = hold?.slot === slot && live.phase === 'move' ? hold : null, pacing = holdOn?.kind === 'slow', calls = callSet(holdOn?.kind ?? 'hold', m.id, live.draft), at = holdOn ? countAt(holdOn, calls, Math.max(now, holdOn.from)) : null, ready = at?.ready ?? 0, left = at?.left ?? 0, full = !!at?.full;
  const started = !!kept.count; useEffect(() => { if (started) keep({ count: undefined }); }, [started, keep]);
  const voice = useRef(coach); voice.current = coach; const callsNow = useRef(calls); callsNow.current = calls;
  const secs = at && !at.ready ? at.secs : -1, heard = useRef(-1);
  useEffect(() => { const call = secs < 0 ? null : callSince(callsNow.current, Math.max(heard.current, secs - 2), secs); heard.current = secs; if (call) { haptic('medium'); voice.current.callOut(call); } }, [secs]);
  useEffect(() => { if (!full) return; haptic('success'); if (!pacing) setTimed(slot); setFinished(Date.now()); setHold(null); }, [full, pacing, slot]);
  useEffect(() => { if (held || paused || !showing) { setHold(null); setFinished(0); } }, [held, paused, showing]);
  const begin = (kind: Count['kind']) => { coach.stopWalk(); setFinished(0); setHold({ slot, kind, from: Date.now() }); };
  const stop = () => { if (at && !at.ready && at.secs > 0 && !pacing) { const held = at.secs; set((f) => setDraft(f, { secs: held })); setTimed(slot); } setHold(null); };
  const shown = at ? shownAt(calls, at) : finished && now - finished < DONE && live.phase === 'move' ? { words: 'Done', note: '' } : null;

  // One ending: once the last set is logged, in any way, the finish opens. Skipping past the end stops here first, as there may be something to correct.
  const last = live.moves[live.moves.length - 1], whole = done && (live.done[last.key]?.length ?? 0) >= last.sets.length;
  useEffect(() => { if (whole && showing && !held) { hush(); finish(); } }, [whole, showing, held, hush, finish]);
  const settle = () => { haptic('success'); setTimed(''); setHold(null); setFinished(0); }, log = () => { settle(); set((f) => logSet(f, Date.now())); };

  // The warm-up comes first. Each movement moves on by itself, and starting the set ends it. Nothing in it is logged.
  const list = canWarm(live) ? warmUpFor(s, live.moves) : [], warmId = warm?.now.id ?? '', [spent, setSpent] = useState({ id: '', ms: 0 }), used = spent.id === warmId ? spent.ms : 0, warmLeft = Math.max(0, WARM * 1000 - used), running = !!warm && !coach.walk && showing && !held && !paused;
  useEffect(() => { if (!running) return undefined; let was = Date.now(); const timer = setInterval(() => { const at = Date.now(), by = at - was; was = at; setSpent((x) => ({ id: warmId, ms: (x.id === warmId ? x.ms : 0) + by })); }, 250); return () => clearInterval(timer); }, [running, warmId]);
  const nextWarm = useCallback(() => { if (!warm) return; haptic('medium'); if (warm.at + 1 >= warm.of) { keep({ skips: 0 }); set(warmOver); } else set((f) => warmNext(f, warmId)); }, [warm, warmId, keep, set]);
  useEffect(() => { if (running && !warmLeft) nextWarm(); }, [running, warmLeft, nextWarm]);
  const endWarm = useEndWarm(), nextWords = warm && warm.at + 1 < warm.of ? 'Next warm-up movement' : 'Warm-up done';

  const why = !done && live.phase === 'move' && !kept.keep.includes(m.key) && !live.done[m.key]?.length ? notToday(s, m.id) : null, help = done ? null : helpFor(s, m.id);
  const cues = cuesFor(s, m.id).filter((x) => !x.hidden), lines = cues.map((x) => x.text), walk = coach.walk && coach.walk.id === m.id && !holdOn && !done ? coach.walk : null, steps = walk ? walk.of - 2 : 0, step = walk ? Math.min(steps, Math.max(1, walk.step)) : 0, lit = walk?.cue ? lines.indexOf(walk.cue) : null;
  const mode: StageMode = walk ? 'walk' : warm ? 'warm' : live.phase === 'rest' ? 'rest' : pacing ? 'pace' : holdOn ? 'hold' : why ? 'check' : 'cues';
  // Talking someone through a movement shows it to them too, so the set opens on its cues afterwards.
  const walking = !!walk; useEffect(() => { if (walking) set((f) => markSeen(f, m.key)); }, [walking, m.key, set]);
  const walkMe = () => { setHold(null); if (!coach.on) start(); coach.startWalk(m.id); };
  // By itself before the first set, only for someone who turned that on, and never again once they ended the talking.
  const told = `talked-${m.key}`, auto = s.prefs.spoken && mode === 'cues' && !live.set && showing && !held && !coach.ended && !live.seen.includes(told) && coach.canWalk(m.id), walkNow = useRef(walkMe); walkNow.current = walkMe;
  useEffect(() => { if (auto) { set((f) => markSeen(f, told)); walkNow.current(); } }, [auto, told, set]);
  // A link can open live coaching for the very first time. Then the short guide comes first, as it does for a person.
  const guide = coach.on && !coach.guideSeen && showing && !held, guided = useRef(false), guideOpen = s.nav.sheet?.name === 'live-guide'; useEffect(() => { if (guideOpen) guided.current = true; else if (guide && !guided.current) { guided.current = true; go('live-guide'); } }, [guide, guideOpen, go]);
  const band = !done && (coach.on || ending || !!holdOn || !!shown), next = at && holdOn?.kind === 'hold' ? nextCall(calls, at.secs) ?? 'Nearly there' : null, slow = slowFor(m.id), more = band && (!!walk || (!shown && !talk.held && (picksOf(coach).length > 0 || (tiny && (coach.line?.length ?? 0) > LONG.said)))), few = (short || roomy) && band;
  // Words can be heard wrong, so a set logged by voice is said on the screen and can be undone.
  asked.current = { log: () => { settle(); change(`Logged set ${live.set + 1} of ${nameOf(m.id).toLowerCase()}.`, (f) => logSet(f, Date.now())); }, ready: () => { if (warm) endWarm(); else set(endRest); }, pace: () => begin('slow') };
  // A count takes over from a walk-through, however it began.
  const both = !!holdOn && !!coach.walk; useEffect(() => { if (both) voice.current.stopWalk(); }, [both]);
  const warmTap = warm ? <Tap testID="warm-next" label={nextWords} onPress={nextWarm} style={[styles.warmRound, !few && styles.warmCorner]}><Icon name={warm.at + 1 < warm.of ? 'chevron-right' : 'check'} /></Tap> : null;
  const ways = { id: m.id, onWalk: coach.canWalk(m.id) ? walkMe : undefined, onPace: slow && live.draft.reps ? () => begin('slow') : undefined };
  const rest = live.restEnds === null ? 0 : Math.max(0, live.restEnds - away), level = mode === 'rest' ? rest / (live.restFor * 1000) : at ? (ready ? 1 : left / Math.max(1, at.goal)) : mode === 'warm' ? warmLeft / (WARM * 1000) : 0;
  const offers = !((m.find || roomy || help) && live.seen.includes(m.key)) && !short && !count && mode === 'cues' && live.at === 0 && !band, open = useCallback(() => { set((f) => pause(f, Date.now())); go('pause'); }, [set, go]);
  return <View testID="workout" style={styles.stage}>
    <View style={[styles.upper, { paddingTop: top }]}>
      {level ? <View pointerEvents="none" aria-hidden style={[styles.level, { height: `${Math.min(1, level) * 100}%` }]} /> : null}
      <View style={styles.bar}>
        <Tap testID="pause" label={`Pause. ${clock(away - live.startedAt)} so far`} onPress={open} style={styles.clock}><View style={styles.pause}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View><Txt role="bodyStrong" digits>{clock(away - live.startedAt)}</Txt></Tap>
        <View style={styles.barEnd}>{done ? null : <LiveButton coach={coach} onStart={start} />}
          <Button small kind="quiet" label="Change" spoken="Change this workout" testID="change" onPress={() => go('change')} style={styles.change} /><CoachButton small /></View>
      </View>
      <Trail live={live} />
      {done ? <View style={styles.end}><Txt role="display">{count ? 'That’s everything' : 'Nothing logged yet'}</Txt><Txt role="button">{count ? `${plural(count, 'set')} logged in ${live.name.toLowerCase()}.` : 'You skipped every movement. That’s all right.'}</Txt></View>
        : <Stage key={mode === 'warm' ? warmId : m.key} id={mode === 'warm' ? warmId : m.id} moveKey={m.key} mode={mode} held={held || paused || !showing}
          head={mode === 'warm' && warm ? <WarmHead warm={warm} /> : mode === 'rest' ? <RestHead left={rest} /> : mode === 'walk' ? <WalkHead at={step} of={steps}><WalkRail coach={coach} /></WalkHead> : mode === 'pace' && at ? <PaceHead rep={at.rep} of={live.draft.reps ?? 0} ready={ready} /> : mode === 'hold' ? <HoldHead ready={ready} left={left} brief={band} /> : mode === 'check' ? <Txt role="sectionTitle">{why?.why}</Txt> : few ? null : <CueHead {...ways} part={short ? 'walk' : undefined} />}
          peek={mode === 'warm' ? <><Txt role="caption">Warm-up</Txt><Txt role={short || scale > WORDY ? 'bodyStrong' : 'value'} digits testID="warm-clock">{clock(warmLeft + 999)}</Txt></> : mode === 'walk' || mode === 'pace' ? <><Txt role="caption">{live.phase === 'rest' ? 'Rest' : mode === 'pace' ? 'Rep' : 'Cues'}</Txt><Txt role={short || scale > WORDY ? 'bodyStrong' : 'sectionTitle'} digits>{live.phase === 'rest' ? clock(rest + 999) : mode === 'pace' ? `${at?.rep ?? 1} of ${live.draft.reps ?? 0}` : `${step} of ${steps}`}</Txt></> : mode === 'rest' || mode === 'hold' ? <><Txt role="caption">{mode === 'rest' ? 'Rest' : 'Hold'}</Txt><Txt role={short || scale > WORDY ? 'bodyStrong' : 'value'} digits>{mode === 'rest' ? clock(rest + 999) : `${ready || left}`}</Txt></> : <><Txt role="bodyStrong">Cues</Txt>{roomy || short || !shows(s.prefs, 'cue-corner') ? null : <Txt role="caption" numberOfLines={scale > WORDY ? 2 : 3}>{lines[0] ?? 'None showing'}</Txt>}</>}
          beside={few} rail={mode === 'walk' ? <WalkRail coach={coach} /> : mode === 'pace' ? <PaceRail onStop={stop} /> : mode === 'warm' && few ? warmTap : null} talk={talk.can && coach.on && mode !== 'check' ? talk.stage : undefined} phase={pacing && holdOn ? () => phaseAt(callsNow.current, holdOn.from, Date.now()) : undefined}
          note={mode === 'warm' && warm ? <WarmHead warm={warm} big /> : mode === 'cues' && !live.set && help ? <Txt role={short || roomy ? 'caption' : 'bodyStrong'} tone="action">{help}</Txt> : null}
          peekLabel={mode === 'warm' ? `Warm-up, ${Math.ceil(warmLeft / 1000)} seconds left. Show how it’s done` : mode === 'rest' ? 'Back to your rest' : mode === 'hold' ? 'Back to the timer' : `Show your cues. ${lines[0] ?? ''}`}>
          {mode === 'warm' && warm ? <View style={styles.warm}><Txt tone="soft">{warm.now.why}</Txt><CueLines lines={cuesFor(s, warmId).filter((x) => !x.hidden).map((x) => x.text)} on={null} brief={band} /></View> : mode === 'rest' ? <RestBody live={live} brief={band} /> : mode === 'check' && why ? <CheckBody live={live} choose={why.choose} brief={band} /> : <>{m.find && !live.set && mode === 'cues' ? <View style={styles.find} testID="find"><Txt role="bodyStrong">{`Let’s find your weight. Try ${live.draft.load ? 'this light one' : 'it with no weight'} first, then tell us how it felt.`}</Txt></View> : help && !live.set && mode === 'cues' ? <View style={styles.find} testID="help"><Txt role="bodyStrong" tone="action">{help}</Txt></View> : null}<CueLines lines={lines} on={lit} brief={band} />{(short || few) && mode === 'cues' ? <CueHead {...ways} part={few ? undefined : 'rest'} /> : null}</>}
        </Stage>}
      {!warm || mode !== 'warm' || few ? null : short ? warmTap : <View style={styles.offers}><Button small kind="quiet" testID="warm-next" label={warm.at + 1 < warm.of ? 'Next' : 'Done'} spoken={nextWords} onPress={nextWarm} style={styles.offer} /></View>}
      {offers ? <View style={styles.offers}>{list.length && !live.seen.includes('warm-up') ? <Button small kind="quiet" icon="activity" testID="warm-offer" label={scale > WORDY ? 'Warm up' : `Warm up, ${warmMinutes(list)} min`} onPress={() => set(warmAgain)} style={styles.offer} /> : null}{roomy ? null : <CheckInSpot brief={scale > WORDY} />}</View> : null}
      {band ? <LiveBand coach={coach} talk={talk} call={shown} next={next} more={more} onClose={close} /> : null}
    </View>
    {done ? <End count={count} planned={countSets(live.moves)} onFinish={finish} /> : <Panel live={live} holding={holdOn && !pacing ? left : null} timed={timed === slot} warming={!!warm} brief={band} fold={(more && (short || roomy)) || (band && tiny && nameOf(m.id).length > LONG.name)} onLog={log} onStart={warm ? endWarm : () => set(endRest)} onHold={() => begin('hold')} onStop={stop} />}
  </View>;
}
function End({ count, planned, onFinish }: { count: number; planned: number; onFinish: () => void }) {
  const styles = useStyles(), { bottom } = useSpot(), { go } = useForm();
  return <View style={[styles.endPanel, { paddingBottom: bottom }]}>{count ? <Txt>{count < planned ? `${count} of ${planned} sets. Every one of them counts.` : 'Every set is logged.'}</Txt> : null}<Button label={count ? 'Finish' : 'Close the workout'} testID="finish" onPress={onFinish} />{count ? <Button kind="quiet" icon="pencil" label="Correct a set" onPress={() => go('change', { part: 'sets' })} /> : null}</View>;
}

/** One bar for each movement. Inside it, a small piece for each set fills as it is logged. */
function Trail({ live }: { live: Live }) {
  const styles = useStyles(), { go } = useForm(), { on } = usePartColors(), at = Math.min(live.at + 1, live.moves.length);
  if (on) return <PartTrail live={live} />;
  return <Tap testID="trail" label={`Movement ${at} of ${live.moves.length}. See the whole workout`} onPress={() => go('change', { part: 'all' })} style={styles.trail}>{live.moves.map((m, i) => { const n = live.done[m.key]?.length ?? 0;
    return <View key={m.key} style={[styles.part, i < live.at && n < m.sets.length && styles.past]}>{m.sets.map((_, x) => <View key={x} style={[styles.piece, i === live.at && styles.pieceNow]}><Fill on={n > x} /></View>)}</View>; })}</Tap>;
}
/** The same, in the colors of the body: one mark for each set, which fills as it is logged. */
function PartTrail({ live }: { live: Live }) {
  const styles = useStyles(), { go } = useForm(), { width, short, scale } = useLook(), { trail } = colorSizes, all = countSets(live.moves), at = Math.min(live.at + 1, live.moves.length), done = sayParts(countParts(live.moves.map((m) => ({ id: m.id, sets: live.done[m.key] ?? [] }))));
  // Every set has a mark on one line, however many there are.
  const room = (width - size.gutter * 2 - (live.moves.length - 1) * trail.between) / Math.max(1, all) - trail.gap, box = Math.max(trail.least, Math.min(short ? trail.mostShort : trail.most, Math.floor(room))) / Math.min(colorSizes.grow, scale);
  return <Tap testID="trail" label={`Movement ${at} of ${live.moves.length}.${done ? ` Sets done: ${done}.` : ''} See the whole workout`} onPress={() => go('change', { part: 'all' })} style={styles.partTrail}>{live.moves.map((m, i) => { const n = live.done[m.key]?.length ?? 0;
    return <View key={m.key} style={[styles.partMarks, i !== live.at && !n && styles.later]}>{m.sets.map((_, x) => <Mark key={x} part={partOf(m.id)} plan={n <= x} box={box} />)}</View>; })}</Tap>;
}
function Fill({ on }: { on: boolean }) {
  const styles = useStyles(), { calm } = useLook(), [at] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => { const run = Animated.timing(at, { toValue: on ? 1 : 0, duration: calm ? 1 : 500, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, on]);
  return <Animated.View style={[styles.fill, { width: at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />;
}

const useStyles = makeStyles(({ c, short, roomy }) => ({
  stage: { flex: 1, backgroundColor: c.stage }, none: { paddingHorizontal: size.gutter, justifyContent: 'center', gap: space.s16 }, upper: { flex: 1 }, level: { position: 'absolute', left: 0, right: 0, bottom: -size.radius, backgroundColor: c.stageDeep, ...sizes.level },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: space.s8, paddingRight: size.gutter }, barEnd: { flexDirection: 'row', gap: space.s8, alignItems: 'center' }, change: { backgroundColor: c.panel },
  clock: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12 }, pause: { flexDirection: 'row', ...sizes.pause }, pauseBar: { ...sizes.pauseBar, backgroundColor: c.ink },
  trail: { flexDirection: 'row', gap: space.s8, paddingHorizontal: size.gutter, paddingTop: short ? space.s4 : space.s8, paddingBottom: short ? space.s8 : space.s12 }, part: { flex: 1, flexDirection: 'row', gap: sizes.trail.gap, height: sizes.trail.height, borderRadius: sizes.trail.borderRadius, overflow: 'hidden' }, past: sizes.faint, piece: { flex: 1, backgroundColor: c.stageDeep }, pieceNow: { backgroundColor: c.onAction }, fill: { height: '100%', backgroundColor: c.action }, partTrail: { flexDirection: 'row', justifyContent: 'center', columnGap: colorSizes.trail.between, paddingHorizontal: size.gutter, paddingTop: space.s4, paddingBottom: space.s8 }, partMarks: { flexDirection: 'row', gap: colorSizes.trail.gap }, later: colorSizes.faint,
  warm: short || roomy ? { paddingRight: size.target } : {}, warmCorner: { position: 'absolute', right: size.gutter, bottom: space.s8 }, warmRound: { width: size.target, height: size.target, borderRadius: size.target / 2, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, find: { paddingBottom: space.s8 }, offers: { minHeight: sizes.offer, paddingHorizontal: size.gutter, paddingBottom: space.s8, flexDirection: 'row', flexWrap: 'wrap' as const, alignItems: 'flex-end' as const, justifyContent: 'center', gap: space.s8 }, offer: { backgroundColor: c.panel },
  end: { flex: 1, justifyContent: 'center', padding: size.gutter, gap: space.s8 }, endPanel: { backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, padding: size.gutter, gap: space.s12 },
}));
