// Doing the workout. The person or the cues change in the middle; the set, the weight and the button never move.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { lastTime, allDone, endRest, logSet, moreRest, nameOf, pause, perSide, sayAmount, sayLoad, saySet, setDraft } from '../../core/facts';
import { sayDay, shortDate } from '../../core/dates';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Live, SetGoal } from '../../core/types';
import { Arrive, Button, Buttons, Empty, IconButton, Stepper, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { useSpot } from '../../place';
import { CoachButton } from '../../Shell';
import { Stage } from './Stage';
import { sizes } from './tokens';

const clock = (ms: number) => { const sec = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
function useNow(on: boolean) { const [now, setNow] = useState(() => Date.now()); useEffect(() => { if (!on) return undefined; setNow(Date.now()); const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer); }, [on]); return now; }

export function Workout() {
  const { s, set, go, home } = useForm(), { finish } = useWorkout(), styles = useStyles(), { top, bottom, showing } = useSpot(), live = s.live, held = !!s.nav.sheet || s.nav.coach;
  const now = useNow(!!live && showing && live.pausedAt === null);
  // A rest that has run out moves on by itself. Nothing is logged for anyone.
  const over = !!live && live.phase === 'rest' && live.restEnds !== null && live.pausedAt === null && now >= live.restEnds;
  useEffect(() => { if (over && !held) set(endRest); }, [over, held, set]);
  if (!live) return <View style={[styles.stage, styles.none, { paddingTop: top }]}><Empty title="No workout is open" action="Go to Today" onAction={() => home('today')}>Start one from Today or your plan.</Empty></View>;
  const done = allDone(live), m = live.moves[Math.min(live.at, live.moves.length - 1)], away = live.pausedAt ?? now;
  return <View testID="workout" style={[styles.stage, { paddingTop: top }]}>
    <View style={styles.bar}>
      <Tap testID="pause" label={`Pause. ${clock(away - live.startedAt)} so far`} onPress={() => { set((f) => pause(f, Date.now())); go('pause'); }} style={styles.clock}><PauseMark /><Txt role="bodyStrong" digits>{clock(away - live.startedAt)}</Txt></Tap>
      <View style={styles.barEnd}><IconButton bare icon="settings-2" label="Change this workout" testID="change" onPress={() => go('change')} /><CoachButton small /></View>
    </View>
    <Trail live={live} />
    {done ? <View style={styles.middle}><Txt role="display" style={styles.center}>That's every set</Txt></View>
      : live.phase === 'rest' ? <Rest key={`${live.at}-${live.set}`} live={live} now={away} /> : <Stage key={m.key} id={m.id} moveKey={m.key} held={held || live.pausedAt !== null} />}
    <View testID="panel" style={[styles.panel, { paddingBottom: bottom }]}>
      {done ? <><Txt role="sectionTitle">{live.name}</Txt><Button label="Finish" testID="finish" onPress={finish} /></> : <Log key={`${m.key}-${live.set}`} live={live} onLast={finish} onDone={() => set((f) => logSet(f, Date.now()))} onDraft={(d) => set((f) => setDraft(f, d))} onSkip={() => set(endRest)} />}
    </View>
  </View>;
}
const PauseMark = () => { const styles = useStyles(); return <View style={styles.pause}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View>; };

/** One piece for each movement, filled a set at a time. */
function Trail({ live }: { live: Live }) {
  const styles = useStyles(), at = Math.min(live.at + 1, live.moves.length);
  return <View accessible accessibilityLabel={`Movement ${at} of ${live.moves.length}`} style={styles.trail}>{live.moves.map((m, i) => <View key={m.key} style={[styles.part, { flex: m.sets.length }]}>{m.sets.map((_, n) => <View key={n} style={[styles.tick, (live.done[m.key]?.length ?? 0) > n ? styles.tickDone : i === live.at && n === live.set ? styles.tickNow : null]} />)}</View>)}</View>;
}

function Rest({ live, now }: { live: Live; now: number }) {
  const { s, set, go } = useForm(), styles = useStyles(), { roomy, short } = useLook(), m = live.moves[live.at], left = Math.max(0, (live.restEnds ?? now) - now), fresh = live.set === 0, goal = m.sets[live.set];
  const doneKey = fresh ? live.moves[live.at - 1]?.key : m.key, just = doneKey ? live.done[doneKey]?.at(-1) : undefined, doneId = fresh ? live.moves[live.at - 1]?.id : m.id;
  return <Arrive rise={0} style={styles.rest}>
    {short || roomy ? null : <Txt role="bodyStrong" tone="soft">Rest</Txt>}
    <Txt testID="rest-clock" role="stat" digits accessibilityLabel={`${Math.ceil(left / 1000)} seconds left`}>{clock(left + 999)}</Txt>
    <View style={styles.restTrack}><View style={[styles.restFill, { width: `${Math.min(100, (left / (live.restFor * 1000)) * 100)}%` }]} /></View>
    <Button small kind="quiet" label="30 more seconds" testID="more-rest" onPress={() => set((f) => moreRest(f, 30))} style={styles.onStage} />
    {roomy || short ? null : <View style={styles.next}><Pic id={m.id} box={84} plain /><View style={styles.grow}><Txt role="meta" tone="soft">{fresh ? 'Next movement' : 'Up next'}</Txt><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Txt role="meta" tone="soft">{`Set ${live.set + 1}: ${saySet(goal, m.id, s.profile.units)}`}</Txt></View></View>}
    {just && doneId ? <Button small kind="plain" icon="pencil" testID="fix-set" label={`Logged ${saySet(just, doneId, s.profile.units)}`} spoken={`Logged ${saySet(just, doneId, s.profile.units)}. Change it`} onPress={() => go('change', { part: 'sets' })} /> : null}
  </Arrive>;
}

function Log({ live, onDone, onLast, onDraft, onSkip }: { live: Live; onDone: () => void; onLast: () => void; onDraft: (d: Partial<SetGoal>) => void; onSkip: () => void }) {
  const { s } = useForm(), styles = useStyles(), { roomy, short } = useLook(), m = live.moves[live.at], { draft } = live, timed = draft.secs !== undefined, loaded = draft.load !== null || !!m.find, resting = live.phase === 'rest', units = s.profile.units;
  const [hold, setHold] = useState<number | null>(null), now = useNow(hold !== null), held = hold === null ? 0 : Math.floor((now - hold) / 1000), goal = draft.secs ?? 0;
  const last = live.at === live.moves.length - 1 && live.set === m.sets.length - 1;
  const [finishing, setFinishing] = useState(false);
  useEffect(() => { if (finishing && allDone(live)) onLast(); }, [finishing, live, onLast]);
  const log = () => { if (last) setFinishing(true); onDone(); };
  const stop = () => { onDraft({ secs: Math.max(1, Math.min(held, goal)) }); setHold(null); };
  useEffect(() => { if (hold !== null && held >= goal) setHold(null); }, [hold, held, goal]);
  const [timerUsed, setTimerUsed] = useState(false);
  return <>
    <View style={styles.title}><Txt role={roomy || short ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" numberOfLines={2}>{nameOf(m.id)}</Txt>
      <View style={styles.where}><Txt tone="soft" style={styles.grow}>{`Set ${live.set + 1} of ${m.sets.length}${perSide(m.id) ? ', each side' : ''}`}</Txt>{roomy ? null : <Txt role="meta" tone="soft" digits>{`Movement ${live.at + 1} of ${live.moves.length}`}</Txt>}</View></View>
    {roomy ? null : <Last id={m.id} now={live.set} />}
    <View style={[styles.steppers, roomy && styles.steppersTall]}>
      {timed ? <Stepper testID="secs" label="seconds" value={hold === null ? `${goal}` : `${Math.max(0, goal - held)}`} unit="seconds" onDown={() => onDraft({ secs: Math.max(5, goal - 5) })} onUp={() => onDraft({ secs: goal + 5 })} downOff={hold !== null} upOff={hold !== null} />
        : <Stepper testID="reps" label="reps" value={`${draft.reps ?? 0}`} unit="reps" onDown={() => onDraft({ reps: Math.max(1, (draft.reps ?? 1) - 1) })} onUp={() => onDraft({ reps: (draft.reps ?? 0) + 1 })} />}
      {loaded ? <Stepper testID="load" label="weight" value={draft.load ? sayLoad(draft, m.id, units).split(' ')[0] : 'Pick'} unit={draft.load ? sayLoad(draft, m.id, units).split(' ').slice(1).join(' ') : 'a weight'} onDown={() => onDraft({ load: Math.max(5, (draft.load ?? 5) - 5) })} onUp={() => onDraft({ load: (draft.load ?? 0) + 5 })} downOff={!draft.load || draft.load <= 5} /> : null}
    </View>
    {resting ? <Button testID="skip-rest" label={`Start set ${live.set + 1}`} onPress={onSkip} />
      : timed && hold !== null ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={stop} />
      : timed && !timerUsed ? <Buttons><Button fill testID="hold-start" icon="timer" label="Start timer" onPress={() => { setTimerUsed(true); setHold(Date.now()); }} /><Button fill kind="quiet" testID="log" label="Log it" onPress={log} /></Buttons>
      : <Button testID="log" icon="check" label={`Log set ${live.set + 1}`} spoken={`Log set ${live.set + 1}, ${sayAmount(draft)}${draft.load ? `, ${sayLoad(draft, m.id, units)}` : ''}`} onPress={log} />}
  </>;
}
/** The same movement last time, set by set, side by side. */
function Last({ id, now }: { id: string; now: number }) {
  const { s } = useForm(), styles = useStyles(), { short } = useLook(), last = lastTime(s, id), was = last ? Math.min(now, last.sets.length - 1) : 0;
  return <View style={styles.last}><Txt role="caption" tone="soft">{last ? `Last time, ${short ? `${shortDate(last.date)}. Set ${was + 1}: ${saySet(last.sets[was], id, s.profile.units)}` : sayDay(last.date)}` : 'First time doing this one'}</Txt>
    {last && !short ? <View style={styles.lastSets}>{last.sets.slice(0, 4).map((x, i) => <View key={i} accessible accessibilityLabel={`Last time, set ${i + 1}, ${saySet(x, id, s.profile.units)}`} style={[styles.lastSet, i === now && styles.lastNow]}><Txt role="caption" tone="soft">{`Set ${i + 1}`}</Txt><Txt role="meta" digits>{sayAmount(x)}</Txt>{x.load ? <Txt role="meta" digits>{sayLoad(x, id, s.profile.units)}</Txt> : null}</View>)}</View> : null}</View>;
}

const useStyles = makeStyles(({ c, short }) => ({
  stage: { flex: 1, backgroundColor: c.stage }, none: { paddingHorizontal: size.gutter, justifyContent: 'center' }, grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: space.s12, paddingRight: size.gutter }, barEnd: { flexDirection: 'row', gap: space.s4, alignItems: 'center' },
  clock: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12 }, pause: { flexDirection: 'row', ...sizes.pause }, pauseBar: { ...sizes.pauseBar, backgroundColor: c.ink },
  trail: { flexDirection: 'row', gap: space.s8, paddingHorizontal: size.gutter, paddingTop: space.s4, paddingBottom: space.s12 }, part: { flexDirection: 'row', ...sizes.piece }, tick: { flex: 1, ...sizes.tick, backgroundColor: c.stageDeep }, tickDone: { backgroundColor: c.action }, tickNow: { backgroundColor: c.soft },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: size.gutter },
  rest: { flex: 1, minHeight: size.mini, alignItems: 'center', justifyContent: 'center', gap: space.s8, paddingHorizontal: size.gutter }, restTrack: { ...sizes.rest, backgroundColor: c.stageDeep, overflow: 'hidden', marginBottom: space.s8 }, restFill: { height: '100%', backgroundColor: c.action }, onStage: { backgroundColor: c.panel },
  next: { flexDirection: 'row', alignItems: 'center', gap: space.s12, alignSelf: 'stretch', marginTop: space.s12, paddingHorizontal: space.s8 },
  panel: { backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, paddingHorizontal: size.gutter, paddingTop: space.s16, gap: short ? space.s12 : space.s16 }, title: { gap: 0 }, where: { flexDirection: 'row', alignItems: 'baseline' as const },
  steppers: { flexDirection: 'row', gap: short ? space.s12 : space.s24 }, steppersTall: { flexDirection: 'column', gap: space.s8 },
  last: { gap: space.s4 }, lastSets: { flexDirection: 'row', gap: space.s8 }, lastSet: { flex: 1, paddingVertical: space.s8, paddingHorizontal: space.s12, borderRadius: size.small, backgroundColor: c.quiet }, lastNow: { backgroundColor: c.chosen },
}));
