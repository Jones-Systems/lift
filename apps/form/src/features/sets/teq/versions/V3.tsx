// 3. Standard. The bag is the main thing: before leaving, choose what comes along and see what each thing brings back into
// the workouts. Learned from packing lists: decide, tick off, unpack.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { dayDate, EMPTY_KIT, fit, fitSlot, GYM, HOME, MOVES, names, PRESS, tally, THINGS, TRIP, weekTruth, workoutsIn, type Kit, type Thing } from '../data';
import { Back, Btn, Choice, Gap, Page, Reveal, Stepper, T, Tabs, Tap, Undo, useLarge, useLook, useScreen, useUndo, Wrap, type TabId, type VersionProps } from '../look';
import { MoveList, OtherTab, Run } from '../shell';

type ItemId = 'band' | 'small' | 'big' | 'mat';
const ITEMS: Record<ItemId, { name: string; size: string; thing?: Thing; pair?: number }> = {
  band: { name: 'Long band', size: 'Folds flat, weighs almost nothing', thing: 'band' }, small: { name: '15 lb dumbbells', size: 'A pair adds 30 lb to the bag', pair: 15 },
  big: { name: '25 lb dumbbells', size: 'A pair adds 50 lb to the bag', pair: 25 }, mat: { name: 'Thin mat', size: 'For comfort. No movement needs it' },
};
const IDS = Object.keys(ITEMS) as ItemId[];
type S = { step: 'today' | 'choose' | 'pack' | 'there' | 'home' | 'run'; from: number; to: number; bag: readonly ItemId[]; ticked: readonly ItemId[]; lost: readonly ItemId[]; told: 'none' | 'dumbbells'; /** Running the workout at home, before the trip. */ today: boolean };
const START: S = { today: false, step: 'today', from: TRIP.from, to: TRIP.to, bag: [], ticked: [], lost: [], told: 'none' };
const OPEN: Record<string, Partial<S>> = { choose: { step: 'choose' }, pack: { step: 'pack', bag: ['band'] }, there: { step: 'there', bag: ['band'], ticked: ['band'] }, home: { step: 'home', bag: ['band'], ticked: ['band'] } };
const kitOf = (bag: readonly ItemId[], told: S['told']): Kit => {
  const pairs = [...new Set([...bag.flatMap((id) => ITEMS[id].pair ?? []), ...(told === 'dumbbells' ? [5, 10, 15, 20] : [])])].sort((a, b) => a - b);
  return { has: { ...EMPTY_KIT.has, ...(bag.includes('band') ? { band: true } : {}), ...(pairs.length ? { dumbbells: true } : {}) }, pairs };
};

export function V3({ state, onScreen }: VersionProps) {
  const look = useLook(), large = useLarge(), { s, set, undo, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) }), [tab, setTab] = useState<TabId>('today'), [open, setOpen] = useState<ItemId | null>(null), [ran, setRan] = useState(0);
  useScreen(`${s.step}-${tab}`, onScreen);
  const trips = workoutsIn(s.from, s.to), slots = trips.flatMap(({ workout }) => workout.slots), kit = kitOf(s.bag.filter((id) => !s.lost.includes(id)), s.told);
  const close = (with_: Kit) => slots.filter((slot) => { const kind = fitSlot(slot, with_).kind; return kind === 'same' || kind === 'other'; });
  const near = close(kit), none = close(EMPTY_KIT), withBag = s.bag.length ? near.length : close(kitOf(['band'], 'none')).length, left = s.bag.filter((id) => !s.ticked.includes(id));
  const adds = (id: ItemId) => { const without = s.bag.filter((x) => x !== id), before = close(kitOf(without, s.told)), after = close(kitOf([...without, id], s.told)); return after.filter((slot) => !before.includes(slot)).map((slot) => MOVES[slot.move].name); };
  // Said only about something that weighs almost nothing. Nobody should carry 50 lb of iron because an app said so.
  const best = IDS.find((id) => !ITEMS[id].pair && adds(id).length > 0) ?? null;
  const go = (next: TabId) => { setTab(next); if (next === 'today') set({ step: 'today' }); };
  if (tab !== 'today') return <OtherTab tab={tab} go={go} places={[HOME, GYM]} link="Pack for a trip" onLink={() => { setTab('today'); set({ step: 'choose' }); }} say="Tell me the days and I’ll show you what’s worth a place in the bag. Usually it’s one thing." />;
  if (s.step === 'run' && s.today) return <Run name={PRESS.name} fits={fit(PRESS, HOME.kit)} kit={HOME.kit} where="at home" onClose={() => set({ step: 'today', today: false })} onScreen={onScreen} />;
  if (s.step === 'run') { const { workout } = trips[ran] ?? trips[0]; return <Run name={workout.name} fits={fit(workout, kit)} kit={kit} where="away" away onClose={() => set({ step: 'there' })} onScreen={onScreen} />; }

  if (s.step === 'today') {
    return (
      <Page id="today" tabs={<Tabs at="today" onGo={go} />} dock={s.bag.length ? <Btn label={left.length ? 'Go on packing' : 'Look in the bag'} onPress={() => set({ step: 'pack' })} testID="v3-open" /> : <><Btn label="Take the long band" onPress={() => set({ bag: ['band'], step: 'pack' }, 'Long band comes along')} testID="v3-take" /><Btn kind="soft" label="Choose what comes along" onPress={() => set({ step: 'choose' })} testID="v3-open" /></>}>
        <Gap h={10} /><T c={look.soft}>Thursday 7 January, four days before you leave</T><Gap h={22} />
        <T v="display" header>{s.bag.length ? (left.length ? `${left.length === 1 ? 'One thing' : `${left.length} things`} still to pack` : 'The bag is ready') : 'One thing is worth packing'}</T><Gap h={18} />
        <View style={[css.sums, large && css.stack]}>
          <View style={large ? undefined : css.fill}><T v="hero" c={look.soft}>{`${none.length} of ${slots.length}`}</T><T c={look.soft}>movements stay close to plan with an empty bag</T></View>
          <View style={large ? undefined : css.fill}><T v="hero" c={look.accent}>{`${withBag} of ${slots.length}`}</T><T>{`with ${s.bag.length ? names(s.bag.map((id) => ITEMS[id].name.toLowerCase())) : 'a long band, which folds flat'}`}</T></View>
        </View>
        <Undo text={last} onUndo={() => undo()} /><Gap h={16} />
        <Tap label={`Away ${dayDate(s.from)} to ${dayDate(s.to)}. Change the days`} onPress={() => set({ step: 'choose' })}><View style={css.row}><T style={css.fill}>{`Away ${dayDate(s.from)} to ${dayDate(s.to)}, ${trips.length} workouts`}</T><T v="strong" c={look.accent}>Change</T></View></Tap><Gap h={14} />
        <Tap label="Start today’s workout, press and small muscles, at home" onPress={() => set({ step: 'run', today: true })} testID="v3-today" style={[css.trip, { backgroundColor: look.tint }]}>
          <View style={css.row}><View style={css.fill}><T v="small" c={look.soft}>Today, at home</T><T v="strong">{PRESS.name}</T><T v="small" c={look.soft}>{`${PRESS.minutes} minutes, nothing changes`}</T></View><Icon name="play" size={22} color={look.accent} /></View>
        </Tap>
      </Page>
    );
  }
  if (s.step === 'choose') {
    return (
      <Page id="choose" top={<Back label="Today" onPress={() => set({ step: 'today' })} />} dock={<Btn label={s.bag.length ? `Pack ${s.bag.length === 1 ? 'this' : `these ${s.bag.length}`}` : 'Go without anything'} onPress={() => set({ step: s.bag.length ? 'pack' : 'there' })} testID="v3-pack" />}>
        <View style={css.row}><T v="hero" header live>{`${near.length} of ${slots.length}`}</T><T c={look.soft} style={css.fill}>{`movements stay close to plan ${s.bag.length ? 'with this bag' : 'with nothing packed'}`}</T></View>
        <Gap h={10} /><Stepper label="Last day away" value={s.to} text={`${dayDate(s.from)} to ${dayDate(s.to)}`} min={s.to <= s.from + 1} max={s.to >= 20} onMinus={() => set({ to: s.to - 1 })} onPlus={() => set({ to: s.to + 1 })} />
        <Gap h={14} /><T v="title">What could come along?</T><Gap h={4} />
        {IDS.map((id) => {
          const item = ITEMS[id], on = s.bag.includes(id), what = adds(id);
          return (
            <View key={id} style={css.item}>
              <View style={css.row}>
                <Tap role="checkbox" on={on} label={`${item.name}. ${item.size}`} onPress={() => { set({ bag: on ? s.bag.filter((x) => x !== id) : [...s.bag, id] }, `${item.name} ${on ? 'stays home' : 'comes along'}`); setOpen(id); }} testID={`v3-${id}`} style={css.fill}>
                  <View style={css.row}><View style={[css.tick, { borderColor: on ? look.accent : look.soft, backgroundColor: on ? look.accent : 'transparent' }]}>{on ? <Icon name="check" size={18} color={look.onAccent} /> : null}</View>
                    <View style={css.fill}><T v="strong">{item.name}</T><T v="small" c={look.soft}>{item.size}</T>{id === best && what.length && !s.bag.length ? <T v="small" c={look.accent}>If only one thing fits, take this</T> : null}</View></View>
                </Tap>
                <Tap label={`${item.name} brings back ${what.length}. Show which`} on={open === id} onPress={() => setOpen(open === id ? null : id)} style={css.plus}><T v="strong" c={what.length ? look.accent : look.soft} center>{what.length ? `+${what.length}` : '0'}</T></Tap>
              </View>
              {open === id ? <Reveal style={css.under}><T v="small" c={look.soft}>{what.length ? `Brings back ${names([...new Set(what)].map((x) => x.toLowerCase()))}.` : on ? 'What you already chose covers the same movements.' : 'It wouldn’t change any movement in these workouts.'}</T></Reveal> : null}
            </View>
          );
        })}
        <Undo text={last} onUndo={() => undo()} /><Gap h={14} /><T v="title">Does the place have anything?</T><Gap h={4} /><T c={look.soft}>Only what you’ve been told. You’ll be asked again when you’ve seen it.</T><Gap h={8} />
        <Wrap><Choice label="I don’t know" on={s.told === 'none'} onPress={() => set({ told: 'none' }, 'Counting on nothing there')} /><Choice label="They said dumbbells" on={s.told === 'dumbbells'} onPress={() => set({ told: 'dumbbells' }, 'Dumbbells to 20 lb, not seen yet')} /></Wrap>
      </Page>
    );
  }
  if (s.step === 'pack') {
    return (
      <Page id="pack" top={<Back label="Choose" onPress={() => set({ step: 'choose' })} />} dock={<Btn label={left.length ? 'Pack the rest later' : 'Done, have a good trip'} kind={left.length ? 'soft' : 'main'} onPress={() => set({ step: left.length ? 'today' : 'there' })} testID="v3-packed" />}>
        <Gap h={8} /><T v="display" header>{left.length ? 'Put it by the door' : 'Packed'}</T><Gap h={6} /><T c={look.soft}>{`${dayDate(s.from)} to ${dayDate(s.to)}. ${trips.length} workouts: ${names(trips.map(({ day, workout }) => `${workout.name.toLowerCase()} on ${dayDate(day)}`))}.`}</T><Undo text={last} onUndo={() => undo()} /><Gap h={18} />
        {s.bag.map((id) => { const on = s.ticked.includes(id); return (
          <Tap key={id} role="checkbox" on={on} label={`${ITEMS[id].name}, in the bag`} onPress={() => set({ ticked: on ? s.ticked.filter((x) => x !== id) : [...s.ticked, id] })} testID={`v3-tick-${id}`} style={css.big}>
            <View style={css.row}><View style={[css.tick, { borderColor: on ? look.accent : look.soft, backgroundColor: on ? look.accent : 'transparent' }]}>{on ? <Icon name="check" size={18} color={look.onAccent} /> : null}</View><T v="title" c={on ? look.soft : look.ink} style={css.fill}>{ITEMS[id].name}</T></View>
          </Tap>
        ); })}
        <Gap h={20} /><T v="title">With this you’ll do</T>
        {trips.map(({ day, workout }) => <View key={day}><Gap h={12} /><T c={look.soft}>{`${dayDate(day)}, ${workout.name.toLowerCase()}`}</T><MoveList fits={fit(workout, kit)} /></View>)}
      </Page>
    );
  }
  if (s.step === 'there') {
    const fits = trips.flatMap(({ workout }) => fit(workout, kit));
    return (
      <Page id="there" tabs={<Tabs at="today" onGo={go} />} dock={<><Btn label="See this workout and start" onPress={() => { setRan(0); set({ step: 'run' }); }} testID="v3-start" /><Btn kind="plain" label="I’m home" onPress={() => set({ step: 'home' })} /></>}>
        <Gap h={10} /><T c={look.soft}>Tuesday 12 January, away</T><Gap h={6} /><T v="display" header>{s.bag.length ? 'Did it all make it?' : 'Legs and back, with nothing packed'}</T><Gap h={12} />
        {s.bag.map((id) => { const lost = s.lost.includes(id); return (
          <View key={id} style={css.row}><T v="strong" style={css.fill}>{ITEMS[id].name}</T><Wrap><Choice label="Here" on={!lost} onPress={() => { if (lost) set({ lost: s.lost.filter((x) => x !== id) }, `${ITEMS[id].name} found`); }} /><Choice label="Left behind" on={lost} onPress={() => { if (!lost) set({ lost: [...s.lost, id] }, `Workouts redone without the ${ITEMS[id].name.toLowerCase()}`); }} /></Wrap></View>
        ); })}
        <Undo text={last} onUndo={() => undo()} /><Gap h={14} /><T v="title">Today</T><MoveList fits={fit(trips[0].workout, kit)} /><Gap h={12} /><T c={look.soft}>{weekTruth(tally(fits))}</T>
      </Page>
    );
  }
  return (
    <Page id="home" tabs={<Tabs at="today" onGo={go} />} dock={<Btn label="Unpacked" onPress={() => set({ step: 'today', bag: [], ticked: [], lost: [] }, 'Bag emptied')} testID="v3-unpacked" />}>
      <Gap h={10} /><T c={look.soft}>Saturday 16 January, at home</T><Gap h={6} /><T v="display" header>Whole body, with the weights you left</T><Gap h={14} />
      <MoveList fits={fit(workoutsIn(12, 12)[0].workout, HOME.kit)} /><Gap h={16} />
      {s.bag.includes('band') ? <T c={look.soft}>{`${THINGS.band.name} goes back with your things at home. It’s there for the next trip.`}</T> : null}<Gap h={8} /><T c={look.soft}>What you did away is kept in your history. It doesn’t move these weights up or down.</T>
    </Page>
  );
}
const css = StyleSheet.create({
  fill: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: 14 }, trip: { borderRadius: 26, paddingHorizontal: 20, paddingVertical: 12 }, sums: { flexDirection: 'row', gap: 22 }, stack: { flexDirection: 'column', gap: 14 }, item: { paddingVertical: 5 }, tick: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 52, alignItems: 'center' }, under: { paddingLeft: 42, paddingBottom: 6 }, big: { minHeight: 60 },
});
