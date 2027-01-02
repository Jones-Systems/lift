// Plan. The days run down one side and the chosen one opens into its workout on the other. Open a movement and its sets stand on the
// left, with the person doing it on the right.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { addWorkout, canGo, capital, dayIs, dayWord, kinds, leaveOut, loggedOn, onDay, place, sayShifts, shiftsFor } from '../../whole/areas/today/changes';
import { answerFor } from '../../whole/core/care';
import { addDays, dateNumber, longDay, monday, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { addMove, countSets, moveWorkout, nameOf, plural, removeMove, saySet, shiftMove, swapMove, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove, Workout } from '../../whole/core/types';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { dropSet, MOST, moreSets, planSet } from '../tally/edits';
import { Aside } from './Aside';
import { Figures } from './Beside';
import { SetDials } from './Change';
import { Choose } from './Choose';
import { CueList } from './Cues';
import { Flow, Line, Part, plannedWeight, sayLast, sayParts, sayPounds, Steady, Top, Word } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

type Kept = { day: string }; const begin: Kept = { day: TODAY };
/** The days down the field. The chosen one is open to the words. */
function DayList({ at, onPick, from, many, off }: { at: string | null; onPick: (date: string) => void; from: string; many: number; off?: (date: string) => boolean }) {
  const { s } = useForm(), styles = useStyles(), { narrow } = useLook(), { edge } = useSeam();
  return <View accessibilityRole="radiogroup" accessibilityLabel="Days">{Array.from({ length: many }, (_, i) => addDays(from, i)).map((d, i) => { const w = workoutOn(s, d), is = dayIs(s, d), on = d === at, today = d === TODAY, name = w?.name ?? loggedOn(s, d)?.name, no = off?.(d), late = is === 'missed';
    return <View key={d}>{i > 0 && monday(d) === d ? <Steady><Txt role="caption" tone="soft" style={[styles.week, { marginLeft: edge }]}>{d === addDays(monday(TODAY), 7) ? 'Next week' : shortDate(d)}</Txt></Steady> : null}
      <Tap role="radio" chosen={on} disabled={no} testID={`plan-${d}`} label={`${today ? 'Today, ' : ''}${longDay(d)}, ${shortDate(d)}. ${name ? `${name}${is === 'done' ? ', done' : late ? ', not done' : ''}` : 'No workout'}`} onPress={() => onPick(d)} style={[styles.day, { marginLeft: edge - space.s8 }, on && styles.dayOn, no && sizes.faint]}><Steady to={k.chrome}>
        <Txt role={narrow ? 'meta' : 'body'} tone={today ? 'action' : on ? 'ink' : 'soft'} style={[narrow ? sizes.whenNarrow : sizes.when, today && sizes.bold]} numberOfLines={1}>{today && !narrow ? 'Today' : narrow ? `${shortDay(d).slice(0, 2)} ${dateNumber(d)}` : `${shortDay(d)} ${dateNumber(d)}`}</Txt>
        <Txt role={narrow ? 'meta' : 'bodyStrong'} numberOfLines={2} tone={on ? 'ink' : is === 'done' || late ? 'soft' : 'ink'} style={[styles.grow, sizes.half]}>{name ?? ''}</Txt>{is === 'done' ? <Icon name="check" tone="action" box={space.s14} /> : null}</Steady></Tap></View>; })}</View>;
}
/** With the largest words the days run across instead. */
function DayStrip({ at, onPick, off }: { at: string | null; onPick: (date: string) => void; off?: (date: string) => boolean }) {
  const { s } = useForm(), styles = useStyles(), { edge } = useSeam(), ref = useRef<ScrollView>(null), from = monday(TODAY), i = at ? Math.round((Date.parse(at) - Date.parse(from)) / 864e5) : 0;
  useEffect(() => { ref.current?.scrollTo({ x: Math.max(0, (i - 1) * sizes.stripDay.width), animated: false }); }, [i]);
  return <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={styles.strip} contentContainerStyle={{ paddingHorizontal: edge - space.s8 }}>{Array.from({ length: 14 }, (_, n) => addDays(from, n)).map((d) => { const on = d === at, w = workoutOn(s, d), is = dayIs(s, d);
    return <Tap key={d} role="tab" chosen={on} disabled={off?.(d)} testID={`plan-${d}`} label={`${longDay(d)}, ${shortDate(d)}. ${w?.name ?? 'No workout'}`} onPress={() => onPick(d)} style={[styles.stripDay, off?.(d) && sizes.faint]}><Steady to={k.chrome}><Txt role="caption" tone={on ? 'ink' : 'soft'}>{d === TODAY ? 'Today' : shortDay(d)}</Txt><View style={[styles.stripMark, on && styles.stripOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'ink'}>{dateNumber(d)}</Txt></View><View style={styles.dotRow}>{is === 'done' ? <Icon name="check" tone="action" box={space.s12} /> : w ? <View style={styles.dot} /> : null}</View></Steady></Tap>; })}</ScrollView>;
}

export function Plan() {
  const { s, go, mine } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { roomy } = useLook(), { seam, gap, edge } = useSeam(), [{ day }, keep] = mine('side-plan', begin), [open, setOpen] = useState<string | null>(null), w = workoutOn(s, day), m = w?.moves.find((x) => x.key === open), h = height - top - k.row - bottom + space.s24, here = s.nav.tab === 'plan';
  useEffect(() => { if (!here) setOpen(null); }, [here]);
  const pick = (d: string) => { setOpen(null); keep({ day: d }); }, body = <DayWords key={day} day={day} onOpen={setOpen} onPick={pick} />;
  return <View testID="plan" style={styles.page}><Top title="Plan" end={s.profile.onHold || !s.workouts.length ? null : <Word testID="change-week" label="Change week" onPress={() => go('week-edit')} />} />
    {w && m && !w.done ? <Editor w={w} m={m} h={h} onOpen={setOpen} />
      : roomy ? <><DayStrip at={day} onPick={pick} /><Flow inside={{ paddingHorizontal: edge }}>{body}</Flow></>
        : <View style={{ height: h }}><View style={[styles.field, { width: seam }]}><ScrollView testID="days" showsVerticalScrollIndicator={false} contentContainerStyle={styles.fieldIn}><DayList at={day} onPick={pick} from={monday(TODAY)} many={14} /></ScrollView></View>
          <ScrollView testID="day-words" showsVerticalScrollIndicator={false} style={[styles.side, { left: seam, paddingLeft: gap, paddingRight: edge }]} contentContainerStyle={styles.sideIn}>{body}</ScrollView></View>}
  </View>;
}
/** A day in words: its workout and what can happen to it, or what could go there. */
function DayWords({ day, onOpen, onPick }: { day: string; onOpen: (key: string) => void; onPick: (day: string) => void }) {
  const { s, go, change } = useForm(), { start } = useWorkout(), styles = useStyles(), { units, onHold } = s.profile, w = workoutOn(s, day), log = loggedOn(s, day), is = dayIs(s, day), live = !!w && s.live?.workoutId === w.id, free = s.workouts.filter((x) => x.date > TODAY && canGo(s, x.id, day)).sort((a, b) => a.date.localeCompare(b.date))[0], when = `${day === TODAY ? 'Today' : longDay(day)}, ${shortDate(day)}`;
  if (is === 'done' && log) { const lb = plannedWeight(log.moves); return <View style={styles.words}><View style={styles.head}><Txt role="meta" tone="soft">{`${when}, done`}</Txt><Txt role="exerciseTitle" accessibilityRole="header">{log.name}</Txt><Txt role="bodyStrong">{`${log.minutes} min, ${plural(countSets(log.moves), 'set')}`}</Txt>{lb ? <Txt role="bodyStrong">{`${sayPounds(lb, units)} ${units} lifted`}</Txt> : null}</View>
    <View>{log.moves.map((m, i) => <Row key={i} first={!i} title={nameOf(m.id)} sub={sayLast(m.sets, m.id, units)} onPress={() => go('session', { id: log.id, open: m.id })} testID={`did-${i}`} />)}</View></View>; }
  if (!w) return <View style={styles.words}><View style={styles.head}><Txt role="meta" tone="soft">{when}</Txt><Txt role="exerciseTitle" accessibilityRole="header">{day < TODAY ? 'No workout' : 'Rest day'}</Txt></View>{day < TODAY || onHold ? null : <View>{free ? <Row first testID="bring" title={`Move ${free.name.toLowerCase()} here`} sub={`Now ${onDay(free.date)}`} onPress={() => { const shifts = shiftsFor(s, free.id, day); change(sayShifts(shifts), (f) => place(f, shifts)); }} /> : null}<Row first={!free} testID="add-here" title="Add a workout" onPress={() => go('add-workout', { date: day })} /></View>}</View>;
  return <View style={styles.words}><View style={styles.head}><Txt role="meta" tone={is === 'missed' ? 'care' : 'soft'}>{is === 'missed' ? `${when}, not done` : [when, w.time].filter(Boolean).join(', ')}</Txt><Txt role="exerciseTitle" accessibilityRole="header">{w.name}</Txt><Txt role="bodyStrong">{live ? 'Under way' : `${w.minutes} min, ${plural(countSets(w.moves), 'set')}`}</Txt></View>
    <View>{w.moves.map((m, i) => <Row key={m.key} first={!i} testID={`move-${i}`} title={nameOf(m.id)} care={answerFor(s, m.id).is === 'never'} sub={m.find ? `${sayLast(m.sets, m.id, units)}` : sayLast(m.sets, m.id, units)} onPress={() => (live ? start() : onOpen(m.key))} />)}</View>
    {live ? null : <Acts w={w} onMoved={onPick} />}</View>;
}
function Row({ title, sub, onPress, testID, first, care }: { title: string; sub?: string; onPress: () => void; testID?: string; first?: boolean; care?: boolean }) {
  const styles = useStyles(); return <Tap testID={testID} label={[title, sub].filter(Boolean).join(', ')} onPress={onPress} down={styles.down} style={[styles.row, !first && styles.hair]}><Txt role="bodyStrong">{title}</Txt>{sub ? <Txt role="meta" tone={care ? 'care' : 'soft'}>{care ? 'Doesn’t suit you now' : sub}</Txt> : null}</Tap>;
}
/** What can happen to a whole planned workout. */
function Acts({ w, onMoved }: { w: Workout; onMoved?: (day: string) => void }) {
  const { s, go, change } = useForm(), { start } = useWorkout(), styles = useStyles(), { onHold } = s.profile, today = w.date === TODAY, here = !today && !onHold && canGo(s, w.id, TODAY);
  return <View style={styles.acts}>{here ? <Button small kind="quiet" testID="do-today" label="Do it today" onPress={() => { const shifts = shiftsFor(s, w.id, TODAY); change(sayShifts(shifts), (f) => place(f, shifts)); onMoved?.(TODAY); }} style={styles.first} /> : null}
    <Word testID="day-add" icon="plus" label="Add a movement" onPress={() => go('add-move', { id: w.id })} /><Word testID="day-move" icon="calendar-days" label="Move to another day" onPress={() => go('move-day', { id: w.id })} />
    {today || onHold || s.live ? null : <Word testID="day-start" icon="play" label="Start it now" onPress={() => start(w)} />}<Word testID="day-out" icon="x" tone="soft" label="Take it out" onPress={() => change(`${w.name} is out of your plan.`, (f) => leaveOut(f, w.id))} /></View>;
}
/** One movement of a planned workout: its sets on the left, and the person doing it on the right. */
function Editor({ w, m, h, onOpen }: { w: Workout; m: PlannedMove; h: number; onOpen: (key: string | null) => void }) {
  const { s, go, change } = useForm(), styles = useStyles(), { short, narrow } = useLook(), { edge } = useSeam(), [at, setAt] = useState<number | null>(null), { units } = s.profile, i = w.moves.indexOf(m), next = w.moves[i + 1], a = answerFor(s, m.id), name = nameOf(m.id), acts = [
    { id: 'swap', icon: 'repeat' as const, label: 'Swap it', run: () => go('add-move', { id: w.id, key: m.key }) },
    i > 0 && { id: 'earlier', icon: 'chevron-up' as const, label: 'Earlier', run: () => change(`${name} is earlier now.`, (f) => shiftMove(f, w.id, m.key, -1)) },
    next && { id: 'later', icon: 'chevron-down' as const, label: 'Later', run: () => change(`${name} is later now.`, (f) => shiftMove(f, w.id, m.key, 1)) },
    w.moves.length > 1 && { id: 'take-out', icon: 'x' as const, label: 'Take it out', run: () => { onOpen(null); change(`${name} is out of ${w.name.toLowerCase()}.`, (f) => removeMove(f, w.id, m.key)); } },
  ].filter((x) => !!x);
  return <ScrollView key={m.key} testID="editor" style={{ height: h }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sideIn}>
    <View style={{ paddingHorizontal: edge }}><Word testID="close-move" icon="chevron-left" label={w.name} onPress={() => onOpen(null)} /><Txt role="pageTitle" accessibilityRole="header">{name}</Txt><Txt tone="soft">{sayParts(m.id)}</Txt>{a.is === 'yes' ? null : <Txt tone="care">{a.is === 'help' ? a.help : `${a.why}.`}</Txt>}</View>
    <Aside mirror tint={tone.edit} id={m.id} h={Math.min(h * k.editHigh, k.editMost)} detail={short ? undefined : <Figures item={m} units={units} />}>{m.sets.map((x, n) => { const on = at === n; return <View key={n} style={n ? styles.hair : undefined}><Tap testID={`set-${n}`} open={on} label={`Set ${n + 1}, ${saySet(x, m.id, units)}. Change it`} onPress={() => setAt(on ? null : n)} style={styles.set}><Txt role="meta" tone={on ? 'ink' : 'soft'} style={sizes.setShort}>{`${n + 1}`}</Txt><Txt role="bodyStrong" style={styles.grow}>{saySet(x, m.id, units).replace(' each side', '')}</Txt><Icon name={on ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
        {on ? <View style={styles.open}><SetDials stacked id={m.id} set={x} units={units} testID="plan" onChange={(to) => change(`${name}, set ${n + 1}: ${saySet(to, m.id, units)}.`, (f) => planSet(f, w.id, m.key, n, to))} />{m.sets.length > 1 ? <Word testID="same-all" label="Same for every set" onPress={() => { change(`${name}: every set is ${saySet(x, m.id, units)}.`, (f) => planSet(f, w.id, m.key, n, x, true)); setAt(null); }} /> : null}</View> : null}</View>; })}
        <View style={styles.two}>{m.sets.length < MOST ? <Word testID="more-sets" icon="plus" label={narrow ? 'Set' : 'Add a set'} spoken="Add a set" onPress={() => change(`${name}: ${plural(m.sets.length + 1, 'set')}.`, (f) => moreSets(f, w.id, m.key))} /> : null}{m.sets.length > 1 ? <Word testID="fewer-sets" icon="minus" label={narrow ? 'Set' : 'One less'} spoken="One set less" onPress={() => { setAt(null); change(`${name}: ${plural(m.sets.length - 1, 'set')}.`, (f) => dropSet(f, w.id, m.key, m.sets.length - 1)); }} /> : null}</View></Aside>
    <View style={[styles.under, { paddingHorizontal: edge }]}><View style={styles.pairs}>{acts.map((x) => <Word key={x.id} testID={x.id} icon={x.icon} label={x.label} onPress={x.run} style={sizes.half2} />)}</View>
      <Part title="Cues"><CueList id={m.id} plain /></Part>
      <View><Line first testID="how" title="How to do it" onPress={() => go('movement', { id: m.id })} />{next ? <Line testID="next-move" title={nameOf(next.id)} sub="Next movement" onPress={() => { setAt(null); onOpen(next.key); }} /> : null}</View></View>
  </ScrollView>;
}

/** One planned workout by itself: every movement in a short row, and a tap opens one to change it. */
export function DayPage({ p }: { p: Params }) {
  const { s, go } = useForm(), { start, live } = useWorkout(), styles = useStyles(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { edge } = useSeam(), { roomy } = useLook(), w = s.workouts.find((x) => x.id === p.id), [open, setOpen] = useState<string | null>(p.open ?? null), m = w?.moves.find((x) => x.key === open), log = w?.done ? s.sessions.find((x) => x.id === w.done) : undefined, h = height - top - k.row - bottom + space.s24, { units } = s.profile;
  if (!w || !w.moves.length) return <View testID="day" style={styles.page}><Top /><View style={[styles.words, { paddingHorizontal: edge }]}><Txt role="exerciseTitle">This workout isn’t in your plan now</Txt><Button kind="quiet" label="Open Plan" onPress={() => go('plan')} /></View></View>;
  const going = live?.workoutId === w.id, lb = plannedWeight((log ?? w).moves);
  if (m && !w.done && !going) return <View testID="day" style={styles.page}><Top /><Editor w={w} m={m} h={h} onOpen={setOpen} /></View>;
  return <View testID="day" style={styles.page}><Top /><Flow inside={{ paddingHorizontal: edge }}><View style={styles.head}><Txt tone="soft">{[capital(dayWord(w.date)), w.done ? 'done' : w.time].filter(Boolean).join(', ')}</Txt><Txt role="pageTitle" accessibilityRole="header">{w.name}</Txt><Txt role="bodyStrong">{[`${w.minutes} min`, plural(countSets(w.moves), 'set'), lb ? `${sayPounds(lb, units)} ${units}` : ''].filter(Boolean).join(', ')}</Txt></View>
    <View>{w.moves.map((x, i) => <Tap key={x.key} testID={`move-${i}`} label={`${nameOf(x.id)}, ${sayLast(x.sets, x.id, units)}`} onPress={() => { if (going) start(); else if (log) go('session', { id: log.id, open: x.id }); else setOpen(x.key); }} down={styles.down} style={[styles.moveRow, i > 0 && styles.hair]}>{roomy ? null : <Pic id={x.id} box={sizes.picRow} plain />}<View style={styles.grow}><Txt role="sectionTitle">{nameOf(x.id)}</Txt><Txt tone={answerFor(s, x.id).is === 'never' ? 'care' : 'soft'}>{answerFor(s, x.id).is === 'never' ? 'Doesn’t suit you now' : sayLast(x.sets, x.id, units)}</Txt></View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>)}</View>
    {w.done || going ? null : <View style={styles.dayActs}><Acts w={w} /></View>}</Flow></View>;
}

/** To another day: the days on one side, what happens on the other. */
export function MoveDay({ p }: { p: Params }) {
  const { s, back, change, mine } = useForm(), [, keep] = mine('side-plan', begin), styles = useStyles(), { bottom } = useSpot(), { roomy } = useLook(), { seam, gap, edge } = useSeam(), w = s.workouts.find((x) => x.id === p.id), [to, setTo] = useState<string | null>(null), { height } = useWindowDimensions(); if (!w) return <View style={{ padding: edge }}><Txt>This workout isn’t in your plan now.</Txt></View>;
  const there = to ? workoutOn(s, to) : undefined, off = (d: string) => d < TODAY || d === w.date || !canGo(s, w.id, d), said = (d: string) => (d === TODAY ? 'today' : longDay(d)), high = Math.min(height * 0.56, k.dayRow * 11);
  const words = <View style={styles.words}><View style={styles.head}><Txt role="meta" tone="soft">{w.name}</Txt><Txt role="exerciseTitle" accessibilityLiveRegion="polite">{to ? capital(said(to)) : capital(said(w.date))}</Txt>{to ? <Txt role="bodyStrong">{shortDate(to)}</Txt> : null}</View><Txt>{!to ? 'Pick another day.' : there ? `${there.name} goes to ${said(w.date)}. They change places.` : 'This day is free.'}</Txt></View>;
  return <View testID="move-day">{roomy ? <><DayStrip at={to ?? w.date} onPick={setTo} off={off} /><View style={{ paddingHorizontal: edge }}>{words}</View></> : <View style={{ height: high }}><View style={[styles.field, { width: seam }]}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.fieldIn}><DayList at={to ?? w.date} onPick={setTo} from={TODAY} many={12} off={off} /></ScrollView></View><View style={[styles.beside, { left: seam + gap, right: edge }]}>{words}</View></View>}
    <View style={[styles.foot, { paddingHorizontal: edge, paddingBottom: bottom + space.s8 }]}><Button testID="move-confirm" disabled={!to} label={to ? `Move it to ${said(to)}` : 'Pick a day'} onPress={() => { if (!to) return; back(); keep({ day: to }); const shifts = shiftsFor(s, w.id, to); if (shifts.length) change(sayShifts(shifts), (f) => place(f, shifts)); else change(`${w.name} is now ${onDay(to)}.`, (f) => moveWorkout(f, w.id, to)); }} /></View></View>;
}
export function AddMove({ p }: { p: Params }) {
  const { s, back, change } = useForm(), { edge } = useSeam(), w = s.workouts.find((x) => x.id === p.id), from = w?.moves.find((m) => m.key === p.key); if (!w) return <View style={{ padding: edge }}><Txt>This workout isn’t in your plan now.</Txt></View>;
  return <Choose line={from ? `In place of ${nameOf(from.id).toLowerCase()}` : `For ${w.name.toLowerCase()}`} from={from?.id} taken={w.moves.map((m) => m.id)} say={(name) => `${from ? 'Use' : 'Add'} ${name.toLowerCase()}`} onUse={(id) => { back(); change(from ? `${nameOf(id)} instead of ${nameOf(from.id).toLowerCase()}.` : `${nameOf(id)} is in ${w.name.toLowerCase()}.`, (f) => (from ? swapMove(f, w.id, from.key, id) : addMove(f, w.id, id))); }} />;
}
/** A workout for an empty day. Each one shows its movements in a row, so it is known at a glance. */
export function AddWorkout({ p }: { p: Params }) {
  const { s, back, change, mine } = useForm(), [, keep] = mine('side-plan', begin), { roomy } = useLook(), styles = useStyles(), { bottom } = useSpot(), { edge, width } = useSeam(), day = p.date ?? TODAY, move = s.workouts.filter((w) => canGo(s, w.id, day) && w.date > TODAY && w.date <= addDays(day, 13)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 2);
  const all = [...kinds(s).slice(0, 4).map((w) => ({ key: `new-${w.name}`, w, from: null as Workout | null })), ...move.map((w) => ({ key: w.id, w, from: w as Workout | null }))], [key, setKey] = useState(all[0]?.key), now = all.find((x) => x.key === key) ?? all[0], each = Math.min(sizes.picRow, (width - edge * 2 - space.s32) / 5);
  if (s.profile.onHold || !now) return <View style={[styles.words, { padding: edge }]}><Txt>Check with a doctor first. Your plan waits for you.</Txt></View>;
  const use = () => { back(); keep({ day }); if (now.from) { const shifts = shiftsFor(s, now.from.id, day); change(sayShifts(shifts), (f) => place(f, shifts)); } else change(`${now.w.name} is now ${onDay(day)}.`, (f) => addWorkout(f, now.w, day)); };
  return <View testID="add-workout" style={styles.shrink}><ScrollView style={styles.scroll} contentContainerStyle={{ paddingHorizontal: edge - space.s4 }}><Txt tone="soft" style={styles.forDay}>{`For ${day === TODAY ? 'today' : longDay(day)}, ${shortDate(day)}`}</Txt>{all.map((x, i) => { const on = x === now; return <View key={x.key}>{x.from && !all[i - 1]?.from ? <Txt role="bodyStrong" style={styles.orMove}>Or move one here</Txt> : null}<Tap role="radio" chosen={on} testID={x.from ? `bring-${x.key}` : `add-${x.w.name}`} label={`${x.w.name}, ${x.w.minutes} minutes`} onPress={() => setKey(x.key)} style={[styles.pick, on && styles.pickOn]}><View style={styles.pickWords}><Txt role="sectionTitle">{x.w.name}</Txt><Txt role="meta" tone={on ? 'ink' : 'soft'}>{x.from ? capital(onDay(x.from.date).replace('on ', '')) : `${x.w.minutes} min`}</Txt></View>{x.from || roomy ? null : <View style={styles.people}>{x.w.moves.slice(0, 5).map((m, n) => <Pic key={n} id={m.id} box={each} plain playing={on} />)}</View>}</Tap></View>; })}</ScrollView>
    <View style={[styles.foot, { paddingHorizontal: edge, paddingBottom: bottom + space.s8 }]}><Button testID="add-it" label={now.from ? 'Move it here' : `Add ${now.w.name.toLowerCase()}`} onPress={use} /></View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, scroll: { flexGrow: 0, flexShrink: 1 }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, down: { backgroundColor: tone.control }, field: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: tone.days, ...sizes.fieldEnd, overflow: 'hidden' }, fieldIn: { paddingVertical: space.s12 }, side: { position: 'absolute', right: 0, top: 0, bottom: 0 }, sideIn: { paddingBottom: space.s32, gap: space.s12 }, beside: { position: 'absolute', top: 0 },
  day: { ...sizes.dayLine, flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingLeft: space.s8, paddingRight: space.s8 }, dayOn: { backgroundColor: c.page, ...sizes.chosenDay }, week: { marginTop: space.s12, marginBottom: space.s2 },
  strip: { flexGrow: 0, flexShrink: 0 }, stripDay: { ...sizes.stripDay, alignItems: 'center', justifyContent: 'center', gap: space.s2 }, stripMark: { ...sizes.dayMark, alignItems: 'center', justifyContent: 'center' }, stripOn: { backgroundColor: c.ink }, dotRow: { ...sizes.dayFoot, justifyContent: 'center' }, dot: { ...sizes.dayDot, backgroundColor: c.action },
  words: { gap: space.s12, paddingTop: space.s8 }, head: { gap: space.s2, paddingTop: space.s4, paddingBottom: space.s8 }, row: { minHeight: size.button, justifyContent: 'center', paddingVertical: space.s8 }, acts: { alignItems: 'flex-start' }, first: { alignSelf: 'stretch', marginBottom: space.s8 }, set: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s4 }, open: { paddingBottom: space.s8 }, two: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s16, ...sizes.hairline, borderTopColor: tone.hair }, foot: { paddingTop: space.s12 }, moveRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.button, paddingVertical: space.s8 }, dayActs: { paddingTop: space.s16 }, under: { paddingTop: space.s8, gap: space.s16 }, pairs: { flexDirection: 'row', flexWrap: 'wrap' }, forDay: { marginHorizontal: space.s4, marginBottom: space.s8 }, pick: { minHeight: size.button, justifyContent: 'center', padding: space.s12, ...sizes.choice }, pickOn: { backgroundColor: tone.edit }, pickWords: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s8 }, people: { flexDirection: 'row' }, orMove: { marginTop: space.s16, marginLeft: space.s4, marginBottom: space.s4 },
}));
