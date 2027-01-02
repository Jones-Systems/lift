// One planned workout, unfolded: what to do with it, and every movement as a line that opens to the person, its sets and its cues.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { canGo, canShorten, dayIs, dayWord, edit, goTo, leaveOut, loggedOn, modeOf, place, placeName, placeOf, placesOf, sayPlace, sayShifts, setMode, setOrder, SHORT, shiftsFor, type Mode } from '../../whole/areas/today/changes';
import { helpFor } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import { nameOf, perSide, plural, removeMove, sayLast, sayLoad, saySet, setSets } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { Rise } from './alive';
import { CueList } from './Cues';
import { sayShortly } from './Moves';
import { SetDials } from './Panels';
import { partsOf } from './say';
import { Stand } from './Stand';
import { Suits } from './Today';
import { big, gutter, sizes } from './tokens';
import { Act, Big, Choose, Round, Word } from './words';

const MOST = 6, said: Record<Mode, (n: string) => string> = { plan: (n) => `${n} is back as planned.`, light: (n) => `${n} is lighter: less weight, or fewer reps.`, short: (n) => `${n} is now ${SHORT} minutes: 3 movements, 2 sets each.` };
export function Work({ w, open, onOpen, started }: { w: Workout; open: string | null; onOpen: (key: string | null) => void; /** The start button is already on the page. */ started?: boolean }) {
  const { s, change, go } = useForm(), { start } = useWorkout(), styles = useStyles(), [order, setOrdering] = useState(false), { units, onHold: hold } = s.profile, log = w.done ? loggedOn(s, w.date) : undefined, going = s.live?.workoutId === w.id, mode = modeOf(s, w.id), places = placesOf(s, w.id), today = w.date === TODAY, missed = dayIs(s, w.date) === 'missed', locked = going || !!log;
  useEffect(() => { setOrdering(false); }, [w.id]);
  const bring = () => { const shifts = shiftsFor(s, w.id, TODAY); change(sayShifts(shifts), (f) => place(f, shifts)); }, shift = (i: number, by: number) => { const keys = w.moves.map((m) => m.key), [key] = keys.splice(i, 1); keys.splice(i + by, 0, key); change(`${nameOf(w.moves[i].id)} is now number ${i + by + 1}.`, (f) => setOrder(f, w.id, keys)); };
  const list: readonly PlannedMove[] = log ? log.moves.map((m, i) => ({ ...m, key: `${m.id}-${i}` })) : w.moves;
  return <View testID="work">
    {log ? <View style={styles.acts}><Act kind="quiet" testID="open-log" label="See what you did" onPress={() => go('session', { id: log.id })} /></View> : hold ? null : going ? (started ? null : <View style={styles.acts}><Act icon="play" testID="day-start" label="Keep going" onPress={() => start()} /></View>) : started ? null : today ? <View style={styles.acts}><Act icon="play" testID="day-start" label="Start" onPress={() => start(w)} /></View> : canGo(s, w.id, TODAY) ? <View style={styles.acts}><Act testID="day-today" label="Do it today" onPress={bring} /></View> : null}
    {locked ? null : <><Suits w={w} /><View style={styles.tools}><Word testID="day-move" icon="calendar-days" label="Move" spoken={`Move ${w.name} to another day`} onPress={() => go('move-day', { id: w.id })} /><Word testID="day-add" icon="plus" label="Add" spoken="Add a movement" onPress={() => go('add-move', { id: w.id })} />{w.moves.length > 1 ? <Word testID="day-order" icon={order ? 'check' : 'arrow-up'} label={order ? 'Done' : 'Order'} spoken={order ? 'Done changing the order' : 'Change the order'} onPress={() => { onOpen(null); setOrdering(!order); }} /> : null}</View>
      {hold ? null : <View style={styles.pad}>{places.length ? <Choose testID="where" label="Where" options={places.map((id) => ({ id, label: placeName(s, id) }))} value={placeOf(s, w.id)} onChange={(to) => change(sayPlace(s, w.id, to), (f) => goTo(f, w.id, to))} /> : null}
        <Choose testID="mode" label="How much" options={[{ id: 'plan' as const, label: 'As planned' }, { id: 'light' as const, label: 'Lighter' }, ...(canShorten(w) || mode === 'short' ? [{ id: 'short' as const, label: 'Shorter' }] : [])]} value={mode} onChange={(how) => change(said[how](w.name), (f) => setMode(f, w.id, how))} /></View>}</>}
    {list.map((m, i) => { const on = open === m.key, name = nameOf(m.id); return <Rise key={`${w.id}-${m.key}`} after={i * 50} from={24}><View style={[styles.item, on && styles.itemOn]}>
      <View style={styles.row}><Tap testID={`move-${m.id}`} open={order ? undefined : on} label={`${name}. ${sayShortly(m, units)}${perSide(m.id) ? ' each side' : ''}. ${partsOf(m.id)}`} onPress={() => (order ? undefined : onOpen(on ? null : m.key))} style={styles.tap}>{on ? null : <Pic id={m.id} box={sizes.pic} plain playing={false} />}<View style={styles.grow}><Txt role={on ? 'exerciseTitle' : 'bodyStrong'}>{name}</Txt><Txt role="meta" tone="soft" digits>{sayShortly(m, units)}</Txt><Txt role="meta" tone="soft">{partsOf(m.id)}</Txt></View>{order ? null : <Icon name={on ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} />}</Tap>
        {order ? <View style={styles.order}><Round icon="arrow-up" testID={`up-${i}`} label={`Move ${name} up`} disabled={i === 0} onPress={() => shift(i, -1)} /><Round icon="arrow-down" testID={`down-${i}`} label={`Move ${name} down`} disabled={i === list.length - 1} onPress={() => shift(i, 1)} /></View> : null}</View>
      {on ? <Opened w={w} m={m} locked={locked} /> : null}</View></Rise>; })}
    {locked ? <View style={styles.tail} /> : <View style={styles.tools}><Word testID="leave-out" tone="soft" label={missed ? 'Let this one go' : 'Take this workout out'} onPress={() => change(`${w.name} is out of your plan ${dayWord(w.date) === 'today' ? 'for today' : `for ${dayWord(w.date)}`}.`, (f) => leaveOut(f, w.id))} /></View>}
  </View>;
}
/** One movement in full, across the whole page. */
function Opened({ w, m, locked }: { w: Workout; m: PlannedMove; locked: boolean }) {
  const { s, go, change } = useForm(), styles = useStyles(), { width, short } = useLook(), { units } = s.profile, [at, setAt] = useState<number | null>(null), name = nameOf(m.id), set = at === null ? undefined : m.sets[at], help = helpFor(s, m.id), last = sayLast(s, m.id);
  const save = (sets: SetGoal[], words: string) => change(words, (f) => edit(f, w.id, (x) => setSets(x, w.id, m.key, sets)));
  return <View><Stand id={m.id} w={width} h={short ? 220 : 280} names onTap={() => go('movement', { id: m.id })} tapLabel={`See how to do ${name}`} testID="open-person" />
    <View style={styles.under}>
      <View style={styles.sets}>{m.sets.map((x, i) => { const on = at === i, load = sayLoad(x, m.id, units); return <Tap key={i} disabled={locked} testID={`set-${i + 1}`} label={`Set ${i + 1}, ${saySet(x, m.id, units)}`} hint="Change this set" chosen={on} onPress={() => setAt(on ? null : i)} style={styles.set}><Big as={big.small} cap={1.2}>{x.secs ?? x.reps ?? 0}</Big><Txt role="caption" tone="soft" maxFontSizeMultiplier={1.3}>{load || (m.find ? 'find weight' : x.secs === undefined ? 'reps' : 'seconds')}</Txt><View style={[styles.line, on && styles.lineOn]} /></Tap>; })}</View>
      {set && at !== null && !locked ? <View style={styles.dials}><SetDials testID="edit" id={m.id} set={set} onChange={(next) => save(m.sets.map((x, i) => (i === at ? next : x)), `${name}, set ${at + 1}: ${saySet(next, m.id, units)}.`)} />{m.sets.length > 1 ? <Word testID="save-all" label={`Make every set ${saySet(set, m.id, units)}`} onPress={() => save(m.sets.map(() => ({ ...set })), `${name}: every set is ${saySet(set, m.id, units)}.`)} /> : null}</View> : null}
      {locked ? null : <View style={styles.words}>{m.sets.length < MOST ? <Word testID="sets-up" icon="plus" label="One more set" onPress={() => save([...m.sets, { ...m.sets[m.sets.length - 1] }], `${name}: ${plural(m.sets.length + 1, 'set')}.`)} /> : null}{m.sets.length > 1 ? <Word testID="sets-down" icon="minus" label="One less" onPress={() => { setAt(null); save(m.sets.slice(0, -1), `${name}: ${plural(m.sets.length - 1, 'set')}.`); }} /> : null}</View>}
      {last ? <Txt tone="soft" digits>{last}</Txt> : null}{help ? <Txt tone="care">{help}</Txt> : null}{m.why ? <Txt tone="soft">{m.why}</Txt> : null}
      <CueList id={m.id} />
      <View style={styles.words}>{locked ? null : <Word testID={`swap-${m.id}`} icon="repeat" label="Swap" spoken={`Swap ${name} for another movement`} onPress={() => go('add-move', { id: w.id, key: m.key })} />}<Word testID={`how-${m.id}`} icon="person-standing" label="How to do it" onPress={() => go('movement', { id: m.id })} />{!locked && w.moves.length > 1 ? <Word testID={`out-${m.id}`} tone="soft" label="Take it out" spoken={`Take ${name} out of this workout`} onPress={() => change(`${name} is out of this workout.`, (f) => edit(f, w.id, (x) => removeMove(x, w.id, m.key)))} /> : null}</View>
    </View></View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, acts: { paddingHorizontal: gutter, paddingTop: space.s4, paddingBottom: space.s8 }, pad: { paddingHorizontal: gutter, paddingBottom: space.s8 }, tools: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24, paddingHorizontal: gutter }, tail: { height: space.s16 },
  item: { borderTopWidth: sizes.hair, borderTopColor: c.line }, itemOn: { backgroundColor: wash.leafPale }, row: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'center' }, tap: { flexGrow: 1, flexShrink: 1, flexBasis: roomy ? undefined : 0, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: gutter, paddingVertical: space.s8, minHeight: size.step }, order: { flexDirection: 'row', gap: space.s8, paddingRight: gutter, paddingLeft: roomy ? gutter : 0, paddingBottom: roomy ? space.s8 : 0 },
  under: { paddingHorizontal: gutter, paddingBottom: space.s16, gap: space.s8 }, sets: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s12 }, set: { minWidth: space.s64, gap: space.s2, paddingTop: space.s8 }, line: { ...sizes.under, ...sizes.clear, marginTop: space.s4 }, lineOn: { backgroundColor: c.action }, dials: { gap: space.s4, paddingTop: space.s8 }, words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s24 },
}));
