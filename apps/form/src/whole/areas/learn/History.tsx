// Every workout someone did, as a log: the movement, the day, and each set with its reps and weight.
import { useState } from 'react';
import { View } from 'react-native';
import { longDay, sayDay, shortDate } from '../../core/dates';
import { countSets, nameOf, perSide, plural, sayAmount, saySet, sayLoad, totalLifted } from '../../core/facts';
import { useForm } from '../../core/store';
import type { DoneMove, Facts, Params, Session, SetGoal } from '../../core/types';
import { Button, Buttons, Empty, Icon, IconButton, Page, Rows, SetLines, Stack, Stepper, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { Mark, PartKey, PartTag, Round, ShapeSets, usePartColors, WorkoutDots } from '../colors/Mark';
import { alsoWorks, countParts, partName, partOf, sayParts } from '../colors/keep';
import { feelName, useLearn } from './data';
import { inUnits, sayRange, sayWeight } from './numbers';
import { sizes } from './tokens';

/** The sets of one movement side by side: reps over weight. Under each other when the text is large. */
export function SetColumns({ id, sets }: { id: string; sets: readonly SetGoal[] }) {
  const { s } = useForm(), styles = useStyles(), { roomy } = useLook(), colored = usePartColors().on; if (roomy) return <SetLines id={id} sets={sets} />; if (colored) return <ShapeSets id={id} sets={sets} />;
  return <View style={styles.sets}>{sets.map((x, i) => <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${saySet(x, id, s.profile.units)}`} style={styles.set}><Txt role="caption" tone="soft">{`Set ${i + 1}`}</Txt><Txt role="bodyStrong" digits>{sayAmount(x)}</Txt>{x.load ? <Txt role="meta" digits tone="soft">{sayLoad(x, id, s.profile.units)}</Txt> : null}</View>)}</View>;
}
/** A movement's name, which opens its numbers over time, and its sets. */
function Log({ m, pic }: { m: DoneMove; pic?: boolean }) {
  const { go } = useForm(), styles = useStyles(), colored = usePartColors().on, also = colored ? alsoWorks(m.id) : '';
  return <View style={styles.log}><Tap label={`${nameOf(m.id)}, over time`} onPress={() => go('trend', { id: m.id })} style={styles.name}>{pic ? colored ? <Round id={m.id}><Pic id={m.id} box={size.step} plain /></Round> : <Pic id={m.id} box={size.step} /> : null}<View style={styles.grow}><Txt role="bodyStrong">{nameOf(m.id)}</Txt>{perSide(m.id) ? <Txt role="caption" tone="soft">Each side</Txt> : null}{colored ? <PartTag id={m.id} words={`${partName[partOf(m.id)]}${also ? `. Also ${also}` : ''}`} /> : null}</View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap><SetColumns id={m.id} sets={m.sets} /></View>;
}

const PAGE = 5, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function History({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), [kept, keep] = useLearn(), [n, setN] = useState(PAGE), [near, setNear] = useState(!!p.from), from = near ? p.from : undefined, to = near ? p.to : undefined, colored = usePartColors().on, only = near ? p.move : kept.past;
  const list = s.sessions.filter((x) => (!from || (x.date >= from && x.date <= to!)) && (!only || x.moves.some((m) => m.id === only))), shown = list.slice(0, n), month = (x: Session) => `${MONTHS[Number(x.date.slice(5, 7)) - 1]} ${x.date.slice(0, 4)}`;
  return <Page testID="history" title="Past workouts">
    {s.sessions.length ? <View style={styles.choose}>{from ? <Button small kind="quiet" icon="x" testID="history-all" label={`${sayRange(from, to!)}${only ? `, ${nameOf(only)}` : ''}`} spoken="Show every workout" onPress={() => setNear(false)} /> : <Button small kind="quiet" icon={only ? 'x' : 'search'} testID="history-filter" label={only ? nameOf(only) : 'Find a movement'} spoken={only ? `Only ${nameOf(only)}. Show every workout` : undefined} onPress={() => (only ? keep({ past: undefined }) : go('choose-movement', { for: 'history' }))} />}<Txt role="meta" tone="soft" style={styles.count}>{plural(list.length, 'workout')}</Txt></View> : null}
    {shown.length ? <View style={styles.all}>{shown.map((x, i) => <View key={x.id} style={styles.day}>
      {!i || month(x) !== month(shown[i - 1]) ? <Txt role="sectionTitle" accessibilityRole="header" style={i ? styles.month : undefined}>{month(x)}</Txt> : null}
      <Tap testID={`past-${x.id}`} label={`${x.name}, ${sayDay(x.date)}, ${x.minutes} minutes. Open it`} onPress={() => go('session', { id: x.id })} style={styles.dayHead}><View style={styles.grow}><Txt role="button">{sayDay(x.date)}</Txt><Txt role="meta" tone="soft">{`${x.name}, ${x.minutes} min`}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>
      {colored ? <WorkoutDots moves={x.moves} label={sayParts(countParts(x.moves))} /> : null}
      <View style={styles.moves}>{x.moves.filter((m) => !only || m.id === only).map((m, k) => <View key={`${m.id}-${k}`} style={styles.short}>{colored ? <View style={styles.marked}><Mark part={partOf(m.id)} /><Txt role="bodyStrong" style={styles.shrink}>{`${nameOf(m.id)}${perSide(m.id) ? ', each side' : ''}`}</Txt><Txt role="meta" tone="soft">{partName[partOf(m.id)]}</Txt></View> : <Txt role="bodyStrong">{`${nameOf(m.id)}${perSide(m.id) ? ', each side' : ''}`}</Txt>}<SetColumns id={m.id} sets={m.sets} /></View>)}</View>
    </View>)}{list.length > n ? <Button kind="quiet" testID="history-more" label="Earlier workouts" onPress={() => setN(n + PAGE * 2)} /> : null}</View>
      : <Empty title={s.sessions.length ? 'Nothing logged then' : 'No workouts yet'} action={s.sessions.length ? undefined : 'Go to Today'} onAction={() => go('today')}>{s.sessions.length ? 'Pick another time or movement.' : 'Each one is kept here, set by set.'}</Empty>}
  </Page>;
}

const fixSet = (f: Facts, id: string, at: number, n: number, set: SetGoal): Facts => ({ ...f, sessions: f.sessions.map((x) => (x.id === id ? { ...x, moves: x.moves.map((m, i) => (i === at ? { ...m, sets: m.sets.map((y, k) => (k === n ? set : y)) } : m)) } : x)) });
const dropSession = (f: Facts, id: string): Facts => ({ ...f, sessions: f.sessions.filter((x) => x.id !== id), workouts: f.workouts.map((w) => (w.done === id ? { ...w, done: undefined } : w)) });
export function SessionPage({ p }: { p: Params }) {
  const { s, go, back, set, change } = useForm(), styles = useStyles(), [kept] = useLearn(), [fixing, setFixing] = useState(false), [open, setOpen] = useState<string | null>(null), colored = usePartColors().on, x = s.sessions.find((y) => y.id === p.id);
  if (!x) return <Page title="Past workout"><Empty title="This workout isn't here any more" action="Past workouts" onAction={() => go('history')} /></Page>;
  const total = totalLifted(x.moves), { units } = s.profile;
  return <Page testID="session" title={x.name} kicker={`${longDay(x.date)}, ${shortDate(x.date)}`} trailing={<><IconButton icon={fixing ? 'check' : 'pencil'} on={fixing} testID="session-fix" label={fixing ? 'Done correcting' : 'Correct a set'} onPress={() => { setFixing(!fixing); setOpen(null); }} /><IconButton icon="share" label="Share this workout" onPress={() => go('share', { id: x.id })} /></>}>
    <Txt tone="soft">{[plural(x.minutes, 'minute'), plural(countSets(x.moves), 'set'), total ? `${sayWeight(total, units)} lifted` : ''].filter(Boolean).join(', ')}</Txt>
    {colored ? <PartKey counts={countParts(x.moves)} /> : null}
    {fixing ? <Txt>Tap a set to correct it.</Txt> : null}
    <Rows>{x.moves.map((m, i) => { const note = kept.felt.find((y) => y.of === m.id && y.date === x.date); return <View key={`${m.id}-${i}`}>{fixing ? <View style={styles.log}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetLines id={m.id} sets={m.sets} onPress={(n) => setOpen(open === `${i}-${n}` ? null : `${i}-${n}`)} />{m.sets.map((y, n) => (open === `${i}-${n}` ? <Fix key={n} set={y} units={units} onChange={(next) => set((f) => fixSet(f, x.id, i, n, next))} /> : null))}</View> : <Log m={m} pic />}
      {note && !fixing ? <View style={styles.note}><Txt role="meta" tone="soft">{[note.feel && feelName(note.feel), note.words].filter(Boolean).join('. ')}</Txt></View> : null}</View>; })}</Rows>
    {fixing ? <Button kind="stop" icon="trash-2" testID="session-delete" label="Delete this workout" onPress={() => { back(); change(`${x.name} on ${shortDate(x.date)} is deleted.`, (f) => dropSession(f, x.id)); }} /> : null}
  </Page>;
}
function Fix({ set, units, onChange }: { set: SetGoal; units: 'lb' | 'kg'; onChange: (set: SetGoal) => void }) {
  const timed = set.secs !== undefined;
  return <Stack gap="s8"><Buttons><Stepper testID="fix-amount" label={timed ? 'seconds' : 'reps'} unit={timed ? 'seconds' : 'reps'} value={`${timed ? set.secs : set.reps}`} onDown={() => onChange(timed ? { ...set, secs: Math.max(5, set.secs! - 5) } : { ...set, reps: Math.max(1, (set.reps ?? 1) - 1) })} onUp={() => onChange(timed ? { ...set, secs: set.secs! + 5 } : { ...set, reps: (set.reps ?? 0) + 1 })} />
    {set.load ? <Stepper testID="fix-load" label="weight" unit={units} value={`${Math.round(inUnits(set.load, units))}`} downOff={set.load <= 5} onDown={() => onChange({ ...set, load: Math.max(5, set.load! - 5) })} onUp={() => onChange({ ...set, load: set.load! + 5 })} /> : null}</Buttons></Stack>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, count: { flexShrink: 0 }, sets: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24, rowGap: space.s8 }, set: { ...sizes.setColumn }, log: { padding: space.s16, gap: space.s12 }, name: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, note: { paddingHorizontal: space.s16, paddingBottom: space.s16, marginTop: -space.s4 },
  choose: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', justifyContent: 'space-between', gap: space.s12 }, all: { gap: space.s24 }, day: { gap: space.s12 }, month: { paddingTop: space.s16 }, dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingTop: space.s16, borderTopWidth: size.line, borderTopColor: c.line }, moves: { gap: space.s16 }, short: { gap: space.s4 }, marked: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.s8 }, shrink: { flexShrink: 1 },
}));
