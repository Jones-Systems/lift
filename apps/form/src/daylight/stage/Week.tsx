// What is coming, and every way to change it. A slim line of days; the person does the chosen day's movements while you change them.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Family } from '../../movements/contract';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import { answerFor, fits, helpFor, insteadOf, suitable } from '../../whole/core/care';
import { addDays, dateNumber, longDay, monday, sayDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { addMove, countSets, moveWorkout, nameOf, nextWorkout, plural, removeMove, saySet, setSets, shiftMove, swapMove, totalLifted, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove, Workout } from '../../whole/core/types';
import { Button, Buttons, Chip, Chips, Empty, Field, Icon, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Board, Hair, Part } from './Board';
import { sayWhen, useWalk } from './Now';
import type { Level } from './scene';
import { Line, Lines, Lineup, SetDials, SetTable } from './parts';
import { k, sizes } from './tokens';

const DAYS = Array.from({ length: 14 }, (_, i) => addDays(monday(TODAY), i));
/** Two weeks as one line. A dot is a workout, a tick is one you did. */
function DayLine({ at, onPick, off }: { at: string; onPick: (date: string) => void; /** Days that can't be chosen. */ off?: (date: string) => boolean }) {
  const { s } = useForm(), styles = useStyles(), { calm, roomy } = useLook(), each = roomy ? k.dayWide : k.day, scroll = useRef<ScrollView>(null), [wide, setWide] = useState(0), i = DAYS.indexOf(at);
  useEffect(() => { if (wide) scroll.current?.scrollTo({ x: Math.max(0, size.gutter + (i + 0.5) * each + (i > 6 ? space.s20 : 0) - wide / 2), animated: !calm }); }, [calm, each, i, wide]);
  return <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel="This week and next" onLayout={(e) => setWide(e.nativeEvent.layout.width)} style={styles.days} contentContainerStyle={styles.dayRow}>{DAYS.map((date, n) => {
    const w = workoutOn(s, date), done = !!w?.done, on = date === at, today = date === TODAY;
    return <Tap key={date} role="tab" testID={`day-${date}`} chosen={on} disabled={off?.(date)} label={`${today ? 'Today, ' : ''}${longDay(date)}, ${shortDate(date)}. ${done ? `${w!.name}, done` : w ? w.name : 'No workout'}`} onPress={() => onPick(date)} style={[styles.day, { width: each }, n === 7 && styles.nextWeek, off?.(date) && styles.off]}>
      <Txt role="caption" tone={on || today ? 'ink' : 'soft'} maxFontSizeMultiplier={1.2}>{today ? 'Today' : shortDay(date)}</Txt>
      <View style={[styles.dayMark, on && styles.dayOn]}><Txt role="bodyStrong" digits tone={on ? 'onAction' : w ? 'ink' : 'soft'} maxFontSizeMultiplier={1.3}>{dateNumber(date)}</Txt></View>
      <View style={styles.dots}>{done ? <Icon name="check" tone="action" box={size.iconSmall} /> : w ? <View style={styles.dot} /> : null}</View>
    </Tap>; })}</ScrollView>;
}

export function Week(_: { p: Params }) {
  const { mine } = useForm(), [{ day }, keep] = mine('stage', { day: TODAY });
  return <Day date={day} days={<DayLine at={day} onPick={(date) => keep({ day: date })} />} testID="plan" />;
}
export function DayPage({ p }: { p: Params }) {
  const { s, go } = useForm(), w = s.workouts.find((x) => x.id === p.id);
  if (!w) return <Board testID="day" title="Not in your plan" line="This workout was taken out." foot={<Button label="Open your week" onPress={() => go('plan')} />} />;
  return <Day date={w.date} testID="day" first={Math.max(0, w.moves.findIndex((m) => m.key === p.open))} raised />;
}
function Day({ date, days, testID, first = 0, raised }: { date: string; days?: React.ReactNode; testID: string; first?: number; raised?: boolean }) {
  const { s, go, change } = useForm(), { start, live } = useWorkout(), w = workoutOn(s, date), done = w?.done ? s.sessions.find((x) => x.id === w.done) : undefined, next = nextWorkout(s, date), moves = (done ?? w)?.moves ?? [], { at, pick, walk } = useWalk(moves.length, first), m = moves[at], { short, roomy } = useLook(), tight = short && roomy, today = date === TODAY, [level, setLevel] = useState<Level>(raised ? 'half' : 'low'), free = s.workouts.filter((x) => !x.done && x.date !== date && x.date >= TODAY);
  // In the week the day is what fills the stage, so the panel need not say it twice.
  const when = days ? shortDate(date) : sayDay(date).includes(',') ? sayDay(date) : `${sayDay(date)}, ${shortDate(date)}`, total = done ? totalLifted(done.moves) : 0;
  if (!w || !m) return <Board testID={testID} title="No workout" line={when} under={days} scene={{ id: 'calf-raise', pose: 'stands', title: today ? 'Rest today' : 'A day off', line: next ? `Next is ${next.name}, ${sayWhen(next.date)}` : undefined }}
    foot={date >= TODAY && free.length ? <Button kind="quiet" testID="bring" label={`Move ${free[0].name} here`} onPress={() => change(`${free[0].name} is now on ${longDay(date)}.`, (f) => moveWorkout(f, free[0].id, date))} /> : next ? <Button kind="quiet" label={`See ${next.name}`} onPress={() => go('day', { id: next.id })} /> : undefined}>
    {date >= TODAY && free.length > 1 ? <Part title="Or bring another one here"><Lines>{free.slice(1).map((x) => <Line key={x.id} testID={`bring-${x.id}`} left={<Pic id={x.moves[0].id} plain playing={false} />} title={x.name} sub={`Now on ${sayDay(x.date)}`} onPress={() => change(`${x.name} is now on ${longDay(date)}.`, (f) => moveWorkout(f, x.id, date))} />)}</Lines></Part> : null}
  </Board>;
  return <Board testID={testID} title={w.name} line={[when, w.time, done ? (total ? `${total.toLocaleString('en-US')} lb lifted` : '') : tight && days ? '' : `${w.minutes} minutes`].filter(Boolean).join(', ')} level={level} onLevel={setLevel}
    scene={{ id: m.id, title: days ? sayWhen(date) : nameOf(m.id), line: days ? `${nameOf(m.id)}, ${at + 1} of ${moves.length}` : `${at + 1} of ${moves.length}` }} acts={{ walk }}
    under={days} shelfLow shelf={<Lineup label={`Movements in ${w.name}`} ids={moves.map((x) => x.id)} at={at} onPick={pick} done={done ? () => true : undefined} />}
    foot={done ? <Button kind="quiet" testID="see-done" label="See the whole workout" onPress={() => go('session', { id: done.id })} /> : days ? <Buttons>{level === 'full' ? null : <Button fill testID="change-it" label="Change it" onPress={() => setLevel('full')} />}{tight && level !== 'full' ? null : <Button fill kind="quiet" testID="day-move" label="Move it" spoken={`Move ${w.name} to another day`} onPress={() => go('move-day', { id: w.id })} />}</Buttons>
      : live ? <Button icon="play" testID="start" label="Back to your workout" onPress={() => start()} />
      : today && !s.profile.onHold ? <Button icon="play" testID="start" label="Start" spoken={`Start ${w.name}, ${w.minutes} minutes`} onPress={() => start(w)} /> : <Button kind="quiet" icon="calendar-days" testID="day-move" label="Move to another day" onPress={() => go('move-day', { id: w.id })} />}>
    {done ? <Part title={nameOf(m.id)} action="How to do it" onAction={() => go('movement', { id: m.id })}><SetTable id={m.id} sets={m.sets} title="What you did" /></Part> : <Edit key={(m as PlannedMove).key} w={w} m={m as PlannedMove} at={at} onMoved={(by) => pick(at + by)} />}
    {done ? null : <><Hair /><Buttons><Button fill kind="quiet" icon="plus" testID="day-add" label="Add a movement" onPress={() => go('add-move', { id: w.id })} />{today && !days ? <Button fill kind="quiet" icon="calendar-days" testID="day-move" label="Another day" onPress={() => go('move-day', { id: w.id })} /> : null}</Buttons>
      {(days || !today) && !live && !s.profile.onHold ? <Lines><Line testID="day-start" title={today ? `Start ${w.name}` : 'Do this one now'} sub={today ? `${w.minutes} minutes` : 'It stays on its day until you finish'} onPress={() => start(w)} /></Lines> : null}</>}
  </Board>;
}
/** One movement of a planned workout: tap a set to change it. */
function Edit({ w, m, at, onMoved }: { w: Workout; m: PlannedMove; at: number; onMoved: (by: -1 | 1) => void }) {
  const { s, go, change } = useForm(), styles = useStyles(), [open, setOpen] = useState<number | null>(null), name = nameOf(m.id), units = s.profile.units, answer = answerFor(s, m.id), put = (sets: PlannedMove['sets'], words: string) => change(words, (f) => setSets(f, w.id, m.key, sets));
  return <Part title={name} action="How to do it" actionID="how" onAction={() => go('movement', { id: m.id })}>
    {answer.is === 'yes' ? null : <Note kind="care" icon="shield-check">{answer.is === 'help' ? helpFor(s, m.id)! : `${answer.why}. Swap it for something that suits you.`}</Note>}
    <View>{m.sets.map((set, i) => <View key={i} style={i ? styles.setTop : null}>
      <Tap testID={`set-${i}`} label={`Set ${i + 1}, ${saySet(set, m.id, units)}`} hint="Change it" open={open === i} onPress={() => setOpen(open === i ? null : i)} style={styles.set}><Txt role="meta" tone="soft" digits style={styles.setName}>{`Set ${i + 1}`}</Txt><Txt role="bodyStrong" digits style={styles.grow}>{saySet(set, m.id, units)}</Txt><Icon name={open === i ? 'chevron-up' : 'pencil'} tone="soft" box={size.iconSmall} /></Tap>
      {open === i ? <View style={styles.dials}><SetDials testID="plan-" id={m.id} set={set} onChange={(next) => put(m.sets.map((x, n) => (n === i ? next : x)), `${name}, set ${i + 1}: ${saySet(next, m.id, units)}.`)} />{m.find ? <Txt role="meta" tone="soft">You’ll find the weight when you do it.</Txt> : null}</View> : null}
    </View>)}</View>
    <Chips label={`Change ${name}`}>
      <Chip icon="repeat" testID="swap" label="Swap" onPress={() => go('add-move', { id: w.id, key: m.key })} />
      {m.sets.length < 6 ? <Chip icon="plus" testID="more-sets" label="Add a set" onPress={() => put([...m.sets, { ...m.sets[m.sets.length - 1] }], `${name}: ${plural(m.sets.length + 1, 'set')}.`)} /> : null}
      {m.sets.length > 1 ? <Chip icon="minus" testID="fewer-sets" label="One set fewer" onPress={() => { setOpen(null); put(m.sets.slice(0, -1), `${name}: ${plural(m.sets.length - 1, 'set')}.`); }} /> : null}
      {at > 0 ? <Chip icon="arrow-left" testID="earlier" label="Earlier" onPress={() => { change(`${name} is now earlier.`, (f) => shiftMove(f, w.id, m.key, -1)); onMoved(-1); }} /> : null}
      {at < w.moves.length - 1 ? <Chip icon="arrow-right" testID="later" label="Later" onPress={() => { change(`${name} is now later.`, (f) => shiftMove(f, w.id, m.key, 1)); onMoved(1); }} /> : null}
      {w.moves.length > 1 ? <Chip icon="trash-2" testID="take-out" label="Take it out" onPress={() => change(`${name} is out of this workout.`, (f) => removeMove(f, w.id, m.key))} /> : null}
    </Chips>
  </Part>;
}

/** To another day: pick it on the same line of days, read what happens, then say so. */
export function MoveDay({ p }: { p: Params }) {
  const { s, back, change, mine } = useForm(), { short, roomy } = useLook(), tight = short && roomy, [, keep] = mine('stage', { day: TODAY }), w = s.workouts.find((x) => x.id === p.id), [to, setTo] = useState<string | null>(null); if (!w) return <Board title="Not in your plan" start="half" />;
  const there = to ? workoutOn(s, to) : undefined, off = (d: string) => d < TODAY || d === w.date || !!workoutOn(s, d)?.done, said = (d: string) => (d === TODAY ? 'today' : longDay(d));
  return <Board testID="move-day" title={to ? `${to === TODAY ? 'Today' : longDay(to)}, ${shortDate(to)}` : 'Which day?'} line={!to ? (tight ? `Now on ${said(w.date)}` : `${w.name} is on ${said(w.date)} now.`) : there ? (tight ? 'They change places.' : `${there.name} goes to ${said(w.date)}. They change places.`) : 'This day is free.'} under={<DayLine at={to ?? w.date} onPick={setTo} off={off} />}
    foot={<Button testID="move-confirm" disabled={!to} label={!to ? 'Pick a day' : tight ? 'Move it' : `Move it to ${said(to)}`} spoken={to ? `Move it to ${said(to)}` : undefined} onPress={() => { if (!to) return; back(); keep({ day: to }); change(`${w.name} is now on ${said(to)}.`, (f) => moveWorkout(f, w.id, to)); }} />} levels={['low']}><View /></Board>;
}

/** Try a movement on the stage before taking it. Nothing that doesn't suit this person is shown. */
export function Choose({ title, line, from, taken, onUse, say }: { title: string; line?: string; /** What it takes the place of. */ from?: string; taken: readonly string[]; onUse: (id: string) => void; say: (name: string) => string }) {
  const { s } = useForm(), styles = useStyles(), [query, setQuery] = useState(''), family = from ? movementById[from]?.family : undefined, near = from ? insteadOf(s, from, taken) : null, free = (id: string) => !taken.includes(id) && id !== from;
  const fine = suitable(s).filter((m) => free(m.id)), found = query.trim() ? searchMovements(movements, { query }).filter((m) => free(m.id)) : null, list = found ? found.filter((m) => fits(s, m.id)) : family ? [...fine.filter((m) => m.id === near), ...fine.filter((m) => m.id !== near && kin(m.family, family) && m.level <= movementById[from!].level + 1)] : fine, out = (found ?? movements.filter((m) => free(m.id) && (!family || kin(m.family, family)))).filter((m) => !fits(s, m.id)).length;
  const [tried, setTried] = useState<string | null>(null), on = tried && list.some((m) => m.id === tried) ? tried : list[0]?.id ?? null, i = list.findIndex((m) => m.id === on), help = on ? helpFor(s, on) : null;
  return <Board testID="add-move" start="half" levels={['half', 'full']} title={title} line={line} scene={on ? { id: on, title: nameOf(on), line: movementById[on].everyday } : undefined} acts={{ walk: list.length > 1 ? (by) => setTried(list[(i + by + list.length) % list.length].id) : undefined }}
    foot={<>{help ? <Txt role="meta" tone="care">{help}</Txt> : null}<Button testID="use-move" disabled={!on} label={on ? say(nameOf(on)) : 'Pick a movement'} onPress={() => on && onUse(on)} /></>}>
    <Field label="Search movements" hideLabel placeholder="Search by name or part of the body" value={query} onChangeText={setQuery} testID="move-search" />
    {list.length ? <View>{list.map((m, n) => <Tap key={m.id} role="radio" chosen={m.id === on} testID={`pick-${m.id}`} label={`${m.name}. ${m.everyday}`} onPress={() => setTried(m.id)} style={[styles.choice, n > 0 && styles.setTop]}><Pic id={m.id} plain playing={m.id === on} /><View style={styles.grow}><Txt role="bodyStrong" tone={m.id === on ? 'action' : 'ink'}>{m.name}</Txt><Txt role="meta" tone="soft">{m.id === near && !found ? 'The closest match' : m.everyday}</Txt></View>{m.id === on ? <Icon name="check" tone="action" /> : null}</Tap>)}</View> : <Empty title="Nothing by that name">Try a part of the body, like legs or back.</Empty>}
    {out ? <Txt role="meta" tone="soft">{`${plural(out, 'movement')} left out because of what you told us.`}</Txt> : null}
  </Board>;
}
const kin = (a: Family, b: Family) => a === b || (['legs', 'hips'].includes(a) && ['legs', 'hips'].includes(b)) || (['chest', 'arms'].includes(a) && ['chest', 'arms'].includes(b));
export function AddMove({ p }: { p: Params }) {
  const { s, back, change } = useForm(), w = s.workouts.find((x) => x.id === p.id), from = w?.moves.find((m) => m.key === p.key); if (!w) return <Board title="Not in your plan" start="half" />;
  return <Choose title={from ? `Instead of ${nameOf(from.id)}` : `Add to ${w.name}`} line={from ? undefined : `${plural(countSets(w.moves), 'set')} so far`} from={from?.id} taken={w.moves.map((m) => m.id)} say={(name) => (from ? `Use ${name}` : `Add ${name}`)}
    onUse={(id) => { back(); change(from ? `${nameOf(id)} instead of ${nameOf(from.id)}.` : `${nameOf(id)} is in ${w.name}.`, (f) => (from ? swapMove(f, w.id, from.key, id) : addMove(f, w.id, id))); }} />;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, off: sizes.off, days: { flexGrow: 0 }, dayRow: { paddingHorizontal: size.gutter - space.s4 }, day: { alignItems: 'center', gap: space.s2 }, nextWeek: { marginLeft: space.s20 }, dayMark: { ...sizes.dayMark, alignItems: 'center', justifyContent: 'center' }, dayOn: { backgroundColor: c.action }, dots: { ...sizes.dayDots, alignItems: 'center', justifyContent: 'center' }, dot: { ...sizes.dayDot, backgroundColor: c.action },
  set: { ...sizes.lineTap, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, setName: sizes.setName, setTop: { borderTopWidth: size.line, borderTopColor: c.line }, dials: { paddingBottom: space.s16, paddingTop: space.s4, gap: space.s8 }, choice: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, paddingVertical: space.s8 },
}));
