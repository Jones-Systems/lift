// A few minutes, wherever someone is: the place, the time, who does it, and Start. Then how small ones add up, and the notes a
// phone may bring, always off until someone turns them on.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { longDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { beginWorkout, endRest, logSet, nameOf, nextWorkout, plural, sayMove, todays } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { Banner } from '../../whole/areas/snacks/Banner';
import { LiveCard, LockFace } from '../../whole/areas/snacks/Home';
import { first, type Minutes, type Where } from '../../whole/areas/snacks/keep';
import { comingUp, DAY_MINUTES, dayOf, nextDays, readClock, sayClock, STEP, type Kind } from '../../whole/areas/snacks/pings';
import { ahead, choicesFor, minutesOf, places, sayShort, sayTime, shortFor, shortOnes, thisWeek, wheres, whyNone } from '../../whole/areas/snacks/sessions';
import { Button, Buttons, Icon, Slide, Tap } from '../../whole/kit';
import { Txt } from './Txt';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { chart } from '../shared/tokens';
import { Doors, Flip, Say, Steps } from './bits';
import { Board, Part } from './Board';
import { Dial, Lineup, SetTable, Words } from './parts';
import { useWalk } from './Now';
import type { Scene } from './scene';
import { sizes } from './tokens';

const STAND = { id: 'calf-raise', pose: 'stands' as const };
export function Snacks() {
  const { s, go, mine } = useForm(), { start } = useWorkout(), styles = useStyles(), { roomy, narrow } = useLook(), [k, keep] = mine('snacks', first), here = wheres(s), where = here.includes(k.where) ? k.where : here[0], made = useMemo(() => shortFor(s, { where, minutes: k.minutes, turn: k.turn }), [s, where, k.minutes, k.turn]), hold = s.profile.onHold;
  const { at, pick, walk } = useWalk(made?.moves.length ?? 0), m = made?.moves[at], all = shortOnes(s), last = all[0], [adding, setAdding] = useState(false), sum = ahead(k.pace, k.minutes), choose = (patch: Partial<typeof k>) => { pick(0); setAdding(false); keep(patch); };
  const controls = <View style={styles.pad}><Words<Where> label="Where you are" testID="where" options={here.map((w) => ({ id: w, label: places[w].label }))} value={where} onChange={(w) => choose({ where: w, turn: 0 })} /><Words<`${Minutes}`> label="How long" testID="minutes" options={([2, 3, 5] as const).map((n) => ({ id: `${n}` as const, label: `${n} minutes` }))} value={`${k.minutes}`} onChange={(n) => choose({ minutes: Number(n) as Minutes, turn: 0 })} /></View>;
  const months = [['A month', sum.month], ['Six months', sum.half], ['A year', sum.year]] as const, week = thisWeek(all);
  const adds = <Part title="Small ones add up" testID="add-up">
    <Txt testID="so-far" tone="soft">{all.length ? `This week ${minutesOf(week)} minutes, from ${plural(week.length, 'short session')}. ${minutesOf(all)} minutes so far.` : 'Your first one will count here.'}</Txt>
    <Txt role="bodyStrong" digits testID="pace-words">{`If you did ${k.pace} a week, ${k.minutes} minutes each`}</Txt><Slide testID="pace" label="Short sessions a week" value={k.pace} min={1} max={14} step={1} say={(v) => `${v} a week`} onChange={(pace) => { setAdding(true); keep({ pace }); }} />
    <View style={styles.bars}>{months.map(([word, n]) => <View key={word} accessible accessibilityLabel={`${word}, ${sayTime(n)}`} style={styles.gain}><View style={styles.between}><Txt>{word}</Txt><Txt role="bodyStrong" digits>{sayTime(n)}</Txt></View><View style={[styles.length, { width: `${Math.max(3, (n / sum.year) * 100)}%` }]} /></View>)}</View></Part>;
  const more = <><>{adds}</>{last ? <Part title={`Last one, ${longDay(last.date)}, ${shortDate(last.date)}`} action="Open" onAction={() => go('session', { id: last.id })}>{last.moves.map((x, i) => <SetTable key={`${x.id}-${i}`} id={x.id} sets={x.sets} title={nameOf(x.id)} />)}</Part> : null}
    <Doors list={[{ id: 'to-week', title: 'Your body this week', sub: 'What each part has had', onPress: () => go('week-body') }, { id: 'to-reminders', title: 'Remind me', sub: k.snack ? `On, at ${sayClock(k.snackAt)}` : 'Off', onPress: () => go('reminders') }, { id: 'to-home', title: 'On your home screen', sub: 'Start one without opening Form', onPress: () => go('home-screen') }]} /></>;
  if (hold || !made || !m) return <Board testID="snacks" title={hold ? 'See a doctor first' : 'Nothing here fits today'} line={hold ? 'One of your health answers means it’s safest to ask, even for a few minutes.' : whyNone(s)} scene={{ ...STAND, title: 'A few minutes' }} under={hold ? undefined : controls} foot={hold ? <Button kind="quiet" label="What to do" onPress={() => go('safety')} /> : undefined}>{more}</Board>;
  return <Board testID="snacks" title={made.name} line={all.length ? undefined : 'No warm-up, no gear, in your own clothes.'} scene={adding ? { id: m.id, number: true, title: sayTime(sum.year), line: `in a year, at ${k.pace} a week` } : { id: m.id, title: nameOf(m.id), line: `${sayShort(m)}, ${at + 1} of ${made.moves.length}` }} acts={{ walk }}
    shelf={<Lineup testID="short" label={`Movements in ${made.name}`} ids={made.moves.map((x) => x.id)} at={at} onPick={(i) => { setAdding(false); pick(i); }} />} under={controls}
    foot={<Button testID="short-start" icon="play" label={s.live ? 'Back to your workout' : 'Start'} spoken={s.live ? undefined : `Start ${made.name}`} onPress={() => start(made)} />} also={!s.live && choicesFor(s, where) > made.moves.length ? <Button kind="quiet" testID="another" label={narrow ? 'Another' : 'Another one'} onPress={() => choose({ turn: k.turn + 1 })} /> : null}>{more}</Board>;
}

/* ---------------- reminders ---------------- */
const kinds: readonly { id: Kind; label: string }[] = [{ id: 'workout', label: 'Workout days' }, { id: 'snack', label: 'A few minutes' }];
/** Any time of day: slide to it, step by 15 minutes, type it or say it. */
export function TimeOf({ value, onChange, testID }: { value: number; onChange: (at: number) => void; testID: string }) {
  const [words, setWords] = useState(''), read = words.trim() ? readClock(words) : null, step = (by: number) => { setWords(''); onChange((value + by + DAY_MINUTES) % DAY_MINUTES); };
  return <View style={{ gap: space.s12 }}><Dial testID={`${testID}-by`} label="the time, by 15 minutes" unit="" value={sayClock(value)} less={() => step(-STEP)} more={() => step(STEP)} /><Slide testID={testID} label="Time" value={value} min={0} max={DAY_MINUTES - STEP} step={STEP} say={sayClock} onChange={(n) => { setWords(''); onChange(n); }} />
    <Say label="Or type it" placeholder="Like 6:45 pm" testID={`${testID}-type`} value={words} numeric sample="6:45 pm" onChange={(x) => { setWords(x); const at = readClock(x); if (at !== null) onChange(at); }} />{words.trim().length > 3 && read === null ? <Txt role="meta" tone="care">Try a time like 6:45 pm or 18:45.</Txt> : null}</View>;
}
export function Reminders() {
  const { s, go, mine, say } = useForm(), styles = useStyles(), [k, keep] = mine('snacks', first), [kind, setKind] = useState<Kind>(k.snack && !k.workout ? 'snack' : 'workout'), work = kind === 'workout', on = work ? k.workout : k.snack, at = work ? k.workoutAt : k.snackAt, hold = s.profile.onHold, list = comingUp(s, k), any = k.workout || k.snack;
  const w = todays(s) ?? nextWorkout(s), short = shortFor(s, { ...k, where: wheres(s).includes(k.where) ? k.where : 'chair' }), id = (work ? w?.moves[0]?.id : short?.moves[0]?.id) ?? 'calf-raise', quiet = (date: string) => { const d = dayOf(date); keep({ quiet: k.quiet.includes(d) ? k.quiet.filter((x) => x !== d) : [...k.quiet, d] }); };
  const scene: Scene = on ? { id, number: true, title: sayClock(at), line: work ? 'On days with a workout' : 'On your other days' } : { id, title: 'Off', line: 'Nothing is sent until you say so.', pose: 'settles' };
  return <Board testID="reminders" start="half" title="Reminders" line={k.blocked && any ? 'Your phone is holding these back.' : hold ? 'Your workouts are waiting, so nothing is sent.' : any ? `${list.length ? plural(list.length, 'reminder') : 'None'} in the next seven days` : undefined} scene={scene} under={<View style={styles.pad}><Words<Kind> label="Which reminder" testID="kind" options={kinds} value={kind} onChange={setKind} /></View>}
    foot={k.blocked && any ? <Button testID="unblock" label="Open phone settings" onPress={() => { keep({ blocked: false }); say('Allowed in phone settings (sample).'); }} /> : undefined}>
    <Flip testID={`remind-${kind}`} title={work ? 'Remind me on workout days' : 'Offer me a few minutes'} sub={work ? 'One note, on days with a workout' : 'One note, on days without one'} on={on} onChange={(x) => keep(work ? { workout: x } : { snack: x })} />
    {on ? <><TimeOf testID={`${kind}-time`} value={at} onChange={(n) => keep(work ? { workoutAt: n } : { snackAt: n })} /><Part title="What it says"><View style={styles.phone}><Banner kind={kind} at={at} actions /></View></Part></> : null}
    {any ? <Part title="Your next seven days"><Txt tone="soft">Tap a day to keep it quiet, every week.</Txt><View style={styles.week}>{nextDays.map((date) => { const ping = list.find((x) => x.date === date), still = k.quiet.includes(dayOf(date)); return <Tap key={date} role="checkbox" chosen={still} testID={`quiet-${dayOf(date)}`} label={`${longDay(date)}. ${still ? 'Quiet' : ping ? sayClock(ping.at) : 'Nothing'}`} onPress={() => quiet(date)} style={styles.day}><Txt role="caption" tone={date === TODAY ? 'ink' : 'soft'} maxFontSizeMultiplier={1.3}>{shortDay(date)}</Txt><View style={styles.dayMark}>{still ? <Icon name="moon" tone="soft" box={size.iconSmall} /> : ping ? <View style={styles.pingDot} /> : null}</View></Tap>; })}</View>
      <Dial testID="most" label="reminders a week, at most" unit="a week at most" value={`${k.most}`} lessOff={k.most <= 1} less={() => keep({ most: k.most - 1 })} more={() => k.most < 7 && keep({ most: k.most + 1 })} /><Txt role="meta" tone="soft">Never more than one a day. If three go by without an answer, they stop.</Txt></Part> : null}
    <Doors list={[{ id: 'to-home', title: 'On your home screen', sub: 'See what’s next without a reminder', onPress: () => go('home-screen') }]} />
  </Board>;
}

/* ---------------- outside the app ---------------- */
type Show = 'home' | 'lock' | 'live';
export function HomeScreen() {
  const { s, go, home, mine, set } = useForm(), { start } = useWorkout(), styles = useStyles(), { narrow } = useLook(), [k, keep] = mine('snacks', first), w = todays(s), open = w && !w.done ? w : undefined, next = nextWorkout(s), shown = open ?? next, short = shortFor(s, { ...k, where: wheres(s).includes(k.where) ? k.where : 'chair' });
  const [trial, setTrial] = useState<Facts | null>(() => (!s.live && shown && !s.profile.onHold ? beginWorkout({ ...s, live: null }, shown, Date.now() - 4 * 60_000) : null)), real = !!s.live, live = (real ? s : trial)?.live ?? null, act = (make: (f: Facts) => Facts) => (real ? set(make) : setTrial((t) => (t ? make(t) : t)));
  const steps = k.show === 'home' ? ['Touch and hold an empty spot on your home screen.', 'Tap Edit, then Add Widget.', 'Pick Form, then the size you like.'] : k.show === 'lock' ? ['Touch and hold your lock screen, then tap Customize.', 'Tap the space under the time.', 'Pick Form.'] : null;
  return <Board testID="home-screen" start="half" title="On your phone" scene={shown ? { id: shown.moves[0].id, title: shown === open ? 'Today' : longDay(shown.date), line: shown.name } : { ...STAND, title: 'Nothing planned' }} under={<View style={styles.pad}><Words<Show> label="Where" testID="show" options={[{ id: 'home', label: 'Home' }, { id: 'lock', label: 'Locked' }, { id: 'live', label: 'In a workout' }]} value={k.show} onChange={(show) => keep({ show })} /></View>}>
    {k.show === 'home' ? <View style={styles.wall}><Tap testID="widget-today" label={`${shown ? shown.name : 'Rest day'}. Opens your day`} onPress={() => home('today')} style={styles.widget}><View style={styles.grow}><Txt role="caption" tone="action">{shown && shown !== open ? longDay(shown.date) : 'Today'}</Txt><Txt role="button">{shown?.name ?? 'Rest day'}</Txt>{shown ? <Txt role="caption" tone="soft">{`${shown.minutes} minutes`}</Txt> : null}</View>{shown ? <View style={styles.crowd}>{shown.moves.slice(0, narrow ? 2 : 3).map((m) => <Pic key={m.key} id={m.id} plain playing={false} />)}</View> : null}</Tap>
      {short ? <Tap testID="widget-short" label={`${short.name}. Starts right away`} onPress={() => start(short)} style={styles.widget}><View style={styles.grow}><Txt role="caption" tone="action">A few minutes</Txt><Txt role="button">{short.name}</Txt></View><View style={styles.play}><Icon name="play" tone="onAction" box={size.iconSmall} /></View></Tap> : null}</View>
      : k.show === 'lock' ? <View style={styles.bleed}><LockFace foot={<Banner kind={k.snack || !k.workout ? 'snack' : 'workout'} at={k.snack || !k.workout ? k.snackAt : k.workoutAt} actions />}>{shown ? <Txt role="bodyStrong">{k.open ? `${shown.name}, ${shown.minutes} minutes` : 'Workout'}</Txt> : null}</LockFace></View>
      : live ? <View style={styles.bleed}><LockFace foot={<><LiveCard live={live} now={Date.now()} units={s.profile.units} names={k.open} onOpen={() => (real ? go('workout') : shown ? start(shown) : undefined)} onLog={() => act((f) => logSet(f, Date.now()))} onSkip={() => act(endRest)} /><Txt role="caption" tone="soft">{real ? 'Your workout, right now' : 'A try-out. Nothing is saved.'}</Txt></>} /></View> : <Txt tone="soft">When you start a workout, it shows here.</Txt>}
    {k.show === 'home' ? null : <View><Flip testID="open-lock" title="Show names and weights" sub={k.open ? 'Anyone who sees your locked phone can read them' : 'A locked phone only says a workout is on'} on={k.open} onChange={(x) => keep({ open: x })} /><Txt role="meta" tone="soft">Sore spots and health answers never show on a locked phone.</Txt></View>}
    {steps ? <Part title="To add it"><Steps of={steps} /></Part> : null}{shown && k.show === 'home' ? <Txt role="meta" tone="soft">{`First up: ${nameOf(shown.moves[0].id)}, ${sayMove(shown.moves[0], s.profile.units)}.`}</Txt> : null}
  </Board>;
}
const useStyles = makeStyles(({ c }) => ({
  pad: { marginHorizontal: size.gutter }, grow: { flex: 1, minWidth: 0 }, between: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s12 }, bars: { gap: space.s12 }, gain: { gap: space.s4 }, length: { ...sizes.setMark, backgroundColor: chart.bar },
  phone: { backgroundColor: c.stage, marginHorizontal: -size.gutter, padding: size.gutter }, bleed: {}, week: { flexDirection: 'row', justifyContent: 'space-between' }, day: { flex: 1, alignItems: 'center', gap: space.s4, minHeight: size.target }, dayMark: { ...sizes.dayMark, alignItems: 'center', justifyContent: 'center' }, pingDot: { ...sizes.leadDot, top: 0, backgroundColor: c.action },
  wall: { backgroundColor: c.stage, marginHorizontal: -size.gutter, padding: size.gutter, gap: space.s12 }, widget: { flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.panel, borderRadius: size.card, padding: space.s16 }, crowd: { flexDirection: 'row' }, play: { ...sizes.round, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' },
}));
