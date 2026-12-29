// 10. Clinical. Tell Coach about the trip and get it back as marked changes to the plan: before, after, and a decision for each.
// The trip lies over the plan and comes off whole. Learned from tracked changes in documents.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { dayDate, doseLoad, fit, GYM, HOME, HOTEL_GYM, JOBS, MOVES, names, plannedText, ROOM, tally, TODAY, weekTruth, workoutOn, workoutsIn, type Fit, type Job, type Kit } from '../data';
import { Back, Btn, Choice, Field, Gap, Page, Reveal, T, Tabs, Tap, Undo, useLarge, useLook, useScreen, useUndo, Wrap, type TabId, type VersionProps } from '../look';
import { MoveLine, OtherTab, Run } from '../shell';

type Call = 'use' | 'plan' | 'skip';
type Line = { mine: boolean; text: string; /** The changes, to open. */ card?: boolean; /** The next workouts and where they are. */ days?: boolean };
type S = { on: boolean; to: number; kit: Kit; where: string; calls: Record<string, Call>; screen: 'tabs' | 'changes' | 'run'; talk: readonly Line[]; day: number };
const HELLO: Line = { mine: false, text: 'This is where I have you for the next workouts. Is anything different?', days: true };
const START: S = { on: false, to: 11, kit: ROOM.kit, where: 'hotel room', calls: {}, screen: 'tabs', talk: [HELLO], day: TODAY };
const ASKED: readonly Line[] = [HELLO, { mine: true, text: 'I’m in a hotel next week' }, { mine: false, text: 'Mon 11 to Fri 15, then. I don’t know what the hotel has, so I counted on a floor and a wall. Here is every change.', card: true }];
const OPEN: Record<string, Partial<S>> = { asked: { talk: ASKED }, changes: { talk: ASKED, screen: 'changes' }, on: { talk: ASKED, on: true, day: 8 }, back: { talk: ASKED, on: true, day: 12 }, off: { talk: [...ASKED, { mine: true, text: 'The trip is off' }, { mine: false, text: 'All changes are taken back. Your plan reads as it did before.' }] } };
const HEFT = ['very light', 'body weight', 'dumbbells or band', 'barbell'] as const;

export function V10({ state, onScreen }: VersionProps) {
  const look = useLook(), large = useLarge(), { s, set, undo, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) }), [tab, setTab] = useState<TabId>(state === 'on' || state === 'back' ? 'today' : 'coach'), [text, setText] = useState(''), [open, setOpen] = useState<string | null>(null), [at, setAt] = useState(0), [ledger, setLedger] = useState(false);
  useScreen(`${tab}-${s.screen}-${s.talk.length}`, onScreen);
  const trips = workoutsIn(7, s.to), every = trips.flatMap(({ workout }) => fit(workout, s.kit)), changed = every.filter((one) => one.kind !== 'same'), count = tally(every), here = trips[Math.min(at, trips.length - 1)];
  const call = (one: Fit): Call => s.calls[one.slot.id] ?? 'use', kept = changed.filter((one) => call(one) === 'use').length;
  const final = (fits: readonly Fit[]): Fit[] => fits.filter((one) => call(one) !== 'skip').map((one) => (call(one) === 'plan' ? { ...one, kind: 'same', move: MOVES[one.slot.move], sets: one.slot.sets, reps: one.slot.reps, lb: one.slot.lb, note: 'You chose to keep the plan here.' } : one));
  const today = workoutOn(s.day)!, away = s.on && s.day >= 7 && s.day <= s.to, todays = away ? final(fit(today, s.kit)) : fit(today, today.place === 'gym' ? GYM.kit : HOME.kit);
  const say = (mine: string) => {
    const low = mine.toLowerCase(); let more: Line[], patch: Partial<S> = {};
    if (/off|cancel|not going/.test(low)) { more = [{ mine: false, text: s.on ? 'All changes are taken back. Your plan reads as it did before.' : 'Then nothing changes.' }]; patch = { on: false, calls: {} }; }
    else if (/dumbbell|gym there|has a gym/.test(low)) { more = [{ mine: false, text: 'Good. I’ll count on dumbbells to 20 lb and a bench, and ask you to check when you see them.', card: true }]; patch = { kit: HOTEL_GYM.kit, where: 'hotel gym, not seen yet', calls: {} }; }
    else if (/longer|sunday/.test(low)) { more = [{ mine: false, text: 'Until Sunday 17, then. One more workout is marked.', card: true }]; patch = { to: 13 }; }
    else if (/hotel|away|trip|travel|next week/.test(low)) { more = [ASKED[2]]; patch = { kit: ROOM.kit, where: 'hotel room', to: 11 }; }
    else if (/hurt|pain/.test(low)) more = [{ mine: false, text: 'If something hurts, leave that movement out and have someone look at it. I can mark it as skipped until you know more.' }];
    else more = [{ mine: false, text: 'Tell me where you’ll be and until when, and I’ll mark what would change. Nothing changes until you accept it.' }];
    set({ ...patch, talk: [...s.talk, { mine: true, text: mine }, ...more] }); setText('');
  };
  const card = (
    <Tap label={`${changed.length} changes in ${trips.length} workouts. Look through them`} onPress={() => { setAt(0); set({ screen: 'changes' }); }} testID="v10-card" style={[css.card, { backgroundColor: look.tint, borderRadius: look.round }]}>
      <View style={css.stats}><View style={css.fill}><T v="hero">{String(changed.length)}</T><T v="small" c={look.soft}>{changed.length === 1 ? 'change' : 'changes'}</T></View><View style={css.fill}><T v="hero">{String(count.lighter)}</T><T v="small" c={look.soft}>lighter</T></View><View style={css.fill}><T v="hero">{String(count.wait)}</T><T v="small" c={look.soft}>{count.wait === 1 ? 'waits' : 'wait'}</T></View><Icon name="chevron-right" size={22} color={look.accent} /></View>
    </Tap>
  );

  if (s.screen === 'run') return <Run name={today.name} fits={todays} kit={away ? s.kit : HOME.kit} where={away ? 'away' : 'at home'} away={away} onClose={() => set({ screen: 'tabs' })} onScreen={onScreen} />;
  if (s.screen === 'changes') {
    const jobs = [...new Set(every.map((one) => MOVES[one.slot.move].job))] as Job[];
    return (
      <Page id={`changes-${at}`} pad={20} top={<Back label={tab === 'coach' ? 'Coach' : 'Today'} onPress={() => set({ screen: 'tabs' })} right={<T v="small" c={look.soft}>{`Mon 11 to ${dayDate(s.to)}`}</T>} />}
        dock={<><Btn label={s.on ? 'Done' : kept === changed.length ? `Accept all ${changed.length}` : `Accept ${kept} of ${changed.length}`} onPress={() => { set({ on: true, screen: 'tabs' }, s.on ? undefined : `${kept} changes laid over ${trips.length} workouts`); setTab('today'); }} testID="v10-accept" />{s.on ? <Btn kind="plain" label="Take all changes back" onPress={() => { set({ on: false, calls: {}, screen: 'tabs' }, 'All changes taken back'); }} testID="v10-revert" /> : null}</>}>
        <T v="display" header>{`${changed.length} changes to your plan`}</T><Gap h={6} /><T c={look.soft}>{`Counted on: ${s.where === 'hotel room' ? 'a floor and a wall' : 'dumbbells to 20 lb and a bench, not seen yet'}. ${weekTruth(count)}`}</T><Gap h={12} />
        <Wrap>{trips.map(({ day, workout }, i) => <Choice key={day} label={`${dayDate(day)}, ${workout.name.split(' ')[0].toLowerCase()}`} say={`${dayDate(day)}, ${workout.name}`} on={i === at} onPress={() => { setAt(i); setOpen(null); }} />)}</Wrap><Gap h={8} />
        {fit(here.workout, s.kit).map((one) => {
          const was = MOVES[one.slot.move], how = call(one), on = open === one.slot.id;
          if (one.kind === 'same') return <View key={one.slot.id} style={css.change}><T v="strong">{was.name}</T><T c={look.soft}>{`${plannedText(one.slot)}. No change`}</T></View>;
          return (
            <View key={one.slot.id}>
              <Tap label={`${was.name} becomes ${one.move?.name ?? 'nothing, it waits'}. ${how === 'use' ? 'Accepted' : how === 'plan' ? 'Kept as planned' : 'Skipped'}`} on={on} onPress={() => setOpen(on ? null : one.slot.id)} style={css.change} testID={`v10-${one.slot.id}`}>
                <View style={css.row}><View style={css.fill}>
                  <T c={look.soft} style={how === 'plan' ? undefined : css.struck}>{`${was.name}, ${plannedText(one.slot)}`}</T>
                  {how === 'plan' ? <T v="strong">Kept as planned</T> : how === 'skip' ? <T v="strong" c={look.soft}>Skipped on this trip</T> : <T v="strong">{one.move ? `${one.move.name}, ` : 'Waits until you’re home'}{one.move ? <Text style={{ fontFamily: look.text }}>{doseLoad(one)}</Text> : null}</T>}
                  {how === 'use' && one.kind === 'lighter' ? <T v="small" c={look.wait}>Lighter</T> : null}
                </View><Icon name={on ? 'chevron-up' : 'chevron-down'} size={18} color={look.soft} /></View>
              </Tap>
              {on ? <Reveal style={css.inside}><T c={look.soft}>{one.note}</T><Gap h={8} /><Wrap>{(one.move ? (['use', 'plan', 'skip'] as const) : (['use', 'plan'] as const)).map((id) => <Choice key={id} label={id === 'use' ? (one.move ? 'Use this' : 'Let it wait') : id === 'plan' ? 'Keep the plan' : 'Skip it'} on={how === id} onPress={() => set({ calls: { ...s.calls, [one.slot.id]: id } }, `${was.name}: ${id === 'use' ? 'change accepted' : id === 'plan' ? 'kept as planned' : 'skipped'}`)} />)}</Wrap>{how === 'plan' ? <><Gap h={6} /><T v="small" c={look.wait}>{`Only works if you find ${names(was.needs.map((x) => (x === 'dumbbells' ? 'dumbbells' : x === 'barbell' ? 'a barbell and rack' : x === 'cable' ? 'a cable machine' : 'a bench')))} there.`}</T></> : null}</Reveal> : null}
            </View>
          );
        })}
        <Undo text={last} onUndo={() => undo({ screen: 'changes' })} /><Gap h={12} />
        <Tap label="What gets trained, planned against away" on={ledger} onPress={() => setLedger(!ledger)}><View style={css.row}><T v="title" style={css.fill}>What gets trained</T><Icon name={ledger ? 'chevron-up' : 'chevron-down'} size={20} color={look.soft} /></View></Tap>
        {ledger ? <Reveal>{jobs.map((job) => { const own = every.filter((one) => MOVES[one.slot.move].job === job), planned = Math.max(...own.map((one) => MOVES[one.slot.move].heft)), now = Math.max(...own.map((one) => (call(one) === 'skip' ? -1 : call(one) === 'plan' ? MOVES[one.slot.move].heft : one.move?.heft ?? -1))), sets = own.reduce((n, one) => n + (call(one) === 'skip' ? 0 : call(one) === 'plan' ? one.slot.sets : one.sets), 0); return (
          <View key={job} style={[css.ledger, large && css.stack]}><T v="strong" style={css.fill}>{JOBS[job]}</T><View style={css.fill}><T>{`${sets} ${sets === 1 ? 'set' : 'sets'}${now >= 0 ? `, ${HEFT[now]}` : ''}`}</T><T v="small" c={look.soft}>{`planned ${own.reduce((n, one) => n + one.slot.sets, 0)}, ${HEFT[planned]}`}</T></View></View>
        ); })}<T v="small" c={look.soft}>Equal sets don’t mean equal work. The words say what kind of load it is.</T></Reveal> : null}
      </Page>
    );
  }

  const tabs = <Tabs at={tab} onGo={setTab} />;
  if (tab === 'coach') {
    const quick = s.talk.length === 1 ? ['I’m in a hotel next week', 'Nothing’s different'] : s.on ? ['The trip is off', 'I’m staying until Sunday'] : ['The hotel has a gym', 'The trip is off'];
    return (
      <Page id="coach" pad={20} tabs={tabs} end={s.talk.length > 1 ? s.talk.length : undefined} dock={<><Wrap style={large ? css.replies : undefined}>{quick.map((one) => <Choice key={one} label={one} on={false} onPress={() => say(one)} />)}</Wrap><Gap h={4} /><View style={css.row}><View style={css.fill}><Field label="Write to Coach" placeholder={large ? 'Where to?' : 'Where, and until when?'} value={text} onChange={setText} onDone={() => text.trim() && say(text.trim())} /></View><Tap label="Send" off={!text.trim()} onPress={() => say(text.trim())} style={[css.send, { backgroundColor: look.accent }]}><Icon name="send" size={20} color={look.onAccent} /></Tap></View></>}>
        <Gap h={6} /><T v="title" header>Coach</T><Gap h={16} />
        {s.talk.map((one, i) => (
          <Reveal key={i} style={[css.talk, one.mine ? { alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: look.tint, borderRadius: look.round, paddingHorizontal: 16, paddingVertical: 10 } : null]}><T>{one.text}</T>
            {one.card && i === s.talk.map((x) => !!x.card).lastIndexOf(true) ? <><Gap h={10} />{card}</> : null}
            {one.days ? <><Gap h={6} />{workoutsIn(s.day, s.day + 9).map(({ day, workout }) => { const moved = s.on && day >= 7 && day <= s.to; return <View key={day} style={large ? css.talk : css.next}><T c={look.soft} style={large ? undefined : css.when}>{dayDate(day)}</T><T v="strong" style={large ? undefined : css.fill}>{workout.name}</T><T c={moved ? look.accent : look.soft}>{moved ? 'Trip' : workout.place === 'gym' ? 'Gym' : 'Home'}</T></View>; })}</> : null}
          </Reveal>
        ))}
        <Undo text={last} onUndo={() => undo()} />
      </Page>
    );
  }
  if (tab !== 'today') return <OtherTab tab={tab} go={setTab} day={s.day} work={{ name: today.name, minutes: today.minutes, fits: todays, kit: away ? s.kit : today.place === 'gym' ? GYM.kit : HOME.kit, at: away ? 'with the trip’s changes' : today.place === 'gym' ? 'at the gym' : 'at home', away }} stay={s.on ? { from: 7, to: s.to, place: 'trip' } : null} places={[HOME, GYM, { ...ROOM, id: 'trip', name: 'Trip', kit: s.kit }]} link={s.on ? `Trip: ${changed.length} changes, Mon 11 to ${dayDate(s.to)}` : 'Tell Coach about a trip'} onLink={() => { if (s.on) set({ screen: 'changes' }); else setTab('coach'); }} say="" />;

  const waited = s.day === 12 ? changed.filter((one) => one.kind === 'wait' || call(one) === 'skip') : [];
  return (
    <Page id={`today-${s.day}`} pad={20} tabs={tabs} dock={<Btn label="Start" icon="play" onPress={() => set({ screen: 'run' })} testID="v10-start" />}>
      <Gap h={8} /><T c={look.soft}>{s.day === 12 ? 'Saturday 16 January' : s.day === 8 ? 'Tuesday 12 January' : 'Thursday 7 January'}</T><Gap h={4} /><T v="display" header>{today.name}</T><Gap h={10} />
      {s.on && s.day <= s.to ? <Tap label={`Trip changes, Mon 11 to ${dayDate(s.to)}. Open`} onPress={() => { setAt(0); set({ screen: 'changes' }); }} style={[css.pill, { backgroundColor: look.tint, borderRadius: look.round }]} testID="v10-trip"><View style={css.row}><View style={css.fill}><T v="strong">{`Trip, Mon 11 to ${dayDate(s.to)}`}</T><T v="small" c={look.soft}>{`${kept} changes lie over your plan`}</T></View><Icon name="chevron-right" size={20} color={look.accent} /></View></Tap> : null}
      <Undo text={last} onUndo={() => { undo({ screen: 'tabs' }); }} />
      {s.day === 12 ? <><T>{`The trip’s ${changed.length} changes came off last night. These are the weights you left on the 9th.`}</T><Gap h={8} /></> : null}
      <Gap h={6} />{todays.map((one) => <MoveLine key={one.slot.id} one={one} />)}
      {s.day === 12 ? <><Gap h={16} /><T v="title">What the week was</T><Gap h={4} /><T c={look.soft}>{`${weekTruth(count).replace(' are ', ' were ').replace(/ waits? /, ' waited ')}${waited.length ? ` ${names(waited.map((one) => MOVES[one.slot.move].name))} didn’t happen. It comes back in its usual place, not on top.` : ' The barbell squat and cable row are back at the gym on Tuesday.'} Sets done away are kept apart from your home weights.`}</T></> : null}
      {!s.on ? <><Gap h={18} /><Tap label="Away soon? Tell Coach" onPress={() => setTab('coach')} style={[css.pill, { backgroundColor: look.tint, borderRadius: look.round }]}><View style={css.row}><T v="strong" style={css.fill}>Away soon? Tell Coach</T><Icon name="chevron-right" size={20} color={look.accent} /></View></Tap></> : null}
    </Page>
  );
}
const css = StyleSheet.create({
  fill: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, stats: { flexDirection: 'row', alignItems: 'center', gap: 10 }, card: { paddingHorizontal: 18, paddingVertical: 14 }, talk: { marginBottom: 16 }, replies: { flexDirection: 'column', flexWrap: 'nowrap' }, next: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 }, when: { width: 58 }, send: { width: 52, height: 52, borderRadius: 26, alignItems: 'center' },
  change: { paddingVertical: 8, minHeight: 56 }, struck: { textDecorationLine: 'line-through' }, inside: { paddingBottom: 12 }, ledger: { flexDirection: 'row', gap: 12, paddingVertical: 6 }, stack: { flexDirection: 'column', gap: 0 }, pill: { paddingHorizontal: 18, paddingVertical: 10 },
});
