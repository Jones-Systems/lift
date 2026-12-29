// 1. Standard. A reminder is part of the workout: set on it, moves with it, ends with it.
// Learned from calendar apps, where an alert belongs to the event and has no settings page of its own.
import { useState } from 'react';
import { View } from 'react-native';
import { Home, Messages, Settings, WorkoutPage, type Tab } from './home';
import { Bell, Example, LockScreen, usePhone } from './phone';
import { ALL_DAYS, clock, DAY, momentDay, momentTime, SHORT, TODAY, usualStart, wordsFor, WORKOUTS, type Day, type Moment, type Workout } from './state';
import { Act, Band, Btn, Chip, G, In, Row, s, Switch, T, Undo, useRoomy, useStore } from './ui';
import { px } from './tokens';

type Id = Workout['id'];
type State = { set: Partial<Record<Id, Moment>>; every: Partial<Record<Id, boolean>>; days: Record<Id, Day>; away: readonly Day[]; calendar: Partial<Record<Id, boolean>>; messages: boolean };
const FRESH: State = { set: {}, every: {}, days: { mon: 0, wed: 2, sat: 5 }, away: [], calendar: {}, messages: true };
const HAVE: State = { ...FRESH, set: { mon: 'before', wed: 'before' }, every: { mon: true, wed: true } };
const NAMES: Record<Moment, string> = { evening: 'Evening before', before: 'Shortly before', start: 'As you start' };
const SAID: Record<Moment, string> = { evening: 'the evening before', before: 'half an hour before', start: 'when you usually start' };

export function V1({ start }: { start: string }) {
  const store = useStore<State>(start === 'later' || start === 'away' ? { ...HAVE, away: start === 'away' ? [2, 3] : [] } : start === 'lock' ? HAVE : FRESH), { s: st, set } = store;
  const phone = usePhone(start === 'refused' ? 'refused' : start === 'later' || start === 'lock' || start === 'away' ? 'allowed' : 'unasked');
  const [tab, go] = useState<Tab>('plan'), [page, setPage] = useState<'home' | 'settings'>('home'), [workout, openWorkout] = useState<Workout | null>(null), [lock, setLock] = useState<Workout | null>(start === 'lock' ? moved(WORKOUTS[1], st) : null);
  const [open, setOpen] = useState<Id | null>(start === 'start' ? null : start === 'away' ? null : 'wed'), [want, setWant] = useState<Moment | null>(start === 'ask' || start === 'refused' ? 'before' : null), [awayOpen, setAwayOpen] = useState(start === 'away');
  const roomy = useRoomy();
  const place = (w: Workout, m: Moment) => { set({ set: { ...st.set, [w.id]: m } }, { at: w.id, text: `Set for ${DAY[momentDay(w, m)]}, ${clock(momentTime(w, m))}.` }); setWant(null); };
  const choose = (w: Workout, m: Moment | null) => { if (m === null) { setWant(null); if (st.set[w.id]) set({ set: { ...st.set, [w.id]: undefined } }, { at: w.id, text: 'Reminder taken off. Nothing will be sent.' }); } else if (phone.perm === 'allowed') place(w, m); else setWant(m); };
  const list = (
    <>
      <View style={[s.line, s.between, b.under]}><T as="body" tone="soft" style={s.shrink}>Reminders sit on the workouts.</T><Act label={awayOpen ? 'Done' : 'I’m away'} onPress={() => setAwayOpen(!awayOpen)} id="away" /></View>
      {awayOpen ? <In><G n={8} /><T as="body">Tap the days you’re away. Reminders on them stay off.</T><G n={10} /><View style={s.wrap}>{ALL_DAYS.map((d) => <Chip key={d} label={SHORT[d]} spoken={`${DAY[d]} away`} on={st.away.includes(d)} onPress={() => set({ away: st.away.includes(d) ? st.away.filter((x) => x !== d) : [...st.away, d] })} id={`away-${d}`} />)}</View></In> : null}
      <G n={4} />
      {[...WORKOUTS].map((raw) => {
        const w = moved(raw, st), m = st.set[w.id], isOpen = open === w.id, isAway = st.away.includes(w.day), past = w.day < TODAY;
        const line = isAway ? 'Away. Nothing will be sent.' : m ? `${clock(momentTime(w, m))}, ${SAID[m]}` : st.calendar[w.id] ? 'In your calendar, with an alert' : 'No reminder';
        return (
          <Band key={w.id} on={isOpen} style={b.item}>
            <T as="label" tone="soft">{past ? `Next ${DAY[w.day]}` : w.day === TODAY + 1 ? `Tomorrow, ${DAY[w.day]}` : DAY[w.day]}</T><T as="head">{w.name}</T>
            <View style={[s.line, b.bell]}><Bell on={!!m && !isAway} /><View style={s.flex}><Row label={line} onPress={() => { setOpen(isOpen ? null : w.id); setWant(null); }} open={isOpen} id={`bell-${w.id}`} /></View></View>
            <Undo store={store} at={w.id} />
            {isOpen ? <In>{want && phone.perm === 'refused' ? <Refused w={w} /> : want ? (
              <>
                <Example time={clock(momentTime(w, want))} words={wordsFor(w, want)} /><G n={12} />
                <T as="body">Your phone will ask next. Saying yes covers this reminder. Form won’t add others.</T><G n={12} />
                <Btn label="Continue" onPress={() => phone.request(() => place(w, want), () => undefined)} id="continue" /><Act label="Not now" onPress={() => setWant(null)} id="not-now" />
              </>
            ) : (
              <>
                <View style={s.wrap}>{(['before', 'evening', 'start'] as const).map((k) => <Chip key={k} label={NAMES[k]} sub={clock(momentTime(w, k))} on={m === k} onPress={() => choose(w, k)} id={`pick-${k}`} style={roomy ? null : b.half} />)}<Chip label="None" sub="No reminder" on={!m} onPress={() => choose(w, null)} id="pick-none" style={roomy ? null : b.half} /></View>
                {m ? <><G n={14} /><Example time={clock(momentTime(w, m))} words={wordsFor(w, m)} /><Act label="Try it on the lock screen" onPress={() => setLock(w)} id="see-lock" />
                  <Switch label={`Every ${DAY[w.day]}`} sub={st.every[w.id] ? 'Until you take it off.' : 'Only this once.'} on={!!st.every[w.id]} onPress={() => set({ every: { ...st.every, [w.id]: !st.every[w.id] } })} id="every" />
                  <Act label={`Move the workout to ${DAY[(w.day + 1) % 7]}`} onPress={() => set({ days: { ...st.days, [w.id]: ((w.day + 1) % 7) as Day } }, { at: w.id, text: `Moved to ${DAY[(w.day + 1) % 7]}. The reminder went with it.` })} id="move" /></> : <><G n={10} /><T as="label" tone="soft">{`You usually start around ${clock(usualStart(w.starts))}, so the times are built on that.`}</T></>}
                <G n={12} />
              </>
            )}</In> : null}
          </Band>
        );
      })}
      <G n={12} /><T as="label" tone="soft">If the day passes, the reminder goes with it. Nothing follows. Nothing is sent between 9:00 PM and 6:30 AM.</T><G n={12} /><Messages on={st.messages} set={(messages) => set({ messages })} />
    </>
  );
  function Refused({ w }: { w: Workout }) {
    return st.calendar[w.id] ? <><T as="body">{`${DAY[w.day]} at ${clock(momentTime(w, 'start'))}, with an alert half an hour before. Your calendar sends it, not Form.`}</T><Act label="Take it out of the calendar" onPress={() => set({ calendar: { ...st.calendar, [w.id]: false } })} id="calendar-off" /></> : (
      <><T as="strong">Your phone is keeping Form quiet.</T><T as="body">That’s fine. This workout can go in your calendar instead, with the calendar’s own alert.</T><G n={12} /><Btn label="Put it in my calendar" onPress={() => set({ calendar: { ...st.calendar, [w.id]: true } })} id="calendar" />
        <Act label="Open phone settings" onPress={() => phone.openSettings((ok) => { if (ok && want) place(w, want); })} id="phone-settings-open" /><Act label="Leave it without a reminder" onPress={() => { setWant(null); setOpen(null); }} id="leave" /></>
    );
  }
  const count = Object.values(st.set).filter(Boolean).length;
  return (
    <>
      {workout ? <WorkoutPage w={workout} back="Plan" onBack={() => openWorkout(null)} /> : page === 'settings' ? <Settings back="Plan" onBack={() => setPage('home')} summary={count ? `On ${count} of your 3 workouts. Set on each workout, in Plan.` : 'None. Set one on any workout, in Plan.'} open={() => { setPage('home'); go('plan'); }} messages={st.messages} setMessages={(messages) => set({ messages })}>
        {count ? <Act label="Turn all reminders off" onPress={() => { set({ set: {} }, { at: 'all', text: 'All off. Nothing will be sent.' }); }} id="all-off" /> : null}<Undo store={store} at="all" /></Settings>
        : <Home tab={tab} go={go} whole={{ plan: list }} settings={() => setPage('settings')} openWorkout={openWorkout} />}
      {lock ? <LockScreen day={momentDay(lock, st.set[lock.id] ?? 'before')} time={momentTime(lock, st.set[lock.id] ?? 'before')} words={wordsFor(lock, st.set[lock.id] ?? 'before')} back="Plan" onClose={() => setLock(null)} onOpen={() => { openWorkout(lock); setLock(null); }}
        onAct={(a) => (a === 'week' ? `${DAY[lock.day]}’s workout would leave this week, and its reminder with it.` : null)} /> : null}
      {phone.layer}
    </>
  );
}
const moved = (w: Workout, st: State): Workout => ({ ...w, day: st.days[w.id] });
const b = { item: { paddingTop: px.n14, paddingBottom: px.n4 }, bell: { marginTop: px.n2 }, half: { flexGrow: 1, flexBasis: '45%' }, under: { marginTop: px.n2 } } as const;
