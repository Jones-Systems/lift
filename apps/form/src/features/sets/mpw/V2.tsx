// 2. The free week, day by day. Drag or tap through the eight days: what opens, what has been paid so far, and what happens
// if you stop on that day. The reminder is yours to place, and can go into your own calendar.
import { useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { addDays, FIRST_CHARGE, fullDate, money, NEXT_MONTH, NEXT_YEAR, PRICE, reminderDate, shortDate, TODAY, TRIAL_DAYS, weekday, yearDate } from './data';
import { Appear, Button, Head, Link, Page, Panel, PayDock, s as k, Standing, Switch, T, Tap, useGlide, useSet } from './kit';
import { isMember } from './store';
import { LIFT, ROUND, u } from './tokens';

const DAY: readonly { title: string; text: string }[] = [
  { title: 'Everything opens', text: 'Coach has no limit, and today’s sets decide Thursday’s weights.' },
  { title: 'A day of rest', text: 'Ask Coach anything, or leave it alone.' },
  { title: 'Lower body, refitted', text: 'The weights come from what you did on Tuesday.' },
  { title: 'Six small minutes', text: 'Ankles and hips, on a day with room for them.' },
  { title: 'Film one set', text: 'Play it beside the movement. The film stays on your phone.' },
  { title: 'A day of rest', text: 'Your week so far is under Progress.' },
  { title: 'The last free day', text: 'Stop by tonight and nothing is charged.' },
];

export function V2() {
  const { state, send, look } = useSet();
  if (state.view === 'ask') return <Week />;
  const member = isMember(state);
  return (
    <Page tabs="today">
      <Head mark />
      <T r="title" header style={s.title}>Done for today.</T>
      <T c="soft">Full-body strength, 35 minutes. Next is lower body on Thursday.</T>
      <Panel style={s.done}>
        <View style={k.between}><T r="head">Goblet squat</T><T r="strong" c="accent">12 kg, 3 sets</T></View>
        <T r="small" c="soft">Your heaviest so far. The other four movements went as planned.</T>
      </Panel>
      {member ? (
        <View style={s.running}>
          {state.access === 'trial' ? <Dots day={0} reminder={TRIAL_DAYS - state.remind} stopped={state.stopped} /> : null}
          <Standing tone="wash" />
        </View>
      ) : (
        <Panel tone="quiet" style={s.invite}>
          <T r="head">{state.declined ? 'Your week stays as planned' : 'Your next seven days, with everything open'}</T>
          <T>{state.declined ? 'Nothing changed. The free week is here, and under your account, if you want it later.' : 'See each day before you decide: what opens, what it costs, and when.'}</T>
          {state.declined ? <Link label="Look at the week again" testID="mpw-open" onPress={() => send({ type: 'open' })} /> : <Button label="Look at the week" testID="mpw-open" onPress={() => send({ type: 'open' })} />}
        </Panel>
      )}
      <View style={[s.next, { backgroundColor: look.surface }]}><T r="strong">Thursday</T><T c="soft">Lower body, 35 minutes</T></View>
    </Page>
  );
}

/** The week as one line: free days, the reminder, the first charge. */
function Dots({ day, reminder, stopped }: { day: number; reminder: number; stopped: boolean }) {
  const { look } = useSet();
  return (
    <View accessible accessibilityLabel={`Day ${day + 1} of ${TRIAL_DAYS}`} style={s.dots}>
      {Array.from({ length: TRIAL_DAYS + 1 }, (_, i) => <View key={i} style={[s.dot, { backgroundColor: i <= day ? look.accent : i === TRIAL_DAYS && !stopped ? look.ink : look.quiet }, i === reminder && !stopped && { borderWidth: u * 0.75, borderColor: look.accent }]} />)}
    </View>
  );
}

function Week() {
  const { state, send, look, big } = useSet(), [day, setDay] = useState(0), box = useRef<View | null>(null), left = useRef(0), wide = useRef(1), [w, setW] = useState(1);
  const reminder = TRIAL_DAYS - state.remind, charge = day === TRIAL_DAYS, date = addDays(TODAY, day), cell = w / (TRIAL_DAYS + 1), at = useGlide(day * cell);
  const paid = charge ? PRICE[state.billing] : 0, next = state.billing === 'month' ? NEXT_MONTH : NEXT_YEAR;
  const now = charge ? { title: 'The first charge', text: `Through Apple, with a receipt by email. The next one is ${yearDate(next)}.` }
    : day === reminder ? { title: 'We remind you', text: `A note on your phone: ${state.remind} ${state.remind === 1 ? 'day' : 'days'} until the first charge, with a button to stop.` } : DAY[day];
  const move = (x: number) => setDay(Math.min(TRIAL_DAYS, Math.max(0, Math.floor((x - left.current) / (wide.current / (TRIAL_DAYS + 1))))));
  return (
    <Page dock={<PayDock />}>
      <Head name="Seven days free" onClose={() => send({ type: 'decline' })} />
      <View style={[s.stage, { backgroundColor: charge ? look.wash : look.quiet, borderRadius: look.corner.panel }]}>
        <T r="strong" c="accent" testID="mpw-day">{day === 0 ? `Today, ${shortDate(date)}` : fullDate(date)}</T>
        <Appear key={`${day}:${reminder}`} rise={0} style={s.words}><T r="title" header>{now.title}</T><T>{now.text}</T></Appear>
        <View style={[s.sums, big && k.column]}>
          <View style={big ? null : k.fill}><T r="small" c="soft">Paid so far</T><T r="number" size={34} testID="mpw-paid">{money(paid)}</T></View>
          <View style={big ? null : k.fill}><T r="small" c="soft">If you stop now</T><T r="strong">{charge ? `It stays open until ${yearDate(next)}, then ends.` : `You pay nothing. It stays open until ${shortDate(FIRST_CHARGE)}.`}</T></View>
        </View>
      </View>
      <View ref={box} style={s.track} accessibilityRole="radiogroup" accessibilityLabel="Day of the free week"
        onLayout={(e) => { wide.current = e.nativeEvent.layout.width; setW(e.nativeEvent.layout.width); }}
        onMoveShouldSetResponderCapture={() => true} onResponderGrant={(e) => { const x = e.nativeEvent.pageX; box.current?.measureInWindow((bx) => { left.current = bx; move(x); }); }} onResponderMove={(e) => move(e.nativeEvent.pageX)}>
        <Animated.View style={[s.thumb, { width: cell, transform: [{ translateX: at }], backgroundColor: look.surface, boxShadow: LIFT }]} />
        {Array.from({ length: TRIAL_DAYS + 1 }, (_, i) => {
          const d = addDays(TODAY, i);
          return (
            <Tap key={i} role="radio" on={i === day} testID={`mpw-day-${i}`} label={`${fullDate(d)}${i === reminder ? ', reminder' : i === TRIAL_DAYS ? ', first charge' : ''}`} onPress={() => setDay(i)} style={s.stop}>
              <T r="small" c={i === day ? 'ink' : 'soft'} style={s.label}>{weekday(d).slice(0, big ? 1 : 2)}</T><T r="strong" size={16} style={s.label}>{d.getDate()}</T>
              <View style={[s.pip, { backgroundColor: i === reminder ? look.accent : i === TRIAL_DAYS ? look.ink : 'transparent' }]} />
            </Tap>
          );
        })}
      </View>
      <View style={[k.wrap, s.key]}><Key color={look.accent} text="Reminder" /><Key color={look.ink} text="First charge" /></View>
      <View style={s.remind}>
        <View style={k.fill}><T r="strong">{`Remind me on ${weekday(reminderDate(state.remind))}`}</T><T r="small" c="soft">{`${state.remind} ${state.remind === 1 ? 'day' : 'days'} before the first charge`}</T></View>
        <Round label="Remind me a day earlier" sign="−" off={state.remind === 3} onPress={() => { send({ type: 'remind', days: Math.min(3, state.remind + 1) as 1 | 2 | 3 }); setDay(TRIAL_DAYS - Math.min(3, state.remind + 1)); }} testID="mpw-earlier" />
        <Round label="Remind me a day later" sign="+" off={state.remind === 1} onPress={() => { send({ type: 'remind', days: Math.max(1, state.remind - 1) as 1 | 2 | 3 }); setDay(TRIAL_DAYS - Math.max(1, state.remind - 1)); }} testID="mpw-later" />
      </View>
      <Switch label="Also put it in my calendar" on={state.calendar} onPress={() => send({ type: 'calendar' })} testID="mpw-calendar" />
    </Page>
  );
}
function Key({ color, text }: { color: string; text: string }) { return <View style={s.keyItem}><View style={[s.pip, { backgroundColor: color }]} /><T r="small" c="soft">{text}</T></View>; }
function Round({ label, sign, onPress, off, testID }: { label: string; sign: string; onPress: () => void; off: boolean; testID: string }) {
  const { look } = useSet();
  return <Tap label={label} onPress={onPress} disabled={off} testID={testID} style={[k.round, { backgroundColor: look.quiet }]}><T r="head" style={k.centre}>{sign}</T></Tap>;
}

const s = StyleSheet.create({
  title: { marginTop: u * 4, marginBottom: u * 2 }, done: { marginTop: u * 5, gap: u }, invite: { marginTop: u * 4, gap: u * 3 }, running: { marginTop: u * 5, gap: u * 3 }, next: { marginTop: u * 4, padding: u * 5, borderRadius: u * 6 },
  dots: { flexDirection: 'row', gap: u * 1.5 }, dot: { flex: 1, height: u * 3.5, borderRadius: ROUND },
  stage: { padding: u * 5, gap: u * 2, marginTop: u * 2 }, words: { minHeight: u * 23, gap: u * 1.5 }, sums: { flexDirection: 'row', gap: u * 4, alignItems: 'flex-start' },
  track: { flexDirection: 'row', marginTop: u * 3, marginHorizontal: -u * 3 }, thumb: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: u * 4 }, stop: { flex: 1, minWidth: 0, minHeight: u * 16, alignItems: 'center', gap: u * 0.25 },
  /* Selecting the words with a mouse would end the drag. */ label: { textAlign: 'center', userSelect: 'none' },
  pip: { width: u * 2, height: u * 2, borderRadius: ROUND }, key: { columnGap: u * 5, marginTop: u }, keyItem: { flexDirection: 'row', alignItems: 'center', gap: u * 1.5 }, remind: { flexDirection: 'row', alignItems: 'center', gap: u * 2, marginTop: u * 3 },
});
