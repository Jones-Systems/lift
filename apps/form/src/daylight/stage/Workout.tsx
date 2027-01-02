// Doing the workout. The stage shows how, then the cues take the panel and the person goes small. The set, the numbers and the
// main button are pinned to the bottom of the screen and never move. A rest warms the light and shows what comes next. Coach's
// words, when asked for, stand where the first cue stood.
import { useEffect, useRef, useState } from 'react';
import { View, type ScrollView } from 'react-native';
import { callOutAt, slowFor, slowLength, useLiveCoach } from '../../whole/areas/people/live';
import { cuesFor, lastTime, nameOf, perSide, sayAmount, sayLoad, sayMove, saySet } from '../../whole/core/facts';
import { answerFor } from '../../whole/core/care';
import { longDay, shortDate, shortDay } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params, SetGoal } from '../../whole/core/types';
import { Button, Buttons, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { warmUpFor } from '../../whole/areas/workout/moves';
import { useTraining, useTurns, type Training } from '../shared/useTraining';
import { Doors } from './bits';
import { Board, Part } from './Board';
import { Captions, Over, Talk, useWalkThrough } from './Live';
import { CueList } from './Movement';
import { Dial, SetTable } from './parts';
import type { Level, Scene } from './scene';
import { k } from './tokens';

const TWO: readonly Level[] = ['low', 'full'];
/** The person starts moving again for the last seconds of a rest. */
const READY = 10_000;

export function Workout(_: { p: Params }) {
  const t = useTraining(), { s, home, go } = useForm(), hold = s.profile.onHold, { showing } = useSpot(), { live, paused, held, resume } = t;
  // Coming back to a paused workout carries on with it.
  useEffect(() => { if (showing && paused && !held) resume(); }, [held, paused, resume, showing]);
  if (!live && hold) return <Board testID="workout" start="half" title="Check with a doctor first" line="One of your health answers means it is safest to ask before you start. Your plan waits for you." foot={<Button testID="to-hold" label="What to do" onPress={() => go('safety')} />} also={<Button kind="quiet" testID="to-now" label="Go to Now" onPress={() => home('today')} />} scene={{ id: 'calf-raise', pose: 'stands', title: 'Your plan is waiting' }} />;
  if (!live) return <Board testID="workout" title="No workout is open" line="Start one from Now or your week." foot={<Button testID="to-now" label="Go to Now" onPress={() => home('today')} />} scene={{ id: 'calf-raise', pose: 'stands', title: 'Ready when you are' }} />;
  if (!t.move) return <Board testID="workout" trail levels={['low']} title="That’s every set" line={live.name} scene={{ id: live.moves[live.moves.length - 1].id, title: 'All done', warm: 1, pose: 'settles' }} foot={<Button testID="finish" label="Finish" onPress={t.finish} />} />;
  return <Doing key={t.move.key} t={t} />;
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
  const { s, go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), tight = short && roomy, live = t.live!, m = t.move!, name = nameOf(m.id), { resting, hold } = t, units = s.profile.units;
  const slow = t.timed ? null : slowFor(m.id), long = slowLength({ reps: t.draft.reps, slow }), pace = usePace(`${m.key}-${live.set}-${live.phase}`, !t.paused && !t.held && !resting, long);
  const coach = useLiveCoach({ ...(resting ? { ready: t.rest.skip } : { log: () => t.log() }), ...(slow && !resting ? { pace: pace.start } : null) }), walk = useWalkThrough(coach, m.id), walking = !!coach.walk;
  const [look, setLook] = useState<number | null>(null), [up, setUp] = useState(false), [put, setPut] = useState<string | null>(null), [room, setRoom] = useState(0), away = look !== null && look !== live.at ? look : null, turns = useTurns(m.id, m.key, t.held || t.paused || resting || away !== null || walking || pace.sec !== null);
  useEffect(() => { setLook(null); setUp(false); }, [live.at, live.set, live.phase]);
  // The walk-through is watched, so the person comes forward for it.
  const { showPerson } = turns; useEffect(() => { if (walking) showPerson(); }, [walking]); // eslint-disable-line react-hooks/exhaustive-deps
  /* ---------------- called out on the stage's own clock ---------------- */
  const count = pace.sec !== null ? { set: { reps: t.draft.reps, slow }, at: pace.sec } : hold.on ? { set: { secs: t.draft.secs }, at: (t.draft.secs ?? 0) - hold.left } : null, call = count ? callOutAt(count.set, count.at) : null, heard = useRef<string | null>(null), said = call?.words ?? null;
  if (said) heard.current = said; if (!count) heard.current = null;
  const { callOut } = coach; useEffect(() => { if (call) callOut(call); }, [count?.at, said]); // eslint-disable-line react-hooks/exhaustive-deps

  const seen = away === null ? m : live.moves[away], own = resting || away !== null, level: Level = own ? (up ? 'full' : 'low') : turns.person ? 'low' : 'full', full = level === 'full', fresh = live.set === 0, answer = answerFor(s, m.id);
  const stepTo = (by: 1 | -1) => { const to = (away ?? live.at) + by; if (live.moves[to]) setLook(to); };
  const past = away !== null ? live.done[seen.key] ?? [] : [], justKey = fresh ? live.moves[live.at - 1]?.key : m.key, just = justKey ? live.done[justKey]?.at(-1) : undefined, justId = fresh ? live.moves[live.at - 1]?.id : m.id;
  const scene: Scene = away !== null ? { id: seen.id, title: nameOf(seen.id), line: `Movement ${away + 1} of ${live.moves.length}`, pose: 'plays' }
    : resting ? { id: m.id, title: t.rest.words, number: true, line: fresh ? `Rest. Next is ${name}.` : `Rest. Next is set ${live.set + 1} of ${m.sets.length}.`, pose: t.rest.left > READY ? 'settles' : 'plays', warm: Math.round((1 - t.rest.share) * 20) / 20 }
    : hold.on ? { id: m.id, number: true, title: `${hold.left}`, line: call?.long ?? 'seconds left', warm: Math.round((1 - hold.left / Math.max(1, t.draft.secs ?? 1)) * 10) / 10 }
    : pace.sec !== null && slow ? { id: m.id, number: true, title: heard.current ?? 'Ready', line: pace.sec >= long ? 'Log it when you’re ready.' : `Rep ${Math.min(t.draft.reps ?? 1, Math.floor(pace.sec / (slow.down + slow.up)) + 1)} of ${t.draft.reps}` }
    : { id: m.id, title: name, line: `Movement ${live.at + 1} of ${live.moves.length}${perSide(m.id) ? ', each side' : ''}${answer.is === 'help' && answer.help ? `. ${answer.help}` : ''}` };
  const ended = (coach.ended === 'time' || coach.ended === 'offline') && !coach.on && away === null && put !== coach.ended ? coach.line : null, bare = tight && (coach.on || !!ended);
  const where = `Set ${Math.min(live.set + 1, m.sets.length)} of ${m.sets.length}`, scroller = useRef<ScrollView>(null), logAt = useRef(0), toLog = () => { if (own) setUp(true); else turns.showCues(); setTimeout(() => scroller.current?.scrollTo({ y: Math.max(0, logAt.current - space.s16), animated: true }), 340); };
  const rest = !resting ? null : <View style={styles.peek}>{just && justId ? <Tap testID="fix-set" label={`Logged ${saySet(just, justId, units)}. Change it`} onPress={() => go('change', { part: 'sets' })} style={[styles.grow, styles.logged]}>{roomy ? null : <Icon name="check" tone="action" box={size.iconSmall} />}<Txt role="bodyStrong" digits style={styles.shrink}>{saySet(just, justId, units)}</Txt><Icon name="pencil" tone="soft" box={size.iconSmall} /></Tap> : <View style={styles.grow} />}<Button small kind="quiet" testID="more-rest" label={short || roomy ? '+30' : '30 sec more'} spoken="30 more seconds of rest" onPress={() => t.rest.more(30)} /></View>;
  return <Board testID="workout" trail held levels={TWO} level={level} onLevel={(next) => { if (own) setUp(next === 'full'); else if (next === 'low') turns.showPerson(); else turns.showCues(); }} scene={scene} scroller={scroller}
    acts={{ trail: { at: away, go: (i) => setLook(i === live.at ? null : i) }, walk: own ? stepTo : undefined, tap: own ? () => setUp(true) : turns.showCues, tapLabel: `Show the cues for ${nameOf(seen.id)}` }}
    title={full && !bare ? nameOf(seen.id) : undefined} line={full && !bare ? (away !== null ? scene.line : resting ? 'Next, after your rest' : hold.on ? `${hold.left} seconds left` : undefined) : undefined}
    under={walking ? <Captions coach={coach} /> : coach.on ? <View style={styles.both}>{short ? null : rest}<Talk coach={coach} /></View> : ended ? <Over line={ended} onClose={() => setPut(coach.ended)} /> : full ? undefined : away !== null ? <View style={styles.peek}><Txt role="bodyStrong" style={styles.grow}>{past.length ? `${past.length} of ${seen.sets.length} sets done` : 'Coming up'}</Txt>{past.length ? <Button small kind="plain" icon="pencil" testID="fix-set" label="Change a set" onPress={() => go('change', { part: 'sets' })} style={styles.flat} /> : null}</View>
      : rest ?? (pace.sec !== null ? <View style={styles.peek}><Txt role="bodyStrong" style={styles.grow}>{`${slow!.down} seconds down, ${slow!.up} up`}</Txt><Button small kind="quiet" testID="pace-stop" label="Stop counting" onPress={pace.stop} /></View> : <FirstCue id={m.id} swap={fresh && (answer.is === 'never' || answer.is === 'rather') ? { why: `${answer.why}.`, go: () => go('change', { part: 'swap' }) } : undefined} onPress={turns.showCues} onTalk={walk.can ? walk.start : undefined} />)}
    foot={<View onLayout={(e) => { const n = e.nativeEvent.layout.height; if (away === null && n) setRoom(n); }} style={away === null ? null : [styles.away, { minHeight: room }]}>{away === null ? <Controls t={t} where={where} onLast={() => { const last = lastTime(s, m.id); if (tight && last) go('session', { id: last.session, open: m.id }); else toLog(); }} /> : <><Txt tone="soft">{past.length ? past.map((x, i) => `Set ${i + 1}: ${saySet(x, seen.id, units)}`).join('\n') : sayMove(seen, units)}</Txt><Button testID="back-to-set" label={`Back to ${name}`} onPress={() => setLook(null)} /></>}</View>}>
    {((short && coach.on) || ended) && !walking && rest ? <View style={styles.wide}>{rest}</View> : null}
    <Part><CueList id={seen.id} lit={coach.walk?.cue ?? undefined} most={tight ? k.cueWords : undefined} />
      <View style={styles.tools}>{away === null && walk.can && !walking ? <Button small kind="quiet" icon="volume-2" testID="talk-me" label="Talk me through it" onPress={walk.start} /> : null}<Button small kind="plain" icon="pencil" testID="edit-cues" label="Edit cues" onPress={() => go('cues', { id: seen.id })} style={tight ? styles.flat : null} /></View></Part>
    <View onLayout={(e) => { logAt.current = e.nativeEvent.layout.y; }}><Before id={seen.id} sets={seen.sets} now={away === null ? live.set : undefined} /></View>
    {away === null ? <Part title="With Coach"><Doors list={[
      !coach.on && { id: 'go-live', title: 'Coach me live', sub: 'Talk with Coach while you train', onPress: () => { turns.showPerson(); coach.start(); } }, slow && !resting && { id: 'pace', title: 'Count slow reps', sub: `${slow.down} seconds down, ${slow.up} up`, onPress: () => { turns.showPerson(); pace.start(); } },
      { id: 'open-mic', title: 'How Coach hears you', sub: coach.hears.why === 'refused' ? 'Your phone won’t let it listen' : coach.mic === 'always' ? 'Always listening' : coach.mic === 'off' ? 'Off' : 'Hold to talk', onPress: () => go('live-mic') }, !live.at && !live.set && warmUpFor(s, live.moves).length > 0 && { id: 'go-warm', title: 'Warm up first', sub: 'A few easy movements', onPress: () => go('warm-up') }]} /></Part> : null}
  </Board>;
}
/** One line to remember while the person still fills the stage, and Coach to talk through the rest. */
function FirstCue({ id, swap, onPress, onTalk }: { id: string; /** It doesn't suit them today: that is said first. */ swap?: { why: string; go: () => void }; onPress: () => void; onTalk?: () => void }) {
  const { s } = useForm(), styles = useStyles(), { roomy, short } = useLook(), text = cuesFor(s, id).find((x) => !x.hidden)?.text;
  if (swap) return <View style={styles.cue}><Txt role="bodyStrong" tone="care" maxFontSizeMultiplier={short ? 1.3 : undefined} style={styles.grow}>{swap.why}</Txt><Button small kind="quiet" icon="repeat" testID="swap-misfit" label="Swap" spoken={`Swap ${nameOf(id)}`} onPress={swap.go} /></View>;
  if (!text) return null;
  return <View style={styles.cue}><Tap testID="peek" label={`Cues. ${text}`} hint="Shows every cue" onPress={onPress} style={[styles.grow, styles.logged]}><Txt role="bodyStrong" style={styles.shrink} numberOfLines={3} maxFontSizeMultiplier={short ? 1.3 : undefined}>{text}</Txt>{roomy && short ? null : <Icon name="chevron-up" tone="action" />}</Tap>
    {!onTalk ? null : roomy || short ? <IconButton icon="volume-2" testID="talk-me-low" label="Talk me through it" onPress={onTalk} /> : <Button small kind="quiet" icon="volume-2" testID="talk-me-low" label="Talk me through it" onPress={onTalk} />}</View>;
}
/** All of last time, set by set with its day, then what today asks for. */
function Before({ id, sets, now }: { id: string; sets: readonly SetGoal[]; now?: number }) {
  const { s } = useForm(), { narrow, roomy } = useLook(), last = lastTime(s, id);
  return <Part title={last ? `Last time, ${narrow || roomy ? shortDay(last.date) : longDay(last.date)}, ${shortDate(last.date)}` : 'Your first time'} testID="last-time">{last ? <SetTable id={id} sets={last.sets} title="You did" now={now} then={{ title: 'Today', sets }} /> : <SetTable id={id} sets={sets} title="Today" now={now} />}</Part>;
}
/** All of last time in one line: "10, 10, 8 reps at 25 lb". */
function shortLog(sets: readonly SetGoal[], id: string, units: 'lb' | 'kg'): string {
  const amounts = sets.map((x) => x.secs ?? x.reps ?? 0), unit = sets[0]?.secs !== undefined ? 'sec' : 'reps', loads = new Set(sets.map((x) => x.load)), one = loads.size === 1;
  return one ? [`${amounts.join(', ')} ${unit}`, sayLoad(sets[0], id, units)].filter(Boolean).join(' at ') : sets.map((x) => [x.secs ?? x.reps, sayLoad(x, id, units).replace(/ (lb|kg)( each)?$/, '')].filter(Boolean).join(' at ')).join(', ') + ` ${units}`;
}
/** The part that never moves: which set, the numbers, the button. */
function Controls({ t, where, onLast }: { t: Training; where: string; onLast: () => void }) {
  const { s, go } = useForm(), styles = useStyles(), { roomy, short, narrow } = useLook(), tight = short && roomy, live = t.live!, m = t.move!, units = s.profile.units, last = lastTime(s, m.id), [amount, ...unit] = sayLoad(t.draft, m.id, units).split(' '), [timed, setTimed] = useState(false), { hold } = t, key = `${m.key}-${live.set}`;
  useEffect(() => { setTimed(false); }, [key]);
  return <View testID="controls" style={styles.controls}>
    <View style={styles.where}><Txt role="bodyStrong" numberOfLines={1} maxFontSizeMultiplier={tight ? 1.3 : undefined}>{where}</Txt>{last ? <Tap testID="see-last" label={`Last time, ${longDay(last.date)}, ${shortDate(last.date)}: ${shortLog(last.sets, m.id, units)}. Show it`} onPress={onLast} style={styles.last}>{roomy ? <Txt role="bodyStrong" tone="action" numberOfLines={1} maxFontSizeMultiplier={tight ? 1.3 : undefined}>Last time</Txt> : <Txt role="meta" tone="action" digits numberOfLines={1} style={styles.shrink}>{`${shortDate(last.date)}: ${narrow && last.sets[live.set] ? saySet(last.sets[live.set], m.id, units) : shortLog(last.sets, m.id, units)}`}</Txt>}</Tap> : roomy ? null : <Txt role="meta" tone="soft" numberOfLines={1} style={styles.shrink}>{t.loaded && !t.draft.load ? 'Start light, with reps to spare' : 'First time'}</Txt>}</View>
    <View style={[styles.dials, roomy && !tight && styles.tall]}>
      {t.timed ? <Dial tight={tight} testID="secs" label="seconds" unit="seconds" value={`${hold.on ? hold.left : t.draft.secs}`} less={t.lessTime} more={t.moreTime} lessOff={hold.on || (t.draft.secs ?? 0) <= 5} onType={() => go('seconds')} /> : <Dial tight={tight} testID="reps" label="reps" unit="reps" value={`${t.draft.reps ?? 0}`} less={t.lessReps} more={t.moreReps} lessOff={(t.draft.reps ?? 0) <= 1} onType={() => go('reps')} />}
      {t.loaded ? <Dial tight={tight} testID="load" label="weight" unit={t.draft.load ? unit.join(' ') : 'weight'} value={t.draft.load ? amount : 'Pick'} less={t.lessLoad} more={t.moreLoad} lessOff={!t.draft.load || t.draft.load <= 5} onType={() => go('weight')} /> : null}
    </View>
    {t.resting ? <Button testID="skip-rest" label={`Start set ${live.set + 1}`} onPress={t.rest.skip} />
      : t.timed && hold.on ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={hold.stop} />
      : t.timed && !timed ? <Buttons><Button fill testID="hold-start" icon={roomy ? undefined : 'timer'} label={roomy ? 'Start' : 'Start timer'} onPress={() => { setTimed(true); hold.start(); }} /><Button fill kind="quiet" testID="log" label="Log it" onPress={() => t.log()} /></Buttons>
      : <Button testID="log" icon="check" label={`Log set ${live.set + 1}`} spoken={`Log set ${live.set + 1}, ${sayAmount(t.draft)}${t.draft.load ? `, ${sayLoad(t.draft, m.id, units)}` : ''}`} onPress={() => t.log()} />}
  </View>;
}
const useStyles = makeStyles(({ short, narrow }) => ({
  wide: { marginHorizontal: -size.gutter }, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, both: { gap: space.s4 }, peek: { flexDirection: 'row', alignItems: 'center', gap: space.s12, marginHorizontal: size.gutter, minHeight: size.target }, cue: { flexDirection: 'row', alignItems: 'center', gap: space.s8, marginHorizontal: size.gutter, minHeight: size.target }, logged: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target }, flat: { paddingHorizontal: 0 }, tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 },
  away: { justifyContent: 'space-between', gap: space.s8 }, controls: { gap: short ? space.s4 : space.s8 }, where: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.s12, minHeight: space.s32 }, last: { flexShrink: 1, minHeight: space.s32, justifyContent: 'center' }, dials: { flexDirection: 'row', gap: narrow ? space.s12 : space.s24 }, tall: { flexDirection: 'column', gap: 0 },
}));
