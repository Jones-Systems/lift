// 9. Clinical. The week as a map: dots are when you really started, bars are reminders you can move, shaded hours are quiet.
// Learned from thermostat schedules. Every drag also has buttons.
import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { LockScreen, usePhone } from './phone';
import { ALL_DAYS, clock, DAY, plural, QUIET, SHORT, suggested, usualStart, workoutOn, wordsFor, WORKOUTS, type Day, type Quiet, type Workout } from './state';
import { Act, Btn, G, In, Opened, Page, Row, Sheet, T, TimeStep, Undo, s, useEase, useShort, useStore, useTh } from './ui';
import { dimBy, px } from './tokens';

type Marks = Partial<Record<Day, number>>;
type State = { marks: Marks; on: boolean; away: readonly Day[]; quiet: Quiet; ended: readonly Day[]; messages: boolean };
const FIT: Marks = Object.fromEntries(WORKOUTS.map((w) => [w.day, suggested(w)])) as Marks;
const FROM = 5 * 60, NOON = 11 * 60, TO = 22 * 60 + 30, MORNING = 0.64;
/** Mornings, when most training happens, get more of the height; the hours beside the map say so. */
const share = (t: number) => (t <= NOON ? ((t - FROM) / (NOON - FROM)) * MORNING : MORNING + ((t - NOON) / (TO - NOON)) * (1 - MORNING));
const timeAt = (part: number) => (part <= MORNING ? FROM + (part / MORNING) * (NOON - FROM) : NOON + ((part - MORNING) / (1 - MORNING)) * (TO - NOON));
const landing = (at: number, dy: number, height: number) => Math.round(timeAt(share(at) + dy / height) / 5) * 5;
const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function V9({ start }: { start: string }) {
  const known = ['later', 'lock', 'ignored', 'away'].includes(start), store = useStore<State>({ marks: FIT, on: known, away: start === 'away' ? [2, 3, 4] : [], quiet: QUIET, ended: start === 'ignored' ? [5] : [], messages: true }), { s: st, set } = store;
  const phone = usePhone(start === 'refused' ? 'refused' : known ? 'allowed' : 'unasked'), short = useShort();
  const [tab, go] = useState<Tab>('plan'), [page, setPage] = useState<'home' | 'map' | 'settings'>(start === 'start' ? 'home' : 'map'), [workout, openWorkout] = useState<Workout | null>(null), [day, setDay] = useState<Day>(start === 'ignored' ? 5 : 2), [ask, setAsk] = useState(start === 'ask'), [no, setNo] = useState(start === 'refused'), [lock, setLock] = useState(start === 'lock'), [quietOpen, setQuietOpen] = useState(start === 'quiet');
  const mark = st.marks[day], w = workoutOn(day), away = st.away.includes(day), ended = st.ended.includes(day), live = ALL_DAYS.filter((d) => st.marks[d] !== undefined && !st.away.includes(d) && !st.ended.includes(d));
  const clamp = (t: number) => Math.min(st.quiet.from, Math.max(st.quiet.to, t));
  const put = (d: Day, t: number) => { setDay(d); set({ marks: { ...st.marks, [d]: clamp(t) }, ended: st.ended.filter((x) => x !== d) }, { at: 'day', text: `${DAY[d]} is now ${clock(clamp(t))}.` }); };
  const turnOn = () => { set({ on: true }, { at: 'day', text: `On. ${plural(live.length, 'reminder')} a week.` }); setAsk(false); setNo(false); };
  const enter = () => setPage('map');
  const slot = (
    <Pressable accessibilityRole="button" accessibilityLabel={`Open the reminder map. ${st.on ? `${plural(live.length, 'reminder')} this week.` : 'Built from when you really train.'}`} onPress={enter} testID="enter" style={({ pressed }) => pressed && s.dim}>
      <View pointerEvents="none"><WeekMap st={st.on ? st : { ...st, marks: {} }} day={null} pick={setDay} put={put} height={short ? 170 : 210} /></View><View style={[s.line, s.between]}><T as="strong">{st.on ? `${plural(live.length, 'reminder')} on your map` : 'When you really train'}</T><T as="strong" tone="accent">{st.on ? 'Change it' : 'Add reminders'}</T></View>
    </Pressable>
  );
  const foot = st.on ? undefined : ask ? <Sheet><T as="body">{`Your phone will ask next. Yes covers the ${plural(live.length, 'reminder')} on this map.`}</T><Btn label="Continue" onPress={() => phone.request(turnOn, () => { setAsk(false); setNo(true); })} id="continue" /><Act label="Not now" onPress={() => setAsk(false)} id="not-now" style={v.mid} /></Sheet>
    : no ? <Sheet><T as="body">Your phone blocks notifications, so this map is only a plan. Nothing is sent.</T><Btn quiet label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok) turnOn(); })} id="phone-settings-open" /></Sheet>
    : <Btn label={live.length ? `Use these ${live.length}` : 'Nothing to send'} onPress={() => { if (!live.length) { setPage('home'); return; } if (phone.perm === 'allowed') turnOn(); else if (phone.perm === 'refused') setNo(true); else setAsk(true); }} id="use" />;
  const map = (
    <Page id="map" back="Plan" onBack={() => setPage('home')} foot={foot}>
      <View style={[s.line, s.between]}><T as="title" style={s.shrink}>Reminder map</T><T as="strong" tone="soft">{`${live.length} a week`}</T></View><G n={4} />
      <T as="body" tone="soft">{st.on ? 'Drag a bar, or tap a day.' : 'Form’s suggestion, half an hour before you usually start.'}</T><G n={10} />
      <WeekMap st={st} day={day} pick={setDay} put={put} height={short ? 236 : 316} />
      <View style={[s.wrap, v.key]}><Key kind="dot" label="You started" /><Key kind="bar" label={st.on ? 'Reminder' : 'Suggested'} /><Key kind="quiet" label="Quiet" /></View><G n={10} />
      <In k={day}>
        <View style={v.day}><View style={v.dayWords}><T as="head">{DAY[day]}</T><T as="body" tone="soft">{away ? 'Away. Nothing is sent.' : ended ? 'Ended itself after two without an answer.' : w ? `You usually start at ${clock(usualStart(w.starts))}.` : mark === undefined ? 'No workout, no reminder.' : 'No workout this day.'}</T></View>{mark !== undefined && !away && !ended ? <TimeStep label={`${DAY[day]} reminder`} value={mark} step={5} min={st.quiet.to} max={st.quiet.from} onChange={(t) => put(day, t)} id="time" /> : null}</View>
        <Undo store={store} at="day" />
        <View style={[s.wrap, v.acts]}>
          {ended ? <Act label="Turn it back on" onPress={() => set({ ended: [] }, { at: 'day', text: `${DAY[day]} is back on.` })} id="revive" /> : mark === undefined ? <Act label="Add one" onPress={() => put(day, 7 * 60)} id="add" /> : <Act label="Remove" onPress={() => { const marks = { ...st.marks }; delete marks[day]; set({ marks }, { at: 'day', text: `${DAY[day]}’s reminder removed.` }); }} id="remove" />}
          <Act label={away ? 'Not away' : 'Away'} onPress={() => set({ away: away ? st.away.filter((d) => d !== day) : [...st.away, day] }, { at: 'day', text: away ? `${DAY[day]} is back to normal.` : `Away on ${DAY[day]}.` })} id="away" />
          {mark !== undefined && !away && !ended ? <Act label="Lock screen" spoken="See it on the lock screen" onPress={() => setLock(true)} id="see-lock" /> : null}
          {w && mark !== FIT[day] && !away ? <Act label={`Fit to ${clock(suggested(w))}`} onPress={() => put(day, suggested(w))} id="fit" /> : null}
        </View>
      </In>
      <Row label="Quiet hours" sub={`${clock(st.quiet.from)} to ${clock(st.quiet.to)}, every day`} open={quietOpen} onPress={() => setQuietOpen(!quietOpen)} id="quiet" />
      {quietOpen ? <Opened><View style={v.step}><T as="body">From</T><TimeStep label="Quiet from" value={st.quiet.from} min={18 * 60} max={22 * 60} onChange={(from) => set({ quiet: { ...st.quiet, from }, marks: fitIn(st.marks, { ...st.quiet, from }) })} id="from" /></View><View style={v.step}><T as="body">To</T><TimeStep label="Quiet to" value={st.quiet.to} min={5 * 60 + 30} max={10 * 60} onChange={(to) => set({ quiet: { ...st.quiet, to }, marks: fitIn(st.marks, { ...st.quiet, to }) })} id="to" /></View></Opened> : null}
      <Messages on={st.messages} set={(messages) => set({ messages })} /><Row label="Movement snacks" sub="On their own map, not this one" />
      <T as="label" tone="soft">A day with two unanswered reminders in a row turns itself off here. The others stay.</T>{st.on ? <Act label="Turn all off" onPress={() => set({ on: false }, { at: 'day', text: 'All off. Nothing will be sent.' })} id="off" /> : null}
    </Page>
  );
  const shownW = w ?? WORKOUTS[1];
  return (
    <>
      {workout ? <WorkoutPage w={workout} back="Plan" onBack={() => openWorkout(null)} /> : page === 'map' ? map : page === 'settings' ? <Settings back="Plan" onBack={() => setPage('home')} summary={st.on ? `${plural(live.length, 'reminder')} a week, on the map` : 'Off'} open={enter} messages={st.messages} setMessages={(messages) => set({ messages })} /> : <Home tab={tab} go={go} slot={{ plan: slot }} settings={() => setPage('settings')} openWorkout={openWorkout} />}
      {lock && mark !== undefined ? <LockScreen day={day} time={mark} words={w ? wordsFor(w, 'before') : 'Your plan is here when you want it.'} back="Map" onClose={() => setLock(false)} onOpen={() => { setLock(false); openWorkout(shownW); }} more={[{ label: '15 minutes later from now on', id: 'shift', run: () => `${DAY[day]}s would move to ${clock(clamp(mark + 15))}.` }]} /> : null}
      {phone.layer}
    </>
  );
  function Key({ kind, label }: { kind: 'dot' | 'bar' | 'quiet'; label: string }) { const th = useTh(); return <View style={[s.line, v.keyOne]}><View style={kind === 'dot' ? [v.dot, v.still, { backgroundColor: th.soft }] : kind === 'bar' ? [v.keyBar, { backgroundColor: st.on ? th.accent : th.white, borderColor: th.accent }] : [v.keyQuiet, { backgroundColor: th.deep }]} /><T as="label" tone="soft">{label}</T></View>; }
}
const fitIn = (marks: Marks, q: Quiet): Marks => Object.fromEntries(Object.entries(marks).map(([d, t]) => [d, Math.min(q.from, Math.max(q.to, t as number))])) as Marks;

function WeekMap({ st, day, pick, put, height }: { st: State; day: Day | null; pick: (d: Day) => void; put: (d: Day, t: number) => void; height: number }) {
  const th = useTh(), [width, setWidth] = useState(330), axis = 43, col = (width - axis) / 7, y = (t: number) => share(t) * height, ease = useEase('top, height, background-color, opacity');
  return (
    <View style={v.wide} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <View style={[v.map, { height, backgroundColor: th.white, borderColor: th.line }]}>
        <View style={[v.quiet, { top: 0, height: y(st.quiet.to), backgroundColor: th.tint }, ease]} /><View style={[v.quiet, { top: y(st.quiet.from), height: height - y(st.quiet.from), backgroundColor: th.tint }, ease]} />
        {(height > 250 ? [6, 7, 8, 9, 10, 12, 15, 18] : [6, 8, 10, 14, 18]).map((h, i, all) => <T key={h} as="label" tone="soft" style={[v.hour, { top: y(h * 60) - 9 }]}>{`${h % 12 || 12}${i === 0 ? ' AM' : h >= 12 && all[i - 1] < 12 ? ' PM' : ''}`}</T>)}
        {ALL_DAYS.map((d) => <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: d === day }} accessibilityLabel={`${DAY[d]}, ${st.away.includes(d) ? 'away' : st.marks[d] === undefined || st.ended.includes(d) ? 'no reminder' : `reminder at ${clock(st.marks[d] ?? 0)}`}`} onPress={() => pick(d)} testID={`col-${d}`} style={[v.col, { left: axis + col * d, width: col }]}>{d === day ? <View style={[v.sel, { backgroundColor: th.accent }]} /> : null}{st.away.includes(d) ? <View style={[v.away, { backgroundColor: th.deep }]} /> : null}</Pressable>)}
        {WORKOUTS.map((w) => w.starts.map((t, i) => <View key={`${w.id}${i}`} pointerEvents="none" style={[v.dot, { backgroundColor: th.soft, left: axis + col * w.day + col / 2 - 3 + (i % 3 - 1) * 9, top: y(t) - 3 }]} />))}
        {ALL_DAYS.map((d) => (st.marks[d] === undefined || st.away.includes(d) ? null : <Bar key={d} at={st.marks[d] ?? 0} left={axis + col * d + 4} width={col - 8} y={y} height={height} solid={st.on && !st.ended.includes(d)} faded={st.ended.includes(d)} onPick={() => pick(d)} onDrop={(t) => put(d, t)} label={DAY[d]} />))}
      </View>
      <View style={[s.line, { gap: 0, paddingLeft: axis }]}>{ALL_DAYS.map((d) => <Pressable key={d} onPress={() => pick(d)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" tabIndex={-1} style={[v.letter, { width: col }]}><T as={d === day ? 'strong' : 'label'} tone={d === day ? 'accent' : 'soft'} numberOfLines={1}>{col > 60 ? SHORT[d] : letters[d]}</T></Pressable>)}</View>
    </View>
  );
}
/** A reminder on the map. It follows the finger and lands on five minutes. */
function Bar({ at, left, width, y, height, solid, faded, onPick, onDrop, label }: { at: number; left: number; width: number; y: (t: number) => number; height: number; solid: boolean; faded: boolean; onPick: () => void; onDrop: (t: number) => void; label: string }) {
  const th = useTh(), ease = useEase('top, background-color, opacity'), [by, setBy] = useState<number | null>(null), live = useRef({ at, onPick, onDrop, height });
  live.current = { at, onPick, onDrop, height };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => live.current.onPick(), onPanResponderMove: (_, g) => setBy(g.dy),
    onPanResponderRelease: (_, g) => { setBy(null); const now = live.current, t = landing(now.at, g.dy, now.height); if (t !== now.at && Math.abs(g.dy) > 3) now.onDrop(t); }, onPanResponderTerminate: () => setBy(null),
  }), []);
  const top = y(at) + (by ?? 0);
  return (
    <View {...pan.panHandlers} accessible={false} testID={`bar-${label}`} style={[v.grab, { left: left - 4, width: width + 8, top: top - 22 }, by === null ? ease : null, { touchAction: 'none', cursor: 'grab' } as object]}>
      <View style={[v.bar, { backgroundColor: solid ? th.accent : th.white, borderColor: faded ? th.soft : th.accent, opacity: faded ? 0.5 : 1 }]} />
      {by !== null ? <View pointerEvents="none" style={[v.tip, { backgroundColor: th.ink }]}><T as="label" tone="white" numberOfLines={1}>{clock(landing(at, by, height))}</T></View> : null}
    </View>
  );
}
const v = StyleSheet.create({
  wide: { marginHorizontal: -px.n12 }, map: { borderRadius: px.n22, borderWidth: px.n1, overflow: 'hidden' }, quiet: { position: 'absolute', left: 0, right: 0 }, hour: { position: 'absolute', left: px.n6, fontSize: px.n16, lineHeight: px.n18 }, col: { position: 'absolute', top: 0, bottom: 0, alignItems: 'center' }, sel: { position: 'absolute', top: 0, left: px.n2, right: px.n2, bottom: 0, opacity: dimBy.o8 }, away: { position: 'absolute', top: 0, left: px.n3, right: px.n3, bottom: 0, opacity: dimBy.o55 },
  dot: { position: 'absolute', width: px.n7, height: px.n7, borderRadius: px.n4 }, still: { position: 'relative' }, grab: { position: 'absolute', height: px.n44, justifyContent: 'center', paddingHorizontal: px.n4 }, bar: { height: px.n14, borderRadius: px.n7, borderWidth: px.n2 }, tip: { position: 'absolute', top: -px.n26, alignSelf: 'center', borderRadius: px.n14, paddingHorizontal: px.n10, paddingVertical: px.n3, minWidth: px.n84, alignItems: 'center' },
  dayWords: { flexGrow: 1, flexShrink: 1, flexBasis: 130 }, letter: { minHeight: px.n36, alignItems: 'center', justifyContent: 'center' }, key: { columnGap: px.n18, rowGap: px.n4 }, keyOne: { gap: px.n8 }, keyBar: { width: px.n22, height: px.n12, borderRadius: px.n6, borderWidth: px.n2 }, keyQuiet: { width: px.n18, height: px.n12, borderRadius: px.n4 }, day: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: px.n10 }, acts: { columnGap: px.n20, rowGap: 0 }, step: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: px.n54 }, mid: { alignSelf: 'center' },
});
