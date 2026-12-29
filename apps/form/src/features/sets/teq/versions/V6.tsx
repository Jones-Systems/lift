// 6. Refined. Before a trip there is one decision, and it isn't about equipment: hold the plan until you're back, send it along
// smaller, or send one short session. A week off is a real choice here. Learned from the vacation hold on a newspaper.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { date, dayDate, dayLong, doseLoad, easeIn, fit, FLOOR, GYM, HOME, HOTEL_GYM, LEFT, MOVES, names, plannedText, ROOM, tally, tallyOf, TODAY, WHOLE, workoutOn, workoutsIn, type Fit, type Kit } from '../data';
import { Back, Btn, Gap, Page, Reveal, Stepper, T, Tabs, Tap, Undo, useLook, useScreen, useUndo, type TabId, type VersionProps } from '../look';
import { OtherTab, Run } from '../shell';

type Way = 'hold' | 'send' | 'short';
type Found = 'nothing' | 'band' | 'dumbbells' | 'gym';
type S = { day: number; away: { from: number; to: number; way: Way } | null; found: Found; ease: boolean; screen: 'today' | 'set' | 'found' };
const START: S = { day: TODAY, away: null, found: 'nothing', ease: false, screen: 'today' };
const trip = (way: Way, to = 11) => ({ from: 7, to, way });
const OPEN: Record<string, Partial<S>> = {
  set: { screen: 'set' }, held: { day: 8, away: trip('hold') }, sent: { day: 8, away: trip('send') }, short: { day: 8, away: trip('short') }, found: { day: 8, away: trip('send'), screen: 'found' }, home: { day: 12, away: trip('hold') }, late: { day: 12, away: trip('hold', 13) },
};
const FOUND: Record<Found, { label: string; says: string; kit: Kit }> = {
  nothing: { label: 'Nothing, and that’s fine', says: 'a floor and a wall', kit: ROOM.kit }, band: { label: 'I brought a band', says: 'a floor, a wall and your band', kit: { has: { band: true }, pairs: [] } },
  dumbbells: { label: 'Some dumbbells and a bench', says: 'dumbbells to 20 lb and a bench', kit: HOTEL_GYM.kit }, gym: { label: 'A full gym', says: 'a full gym', kit: GYM.kit },
};
const NAME: Record<Way, string> = { hold: 'On hold', send: 'Sent along, smaller', short: 'One short session' };
const leftWith = (lb: number) => names(LEFT.filter((one) => one.lb === lb).map((one) => MOVES[one.move].name.toLowerCase()));

export function V6({ state, onScreen }: VersionProps) {
  const look = useLook(), { s, set, undo, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) });
  const [tab, setTab] = useState<TabId>('today'), [run, setRun] = useState(false), [to, setTo] = useState(s.away?.to ?? 11), [way, setWay] = useState<Way>(s.away?.way ?? 'send'), [open, setOpen] = useState<string | null>(null), [listed, setListed] = useState(false);
  const on = !!s.away && s.day >= s.away.from && s.day <= s.away.to, now = on ? s.away!.way : null, home = s.day === 12 && !on;
  useScreen(`${tab}-${s.screen}-${run}-${s.day}-${now}`, onScreen);
  const planned = now === 'short' ? FLOOR : workoutOn(s.day) ?? WHOLE, kit = on ? FOUND[s.found].kit : planned.place === 'gym' ? GYM.kit : HOME.kit, workout = s.ease ? easeIn(planned, HOME.kit) : planned, fits = fit(workout, kit);
  const set_ = () => { setTab('today'); set({ screen: 'set' }); };
  if (run) return <Run name={workout.name} fits={fits} kit={kit} where={on ? 'away' : 'at home'} away={on} onClose={() => setRun(false)} onScreen={onScreen} />;
  if (tab !== 'today') return <OtherTab tab={tab} go={setTab} day={s.day} work={{ name: workout.name, minutes: workout.minutes, fits, kit, at: now === 'hold' ? 'on hold, here if you want it' : on ? 'away' : planned.place === 'gym' ? 'at the gym' : 'at home', away: on }} stay={s.away ? { from: s.away.from, to: s.away.to, place: 'away' } : null} places={[HOME, GYM, { ...ROOM, id: 'away', name: s.away ? NAME[s.away.way] : 'Away', kit: s.away?.way === 'send' ? FOUND[s.found].kit : GYM.kit }]} link={s.away ? `${NAME[s.away.way]}, ${dayDate(s.away.from)} to ${dayDate(s.away.to)}` : 'I’ll be away'} onLink={set_} say="Tell me the days, and choose: hold the plan until you’re back, or send it along, made smaller. A week off is a fair choice. Nothing piles up." />;

  /* One decision */
  if (s.screen === 'set') {
    const trips = workoutsIn(7, to), count = tallyOf(trips.map((one) => one.workout), ROOM.kit), some = trips.length > 0;
    const ways: readonly { id: Way; label: string; says: string; go: string }[] = [
      { id: 'send', label: 'Send it along, smaller', says: some ? `${trips.length} ${trips.length === 1 ? 'workout that needs' : 'workouts that need'} only a floor and a wall. ${count.lighter + count.wait} of ${count.all} movements are lighter or wait.` : 'No workouts fall on those days.', go: 'Send it along' },
      { id: 'short', label: 'Send one short session', says: `${FLOOR.minutes} minutes on the floor, on any day that suits. If it doesn’t happen, nothing is missed.`, go: 'Send the short one' },
      { id: 'hold', label: 'Hold it', says: some ? `Nothing is due. ${trips.length === 1 ? 'One workout is' : `${trips.length} workouts are`} left out, and won’t pile up for later.` : 'Nothing is due on those days.', go: `Hold until ${dayLong(to + 1)}` },
    ];
    return (
      <Page id="set" color={look.deep} pad={28} top={<Back label="Today" onPress={() => set({ screen: 'today' })} />} dock={<><Btn label={ways.find((one) => one.id === way)!.go} onPress={() => set({ away: { from: 7, to, way }, screen: 'today', found: 'nothing' }, `${NAME[way]}, ${dayDate(7)} to ${dayDate(to)}`)} testID="v6-on" />{s.away ? <Btn kind="plain" label="I’m not going after all" onPress={() => { set({ away: null, screen: 'today' }, 'The plan goes on as usual'); }} testID="v6-stay" /> : null}</>}>
        <Gap h={14} /><T c={look.onDeepSoft}>Away from Monday 11, until</T><Gap h={4} /><T v="display" header live>{`${dayLong(to)} ${date(to)} January`}</T><Gap h={14} />
        <Stepper label="Last day away" value={to} text={`${to - 6} ${to === 7 ? 'day' : 'days'}`} min={to <= 7} max={to >= 20} deep onMinus={() => setTo(to - 1)} onPlus={() => setTo(to + 1)} /><Gap h={26} />
        <T c={look.onDeepSoft}>What should your plan do?</T><Gap h={4} />
        {ways.map((one) => { const chosen = one.id === way; return (
          <Tap key={one.id} role="radio" on={chosen} label={`${one.label}. ${one.says}`} onPress={() => setWay(one.id)} testID={`v6-way-${one.id}`} style={css.way}>
            <View style={css.row}><T v="title" style={css.fill} c={chosen ? look.accent : look.ink}>{one.label}</T>{chosen ? <Icon name="check" size={22} color={look.accent} /> : null}</View>
            {chosen ? <Reveal><T>{one.says}</T></Reveal> : null}
          </Tap>
        ); })}
        <Gap h={14} /><T c={look.onDeepSoft}>{`${dayLong(to + 1)} ${date(to + 1)} the plan is back, with the weights you left.`}</T>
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

  const change = (next: Way) => { setWay(next); set({ away: { ...s.away!, way: next }, found: 'nothing' }, next === 'hold' ? 'The rest is on hold' : next === 'send' ? 'The rest is sent along' : 'One short session instead'); };
  const day = <><Undo text={last} onUndo={() => undo({ screen: 'today' })} /><Gap h={20} /><T c={now === 'hold' ? look.onDeepSoft : look.soft}>{`${dayLong(s.day)} ${date(s.day)} January`}</T><Gap h={8} /></>;
  const tabs = <Tabs at="today" onGo={setTab} />;

  /* On hold: the one calm screen of this version */
  if (now === 'hold') {
    return (
      <Page id={`held-${s.day}`} color={look.deep} pad={28} tabs={tabs} dock={<><Btn label="I’m back" onPress={() => set({ away: null }, 'The plan is back')} testID="v6-back" /><Btn kind="onDeep" label="Send me something short" onPress={() => change('short')} testID="v6-something" /></>}>
        {day}<T v="hero" header>{`On hold until ${dayLong(s.away!.to + 1)}`}</T><Gap h={14} /><T v="lead">Nothing is due. What you skip is left out, not saved up.</T><Gap h={30} />
        <T v="title">Waiting at home</T><Gap h={8} /><T>{`25 lb for the ${leftWith(25)}.`}</T><Gap h={6} /><T>{`15 lb for the ${leftWith(15)}.`}</T><Gap h={16} />
        <Btn kind="plain" wide={false} style={css.flush} label="Send the rest along after all" onPress={() => change('send')} />
      </Page>
    );
  }

  const line = (one: Fit) => {
    const was = MOVES[one.slot.move], shown = open === one.slot.id;
    return (
      <Tap key={one.slot.id} label={`${one.move?.name ?? was.name}, ${doseLoad(one)}`} on={shown} onPress={() => setOpen(shown ? null : one.slot.id)} style={css.line}>
        <T v="title" c={one.move ? look.ink : look.soft}>{one.move?.name ?? was.name}</T>
        <T c={look.soft}>{!one.move ? 'Needs something heavy to hold' : one.kind === 'same' ? doseLoad(one) : one.move.id === was.id ? `${doseLoad(one)}, planned ${plannedText(one.slot)}` : `${doseLoad(one)}, for the ${was.name.toLowerCase()}`}</T>
        {shown ? <Reveal><T c={look.soft} style={css.note}>{one.kind === 'same' ? `${one.move!.cues.join('. ')}.` : one.note}</T></Reveal> : null}
      </Tap>
    );
  };
  const group = (title: string, list: readonly Fit[]) => (list.length ? <View key={title}><Gap h={18} /><T c={look.accent} v="strong">{title}</T><Gap h={2} />{list.map(line)}</View> : null);
  const count = tally(fits);

  /* Away, with something sent along */
  if (now) {
    return (
      <Page id={`${now}-${s.day}`} pad={28} tabs={tabs} dock={<Btn label="Begin" onPress={() => setRun(true)} testID="v6-begin" />}>
        {day}<T v="hero" header>{now === 'short' ? 'One short session' : s.found === 'gym' ? planned.name : 'A smaller session'}</T><Gap h={10} />
        <T v="lead" c={look.soft}>{now === 'short' ? `${FLOOR.minutes} minutes on the floor. Today, another day, or not at all.` : `${planned.name}, made for ${FOUND[s.found].says}.`}</T>
        <Reveal key={`${now}-${s.found}`}>{now === 'short' ? group('What’s in it', fits) : <>{group('Lighter than planned', fits.filter((one) => one.kind === 'lighter'))}{group('About as hard as planned', fits.filter((one) => one.kind === 'same' || one.kind === 'other'))}{group('Waits until you’re home', fits.filter((one) => one.kind === 'wait'))}</>}</Reveal>
        <Gap h={18} />{now === 'send' ? <><Btn kind="soft" label={s.found === 'nothing' ? 'I found something here' : 'Change what’s here'} onPress={() => set({ screen: 'found' })} testID="v6-find" />{count.lighter ? <><Gap h={14} /><T c={look.soft}>It keeps the habit going. It doesn’t replace the heavier day, and it won’t change the weights you left.</T></> : null}</> : null}
        <Btn kind="plain" wide={false} style={css.flush} label={`Hold the rest until ${dayLong(s.away!.to + 1)}`} onPress={() => change('hold')} testID="v6-hold-rest" />
      </Page>
    );
  }

  /* At home */
  const out = workoutsIn(7, 11).length;
  return (
    <Page id={`today-${s.day}`} pad={28} tabs={tabs} dock={<Btn label="Begin" onPress={() => setRun(true)} testID="v6-begin" />}>
      {day}<T v="hero" header>{home ? 'Back to your plan' : planned.name}</T><Gap h={12} />
      <T v="lead" c={look.soft}>{home ? `${planned.name}, ${planned.minutes} minutes at home.` : planned.place === 'gym' ? `${planned.minutes} minutes at the gym.` : `${planned.minutes} minutes at home, with your two pairs of dumbbells.`}</T><Gap h={14} />
      <Tap label="Show each movement" on={listed} onPress={() => setListed(!listed)} testID="v6-list"><T>{`${names(fits.map((one, i) => (i ? one.move!.name.toLowerCase() : one.move!.name)))}.`}</T><T v="strong" c={look.accent} style={css.see}>{listed ? 'Close the sets' : 'See the sets'}</T></Tap>
      {listed ? <Reveal>{fits.map(line)}</Reveal> : null}<Gap h={26} />
      {home ? (
        <><T v="title">First day back</T><Gap h={6} /><T>{s.away?.way === 'hold' || !s.away ? `${out} workouts were left out and won’t come back on top. These are the weights you left.` : 'What you did away is kept, and didn’t move these weights.'}</T><Gap h={12} />
          <Btn kind={s.ease ? 'main' : 'soft'} label={s.ease ? 'Starting one pair lighter' : 'Start one pair lighter today'} on={s.ease} onPress={() => set({ ease: !s.ease }, s.ease ? 'Back to the weights you left' : 'One pair lighter, today only')} testID="v6-ease" />
          {s.away ? <Btn kind="plain" wide={false} style={css.flush} label="I’m still away" onPress={() => set({ away: { ...s.away!, to: 13 } }, 'Two more days, until Sun 17')} testID="v6-still" /> : null}</>
      ) : (
        <><T v="title">Next week</T><Gap h={6} /><T>{s.away ? `${NAME[s.away.way]}, ${dayDate(s.away.from)} to ${dayDate(s.away.to)}. ${dayLong(s.away.to + 1)} the plan is back.` : 'Your plan goes on as usual.'}</T><Gap h={12} /><Btn kind="soft" label={s.away ? 'Change that' : 'I’ll be away'} onPress={set_} testID="v6-away" /></>
      )}
    </Page>
  );
}
const css = StyleSheet.create({ fill: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: 14 }, way: { minHeight: 56, paddingVertical: 8 }, pick: { minHeight: 60 }, line: { minHeight: 62, paddingVertical: 6 }, note: { marginTop: 4 }, see: { marginTop: 6 }, flush: { paddingHorizontal: 0 } });
