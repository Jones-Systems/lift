// This week and next as one list to read. A day opens where it stands, with the same rows and the same bar as Today.
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { addDays, dateNumber, longDay, monday, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, moveWorkout, nameOf, plural, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Workout } from '../../whole/core/types';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import { PickBar, usePick } from './Bar';
import { useGlance, useOpen } from './glance';
import { Act, Big, Flat, Link, Steady, Unfold, useLand } from './parts';
import { WorkoutRows } from './Rows';
import { gutter, sizes } from './tokens';

export function Plan() {
  const { s } = useForm(), { ask, send, floor } = useGlance(), styles = useStyles(), picking = usePick(), [open, setOpen] = useState<string | null>(null), [part, setPart] = useState<'move' | 'add' | null>(null), [land, setLand] = useState<string | null>(null), first = monday(TODAY);
  useEffect(() => { if (ask?.kind === 'free') { setLand(null); setOpen(ask.date); send(null); return; } if (ask?.kind !== 'day') return; const w = s.workouts.find((x) => x.id === ask.id); if (w) { setLand(w.id); setOpen(w.id); setPart(ask.part ?? null); } send(null); }, [ask, send, s.workouts]);
  const week = (from: string) => Array.from({ length: 7 }, (_, i) => addDays(from, i)), toggle = (id: string) => { picking.close(); setLand(null); setPart(null); setOpen(open === id ? null : id); };
  return <Flat testID="plan" floor={picking.pick ? floor : 0} foot={<PickBar picking={picking} />}>
    <View style={styles.main}>{[first, addDays(first, 7)].map((from, n) => { const days = week(from), of = s.workouts.filter((w) => days.includes(w.date)), done = of.filter((w) => w.done).length; return <View key={from} style={styles.week}>
      <View style={styles.head}><Big as={sizes.menu} accessibilityRole="header">{n ? 'Next week' : 'This week'}</Big><Txt tone="soft" digits>{n ? plural(of.length, 'workout') : `${done} of ${of.length} done`}</Txt></View>
      {days.map((d) => { const w = workoutOn(s, d); return w ? <Day key={d} w={w} land={land === w.id} open={open === w.id} onOpen={() => toggle(w.id)}><WorkoutRows key={`${w.id}-${part}`} w={w} picking={picking} part={open === w.id ? part : null} still={s.profile.onHold} /></Day> : <Free key={d} date={d} open={open === d} onOpen={() => toggle(d)} onDone={() => setOpen(null)} />; })}
    </View>; })}</View>
  </Flat>;
}
const When = ({ date, quiet }: { date: string; quiet?: boolean }) => { const styles = useStyles(), today = date === TODAY; return <View style={[styles.when, today && styles.now]}><Steady to={1.3}><Txt role="caption" tone="soft">{today ? 'Today' : shortDay(date)}</Txt><Txt role={quiet ? 'body' : 'button'} tone={quiet ? 'soft' : 'ink'} digits>{`${dateNumber(date)}`}</Txt></Steady></View>; };

function Day({ w, land, open, onOpen, children }: { w: Workout; land: boolean; open: boolean; onOpen: () => void; children: ReactNode }) {
  const row = useLand(land && open), { s } = useForm(), { start } = useWorkout(), go = useOpen(), styles = useStyles(), { roomy } = useLook(), today = w.date === TODAY, moves = w.moves.map((m, i) => (i ? nameOf(m.id).toLowerCase() : nameOf(m.id))).join(', ');
  return <View ref={row} collapsable={false} testID={`day-${w.id}`} style={styles.day}>
    <Tap testID={`day-open-${w.id}`} open={open} label={`${longDay(w.date)}, ${shortDate(w.date)}. ${w.name}. ${w.done ? 'Done' : `${w.minutes} minutes`}. ${moves}`} onPress={onOpen} style={styles.line}><When date={w.date} />
      <View style={styles.grow}><Big as={sizes.name}>{w.name}</Big>{open ? <Txt tone="soft" digits>{[w.done ? 'Done' : `${w.minutes} min`, plural(countSets(w.moves), 'set'), w.time].filter(Boolean).join(', ')}</Txt> : <Txt role="meta" tone="soft">{roomy ? plural(w.moves.length, 'movement') : moves}</Txt>}</View>
      {w.done ? <View style={styles.tick}><Icon name="check" tone="onAction" box={size.iconSmall} /></View> : <Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} />}</Tap>
    <Unfold open={open}><View style={styles.inside}>{children}{w.done ? <Link label="See what you logged" testID="see-log" onPress={() => go('session', { id: w.done! })} /> : s.profile.onHold || s.live ? null : <Button kind={today ? 'main' : 'quiet'} icon="play" testID="day-start" label={today ? 'Start' : 'Do it now'} spoken={`Start ${w.name}`} onPress={() => start(w)} />}</View></Unfold>
  </View>;
}
/** A day with nothing planned. Opening it offers the workouts that could come here. */
function Free({ date, open, onOpen, onDone }: { date: string; open: boolean; onOpen: () => void; onDone: () => void }) {
  const { s, change } = useForm(), styles = useStyles(), { roomy } = useLook(), past = date < TODAY, near = s.workouts.filter((w) => !w.done && w.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4), short = s.sessions.filter((x) => x.date === date);
  const words = short.length ? short.map((x) => x.name).join(', ') : past ? 'Rest' : 'Free';
  if (past) return <View accessible accessibilityLabel={`${longDay(date)}. ${words}`} style={[styles.line, styles.free]}><When date={date} quiet /><Txt tone="soft">{words}</Txt></View>;
  return <View><Tap testID={`free-${date}`} open={open} label={`${longDay(date)}. ${words}. Move a workout here`} onPress={onOpen} style={[styles.line, styles.free]}><When date={date} quiet /><Txt tone="soft" style={styles.grow}>{words}</Txt>{roomy ? null : <Icon name={open ? 'chevron-up' : 'plus'} tone="soft" box={size.iconSmall} />}</Tap>
    <Unfold open={open}><View style={[styles.inside, styles.bring]}><Txt role="bodyStrong">{`Move one to ${longDay(date)}?`}</Txt><View style={styles.acts}>{near.map((w) => <Act key={w.id} testID={`bring-${w.id}`} label={`${w.name}, ${shortDay(w.date)} ${dateNumber(w.date)}`} onPress={() => { onDone(); change(`${w.name} is now on ${longDay(date)}.`, (f) => moveWorkout(f, w.id, date)); }} />)}</View></View></Unfold></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, main: { paddingHorizontal: gutter, paddingTop: space.s4, gap: space.s32 }, week: { gap: 0 }, head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s12, paddingBottom: space.s4 },
  day: {}, line: { flexDirection: 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s14, minHeight: sizes.day1.minHeight, paddingVertical: space.s8 }, free: { ...sizes.rest, paddingVertical: 0, alignItems: 'center' }, when: { ...(roomy ? sizes.dayWide : sizes.day), alignItems: 'center', paddingVertical: space.s4, borderRadius: size.radius }, now: { backgroundColor: wash.glow },
  tick: { ...sizes.tickMark, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, inside: { paddingBottom: space.s20, gap: space.s12 }, bring: { paddingTop: space.s8 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
}));
