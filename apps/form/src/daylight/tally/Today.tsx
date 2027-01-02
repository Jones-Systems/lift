// Today: the whole workout with every set in view. Start makes the same page live.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, moveWorkout, nameOf, nextWorkout, plural, todays, totalLifted } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Part as Shown } from '../../whole/core/types';
import { shows } from '../../whole/areas/account/Settings';
import { Opens } from './more';
import { Arrive, Button, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { groups, peopleStart, type Friend } from '../../whole/areas/people/groups';
import { keepOf } from '../../whole/areas/snacks/keep';
import { shortFor } from '../../whole/areas/snacks/sessions';
import { sayCount, sayPart, sayState, partName, weekParts } from '../../whole/areas/snacks/week';

import { chart, wash } from '../shared/tokens';
import { PickBar, usePick } from './Bar';
import { useGlance, useOpen } from './glance';
import { Live } from './Live';
import { Band, Big, each, Flat, Link, Part, Sets, Steady, Unfold, Words } from './parts';
import { WorkoutRows } from './Rows';
import { gutter, sizes } from './tokens';

export function Today() { const { s } = useForm(); return s.live ? <Arrive rise={0} style={all}><Live /></Arrive> : <Ready />; }
const all = { flex: 1 } as const;
/** Breaks a line after a comma, never inside "35 min". */
const whole = (facts: string) => facts.split(', ').map((x) => x.replace(/ /g, '\u00a0')).join(', ');

function Ready() {
  const { s, change, home } = useForm(), { start } = useWorkout(), { floor, ask, send } = useGlance(), styles = useStyles(), { narrow } = useLook(), picking = usePick(), [show, setShow] = useState<'now' | 'last'>('now');
  useEffect(() => { if (ask?.kind === 'pause' || ask?.kind === 'change') send(null); }, [ask, send]);
  const w = todays(s), next = nextWorkout(s), shown = w ?? next, did = w?.done ? s.sessions.find((x) => x.id === w.done) : undefined, hold = s.profile.onHold, lb = did ? totalLifted(did.moves) : 0;
  const facts = !shown ? '' : did ? [`${did.minutes} min`, plural(countSets(did.moves), 'set'), lb ? `${lb.toLocaleString('en-US')} lb` : ''].filter(Boolean).join(', ') : [w ? '' : sayDay(shown.date), `${shown.minutes} min`, plural(countSets(shown.moves), 'set'), w?.time ?? ''].filter(Boolean).join(', ');
  const on = (part: Shown) => shows(s.prefs, part);
  return <Flat testID="today" floor={picking.pick ? floor : 0} foot={<PickBar picking={picking} />}>
    <View style={styles.main}>
      {shown ? <>
        <View style={styles.head}><View style={styles.headWords}>{w ? null : <Txt role="bodyStrong" tone="action">No workout today. Next is:</Txt>}{did ? <Txt role="bodyStrong" tone="action">Done for today</Txt> : null}<Big as={sizes.menu} accessibilityRole="header">{shown.name}</Big><Txt tone="soft" digits>{whole(facts)}</Txt></View>
          {did || hold ? null : w ? <Button testID="start" icon="play" label="Start" spoken={`Start ${w.name}, ${w.minutes} minutes`} onPress={() => start(w)} style={styles.start} /> : <Button small kind="quiet" testID="bring" label={narrow ? 'Today' : 'Do it today'} onPress={() => change(`${shown.name} is now today.`, (f) => moveWorkout(f, shown.id, TODAY))} />}</View>
        {hold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">One of your health answers means it is safest to ask before you start. You can read your plan in the meantime.</Note> : null}
        {did ? null : <Words label="Which sets to show" testID="show" options={[{ id: 'now', label: w ? 'Today’s sets' : 'The plan' }, { id: 'last', label: 'Last time' }]} value={show} onChange={setShow} />}
        <WorkoutRows key={shown.id} w={shown} picking={picking} past={show === 'last' && !did} still={hold} />
        {did && next ? <Tap label={`Next: ${next.name}, ${sayDay(next.date)}`} onPress={() => { send({ kind: 'day', id: next.id }); home('plan'); }} style={styles.next}><Txt>Next: <Txt role="bodyStrong">{next.name}</Txt>{` on ${longDay(next.date)}`}</Txt></Tap> : null}
      </> : <View style={styles.empty}><Big as={sizes.menu}>Nothing is planned</Big><Txt tone="soft">Your plan is where workouts come from.</Txt><Button kind="quiet" label="Open your plan" onPress={() => home('plan')} style={styles.left} /></View>}
    </View>
    <Band>{w && !did && !hold ? <WarmFirst /> : null}{on('group') ? <Crew /> : null}{on('short-session') ? <Short /> : null}{on('body-week') ? <Body /> : null}</Band>
  </Flat>;
}

/* ---------------- below the workout ---------------- */

const WarmFirst = () => { const open = useOpen(); return <Opens testID="warm-first" big title="Warm up first" sub="A few easy movements, about three minutes" onPress={() => open('warm-up')} />; };

const how = (f: Friend) => (f.today === 'doing' ? 'Training now' : f.today === 'done' ? 'Done today' : f.today === 'resting' ? 'Rest day' : f.week ? 'Not yet today' : '');
const order = (f: Friend) => (f.today === 'doing' ? 0 : f.today === 'done' ? 1 : f.today ? 3 : 2);
/** Who has started, and one tap to cheer. */
function Crew() {
  const { s, mine, home } = useForm(), open = useOpen(), styles = useStyles(), [kept, keep] = mine('people', peopleStart), crew = groups.find((g) => !kept.left.includes(g.id));
  if (!crew) return <Part title="Train with people you know"><Link label="Start a group or join one" onPress={() => home('people')} /></Part>;
  return <Part testID="crew" title={crew.name} end={<Link label="Open" spoken={`Open ${crew.name}`} onPress={() => open('group', { id: crew.id })} />}>
    {[...crew.friends].filter((f) => f.today || f.week).sort((a, b) => order(a) - order(b)).map((f) => { const sent = kept.cheers.includes(f.id), can = f.today === 'doing' || f.today === 'done'; return <View key={f.id} style={styles.friend}>
      <View style={[styles.face, f.today === 'doing' && styles.faceOn]}><Steady to={1.2}><Txt role="bodyStrong">{f.name[0]}</Txt></Steady></View>
      <View style={styles.grow}><Txt role="bodyStrong">{f.name}</Txt><Txt role="meta" tone="soft">{[how(f), f.week ? `${f.week.done} of ${f.week.of} this week` : ''].filter(Boolean).join(', ')}</Txt></View>
      {can ? <Tap testID={`cheer-${f.id}`} disabled={sent} label={sent ? `You cheered ${f.name}` : `Cheer ${f.name}`} onPress={() => keep({ cheers: [...kept.cheers, f.id] }, `Cheer sent to ${f.name}.`)} style={[styles.cheer, sent && styles.cheered]}><Icon name={sent ? 'check' : 'heart'} tone="action" box={size.iconSmall} /><Txt role="bodyStrong" tone="action">{sent ? 'Cheered' : 'Cheer'}</Txt></Tap> : null}</View>; })}
  </Part>;
}
/** One short session, listed before it starts. */
function Short() {
  const { s } = useForm(), { start } = useWorkout(), openScreen = useOpen(), styles = useStyles(), [open, setOpen] = useState(false), one = useMemo(() => shortFor(s, keepOf(s)), [s]); if (!one || s.profile.onHold) return null;
  return <Part testID="short" title="Only a few minutes?">
    <Tap testID="short-open" open={open} label={`${one.name}. ${one.moves.map((m) => nameOf(m.id)).join(', ')}`} onPress={() => setOpen(!open)} style={styles.friend}><View style={styles.grow}><Txt role="bodyStrong">{one.name}</Txt><Txt role="meta" tone="soft">{one.moves.map((m, i) => (i ? nameOf(m.id).toLowerCase() : nameOf(m.id))).join(', ')}</Txt></View><Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
    <Unfold open={open}><View style={styles.short}>{one.moves.map((m) => <View key={m.key} style={styles.friend}><Pic id={m.id} box={sizes.picSmall} plain /><View style={styles.shortMove}><Txt role="bodyStrong">{`${nameOf(m.id)}${each(m.id) ? `, ${each(m.id)}` : ''}`}</Txt><Sets id={m.id} sets={m.sets} kinds="plan" /></View></View>)}<View style={styles.beside}><Button small testID="short-start" icon="play" label="Start" spoken={`Start ${one.name}`} onPress={() => start(one)} /><Link label="Other short sessions" onPress={() => openScreen('snacks')} /></View></View></Unfold>
  </Part>;
}
/** The week by body part, as plain lines: done in green, what the plan still holds in a lighter green. */
const part = (n: number, of: number) => `${Math.max(0, Math.min(100, (n / Math.max(1, of)) * 100))}%` as const;
function Body() {
  const { s } = useForm(), open = useOpen(), styles = useStyles(), { roomy } = useLook(), [every, setEvery] = useState(false), parts = useMemo(() => weekParts(s).filter((p) => p.state !== 'none').sort((a, b) => b.done / b.goal - a.done / a.goal || b.planned - a.planned), [s]), list = every ? parts : parts.slice(0, 4);
  return <Part testID="body-week" title="Your body this week" end={<Link label="Open" spoken="Open your body this week" onPress={() => open('week-body')} />}>
    {list.map((p) => <Tap key={p.id} label={sayPart(p)} onPress={() => open('week-body', { part: p.id })} style={[styles.part, roomy && styles.partTall]}><Txt role="bodyStrong" style={roomy ? undefined : styles.partName}>{partName(p.id)}</Txt><View style={[styles.meter, roomy && styles.meterTall]}><View style={[styles.meterOn, { width: part(p.done, p.goal) }]} /><View style={[styles.meterPlan, { width: part(Math.min(p.planned, p.goal - p.done), p.goal) }]} /></View><Txt role="meta" tone="soft" digits>{sayState(p) || sayCount(p)}</Txt></Tap>)}
    <Txt role="meta" tone="soft">The lighter green is still to come in your plan.</Txt>
    <Link label={every ? 'Show fewer' : `All ${parts.length} parts`} onPress={() => setEvery(!every)} />
  </Part>;
}

/* ---------------- ready-made moments ---------------- */

export const todayStates: Record<string, (f: Facts) => Facts> = {
  done: (f) => { const w = todays(f)!, id = 's-today'; return { ...f, workouts: f.workouts.map((x) => (x === w ? { ...x, done: id } : x)), sessions: [{ id, date: TODAY, name: w.name, minutes: 34, moves: w.moves.map((m) => ({ id: m.id, sets: m.sets })) }, ...f.sessions] }; },
  off: (f) => ({ ...f, workouts: f.workouts.filter((w) => w.date !== TODAY) }), hold: (f) => ({ ...f, profile: { ...f.profile, onHold: true } }), empty: (f) => ({ ...f, workouts: [], sessions: [] }),
  // Five sets, a hold, two weights and bodyweight: the fullest a page of rows gets.
  full: (f) => ({ ...f, workouts: f.workouts.map((w) => (w.date === TODAY ? { ...w, moves: [{ key: 'x1', id: 'floor-press', sets: [{ reps: 12, load: 20 }, { reps: 10, load: 20 }, { reps: 10, load: 25 }, { reps: 8, load: 25 }, { reps: 8, load: 30 }] }, { key: 'x2', id: 'forearm-plank', sets: [{ secs: 30, load: null }, { secs: 45, load: null }] }, { key: 'x3', id: 'overhead-triceps', sets: [{ reps: 12, load: null }, { reps: 12, load: null }, { reps: 10, load: null }], find: true }, ...w.moves.slice(1, 3)] } : w)) }),
};
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, main: { paddingHorizontal: gutter, paddingTop: space.s4 }, headWords: roomy ? {} : { flex: 1, minWidth: 0 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingBottom: space.s4, ...(roomy && { flexDirection: 'column', alignItems: 'stretch' }) }, start: { ...sizes.start }, empty: { gap: space.s12, paddingVertical: space.s24 }, left: { alignSelf: 'flex-start' }, next: { minHeight: size.target, justifyContent: 'center' },
  friend: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button }, face: { ...sizes.heart, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, faceOn: { backgroundColor: wash.glow }, cheer: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.buttonSmall, paddingHorizontal: space.s14, ...sizes.chip, backgroundColor: c.panel }, cheered: { backgroundColor: wash.leaf },
  short: { gap: space.s12, paddingVertical: space.s8 }, shortMove: { flex: 1, gap: space.s4 }, beside: { flexDirection: 'row', alignItems: 'center', gap: space.s16, flexWrap: 'wrap' },
  part: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.buttonSmall }, partTall: { flexDirection: 'column', alignItems: 'stretch', gap: space.s4, paddingVertical: space.s8 }, partName: { ...sizes.meterName }, meter: { flex: 1, ...sizes.meter, backgroundColor: c.quietDown, overflow: 'hidden', flexDirection: 'row' }, meterPlan: { height: '100%', backgroundColor: chart.bar, ...sizes.faint }, meterTall: { flexGrow: 0, flexBasis: 'auto' }, meterOn: { height: '100%', backgroundColor: chart.bar },
}));
