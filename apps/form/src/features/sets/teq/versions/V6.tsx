// 6. Refined. One switch, like a holiday setting on a thermostat: away, until a day. The app asks nothing about equipment,
// counts on a floor and a wall, and turns itself off. It only grows when the person says they found something.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { date, dayDate, dayLong, easeIn, fit, GYM, HOME, HOTEL_GYM, JOBS, MOVES, names, ROOM, tally, TODAY, WHOLE, workoutOn, workoutsIn, type Kind, type Kit } from '../data';
import { Back, Btn, Gap, Page, Reveal, Stepper, T, Tabs, Tap, Undo, useLook, useScreen, useUndo, type TabId, type VersionProps } from '../look';
import { MoveList, OtherTab, Run } from '../shell';

type Found = 'nothing' | 'band' | 'dumbbells' | 'gym';
type S = { day: number; away: { from: number; to: number } | null; found: Found; ease: boolean; screen: 'today' | 'set' | 'found' };
const START: S = { day: TODAY, away: null, found: 'nothing', ease: false, screen: 'today' };
const OPEN: Record<string, Partial<S>> = { set: { screen: 'set' }, away: { day: 8, away: { from: 7, to: 11 } }, found: { day: 8, away: { from: 7, to: 11 }, screen: 'found' }, home: { day: 12 }, late: { day: 12, away: { from: 7, to: 14 } } };
const FOUND: Record<Found, { label: string; says: string; kit: Kit }> = {
  nothing: { label: 'Nothing, and that’s fine', says: 'a floor and a wall', kit: ROOM.kit }, band: { label: 'I brought a band', says: 'a floor, a wall and your band', kit: { has: { band: true }, pairs: [] } },
  dumbbells: { label: 'Some dumbbells and a bench', says: 'dumbbells to 20 lb and a bench', kit: HOTEL_GYM.kit }, gym: { label: 'A full gym', says: 'a full gym', kit: GYM.kit },
};

export function V6({ state, onScreen }: VersionProps) {
  const look = useLook(), { s, set, undo, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) }), [tab, setTab] = useState<TabId>('today'), [run, setRun] = useState(false), [to, setTo] = useState(s.away?.to ?? 11);
  useScreen(`${tab}-${s.screen}-${run}-${s.day}`, onScreen);
  const on = !!s.away && s.day >= s.away.from && s.day <= s.away.to, planned = workoutOn(s.day) ?? WHOLE, kit = on ? FOUND[s.found].kit : planned.place === 'gym' ? GYM.kit : HOME.kit, workout = s.ease ? easeIn(planned, HOME.kit) : planned, fits = fit(workout, kit), count = tally(fits);
  if (run) return <Run name={workout.name} fits={fits} kit={kit} where={on ? 'away' : 'at home'} away={on} onClose={() => setRun(false)} onScreen={onScreen} />;
  if (tab !== 'today') return <OtherTab tab={tab} go={setTab} day={s.day} stay={s.away ? { ...s.away, place: 'away' } : null} places={[HOME, GYM, { ...ROOM, id: 'away', name: 'Away', kit: FOUND[s.found].kit }]} link={s.away ? `Away until ${dayLong(s.away.to)}` : 'Going away'} onLink={() => { setTab('today'); set({ screen: 'set' }); }} say="Switch on Away and say until when. You don’t have to know what’s there. It switches itself off." />;

  if (s.screen === 'set') {
    const trips = workoutsIn(7, to).length;
    return (
      <Page id="set" color={look.deep} pad={28} top={<Back label="Today" onPress={() => set({ screen: 'today' })} />} dock={<><Btn label={s.away ? 'Keep these days' : 'Switch to away'} onPress={() => set({ away: { from: 7, to }, screen: 'today', found: 'nothing' }, `Away from Mon 11 until ${dayDate(to)}`)} testID="v6-on" />{s.away ? <Btn kind="plain" label="I’m not going after all" onPress={() => set({ away: null, screen: 'today' }, 'Away switched off')} /> : null}</>}>
        <Gap h={30} /><T v="lead" c={look.onDeepSoft}>Away from Monday 11, until</T><Gap h={8} /><T v="hero" header live>{`${dayLong(to)} ${date(to)} January`}</T><Gap h={20} />
        <Stepper label="Until" value={to} text={`${to - 6} ${to === 7 ? 'day' : 'days'}`} min={to <= 7} max={to >= 20} deep onMinus={() => setTo(to - 1)} onPlus={() => setTo(to + 1)} /><Gap h={30} />
        <T v="lead">{`${trips === 0 ? 'No workouts fall on those days.' : `${trips} ${trips === 1 ? 'workout becomes a smaller one that needs' : 'workouts become smaller ones that need'} only a floor and a wall.`} You don’t have to know what’s there.`}</T><Gap h={14} />
        <T c={look.onDeepSoft}>{`On ${dayLong(to + 1)} your plan is back, with the weights you left.`}</T>
      </Page>
    );
  }
  if (s.screen === 'found') {
    return (
      <Page id="found" color={look.deep} pad={28} top={<Back label="Today" onPress={() => set({ screen: 'today' })} />}>
        <Gap h={30} /><T v="display" header>What did you find?</T><Gap h={10} /><T c={look.onDeepSoft}>The nearest answer is enough.</T><Gap h={22} />
        {(Object.keys(FOUND) as Found[]).map((id) => <Tap key={id} role="radio" on={s.found === id} label={FOUND[id].label} testID={`v6-found-${id}`} onPress={() => set({ found: id, screen: 'today' }, id === 'nothing' ? 'Back to a floor and a wall' : `Now made for ${FOUND[id].says}`)} style={css.pick}><View style={css.row}><T v="title" style={css.fill} c={s.found === id ? look.accent : look.ink}>{FOUND[id].label}</T>{s.found === id ? <Icon name="check" size={22} color={look.accent} /> : null}</View></Tap>)}
      </Page>
    );
  }

  const jobs = (kinds: readonly Kind[]) => names([...new Set(fits.filter((one) => kinds.includes(one.kind)).map((one) => JOBS[MOVES[one.slot.move].job].toLowerCase()))]);
  const home = s.day === 12 && !on, late = s.day === 12 && on, full = jobs(['same', 'other']), light = jobs(['lighter', 'wait']);
  return (
    <Page id={`today-${s.day}-${on}`} pad={28} tabs={<Tabs at="today" onGo={setTab} />} dock={<Btn label="Begin" onPress={() => setRun(true)} testID="v6-begin" />}
      top={(
        <Tap role="switch" on={!!s.away} label={s.away ? `Away until ${dayLong(s.away.to)}` : 'Away'} onPress={() => (s.away && on ? set({ away: null, found: 'nothing' }, 'You’re home. The plan is back') : set({ screen: 'set' }))} testID="v6-switch" style={css.switch}>
          <View style={css.row}><T v="strong" style={css.fill} c={s.away ? look.accent : look.soft}>{s.away ? (on ? `Away until ${dayLong(s.away.to)}` : `Away ${dayDate(s.away.from)} to ${dayDate(s.away.to)}`) : 'Away is off'}</T><View style={[css.track, { backgroundColor: s.away ? look.accent : look.tintDeep, alignItems: s.away ? 'flex-end' : 'flex-start' }]}><View style={[css.knob, { backgroundColor: look.bg }]} /></View></View>
        </Tap>
      )}>
      <Undo text={last} onUndo={() => undo({ screen: 'today' })} /><Gap h={14} />
      <T c={look.soft}>{`${dayLong(s.day)} ${date(s.day)} January`}</T><Gap h={8} />
      <T v="hero" header>{late ? 'Still away?' : home ? 'Welcome home' : on ? 'A smaller session' : planned.name}</T><Gap h={12} />
      <T v="lead" c={look.soft}>{late ? 'You planned to be back about now. Nothing changes until you say so.' : home ? 'Away ended last night. Here is the plan as you left it.' : on ? `${planned.name}, made for ${FOUND[s.found].says}.` : `${planned.minutes} minutes, with your two pairs of dumbbells.`}</T><Gap h={16} />
      {late ? <><Btn kind="soft" label="I’m home" onPress={() => set({ away: null }, 'You’re home. The plan is back')} /><Gap h={16} /></> : null}
      <Reveal key={`${s.found}-${s.ease}-${on}`}><MoveList fits={fits} /></Reveal>
      {on ? <><Gap h={18} /><T v="title">What this day is worth</T><Gap h={6} />{light ? <T>{`Lighter than planned: ${light}.${full ? ` About as hard: ${full}.` : ''} It keeps the habit going. It doesn’t replace ${count.wait ? 'what waits' : 'the heavier day'}.`}</T> : <T>About as hard as planned.</T>}<Gap h={14} /><Btn kind="soft" label={s.found === 'nothing' ? 'I found something here' : 'Change what’s here'} onPress={() => set({ screen: 'found' })} testID="v6-find" /></> : null}
      {home ? <><Gap h={18} /><T v="title">First day back</T><Gap h={6} /><T c={look.soft}>Your away sessions are kept, and didn’t move these weights.</T><Gap h={10} /><Btn kind={s.ease ? 'main' : 'soft'} label={s.ease ? 'Starting one pair lighter' : 'Start one pair lighter today'} on={s.ease} onPress={() => set({ ease: !s.ease }, s.ease ? 'Back to the weights you left' : 'One pair lighter, today only')} testID="v6-ease" /></> : null}
    </Page>
  );
}
const css = StyleSheet.create({ fill: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: 14 }, switch: { minHeight: 52 }, track: { width: 56, height: 32, borderRadius: 16, padding: 4, justifyContent: 'center' }, knob: { width: 24, height: 24, borderRadius: 12 }, pick: { minHeight: 60 } });
