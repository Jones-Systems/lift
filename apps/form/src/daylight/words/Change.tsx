// Changing one word. The page gives way to one calm color, the word grows out of its sentence, and the one control for it sits by the thumb.
// What it does to the workout shows at once. It is kept only with Done.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { helpFor, suitable } from '../../whole/core/care';
import { addDays, dayIds, longDay, monday, shortDate, TODAY } from '../../whole/core/dates';
import { addMove, beginWorkout, countSets, fewerNow, lastTime, markSeen, moveWorkout, nameOf, plural, removeMove, sayLoad, setsDone, setSets, setTime, skipMove, swapMove, swapNow, timesDone, todays, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { DayId, Facts, Params, PlannedMove, SetGoal } from '../../whole/core/types';
import { Arrive, Button, Field, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { NUMBER, places, shortFor, wheres } from '../../whole/areas/snacks/sessions';
import { keepOf, withKeep, type Minutes, type Where } from '../../whole/areas/snacks/keep';
import { wash } from '../shared/tokens';
import { Cap } from './page';
import { Choices, Effect, Slider, type Choice } from './controls';
import { byHand, clockAt, coming, dayName, freeDay, gearOf, heavyDays, minutesAt, near, onDay, otherKinds, restInstead, sayDays, sayGear, sayHeavy, setDays, setHeavy, setUsualMinutes, shape, trainingDays, usualMinutes } from './facts';
import { asked, questionOf, sayMoveWord, saySpan, sayWhat, type Span, type What } from './question';
import { capital, from, low, numberWord } from './say';
import { huge, k } from './tokens';

/** `said` names the change afterwards, above the say line. */
type Draft = { make: (f: Facts) => Facts; said: string } | null;
function Shell({ before, word, after, draft, children, effect, note, list: asList, lines }: {
  /** The start of the sentence, small, so it is plain which word this is. */ before: string; word: string; after?: string; draft: Draft; /** The one control. */ children: ReactNode; /** What it changes. */ effect?: ReactNode; note?: string; /** The control is a list, which scrolls. */ list?: boolean; /** The control is a few lines: it scrolls with the rest where there is little room. */ lines?: boolean;
}) {
  const { change, back } = useForm(), styles = useStyles(), spot = useSpot(), { calm, narrow, short, roomy } = useLook(), node = useRef<View>(null), [fly] = useState(() => new Animated.Value(calm || !from.spot ? 1 : 0)), [way, setWay] = useState({ x: 0, y: 0, s: 1 }), flown = useRef(false);
  const list = asList || (!!lines && (short || roomy));
  const long = word.length > (narrow ? 9 : 11), tight = narrow || short || roomy, role = word.length > 20 || (long && tight) ? 'exerciseTitle' : long ? 'display' : 'stat';
  const settle = () => node.current?.measureInWindow?.((x, y, w, h) => {
    if (flown.current) return; flown.current = true; const at = from.spot; from.spot = null; if (!at || calm || !w || !h) { fly.setValue(1); return; }
    setWay({ x: at.x + at.w / 2 - (x + w / 2), y: at.y + at.h / 2 - (y + h / 2), s: Math.min(1, at.h / h) }); Animated.timing(fly, { toValue: 1, duration: motion.move, useNativeDriver: false }).start();
  });
  const go = (a: number, b: number) => fly.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const head = <View style={styles.sentence}><Txt role="sectionTitle" tone="soft" style={styles.context}>{before}</Txt>
    <Animated.View style={{ transform: [{ translateX: go(way.x, 0) }, { translateY: go(way.y, 0) }, { scale: go(way.s, 1) }] }}><View ref={node} onLayout={settle} style={styles.word}><Txt role={role} digits testID="the-word" accessibilityLiveRegion="polite" style={role === 'stat' ? tight ? huge.wordSmall : huge.word : undefined}>{word}</Txt></View></Animated.View>
    {after ? <Txt role="sectionTitle" tone="soft" style={styles.context}>{after}</Txt> : null}{note ? <Txt style={styles.note}>{note}</Txt> : null}</View>;
  return <View testID="word-page" accessibilityViewIsModal style={[styles.page, { paddingTop: spot.top, paddingBottom: spot.bottom + space.s8 }]}>
    <View style={styles.top}><IconButton bare icon="x" label="Leave it as it was" testID="word-close" onPress={back} /></View>
    {list ? <ScrollView keyboardShouldPersistTaps="handled" style={styles.fill} contentContainerStyle={styles.scroll}>{head}{effect}{children}</ScrollView>
      : <><ScrollView style={styles.fill} contentContainerStyle={styles.middle}>{head}{effect ? <Arrive rise={16}>{effect}</Arrive> : null}</ScrollView><View style={styles.control}>{children}</View></>}
    <View style={styles.foot}><Button label="Done" testID="word-done" onPress={() => { back(); if (draft) change(draft.said, draft.make); }} /></View>
  </View>;
}
/** The workout a word belongs to, with the change tried out on it. */
function useTry(id: string | undefined, make: (f: Facts) => Facts) { const { s } = useForm(), now = s.workouts.find((w) => w.id === id), next = make(s).workouts.find((w) => w.id === id); return { now: now!, next: next! }; }

function MinutesWord({ p }: { p: Params }) {
  const { s } = useForm(), w = s.workouts.find((x) => x.id === p.id)!, [n, setN] = useState(w.minutes), make = (f: Facts) => (n === w.minutes ? f : shape(f, w.id, { minutes: n })), { now, next } = useTry(w.id, make), all = shape(s, w.id, { minutes: 60 }).workouts.find((x) => x.id === w.id)!.moves;
  return <Shell before={`${capital(onDay(w.date, shortDate))} is`} word={`${n} minutes`} after={`${plural(next.moves.length, 'movement')}, ${plural(countSets(next.moves), 'set')}`} draft={{ make, said: `${capital(onDay(w.date, shortDate))} is ${n} minutes now.` }} effect={<Effect before={all.length > now.moves.length ? all : now.moves} after={next.moves} />}>
    <Slider big label="minutes" testID="slide" value={n} min={10} max={60} step={5} say={(x) => `${x} minutes`} onChange={setN} ends={['10', '60']} /></Shell>;
}
function UsualWord() {
  const { s } = useForm(), was = usualMinutes(s), [n, setN] = useState(was), make = (f: Facts) => (n === was ? f : setUsualMinutes(f, n)), list = coming(make(s));
  return <Shell before="I train about" word={`${n} minutes`} after="each time" draft={{ make, said: `Your workouts are about ${n} minutes now.` }} effect={<View style={useStyles().kinds}>{list.filter((w, i) => list.findIndex((x) => x.name === w.name) === i).map((w) => <View key={w.id}><Txt role="bodyStrong">{w.name}</Txt><Txt role="meta" tone="soft">{`${plural(w.moves.length, 'movement')}, ${plural(countSets(w.moves), 'set')}`}</Txt></View>)}</View>}>
    <Slider big label="minutes" testID="slide" value={n} min={10} max={60} step={5} say={(x) => `${x} minutes`} onChange={setN} ends={['10', '60']} /></Shell>;
}
function GearWord({ p }: { p: Params }) {
  const { s } = useForm(), w = s.workouts.find((x) => x.id === p.id)!, was = gearOf(w), [g, setG] = useState(was), make = (f: Facts) => (g === was ? f : shape(f, w.id, { gear: g })), { now, next } = useTry(w.id, make);
  return <Shell lines before={`${capital(onDay(w.date, shortDate))} is with`} word={sayGear(g)} draft={{ make, said: `${capital(onDay(w.date, shortDate))} is with ${sayGear(g)} now.` }} effect={<Effect before={now.moves} after={next.moves} />}>
    <Choices label="What you have" onPick={(id) => setG(id as typeof g)} list={[{ id: 'dumbbells', text: 'dumbbells', on: g === 'dumbbells' }, { id: 'none', text: 'no weights', on: g === 'none' }]} /></Shell>;
}
function KindWord({ p }: { p: Params }) {
  const { s } = useForm(), w = s.workouts.find((x) => x.id === p.id), others = otherKinds(s, w), [id, setId] = useState(w?.id ?? 'rest'), to = others.find((x) => x.id === id), day = w ? w.date : TODAY, free = freeDay(s, day);
  const make = (f: Facts) => (to ? moveWorkout(f, to.id, day) : id === 'rest' && w ? restInstead(f, w) : f), when = capital(onDay(day, shortDate)), word = to ? to.name : id === 'rest' ? 'a rest day' : w!.name, show = to ?? (id === 'rest' ? null : w);
  const said = to ? `${when} is ${to.name}.${w ? ` ${w.name} moves to ${onDay(to.date, shortDate)}.` : ''}` : w ? `${when} is a rest day. ${w.name} moves to ${longDay(free)}.` : '';
  const list: Choice[] = [...(w ? [{ id: w.id, text: w.name, sub: `${w.minutes} minutes`, on: id === w.id }] : []), ...others.map((x) => ({ id: x.id, text: x.name, sub: `${x.minutes} minutes. ${w ? `${w.name} moves to ${onDay(x.date, shortDate)}` : `Comes from ${onDay(x.date, shortDate)}`}`, on: id === x.id })), { id: 'rest', text: 'a rest day', sub: w ? `${w.name} moves to ${longDay(free)}` : undefined, on: id === 'rest' }];
  return <Shell lines before={`${when} is`} word={word} draft={{ make, said }} effect={show ? <Effect before={[]} after={show.moves} /> : undefined}><Choices label="What to do" onPick={setId} list={list} /></Shell>;
}
/** In or out, as a list. New ones suit this person; the rest stay out of sight. */
function MovesWord({ p }: { p: Params }) {
  const { s } = useForm(), w = s.workouts.find((x) => x.id === p.id)!, [out, setOut] = useState<string[]>([]), [plus, setPlus] = useState<string[]>([]), [words, setWords] = useState(''), ids = w.moves.map((m) => m.id), have = gearOf(w);
  const asked = words.trim().toLowerCase(), more = suitable(s).filter((m) => !ids.includes(m.id) && (asked ? `${m.name} ${m.words.join(' ')}`.toLowerCase().includes(asked) : m.level < 3 && (have === 'dumbbells' || !m.gear.includes('dumbbells')) && !!lastTime(s, m.id))).slice(0, asked ? 12 : 8), picked = plus.filter((id) => !more.some((m) => m.id === id));
  const n = w.moves.length - out.length + plus.length, make = (f: Facts) => { let x = f; for (const key of out) x = removeMove(x, w.id, key); for (const id of plus) x = addMove(x, w.id, id); return x; };
  const flip = (list: string[], set: (next: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]), sub = (id: string) => helpFor(s, id) ?? movementById[id].everyday;
  return <Shell list before={`${capital(onDay(w.date, shortDate))} has`} word={`${numberWord(n)} movement${n === 1 ? '' : 's'}`} draft={out.length + plus.length && n ? { make: byHand(w.id, make), said: `${capital(onDay(w.date, shortDate))} has ${numberWord(n)} movement${n === 1 ? '' : 's'} now.` } : null}>
    <View style={useStyles().lists}><Choices many label="In this workout" onPick={(key) => { if (out.includes(key) || n > 1) flip(out, setOut, key); }} list={w.moves.map((m) => ({ id: m.key, pic: m.id, text: nameOf(m.id), sub: plural(m.sets.length, 'set'), on: !out.includes(m.key) }))} />
      <Field label="Add one" placeholder="Find by name or body part" value={words} onChangeText={setWords} testID="find-move" style={useStyles().field} />
      <Choices many label="To add" onPick={(id) => flip(plus, setPlus, id)} list={[...picked.map((id) => movementById[id]), ...more].map((m) => ({ id: m.id, pic: m.id, text: m.name, sub: sub(m.id), on: plus.includes(m.id) }))} /></View></Shell>;
}
function WhenWord({ p }: { p: Params }) {
  const { s } = useForm(), w = s.workouts.find((x) => x.id === p.id)!, [date, setDate] = useState(w.date), there = date === w.date ? undefined : workoutOn(s, date), make = (f: Facts) => moveWorkout(f, w.id, date), name = capital(onDay(date, shortDate));
  return <Shell list before={`${w.name} is`} word={date === TODAY ? 'today' : name === 'Tomorrow' ? 'tomorrow' : `on ${longDay(date)}`} after={there ? `${there.name} moves to ${onDay(w.date, shortDate)}` : undefined} draft={date === w.date ? null : { make, said: `${w.name} is ${onDay(date, shortDate)} now.${there ? ` ${there.name} moves to ${onDay(w.date, shortDate)}.` : ''}` }}>
    <Choices label="Which day" onPick={setDate} list={Array.from({ length: 12 }, (_, i) => addDays(TODAY, i)).filter((d) => d === w.date || !workoutOn(s, d)?.done).map((d) => { const x = workoutOn(s, d); return { id: d, text: d === TODAY ? 'Today' : longDay(d), sub: x && x.id !== w.id ? `${shortDate(d)}. ${x.name} moves to ${onDay(w.date, shortDate)}` : shortDate(d), on: d === date }; })} /></Shell>;
}
function TimeWord({ p }: { p: Params }) {
  const { s } = useForm(), w = s.workouts.find((x) => x.id === p.id)!, [n, setN] = useState<number | null>(w.time ? minutesAt(w.time) : null), make = (f: Facts) => setTime(f, w.id, n === null ? undefined : clockAt(n));
  return <Shell before={`${w.name}, ${onDay(w.date, shortDate)}, is`} word={n === null ? 'any time' : `at ${clockAt(n)}`} draft={{ make, said: n === null ? 'Any time suits now.' : `${w.name} is at ${clockAt(n)} now.` }}>
    <Slider big label="time of day" testID="slide" value={n ?? 450} min={300} max={1320} step={15} say={clockAt} onChange={setN} ends={['5 AM', '10 PM']} /><Button kind="plain" label="Any time" testID="any-time" onPress={() => setN(null)} /></Shell>;
}
function DaysWord() {
  const { s } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), was = trainingDays(s), [days, setD] = useState<DayId[]>(was), make = (f: Facts) => (days.join() === was.join() ? f : setDays(f, days)), rest = 7 - days.length, sorted = dayIds.filter((d) => days.includes(d));
  const next = make(s), kept = days.join() === was.join();
  return <Shell lines before="I train" word={days.length === 7 ? 'every day' : sayDays(sorted)} after={rest === 1 ? 'One rest day' : rest ? `${capital(numberWord(rest))} rest days` : 'No rest days'} note={rest < 2 ? 'Muscles get stronger on the days between. Two rest days a week work well for most people.' : undefined} draft={days.length ? { make, said: `You train on ${sayDays(sorted)} now.` } : null}
    effect={<WeekMade f={next} was={kept ? undefined : s} />}>
    <View style={styles.week}>{dayIds.map((d) => { const on = days.includes(d); return <Tap key={d} role="checkbox" chosen={on} label={dayName(d)} testID={`day-${d}`} onPress={() => { if (!on || days.length > 1) setD(on ? days.filter((x) => x !== d) : [...days, d]); }} style={[styles.dayTap, on && styles.dayOn]}><Cap max={1.2}><Txt role={narrow && !roomy ? 'caption' : 'bodyStrong'} tone={on ? 'onAction' : 'ink'}>{dayName(d).slice(0, 3)}</Txt></Cap></Tap>; })}</View></Shell>;
}
/** The week those days make: every workout by name with its movements, and the rest days between. What is new to a day is marked. */
function WeekMade({ f, was }: { f: Facts; /** Before the change. */ was?: Facts }) {
  const styles = useStyles(), { narrow, roomy } = useLook(), start = addDays(monday(TODAY), 7);
  return <View style={styles.made}><Txt role="bodyStrong" tone="soft">A week then looks like this</Txt>{dayIds.map((d, i) => { const date = addDays(start, i), w = workoutOn(f, date), fresh = !!was && !!w && workoutOn(was, date)?.name !== w.name; return <View key={d} style={[styles.madeDay, !w && styles.madeRest]}>
    <Txt role={w ? 'bodyStrong' : 'meta'} tone={w ? 'ink' : 'soft'} style={roomy ? undefined : styles.madeName}>{narrow || roomy ? dayName(d).slice(0, 3) : dayName(d)}</Txt>{w ? <><View style={[styles.madeWords, fresh && styles.madeNew]}><Txt role="bodyStrong">{w.name}</Txt></View>{roomy || narrow ? null : <View style={styles.madePics}>{w.moves.slice(0, 3).map((m, n) => <View key={m.key} style={n ? styles.madeLap : undefined}><Pic id={m.id} box={k.mini} plain start /></View>)}</View>}</> : <Txt role="meta" tone="soft">rest</Txt>}</View>; })}</View>;
}
function HeavyWord() {
  const { s } = useForm(), was = heavyDays(s), on = trainingDays(s), [days, setD] = useState<DayId[]>(was), sorted = on.filter((d) => days.includes(d)), make = (f: Facts) => (sorted.join() === was.join() ? f : setHeavy(f, sorted)), next = coming(make(s)), seen = next.find((w) => w.moves.some((m) => m.sets.some((x) => x.load))), m = seen?.moves.find((x) => x.sets.some((y) => y.load)), one = m?.sets.at(-1);
  const sample = coming(s).filter((w, i, all) => all.findIndex((x) => x.name === w.name) === i).slice(0, 3).map((w) => next.find((x) => x.id === w.id)!);
  return <Shell lines before="I go" word={sayHeavy(sorted)} after={one ? undefined : 'Your own weight stays the same'} note="A heavier day asks for 5 lb more and two reps fewer." draft={{ make, said: sorted.length ? `${sayDays(sorted)} ${sorted.length > 1 ? 'are' : 'is'} heavier now.` : 'Every day is about the same now.' }}
    effect={<View style={useStyles().kinds}>{sample.map((w) => { const x = w.moves.find((y) => y.sets.some((z) => z.load)), top = x?.sets.at(-1); return x && top ? <View key={w.id}><Txt role="bodyStrong">{`${longDay(w.date)}, ${low(nameOf(x.id))}`}</Txt><Txt role="meta" digits>{`${top.reps} reps, ${sayLoad(top, x.id, s.profile.units)}`}</Txt></View> : null; })}</View>}>
    <Choices many label="Heavier days" onPick={(d) => setD(days.includes(d as DayId) ? days.filter((x) => x !== d) : [...days, d as DayId])} list={on.map((d) => ({ id: d, text: dayName(d), on: days.includes(d) }))} /></Shell>;
}
/** One number of one planned set, or of all of them. */
function SetWord({ p }: { p: Params }) {
  const { s } = useForm(), { short } = useLook(), w = s.workouts.find((x) => x.id === p.id)!, m = w.moves.find((x) => x.key === p.key)!, i = Number(p.i), set = m.sets[i], load = p.part === 'load', timed = set.secs !== undefined, [n, setN] = useState(load ? set.load ?? 10 : (timed ? set.secs : set.reps) ?? 8), [all, setAll] = useState(false);
  const put = (x: SetGoal): SetGoal => (load ? { ...x, load: n } : timed ? { ...x, secs: n } : { ...x, reps: n }), sets = m.sets.map((x, at) => (all || at === i ? put(x) : x)), word = load ? sayLoad({ load: n }, m.id, s.profile.units) : timed ? `${n} seconds` : `${n} reps`;
  return <Shell before={`${nameOf(m.id)}, ${all ? 'every set' : `set ${i + 1}`}:`} word={word} draft={{ make: byHand(w.id, (f) => setSets(f, w.id, m.key, sets)), said: `${nameOf(m.id)}: ${all ? 'every set' : `set ${i + 1}`} is ${word} now.` }} effect={<View style={useStyles().onePic}><Pic id={m.id} box={short ? k.effect : k.picBig} plain /></View>}>
    <Slider big label={load ? 'weight' : timed ? 'seconds' : 'reps'} testID="slide" value={n} min={load ? 5 : timed ? 5 : 1} max={load ? 100 : timed ? 120 : 20} step={load || timed ? 5 : 1} say={(x) => `${x}`} onChange={setN} />
    {m.sets.length > 1 ? <Choices many label="How many sets" onPick={() => setAll(!all)} list={[{ id: 'all', text: 'Every set the same', on: all }]} /> : null}</Shell>;
}
/** Another movement in the place of a planned one. */
function SwapWord({ p }: { p: Params }) {
  const { s } = useForm(), w = s.workouts.find((x) => x.id === p.id)!, m = w.moves.find((x) => x.key === p.key)!, [to, setTo] = useState(m.id), list = near(s, m.id, w.moves.map((x) => x.id)).slice(0, 7);
  return <Shell list before={to === m.id ? 'This one is' : `Instead of ${low(nameOf(m.id))}:`} word={low(nameOf(to))} draft={to === m.id ? null : { make: byHand(w.id, (f) => swapMove(f, w.id, m.key, to)), said: `${nameOf(to)} instead of ${low(nameOf(m.id))}.` }}>
    <Choices label="Movements that work the same part" onPick={setTo} list={[m.id, ...list].map((id) => ({ id, pic: id, text: nameOf(id), sub: helpFor(s, id) ?? movementById[id].everyday, on: id === to }))} /></Shell>;
}
/** The movement being done right now: another one, one set fewer, skip it, or stop because it hurts. */
function NowWord() {
  const { s, back, change, go } = useForm(), { finish } = useWorkout(), live = s.live!, m = live.moves[live.at], [to, setTo] = useState(m.id), list = near(s, m.id, live.moves.map((x) => x.id)).slice(0, 4), styles = useStyles(), act = (words: string, make: (f: Facts) => Facts) => { back(); change(words, make); };
  return <Shell list before={to === m.id ? 'Now' : `Instead of ${low(nameOf(m.id))}:`} word={low(nameOf(to))} draft={to === m.id ? null : { make: (f) => swapNow(f, to), said: `${nameOf(to)} instead of ${low(nameOf(m.id))}.` }}>
    <Choices label="Movements that work the same part" onPick={setTo} list={[m.id, ...list].map((id) => ({ id, pic: id, text: nameOf(id), sub: id === m.id ? `${plural(m.sets.length - live.set, 'set')} left` : helpFor(s, id) ?? movementById[id].everyday, on: id === to }))} />
    <View style={styles.acts}><Button kind="quiet" small testID="fewer" label="One set fewer" onPress={() => act('One set fewer.', fewerNow)} /><Button kind="quiet" small testID="skip" label="Skip it" onPress={() => act(`Skipped ${low(nameOf(m.id))}.`, skipMove)} /><Button kind="stop" small testID="hurts" label="Something hurts" onPress={() => { back(); go('sore', { from: 'workout', id: m.id }); }} />{setsDone(live) ? <Button kind="quiet" small testID="finish-early" label="Finish early" onPress={() => { back(); finish(); }} /> : null}</View></Shell>;
}
const shortOf = (f: Facts) => shortFor(f, keepOf(f));
function ShortWord({ p }: { p: Params }) {
  const { s } = useForm(), now = keepOf(s), [minutes, setM] = useState<Minutes>(now.minutes), [where, setW] = useState<Where>(now.where), make = (f: Facts) => withKeep(f, { minutes, where, turn: 0 }), next = shortOf(make(s)), time = p.part === 'minutes', word = time ? `${NUMBER[minutes].toLowerCase()} minutes` : places[where].at;
  return <Shell lines before="A short one:" word={word} after={time ? places[where].at : `${NUMBER[minutes].toLowerCase()} minutes`} draft={{ make, said: `Your short one is ${NUMBER[minutes].toLowerCase()} minutes ${places[where].at}.` }} note={next ? undefined : 'Nothing here suits you today. Try another place.'} effect={next ? <Effect before={[]} after={next.moves} /> : undefined}>
    {time ? <Choices label="How long" onPick={(id) => setM(Number(id) as Minutes)} list={([2, 3, 5] as const).map((n) => ({ id: `${n}`, text: `${NUMBER[n].toLowerCase()} minutes`, on: n === minutes }))} /> : <Choices label="Where" onPick={(id) => setW(id as Where)} list={wheres(s).map((w) => ({ id: w, text: places[w].at, on: w === where }))} />}</Shell>;
}
function AskWord({ p }: { p: Params }) {
  const { s } = useForm(), [q, setQ] = useState(() => questionOf(s)), part = p.part as 'what' | 'move' | 'span', make = (f: Facts) => asked(f, { [part]: q[part] }), pick = (id: string) => setQ({ ...q, [part]: id });
  const done = [...new Set([...s.favorites, ...s.sessions.flatMap((x) => x.moves.map((m) => m.id))])].filter((id) => timesDone(s, id).length), often = [...done].sort((a, b) => Number(s.favorites.includes(b)) - Number(s.favorites.includes(a)) || timesDone(s, b).length - timesDone(s, a).length);
  const list: Choice[] = part === 'what' ? (Object.keys(sayWhat) as What[]).map((id) => ({ id, text: sayWhat[id], on: q.what === id })) : part === 'span' ? (Object.keys(saySpan) as Span[]).map((id) => ({ id, text: saySpan[id], on: q.span === id })) : [{ id: 'all', text: 'every movement', on: q.move === 'all' }, ...often.map((id) => ({ id, pic: id, text: nameOf(id), sub: `${plural(timesDone(s, id).length, 'time')}${s.favorites.includes(id) ? '. A favorite' : ''}`, on: q.move === id }))];
  return <Shell lines list={part === 'move'} before={part === 'what' ? 'Show' : part === 'move' ? `Show ${sayWhat[q.what]} in` : `Show ${sayWhat[q.what]} over`} word={part === 'what' ? sayWhat[q.what] : part === 'move' ? sayMoveWord(q) : saySpan[q.span]} draft={{ make, said: 'Here it is.' }}><Choices label="Choose" onPick={pick} list={list} /></Shell>;
}

const kinds: Record<string, (x: { p: Params }) => ReactNode> = { minutes: MinutesWord, usual: UsualWord, gear: GearWord, kind: KindWord, moves: MovesWord, when: WhenWord, time: TimeWord, days: DaysWord, heavy: HeavyWord, set: SetWord, swap: SwapWord, now: NowWord, short: ShortWord, ask: AskWord };
/** Words that belong to one workout, or to the one under way. */
const ofWorkout = ['minutes', 'gear', 'moves', 'when', 'time', 'set', 'swap'];
export function WordPage({ p }: { p: Params }) {
  const { s, set, back, go } = useForm(), /** Opened by its address, with no workout open: it opens one first, so the word has something to change. */ [cold] = useState(() => p.kind === 'now' && !s.live && !!todays(s) && !todays(s)!.done), Kind = kinds[p.kind], w = s.workouts.find((x) => x.id === p.id), m = w?.moves.find((x: PlannedMove) => x.key === p.key), gone = !Kind || (ofWorkout.includes(p.kind) && !w) || (['set', 'swap'].includes(p.kind) && !m) || (p.kind === 'now' && !s.live?.moves[s.live.at]);
  useEffect(() => { if (!gone) return; back(); if (!cold) return; set((f) => { const x = beginWorkout(f, todays(f)!, Date.now() - 42_000); return x.live ? markSeen(x, x.live.moves[0].key) : x; }); go('workout'); go('word', { kind: 'now' }); }, [gone, cold, back, set, go]);
  return gone ? null : <Kind p={p} />;
}

const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1, backgroundColor: wash.aqua }, fill: { flex: 1 }, top: { paddingHorizontal: space.s8, minHeight: size.target }, scroll: { paddingHorizontal: k.gutter, paddingBottom: space.s24, gap: space.s16 }, middle: { flexGrow: 1, justifyContent: short || roomy ? 'flex-start' : 'center', paddingHorizontal: k.gutter, paddingTop: 0, paddingBottom: space.s16, gap: space.s24 },
  sentence: { gap: space.s4 }, context: { minHeight: 0 }, word: { alignSelf: 'flex-start' }, note: { marginTop: space.s8 }, control: { paddingHorizontal: k.gutter, paddingTop: space.s8, paddingBottom: space.s12, gap: space.s8 }, foot: { paddingHorizontal: k.gutter, paddingTop: space.s8 },
  kinds: { gap: space.s12 }, lists: { gap: space.s16 }, field: { backgroundColor: c.panel }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingTop: space.s8 }, onePic: { alignItems: 'flex-start' },
  made: { gap: 0 }, madeDay: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: k.mini + space.s8, borderTopWidth: k.hair, borderTopColor: c.stageDeep }, madeRest: { minHeight: k.restLine }, madeName: { width: k.pic + k.mini + space.s4 }, madeWords: { flexShrink: 1, paddingHorizontal: k.markPad, borderRadius: k.markRadius }, madeNew: { backgroundColor: wash.glow }, madePics: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end' }, madeLap: { marginLeft: k.miniLap },
  week: { flexDirection: 'row', flexWrap: roomy ? 'wrap' : 'nowrap', gap: space.s4 }, dayTap: { flex: roomy ? undefined : 1, minWidth: k.actionGap * 3, minHeight: k.track.height, paddingHorizontal: roomy ? space.s12 : 0, borderRadius: k.cornerRadius, alignItems: 'center', justifyContent: 'center', backgroundColor: c.panel }, dayOn: { backgroundColor: c.action },
}));
