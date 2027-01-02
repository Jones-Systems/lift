// What was done and what comes next: every workout as a log, the movements someone does, and one more workout for a free day.
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, longDay, monthName, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params, Session, Workout } from '../../whole/core/types';
import { useLearn } from '../../whole/areas/learn/data';
import { doneMovements, sayStory } from '../../whole/areas/learn/numbers';
import { addWorkout, canGo, kinds, onDay, openDay, place, sayShifts, shiftsFor } from '../../whole/areas/today/changes';
import { Button, Buttons, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Cast, Choice, Choices } from './bits';
import { Board, Part } from './Board';
import { useWalk } from './Now';
import { Lineup, SetTable } from './parts';

/** The day by name and by date, so an old one never reads as this week's. */
export const sayOn = (date: string) => `${longDay(date)}, ${shortDate(date)}`;
const PAGE = 6, NONE = { id: 'goblet-squat', pose: 'settles' as const, title: 'Your first workout', line: 'starts this page' };
export function History({ p }: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), [kept, keep] = useLearn(), [n, setN] = useState(PAGE), only = p.move ?? kept.past, list = s.sessions.filter((x) => (!p.from || (x.date >= p.from && x.date <= p.to!)) && (!only || x.moves.some((m) => m.id === only))), [open, setOpen] = useState<string | null>(null), x = list.find((y) => y.id === open) ?? list[0], moves = x?.moves.filter((m) => !only || m.id === only) ?? [], { at, pick, walk } = useWalk(moves.length), m = moves[at];
  if (!x || !m) return <Board testID="history" title={s.sessions.length ? 'Nothing logged then' : 'No workouts yet'} line="Each one is kept here, set by set." scene={NONE} foot={<Button label={s.sessions.length ? 'Show every workout' : 'Go to Now'} onPress={() => (s.sessions.length ? keep({ past: undefined }) : go('today'))} />} />;
  const month = (y: Session) => `${monthName(y.date)} ${y.date.slice(0, 4)}`;
  return <Board testID="history" start="half" title="Past workouts" line={`${plural(list.length, 'workout')}${only ? ` with ${nameOf(only).toLowerCase()}` : ''}`} aside={<Button small kind="plain" testID="history-filter" label={only ? 'Show all' : 'Find'} spoken={only ? 'Show every workout' : 'Find a movement'} onPress={() => (only ? keep({ past: undefined }) : go('choose-movement', { for: 'history' }))} />} scene={{ id: m.id, title: nameOf(m.id), line: sayOn(x.date) }} acts={{ walk }}
    foot={<Button kind="quiet" testID="history-open" label={`Open ${shortDate(x.date)}`} onPress={() => go('session', { id: x.id })} />}>
    {list.slice(0, n).map((y, i, shown) => <View key={y.id} style={styles.day}>{!i || month(y) !== month(shown[i - 1]) ? <Txt role="sectionTitle" accessibilityRole="header">{month(y)}</Txt> : null}
      <Tap testID={`past-${y.id}`} label={`${sayOn(y.date)}. ${y.name}, ${plural(countSets(y.moves), 'set')}`} chosen={y.id === x.id} onPress={() => { pick(0); setOpen(y.id); }}><Txt role="button" tone={y.id === x.id ? 'action' : 'ink'}>{sayOn(y.date)}</Txt><Txt role="meta" tone="soft">{`${y.name}, ${plural(y.minutes, 'minute')}`}</Txt></Tap>
      {y.id === x.id && !only ? <View style={styles.bleed}><Lineup testID="past-moves" label={`What you did on ${shortDate(y.date)}`} ids={y.moves.map((z) => z.id)} at={at} onPick={pick} /></View> : null}
      {y.moves.filter((z) => !only || z.id === only).map((z, j) => <SetTable key={`${z.id}-${j}`} id={z.id} sets={z.sets} title={nameOf(z.id)} />)}</View>)}
    {list.length > n ? <Button kind="quiet" testID="history-more" label="Earlier workouts" onPress={() => setN(n + PAGE * 2)} /> : null}
  </Board>;
}

/** Which movement the line, or past workouts, should be about. */
export function ChooseMovement({ p }: { p: Params }) {
  const { s, back } = useForm(), [kept, keep] = useLearn(), { stars, rest } = doneMovements(s), list = [...stars, ...rest], key = p.for === 'history' ? 'past' as const : 'only' as const, [on, setOn] = useState<string | null>(kept[key] ?? list[0] ?? null), use = (id?: string) => { back(); keep({ [key]: id }); };
  return <Board testID="choose-movement" start="half" title="Which movement?" scene={on ? { id: on, title: nameOf(on), line: sayStory(s, on) } : NONE} foot={<Buttons><Button fill kind="quiet" testID="only-all" label="All of them" onPress={() => use()} /><Button fill testID="only-this" disabled={!on} label="Just this one" spoken={on ? `Only ${nameOf(on)}` : undefined} onPress={() => on && use(on)} /></Buttons>}>{list.length ? <Cast testID="only" label="Movements you have done" ids={list} at={on} onPick={setOn} /> : <Txt tone="soft">Nothing logged yet.</Txt>}</Board>;
}

/** Everything someone has done, favorites first and in their own order. */
export function MovementsDone() {
  const { s, set, go } = useForm(), styles = useStyles(), { stars, rest } = doneMovements(s), list = [...stars, ...rest], [picked, setPicked] = useState<string | null>(null), id = picked && list.includes(picked) ? picked : list[0], star = stars.includes(id), at = stars.indexOf(id);
  if (!id) return <Board testID="movements-done" title="Nothing logged yet" scene={NONE} foot={<Button label="See every movement" onPress={() => go('library')} />} />;
  const shift = (by: number) => set((f) => { const shown = doneMovements(f).stars, next = shown.filter((x) => x !== id); next.splice(Math.max(0, Math.min(next.length, at + by)), 0, id); return { ...f, favorites: [...next, ...f.favorites.filter((x) => !next.includes(x))] }; });
  return <Board testID="movements-done" start="half" title={nameOf(id)} line={sayStory(s, id)} aside={<IconButton bare icon="star" on={star} tone={star ? 'action' : 'ink'} testID={`star-${id}`} label={star ? `Take ${nameOf(id)} out of favorites` : `Make ${nameOf(id)} a favorite`} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== id) : [...f.favorites, id] }))} />}
    scene={{ id, title: star ? `Favorite ${at + 1}` : 'Your movements' }} acts={{ walk: list.length > 1 ? (by) => setPicked(list[(list.indexOf(id) + by + list.length) % list.length]) : undefined }} foot={<Button testID="done-open" label="See it over time" onPress={() => go('trend', { id })} />}>
    {stars.length ? <Part title="Favorites"><Cast testID="fav" label="Favorites" ids={stars} at={id} onPick={setPicked} />{star && stars.length > 1 ? <View style={styles.row}><Button small kind="quiet" icon="arrow-left" testID="fav-earlier" disabled={at === 0} label="Earlier" onPress={() => shift(-1)} /><Button small kind="quiet" icon="arrow-right" testID="fav-later" disabled={at === stars.length - 1} label="Later" onPress={() => shift(1)} /></View> : null}</Part> : <Txt tone="soft">Tap the star to keep a movement at the front.</Txt>}
    {rest.length ? <Part title={stars.length ? 'The ones you do most' : undefined}><Cast testID="done" label="What you have done" ids={rest} at={id} onPick={setPicked} /></Part> : null}
  </Board>;
}

/** A workout for a free day: one that is already planned, or one more. Each can be looked through before it is added. */
export function AddWorkout({ p }: { p: Params }) {
  const { s, back, change } = useForm(), day = p.date ?? TODAY, move = s.workouts.filter((w) => canGo(s, w.id, day) && w.date <= addDays(day, 13)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3), more = s.profile.onHold ? [] : kinds(s), all = [...move.map((w) => ({ key: w.id, w: w as Pick<Workout, 'name' | 'minutes' | 'moves'>, from: w as Workout | null })), ...more.map((w) => ({ key: `new-${w.name}`, w, from: null }))], [key, setKey] = useState(all[0]?.key), now = all.find((x) => x.key === key) ?? all[0], { at, pick, walk } = useWalk(now?.w.moves.length ?? 0), m = now?.w.moves[at];
  if (!now || !m) return <Board testID="add-workout" title="Nothing to add" line="Your workouts are waiting for now." scene={NONE} foot={<Button label="Go back" onPress={back} />} />;
  const use = () => { back(); if (now.from) { const shifts = shiftsFor(s, now.from.id, day); change(sayShifts(shifts), (f) => openDay(place(f, shifts), day)); } else change(`${now.w.name} is now ${onDay(day)}.`, (f) => openDay(addWorkout(f, now.w, day), day)); };
  const list = (title: string, some: typeof all) => (some.length ? <Part title={title}><Choices label={title}>{some.map((x) => <Choice key={x.key} testID={x.from ? `bring-${x.key}` : `add-${x.w.name}`} left={<Pic id={x.w.moves[0]?.id ?? ''} plain playing={false} />} title={x.w.name} sub={x.from ? `Now on ${sayOn(x.from.date)}` : plural(x.w.minutes, 'minute')} on={x === now} onPress={() => { pick(0); setKey(x.key); }} />)}</Choices></Part> : null);
  return <Board testID="add-workout" start="half" title={`For ${day === TODAY ? 'today' : longDay(day)}, ${shortDate(day)}`} scene={{ id: m.id, title: nameOf(m.id), line: `${now.w.name}, ${at + 1} of ${now.w.moves.length}` }} acts={{ walk }} foot={<Button testID="add-it" label={now.from ? 'Move it here' : 'Add it'} spoken={`${now.from ? 'Move' : 'Add'} ${now.w.name}`} onPress={use} />}>{list('Move one here', all.filter((x) => x.from))}{list(move.length ? 'Or do one more' : 'Choose a workout', all.filter((x) => !x.from))}</Board>;
}
const useStyles = makeStyles(() => ({ day: { gap: space.s12 }, bleed: { marginHorizontal: -size.gutter }, row: { flexDirection: 'row', gap: space.s8 } }));
