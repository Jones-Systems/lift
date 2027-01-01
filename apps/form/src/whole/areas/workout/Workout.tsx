// Doing the workout. What to look at changes in the middle; the set, the weight and the button never move.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { allDone, countSets, cuesFor, endRest, logSet, nameOf, pause, plural, resume, setDraft, setsDone } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { helpFor } from '../../core/care';
import { useForm } from '../../core/store';
import type { Live } from '../../core/types';
import { Button, Empty, Icon, Note, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { CoachButton } from '../../Shell';
import { shows } from '../account';
import { CheckInSpot } from './CheckInSpot';
import { Wave } from './HandsFree';
import { canWarm, firstTry, notToday, takesWeight, WARM, warmAgain, warmMinutes, warmNext, warmNow, warmOver, warmUpFor } from './moves';
import { Panel } from './Panel';
import { clock, Fitted, useNow } from './parts';
import { CheckBody, CueHead, CueLines, HoldHead, RestBody, RestHead, useEndWarm, useKept, useReader, WarmHead } from './Reading';
import { Stage, type StageMode } from './Stage';
import { sizes, WORDY } from './tokens';

/** Time to get down and settled before a hold begins to count. */
const LEAD = 5;

export function Workout() {
  const { s, home } = useForm(), styles = useStyles(), { top, showing } = useSpot();
  if (s.live) return <Fitted><Under live={s.live} /></Fitted>;
  // Under the finish there is nothing to say.
  if (!showing) return <View testID="workout" style={styles.stage} />;
  return <View testID="workout" style={[styles.stage, styles.none, { paddingTop: top }]}>{s.profile.onHold ? <><Note kind="care" icon="shield-check" title="Check with a doctor first">One of your health answers means it is safest to ask before you start. Your plan waits for you.</Note><Button label="Go to Today" onPress={() => home('today')} /></>
    : <Empty title="No workout is open" action="Go to Today" onAction={() => home('today')}>Start one from Today or your plan.</Empty>}</View>;
}

function Under({ live }: { live: Live }) {
  const { s, set, go, hush } = useForm(), { finish } = useWorkout(), styles = useStyles(), { top, showing } = useSpot(), { short, roomy, scale } = useLook(), [kept, keep] = useKept();
  const held = !!s.nav.sheet || s.nav.coach, paused = live.pausedAt !== null, now = useNow(showing && !paused), away = live.pausedAt ?? now, done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)], slot = `${m.key}-${live.set}`, count = setsDone(live);

  // Coming back from a pause, by any way, starts both clocks again.
  useEffect(() => { if (showing && !held && paused) set((f) => resume(f, Date.now())); }, [showing, held, paused, set]);
  // A rest that has run out moves on by itself. Nothing is logged for anyone.
  const over = live.phase === 'rest' && live.restEnds !== null && !paused && now >= live.restEnds;
  useEffect(() => { if (over && !held) { haptic('medium'); set(endRest); } }, [over, held, set]);
  // A first weight starts from something light to try, once, so nobody faces an empty number.
  const unsure = !done && !!m.find && takesWeight(m.id) && live.draft.load === null && !kept.tried.includes(m.key);
  useEffect(() => { if (unsure) { keep({ tried: [...kept.tried, m.key] }); set((f) => setDraft(f, { load: firstTry(m.id) })); } }, [unsure, keep, kept.tried, m.key, m.id, set]);

  const [hold, setHold] = useState<{ slot: string; from: number } | null>(null), [timed, setTimed] = useState(''), holdOn = hold?.slot === slot && live.phase === 'move' ? hold : null, goal = live.draft.secs ?? 0;
  const gone = holdOn ? Math.floor((now - holdOn.from) / 1000) : 0, ready = holdOn ? Math.max(0, LEAD - gone) : 0, left = Math.max(0, goal - Math.max(0, gone - LEAD)), full = !!holdOn && gone >= LEAD + goal;
  useEffect(() => { if (full) { haptic('success'); setTimed(slot); setHold(null); } }, [full, slot]);
  useEffect(() => { if (held || paused || !showing) setHold(null); }, [held, paused, showing]);
  const stop = () => { const secs = goal - left; if (secs > 0) { set((f) => setDraft(f, { secs })); setTimed(slot); } setHold(null); };

  // One ending: once the last set is logged, in any way, the finish opens. Skipping past the end stops here first, as there may be something to correct.
  const last = live.moves[live.moves.length - 1], whole = done && (live.done[last.key]?.length ?? 0) >= last.sets.length;
  useEffect(() => { if (whole && showing && !held) { hush(); finish(); } }, [whole, showing, held, hush, finish]);
  const log = () => { haptic('success'); setTimed(''); set((f) => logSet(f, Date.now())); };

  // The warm-up comes first. Each movement moves on by itself, and starting the set ends it. Nothing in it is logged.
  const warm = warmNow(s, kept.skips), list = canWarm(live) ? warmUpFor(s, live.moves) : [], warmId = warm?.now.id ?? '', [spent, setSpent] = useState({ id: '', ms: 0 }), used = spent.id === warmId ? spent.ms : 0, warmLeft = Math.max(0, WARM * 1000 - used), running = !!warm && showing && !held && !paused;
  useEffect(() => { if (!running) return undefined; let was = Date.now(); const timer = setInterval(() => { const at = Date.now(), by = at - was; was = at; setSpent((x) => ({ id: warmId, ms: (x.id === warmId ? x.ms : 0) + by })); }, 250); return () => clearInterval(timer); }, [running, warmId]);
  const nextWarm = useCallback(() => { if (!warm) return; haptic('medium'); if (warm.at + 1 >= warm.of) { keep({ skips: 0 }); set(warmOver); } else set((f) => warmNext(f, warmId)); }, [warm, warmId, keep, set]);
  useEffect(() => { if (running && !warmLeft) nextWarm(); }, [running, warmLeft, nextWarm]);
  const endWarm = useEndWarm(), nextWords = warm && warm.at + 1 < warm.of ? 'Next warm-up movement' : 'Warm-up done';

  const why = !done && live.phase === 'move' && !kept.keep.includes(m.key) && !live.done[m.key]?.length ? notToday(s, m.id) : null, help = done ? null : helpFor(s, m.id);
  const mode: StageMode = warm ? 'warm' : live.phase === 'rest' ? 'rest' : holdOn ? 'hold' : why ? 'check' : 'cues', lines = cuesFor(s, m.id).filter((x) => !x.hidden).map((x) => x.text), reader = useReader(lines, slot, s.prefs.spoken && mode === 'cues' && showing && !held);
  const rest = live.restEnds === null ? 0 : Math.max(0, live.restEnds - away), level = mode === 'rest' ? rest / (live.restFor * 1000) : mode === 'hold' ? (ready ? 1 : left / Math.max(1, goal)) : mode === 'warm' ? warmLeft / (WARM * 1000) : 0;
  const offers = !((m.find || roomy || help) && live.seen.includes(m.key)) && !short && !count && mode === 'cues' && live.at === 0, open = useCallback(() => { set((f) => pause(f, Date.now())); go('pause'); }, [set, go]);
  return <View testID="workout" style={styles.stage}>
    <View style={[styles.upper, { paddingTop: top }]}>
      {level ? <View pointerEvents="none" aria-hidden style={[styles.level, { height: `${Math.min(1, level) * 100}%` }]} /> : null}
      <View style={styles.bar}>
        <Tap testID="pause" label={`Pause. ${clock(away - live.startedAt)} so far`} onPress={open} style={styles.clock}><View style={styles.pause}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View><Txt role="bodyStrong" digits>{clock(away - live.startedAt)}</Txt></Tap>
        <View style={styles.barEnd}>{kept.listening ? <Tap testID="listening" label="Hands-free is on. See what you can say" onPress={() => go('hands-free')} style={styles.hear}><Wave /></Tap> : null}
          <Button small kind="quiet" label="Change" spoken="Change this workout" testID="change" onPress={() => go('change')} style={styles.change} /><CoachButton small /></View>
      </View>
      <Trail live={live} />
      {done ? <View style={styles.end}><Txt role="display">{count ? 'That’s everything' : 'Nothing logged yet'}</Txt><Txt role="button">{count ? `${plural(count, 'set')} logged in ${live.name.toLowerCase()}.` : 'You skipped every movement. That’s all right.'}</Txt></View>
        : <Stage key={warmId || m.key} id={warmId || m.id} moveKey={m.key} mode={mode} held={held || paused || !showing}
          head={warm ? <WarmHead warm={warm} /> : mode === 'rest' ? <RestHead left={rest} /> : mode === 'hold' ? <HoldHead ready={ready} left={left} /> : mode === 'check' ? <Txt role="sectionTitle">{why?.why}</Txt> : <CueHead id={m.id} reading={reader.on !== null} onPlay={reader.play} onStop={reader.halt} />}
          peek={warm ? <><Txt role="caption">Warm-up</Txt><Txt role={short || scale > WORDY ? 'bodyStrong' : 'value'} digits testID="warm-clock">{clock(warmLeft + 999)}</Txt></> : mode === 'rest' || mode === 'hold' ? <><Txt role="caption">{mode === 'rest' ? 'Rest' : 'Hold'}</Txt><Txt role={short || scale > WORDY ? 'bodyStrong' : 'value'} digits>{mode === 'rest' ? clock(rest + 999) : `${ready || left}`}</Txt></> : <><Txt role="bodyStrong">Cues</Txt>{roomy || short || !shows(s.prefs, 'cue-corner') ? null : <Txt role="caption" numberOfLines={scale > WORDY ? 2 : 3}>{lines[0] ?? 'None showing'}</Txt>}</>}
          note={warm ? <WarmHead warm={warm} big /> : mode === 'cues' && !live.set && help ? <Txt role={short || roomy ? 'caption' : 'bodyStrong'} tone="action">{help}</Txt> : null}
          peekLabel={warm ? `Warm-up, ${Math.ceil(warmLeft / 1000)} seconds left. Show how it’s done` : mode === 'rest' ? 'Back to your rest' : mode === 'hold' ? 'Back to the timer' : `Show your cues. ${lines[0] ?? ''}`}>
          {warm ? <View style={styles.warm}><Txt tone="soft">{warm.now.why}</Txt><CueLines lines={cuesFor(s, warmId).filter((x) => !x.hidden).map((x) => x.text)} on={null} /></View> : mode === 'rest' ? <RestBody live={live} /> : mode === 'check' && why ? <CheckBody live={live} choose={why.choose} /> : <>{m.find && !live.set && mode === 'cues' ? <View style={styles.find} testID="find"><Txt role="bodyStrong">{`Let’s find your weight. Try ${live.draft.load ? 'this light one' : 'it with no weight'} first, then tell us how it felt.`}</Txt></View> : help && !live.set && mode === 'cues' ? <View style={styles.find} testID="help"><Txt role="bodyStrong" tone="action">{help}</Txt></View> : null}<CueLines lines={lines} on={reader.on} /></>}
        </Stage>}
      {!warm ? null : short ? <Tap testID="warm-next" label={nextWords} onPress={nextWarm} style={styles.warmCorner}><Icon name={warm.at + 1 < warm.of ? 'chevron-right' : 'check'} /></Tap> : <View style={styles.offers}><Button small kind="quiet" testID="warm-next" label={warm.at + 1 < warm.of ? 'Next' : 'Done'} spoken={nextWords} onPress={nextWarm} style={styles.offer} /></View>}
      {offers ? <View style={styles.offers}>{list.length && !live.seen.includes('warm-up') ? <Button small kind="quiet" icon="activity" testID="warm-offer" label={scale > WORDY ? 'Warm up' : `Warm up, ${warmMinutes(list)} min`} onPress={() => set(warmAgain)} style={styles.offer} /> : null}{roomy ? null : <CheckInSpot brief={scale > WORDY} />}</View> : null}
    </View>
    {done ? <End count={count} planned={countSets(live.moves)} onFinish={finish} /> : <Panel live={live} holding={holdOn ? left : null} timed={timed === slot} warming={!!warm} onLog={log} onStart={warm ? endWarm : () => set(endRest)} onHold={() => setHold({ slot, from: Date.now() })} onStop={stop} />}
  </View>;
}
function End({ count, planned, onFinish }: { count: number; planned: number; onFinish: () => void }) {
  const styles = useStyles(), { bottom } = useSpot(), { go } = useForm();
  return <View style={[styles.endPanel, { paddingBottom: bottom }]}>{count ? <Txt>{count < planned ? `${count} of ${planned} sets. Every one of them counts.` : 'Every set is logged.'}</Txt> : null}<Button label={count ? 'Finish' : 'Close the workout'} testID="finish" onPress={onFinish} />{count ? <Button kind="quiet" icon="pencil" label="Correct a set" onPress={() => go('change', { part: 'sets' })} /> : null}</View>;
}

/** One bar for each movement. Inside it, a small piece for each set fills as it is logged. */
function Trail({ live }: { live: Live }) {
  const styles = useStyles(), { go } = useForm(), at = Math.min(live.at + 1, live.moves.length);
  return <Tap testID="trail" label={`Movement ${at} of ${live.moves.length}. See the whole workout`} onPress={() => go('change', { part: 'all' })} style={styles.trail}>{live.moves.map((m, i) => { const n = live.done[m.key]?.length ?? 0;
    return <View key={m.key} style={[styles.part, i < live.at && n < m.sets.length && styles.past]}>{m.sets.map((_, x) => <View key={x} style={[styles.piece, i === live.at && styles.pieceNow]}><Fill on={n > x} /></View>)}</View>; })}</Tap>;
}
function Fill({ on }: { on: boolean }) {
  const styles = useStyles(), { calm } = useLook(), [at] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => { const run = Animated.timing(at, { toValue: on ? 1 : 0, duration: calm ? 1 : 500, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, on]);
  return <Animated.View style={[styles.fill, { width: at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />;
}

const useStyles = makeStyles(({ c, short, narrow }) => ({
  stage: { flex: 1, backgroundColor: c.stage }, none: { paddingHorizontal: size.gutter, justifyContent: 'center', gap: space.s16 }, upper: { flex: 1 }, level: { position: 'absolute', left: 0, right: 0, bottom: -size.radius, backgroundColor: c.stageDeep, ...sizes.level },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: space.s8, paddingRight: size.gutter }, barEnd: { flexDirection: 'row', gap: space.s8, alignItems: 'center' }, change: { backgroundColor: c.panel }, hear: { minHeight: size.buttonSmall, minWidth: size.buttonSmall, paddingHorizontal: narrow ? space.s8 : space.s12, borderRadius: size.radius, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  clock: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12 }, pause: { flexDirection: 'row', ...sizes.pause }, pauseBar: { ...sizes.pauseBar, backgroundColor: c.ink },
  trail: { flexDirection: 'row', gap: space.s8, paddingHorizontal: size.gutter, paddingTop: short ? space.s4 : space.s8, paddingBottom: short ? space.s8 : space.s12 }, part: { flex: 1, flexDirection: 'row', gap: sizes.trail.gap, height: sizes.trail.height, borderRadius: sizes.trail.borderRadius, overflow: 'hidden' }, past: sizes.faint, piece: { flex: 1, backgroundColor: c.stageDeep }, pieceNow: { backgroundColor: c.onAction }, fill: { height: '100%', backgroundColor: c.action },
  warm: short ? { paddingRight: size.target } : {}, warmCorner: { position: 'absolute', right: size.gutter, bottom: space.s8, width: size.target, height: size.target, borderRadius: size.target / 2, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, find: { paddingBottom: space.s8 }, offers: { minHeight: sizes.offer, paddingHorizontal: size.gutter, paddingBottom: space.s8, flexDirection: 'row', flexWrap: 'wrap' as const, alignItems: 'flex-end' as const, justifyContent: 'center', gap: space.s8 }, offer: { backgroundColor: c.panel },
  end: { flex: 1, justifyContent: 'center', padding: size.gutter, gap: space.s8 }, endPanel: { backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, padding: size.gutter, gap: space.s12 },
}));
