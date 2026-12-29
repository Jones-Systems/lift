// 2. Standard. The plan's calendar is where it lives: pick days, say where you'll be, and the place runs across them like an
// event. The plan follows the day. Learned from booking calendars: first day, last day, done.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { date, dayDate, dayLong, dayShort, fit, GYM, HOME, HOTEL_GYM, inStay, LEGS, MOVES, names, ROOM, tally, TODAY, weekTruth, workoutOn, type Kit, type Place, type Stay, type Workout } from '../data';
import { Back, Btn, Choice, Field, Gap, Page, Reveal, T, Tabs, Tap, Undo, useLarge, useLook, useScreen, useUndo, Wrap, type TabId, type VersionProps } from '../look';
import { KitEditor, MoveLine, OtherTab, Run } from '../shell';

type S = { places: readonly Place[]; stay: Stay | null; moved: { from: number; to: number } | null; gymOff: readonly number[]; weekly: boolean; edit: string | null; run: number | null };
const START: S = { places: [HOME, GYM, ROOM, HOTEL_GYM], stay: null, moved: null, gymOff: [], weekly: true, edit: null, run: null };
const TRIP: Stay = { from: 7, to: 11, place: 'room' };
const DAYS = Array.from({ length: 21 }, (_, i) => i);

/** The places stay on one line at large text, so the calendar keeps its room. */
function Places({ children }: { children: ReactNode }) {
  return useLarge() ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={css.places}>{children}</ScrollView> : <Wrap>{children}</Wrap>;
}

export function V2({ state, onScreen }: VersionProps) {
  const look = useLook(), large = useLarge(), back = state === 'back', today = back ? 12 : TODAY;
  const { s, set, undo, last } = useUndo<S>({ ...START, stay: state === 'trip' || back ? TRIP : null });
  const [tab, setTab] = useState<TabId>('plan'), [pick, setPick] = useState<{ from: number; to: number | null } | null>(state === 'trip' ? { from: 7, to: 11 } : state === 'pick' ? { from: 7, to: 11 } : null), [name, setName] = useState(''), [naming, setNaming] = useState(false);
  useScreen(`${tab}-${pick?.from}-${pick?.to}-${s.edit}`, onScreen);
  const placeId = (day: number) => (inStay(day, s.stay) ? s.stay!.place : s.moved?.to === day ? 'gym' : day % 7 === 1 && (s.weekly || day < 7) && !s.gymOff.includes(day) ? 'gym' : 'home');
  const place = (id: string) => s.places.find((one) => one.id === id)!;
  const work = (day: number): Workout | null => (s.moved?.to === day ? LEGS : s.moved?.from === day ? null : workoutOn(day));
  if (tab !== 'plan') return <OtherTab tab={tab} go={setTab} day={today} stay={s.stay} places={s.places} link="Where you’ll be" onLink={() => setTab('plan')} say="Open your plan, tap the first and last day you’re away, and pick the place. The workouts on those days change, and nothing else does." />;
  if (s.run !== null) { const w = work(s.run)!, p = place(placeId(s.run)); return <Run name={w.name} fits={fit(w, p.kit)} kit={p.kit} where={p.name.toLowerCase()} away={p.id !== 'home' && p.id !== 'gym'} onClose={() => set({ run: null })} onScreen={onScreen} closeLabel="Plan" />; }
  if (s.edit) {
    const p = place(s.edit), change = (kit: Kit, text: string) => set({ places: s.places.map((one) => (one.id === p.id ? { ...one, kit } : one)) }, `${p.name}: ${text.toLowerCase()}`);
    return (
      <Page id={`edit-${p.id}`} top={<Back label="Plan" onPress={() => set({ edit: null })} />} dock={<Btn label="Done" onPress={() => set({ edit: null })} />}>
        <Gap h={8} /><T v="display" header>{p.name}</T><Gap h={6} /><T c={look.soft}>{p.id === 'room' ? 'Nothing is counted on here except a floor and a wall. Add things once you’ve seen them.' : 'What’s really there. Add something new, or take off what’s gone.'}</T><Gap h={18} />
        <KitEditor kit={p.kit} onChange={change} /><Undo text={last} onUndo={() => undo({ edit: p.id })} />
      </Page>
    );
  }

  const days = pick ? DAYS.filter((day) => day >= pick.from && day <= (pick.to ?? pick.from)) : [], inside = days.flatMap((day) => { const w = work(day); return w ? [{ day, w }] : []; });
  const choose = (id: string) => {
    if (!pick) return; const from = pick.from, to = pick.to ?? pick.from, span = from === to ? dayDate(from) : `${dayDate(from)} to ${dayDate(to)}`;
    if (id === 'home') set({ stay: s.stay && s.stay.from <= to && s.stay.to >= from ? null : s.stay, gymOff: [...s.gymOff, ...days.filter((day) => day % 7 === 1)], moved: null }, `Home for ${span}`);
    else set({ stay: { from, to, place: id } }, `${place(id).name} for ${span}`);
  };
  const tap = (day: number) => { if (day < today) return; if (!pick || pick.to !== null || day < pick.from) setPick({ from: day, to: null }); else if (day === pick.from) setPick({ from: day, to: day }); else setPick({ ...pick, to: day }); };
  const trip = s.stay, cut = trip ? DAYS.filter((day) => inStay(day, trip) && day % 7 === 1) : [];
  const heavy = inside.find(({ day, w }) => w.id === 'legs' && inStay(day, trip) && !place(trip!.place).kit.has.barbell);
  const gymDay = pick && days.length === 1 && placeId(pick.from) === 'gym' && pick.from % 7 === 1;

  return (
    <Page id="plan" pad={18} tabs={<Tabs at="plan" onGo={setTab} />} dock={pick ? (
      <Reveal key={`${pick.from}-${pick.to}`}><T v="strong">{pick.to === null ? `${dayDate(pick.from)}. Tap the last day, or pick a place` : `${pick.from === pick.to ? dayDate(pick.from) : `${dayDate(pick.from)} to ${dayDate(pick.to)}`}. Where will you be?`}</T><Gap h={8} />
        {naming ? <Field label="Name of the new place" placeholder="Name, such as Parents’ house" value={name} onChange={setName} onDone={() => { const p: Place = { id: `new-${s.places.length}`, name: name.trim() || 'New place', at: 'there', note: '', kit: { has: {}, pairs: [] } }; const to = pick.to ?? pick.from; set({ places: [...s.places, p], stay: { from: pick.from, to, place: p.id }, edit: p.id }, `${p.name} added`); setNaming(false); setName(''); }} />
          : <Places>{s.places.map((p) => <Choice key={p.id} label={p.name} on={days.every((day) => placeId(day) === p.id)} onPress={() => choose(p.id)} />)}<Choice label="New place" on={false} role="checkbox" onPress={() => setNaming(true)} /></Places>}
      </Reveal>
    ) : undefined}>
      <Gap h={8} /><T v="display" header>{back ? 'Home again' : 'Where you’ll be'}</T><Gap h={4} />
      <T c={look.soft}>{back ? 'Your week away ended yesterday. Today’s weights are the ones you left.' : 'January. A dot marks a workout. Tap the first day you’re away.'}</T><Gap h={12} />
      {[0, 1, 2].map((week) => {
        const row = DAYS.slice(week * 7, week * 7 + 7), runs: { id: string; from: number; n: number }[] = [];
        for (const day of row) { const id = placeId(day), lastRun = runs[runs.length - 1]; if (lastRun && lastRun.id === id) lastRun.n += 1; else runs.push({ id, from: day, n: 1 }); }
        return (
          <View key={week} style={css.week}>
            <View style={css.row}>{row.map((day) => {
              const on = days.includes(day), w = work(day), past = day < today;
              return (
                <Tap key={day} role="checkbox" on={on} off={past} label={`${dayLong(day)} ${date(day)}, ${place(placeId(day)).name}${w ? `, ${w.name}` : ''}`} onPress={() => tap(day)} style={[css.day, on && { backgroundColor: look.tint }, on && day === days[0] && css.first, on && day === days[days.length - 1] && css.last]}>
                  <T v="small" c={look.soft} center>{large ? dayShort(day).slice(0, 1) : dayShort(day)}</T>
                  <T v="strong" center c={day === today ? look.accent : look.ink} style={day === today ? css.today : undefined}>{date(day)}</T>
                  <View style={[css.dot, { backgroundColor: w ? look.accent : 'transparent' }]} />
                </Tap>
              );
            })}</View>
            <View style={css.row}>{runs.map((one) => (
              <Tap key={`${one.id}-${one.from}`} label={`${place(one.id).name}, change what’s there`} onPress={() => set({ edit: one.id })} style={[css.run, { flex: one.n }, one.n === 1 && css.one]}>
                <View style={[css.band, one.n === 1 && css.short, { backgroundColor: one.id === 'home' ? 'transparent' : one.id === 'gym' ? look.tint : look.tintDeep }]}><T v="small" lines={1} c={one.id === 'home' ? look.soft : look.ink} center={one.n === 1}>{one.n > 1 ? place(one.id).name : one.id === 'home' ? '' : large ? place(one.id).name.slice(0, 1) : place(one.id).name}</T></View>
              </Tap>
            ))}</View>
          </View>
        );
      })}
      <Undo text={last} onUndo={() => { undo({ edit: null }); }} />
      {trip && cut.length ? <T v="small" c={look.soft}>{`The gym on ${names(cut.map(dayDate))} is set aside for this trip only. The Tuesday after is the gym again.`}</T> : null}
      {pick ? null : (
        <><Gap h={16} /><T v="title">Next workouts</T><Gap h={4} />
          {DAYS.filter((day) => day >= today && work(day)).slice(0, 4).map((day) => {
            const w = work(day)!, p = place(placeId(day)), count = tally(fit(w, p.kit)), same = count.same === count.all;
            return <Tap key={day} label={`${dayDate(day)}, ${w.name}, ${p.name}${same ? '' : `, ${count.all - count.same} different`}`} onPress={() => setPick({ from: day, to: day })}><View style={css.next}><T c={look.soft} style={css.when}>{dayDate(day)}</T><T v="strong" style={css.fill}>{w.name}</T><T c={same ? look.soft : look.wait}>{same ? p.name : `${count.all - count.same} different`}</T></View></Tap>;
          })}</>
      )}
      {gymDay ? <Reveal><Gap h={10} /><Wrap><Choice label="Every Tuesday" on={s.weekly} onPress={() => set({ weekly: true }, 'Gym every Tuesday')} /><Choice label="Only this week" on={!s.weekly} onPress={() => set({ weekly: false }, 'Gym this Tuesday only')} /></Wrap></Reveal> : null}
      {inside.map(({ day, w }) => {
        const p = place(placeId(day)), fits = fit(w, p.kit), count = tally(fits);
        return (
          <Reveal key={`${day}-${p.id}`}><Gap h={18} /><T v="title" header>{`${dayShort(day)} ${date(day)}, ${w.name.toLowerCase()}`}</T><T c={look.soft}>{count.same === count.all ? `${p.name}. Nothing changes.` : `${p.name}. ${weekTruth(count, 'day')}`}</T>
            {fits.map((one) => <MoveLine key={one.slot.id} one={one} />)}
            {day === today ? <Btn kind="soft" label="Start this workout" onPress={() => set({ run: day })} /> : null}
          </Reveal>
        );
      })}
      {heavy && !s.moved && heavy.day > 6 ? <Reveal><Gap /><T>{`The ${MOVES['back-squat'].name.toLowerCase()} needs the gym. You could do this workout before you leave.`}</T><Gap h={8} /><Btn kind="soft" label="Move it to Sunday 10, at the gym" onPress={() => set({ moved: { from: heavy.day, to: 6 } }, 'Legs and back moved to Sun 10')} /></Reveal> : null}
      {pick && inside.length === 0 && pick.to !== null ? <><Gap /><T c={look.soft}>No workouts on these days, so nothing changes.</T></> : null}
    </Page>
  );
}
const css = StyleSheet.create({
  places: { gap: 8 },
  week: { marginBottom: 6 }, row: { flexDirection: 'row' }, day: { flex: 1, minHeight: 62, alignItems: 'center', paddingVertical: 4 }, first: { borderTopLeftRadius: 16, borderBottomLeftRadius: 16 }, last: { borderTopRightRadius: 16, borderBottomRightRadius: 16 },
  today: { textDecorationLine: 'underline' }, dot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 }, run: { paddingHorizontal: 2 }, one: { paddingHorizontal: 0 }, short: { paddingHorizontal: 0 }, next: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }, when: { width: 58 }, fill: { flex: 1 }, band: { minHeight: 30, borderRadius: 15, paddingHorizontal: 8, justifyContent: 'center' },
});
