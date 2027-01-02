// Doing the workout, alongside someone. Two lanes at the top, the movement in the middle, and the log being written at the bottom, which never moves.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { dateNumber, monthName, sayDay } from '../../whole/core/dates';
import { lastTime, nameOf, perSide, sayAmount, sayLoad, saySet, setsDone } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Live, SetGoal } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useShowing, useSpot } from '../../whole/place';
import { useTraining, type Training } from '../shared/useTraining';
import { CoachButton, Face, Still } from './Faces';
import { Lane } from './Lane';
import { Middle } from './Middle';
import { Link, SetDials } from './parts';
import { farOf, nth, setsOf, useCrew, useSlowly } from './people';
import { beside } from './then';
import { box, face, fade, round, text, wash } from './tokens';

export function Workout() {
  const t = useTraining(), { go, home } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), { short, roomy } = useLook(), { live } = t;
  if (!live) return <View testID="workout" style={[styles.page, styles.none, { paddingTop: top }]}><Txt role="pageTitle">No workout is open</Txt><Button label="Back to today" onPress={() => home('today')} /></View>;
  const middle = t.move ? t.resting ? <Rest key={`${live.at}-${live.set}`} t={t} /> : <Middle key={t.move.key} id={t.move.id} moveKey={t.move.key} held={t.held || t.paused} /> : null;
  // A small phone with large text has no room for all of it: there the numbers come first, the rest scrolls, and the button stays put.
  return <View testID="workout" style={styles.page}>
    <View style={[styles.with, { paddingTop: top }]}>
      <View style={styles.bar}><Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={() => { t.pause(); go('pause'); }} style={styles.clock}><View style={styles.pause}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View><Txt role="bodyStrong" digits>{t.elapsed}</Txt></Tap>
        <View style={styles.barEnd}><IconButton bare icon="settings-2" label="Change this workout" testID="change" onPress={() => go('change')} /><CoachButton /></View></View>
      <Lanes live={live} />
    </View>
    {t.move && short && roomy ? <Writing t={t} low={bottom}><View style={styles.tiny}>{middle}</View><Sees /></Writing> : t.move ? <>{middle}<Writing t={t} low={bottom} /></>
      : <View style={styles.end}><Txt role="display" style={styles.center}>That's every set</Txt><Button label="Finish" testID="finish-now" onPress={t.finish} /></View>}
  </View>;
}

/** Yours, and whoever trains now. With nobody around, the same workout the last time. What others can see of yours is said right here. */
function Lanes({ live }: { live: Live }) {
  const { s } = useForm(), { now, pals } = useCrew(), styles = useStyles(), { short, roomy } = useLook(), tiny = short && roomy, tick = useSlowly(useShowing()), mine = live.moves.map((m) => m.sets.length), done = setsDone(live), all = mine.reduce((a, b) => a + b, 0), last = now ? undefined : beside(s, live), far = now && farOf(now, tick), at = Math.min(live.at + 1, live.moves.length);
  return <View style={styles.lanes}>
    <Lane mine groups={mine} done={done} rider={<Face me of={face.lane} />} label={`You, movement ${at} of ${live.moves.length}, ${done} of ${all} sets done`} />
    {now && far ? <Lane groups={setsOf(now)} done={far.done} rider={<Face pal={now} all={pals} of={face.lane} />} label={`${now.name}, ${nth(far.at)} movement, ${far.done} of ${far.all} sets done`} />
      : last ? <View style={styles.before}><Lane groups={last.moves.map((m) => m.sets.length)} done={last.moves.reduce((n, m) => n + m.sets.length, 0)} rider={<View style={styles.day}><Still><Txt role="caption" digits style={styles.dayWord}>{`${dateNumber(last.date)}`}</Txt></Still></View>} label={`The last time, ${sayDay(last.date)}, every set done`} /></View> : null}
    {now && !tiny ? <Sees /> : null}
    {last && !now && !short ? <Txt role="meta" tone="soft" style={styles.lastLine}>{`The lower line is ${monthName(last.date)} ${dateNumber(last.date)}: ${last.minutes} minutes, all ${last.moves.reduce((n, m) => n + m.sets.length, 0)} sets.`}</Txt> : null}
  </View>;
}

/** What others can see of this workout, and the switch for it, in one line. */
function Sees() {
  const { now, kept, keep } = useCrew(), styles = useStyles(), { short, roomy } = useLook(), tiny = short && roomy; if (!now) return null;
  const see = kept.show ? `${now.name} sees sets, not weights` : 'Only you see this';
  return <Tap testID="who-sees" role="switch" chosen={kept.show} label={`${see}. ${kept.show ? 'Hide mine' : `Let ${now.name} see`}`} onPress={() => keep({ show: !kept.show })} style={styles.sees}><Icon name={kept.show ? 'eye' : 'eye-off'} tone="soft" box={size.iconSmall} /><Txt role={short || roomy ? 'caption' : 'meta'} tone="soft" style={styles.grow} numberOfLines={tiny ? undefined : 2}>{see}</Txt><Txt role={short || roomy ? 'caption' : 'meta'} tone="action" style={styles.strong}>{kept.show ? 'Hide mine' : `Let ${now.name} see`}</Txt></Tap>;
}

/** Between sets: how long, what is next, and now and then a cheer. */
function Rest({ t }: { t: Training }) {
  const { s, go } = useForm(), styles = useStyles(), { short, roomy, narrow } = useLook(), { now, pals, kept, cheer } = useCrew(), [heard, setHeard] = useState(false), live = t.live!, m = t.move!, fresh = live.set === 0, units = s.profile.units;
  const doneMove = fresh ? live.moves[live.at - 1] : m, just = doneMove && live.done[doneMove.key]?.at(-1), logged = setsDone(live), last = lastTime(s, m.id), same = last?.sets[Math.min(live.set, last.sets.length - 1)];
  // A cheer waits for a rest, and only comes from someone who can see this workout.
  useEffect(() => { if (!now || !kept.show || logged % 3 !== 1) return undefined; const timer = setTimeout(() => setHeard(true), 2200); return () => clearTimeout(timer); }, [now, kept.show, logged]);
  return <Arrive rise={0} style={styles.middle}><ScrollView testID="rest" contentContainerStyle={styles.rest}>
    <View style={styles.restTop}><View style={roomy ? undefined : styles.grow}>{short || roomy ? null : <Txt tone="soft">Rest</Txt>}<Txt role={roomy ? 'value' : 'stat'} numberOfLines={1} digits testID="rest-clock" accessibilityLabel={`${Math.ceil(t.rest.left / 1000)} seconds left`}>{t.rest.words}</Txt></View><Button small kind="quiet" label={roomy || narrow ? '30 more' : '30 more seconds'} spoken="30 more seconds" testID="more-rest" onPress={() => t.rest.more()} /></View>
    <View style={styles.restTrack}><View style={[styles.restFill, { width: `${t.rest.share * 100}%` }]} /></View>
    {short || roomy ? null : <View style={styles.next}><Pic id={m.id} box={box.now} plain /><View style={styles.grow}><Txt role="meta" tone="soft">{fresh ? 'Next movement' : `Next, set ${live.set + 1}`}</Txt><Txt role="button">{fresh ? nameOf(m.id) : saySet(m.sets[live.set], m.id, units)}</Txt>{just && doneMove ? <Link icon="pencil" testID="fix-set" tone="soft" label={`Logged ${saySet(just, doneMove.id, units)}`} spoken={`Logged ${saySet(just, doneMove.id, units)}. Correct it`} onPress={() => go('change', { part: 'sets' })} /> : null}</View></View>}
    {heard && now ? <Arrive><View testID="cheer-in" accessibilityLiveRegion="polite" style={styles.cheer}>{roomy ? null : <Face pal={now} all={pals} of={face.tight} />}<Txt role="bodyStrong" style={styles.grow}>{`${now.name} cheers you on`}</Txt>{roomy ? <IconButton bare icon={kept.cheers.includes(now.id) ? 'check' : 'heart'} tone="action" label={kept.cheers.includes(now.id) ? 'Cheered' : 'Cheer back'} testID="cheer-back" disabled={kept.cheers.includes(now.id)} onPress={() => cheer(now)} /> : <Link label={kept.cheers.includes(now.id) ? 'Cheered' : 'Cheer back'} testID="cheer-back" disabled={kept.cheers.includes(now.id)} onPress={() => cheer(now)} />}</View></Arrive>
      : short || roomy || now || !same ? null : <Txt tone="soft">{`${sayDay(last!.date)}, this set was ${saySet(same, m.id, units)}.`}</Txt>}
  </ScrollView></Arrive>;
}

/** The log as it is being written: last time above, today under it, then the numbers and the button. It stays put through every set and rest. */
function Writing({ t, low, children }: { t: Training; low: number; /** What scrolls under the numbers when there is little room. */ children?: ReactNode }) {
  const styles = useStyles(), { short, roomy, narrow } = useLook(), live = t.live!, m = t.move!, [timed, setTimed] = useState(false), n = live.set + 1, { draft } = t;
  useEffect(() => setTimed(false), [m.key, live.set]);
  const numbers = <><View style={styles.title}><Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" numberOfLines={roomy ? 2 : 1} style={roomy ? undefined : styles.grow}>{nameOf(m.id)}</Txt><Txt tone="soft" digits>{children && t.resting ? `Rest ${t.rest.words}` : `Set ${n} of ${m.sets.length}`}</Txt></View>
    {roomy ? null : <Ledger live={live} draft={draft} tight={short} />}
    {t.hold.on ? <View style={styles.hold}><Txt role="stat" digits accessibilityLabel={`${t.hold.left} seconds left`}>{`${t.hold.left}`}</Txt><Txt tone="soft">seconds left</Txt></View> : <SetDials id={m.id} set={draft} find={m.find} onChange={t.change} />}</>;
  return <View testID="panel" style={[styles.panel, children ? styles.scroll : null, { paddingBottom: low }]}>
    {children ? <ScrollView testID="panel-scroll" style={styles.scroll} contentContainerStyle={styles.numbers}>{numbers}{children}</ScrollView> : numbers}
    {t.resting ? <Button testID="skip-rest" icon="play" label={`Start set ${n}`} onPress={t.rest.skip} style={styles.log} />
      : t.hold.on ? <Button testID="hold-stop" kind="quiet" label="Stop here" onPress={t.hold.stop} style={styles.log} />
      : t.timed && !timed ? <View style={styles.pair}><Button fill testID="hold-start" icon="timer" label={narrow ? 'Start' : 'Start timer'} spoken="Start the timer" onPress={() => { setTimed(true); t.hold.start(); }} style={styles.log} /><Button fill kind="quiet" testID="log" label="Log it" onPress={() => t.log()} style={styles.log} /></View>
      : <Button testID="log" icon="check" label={`Log set ${n}`} spoken={`Log set ${n}, ${saySet(draft, m.id)}`} onPress={() => t.log()} style={styles.log} />}
  </View>;
}
/** Two lines of a log, a column for each set: the last time, and today as it fills in. */
function Ledger({ live, draft, tight }: { live: Live; draft: SetGoal; tight: boolean }) {
  const { s } = useForm(), styles = useStyles(), m = live.moves[live.at], last = lastTime(s, m.id), done = live.done[m.key] ?? [], units = s.profile.units, say = (x: SetGoal) => [sayAmount(x).replace(/ reps?$/, ''), sayLoad(x, m.id, units).replace(' each', '')].filter(Boolean), cell = (x: SetGoal) => { const [amount, load] = say(x); return load ? `${amount} at ${load}` : sayAmount(x); };
  if (tight) { const same = last?.sets[Math.min(live.set, last.sets.length - 1)]; return <Txt role="caption" tone="soft">{last && same ? `Last time, ${monthName(last.date)} ${dateNumber(last.date)}, set ${live.set + 1}: ${saySet(same, m.id, units)}` : 'First time doing this one'}</Txt>; }
  const cols = m.sets.slice(0, 4), role = cols.length > 3 ? 'caption' : 'meta';
  return <View style={styles.ledger}>
    <View style={styles.ledgerNames}><Txt role={role} tone="soft">{last ? `${monthName(last.date)} ${dateNumber(last.date)}` : ' '}</Txt><Txt role={role} style={styles.strong}>Today</Txt></View>
    {cols.map((_, i) => { const was = last?.sets[i], is = done[i], on = i === live.set; return <View key={i} accessible accessibilityLabel={`Set ${i + 1}. ${was ? `Last time ${saySet(was, m.id, units)}. ` : ''}${is ? `Today ${saySet(is, m.id, units)}` : on ? 'Now' : 'Still to come'}`} style={[styles.cell, on && styles.cellOn]}>
      <Txt role={role} tone="soft" digits numberOfLines={1}>{was ? cell(was) : last ? ' ' : 'New'}</Txt><Txt role={role} tone={is ? 'action' : on ? 'ink' : 'soft'} digits numberOfLines={1} style={is || on ? styles.strong : undefined}>{is ? cell(is) : on ? cell(draft) : 'To come'}</Txt></View>; })}
  </View>;
}

const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1, backgroundColor: c.panel }, none: { justifyContent: 'center', padding: size.gutter, gap: space.s20 }, grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const }, strong: { fontWeight: '700' as const },
  with: { backgroundColor: wash.sand, borderBottomLeftRadius: round.sheet, borderBottomRightRadius: round.sheet, paddingBottom: short ? space.s4 : space.s8 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: space.s8, paddingRight: size.gutter, minHeight: size.target }, barEnd: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  clock: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12 }, pause: { flexDirection: 'row', gap: box.pauseGap }, pauseBar: { width: box.pauseBar, height: box.pauseTall, borderRadius: box.thin, backgroundColor: c.ink },
  lanes: { paddingHorizontal: size.gutter, paddingTop: short ? 0 : space.s4 }, sees: { minHeight: short ? 32 : size.buttonSmall, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, before: { opacity: 1 }, day: { width: face.lane, height: face.lane, borderRadius: face.lane / 2, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, dayWord: { lineHeight: box.dayLine }, lastLine: { paddingVertical: space.s8 },
  middle: { flex: 1 }, tiny: { height: box.tinyMiddle, marginHorizontal: -size.gutter }, scroll: { flex: 1 }, numbers: { gap: space.s8, paddingBottom: space.s16 }, rest: { flexGrow: 1, paddingVertical: space.s4, justifyContent: 'center', paddingHorizontal: size.gutter, gap: short ? space.s8 : space.s12 }, restTop: { flexDirection: 'row', alignItems: roomy ? 'center' : 'flex-end', justifyContent: 'space-between', gap: space.s8 }, restTrack: { height: box.clockBar, borderRadius: box.clockBar, backgroundColor: c.line, overflow: 'hidden' }, restFill: { height: '100%', borderRadius: box.clockBar, backgroundColor: c.action },
  next: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, cheer: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: wash.sun, borderRadius: size.radius, paddingHorizontal: space.s12, minHeight: size.target },
  end: { flex: 1, justifyContent: 'center', gap: space.s24, padding: size.gutter },
  panel: { backgroundColor: c.panel, paddingHorizontal: size.gutter, paddingTop: short ? space.s4 : space.s12, gap: short ? space.s8 : space.s14 }, title: roomy ? {} : { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s12 }, log: { minHeight: short ? size.button : box.log }, pair: { flexDirection: 'row', gap: space.s12 }, hold: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s8 },
  ledger: { flexDirection: 'row', alignItems: 'stretch', borderTopWidth: box.hair, borderBottomWidth: box.hair, borderColor: c.line }, ledgerNames: { width: box.logCol, paddingVertical: space.s8, gap: space.s4 }, cell: { flex: 1, minWidth: 0, paddingVertical: space.s8, paddingHorizontal: space.s8, gap: space.s4 }, cellOn: { backgroundColor: c.chosen },

}));
