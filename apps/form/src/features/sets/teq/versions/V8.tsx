// 8. Clinical. The weights themselves are the main thing: every load in the plan on one scale, next to the pairs a place has, so
// gaps and big steps are plain to see. Learned from gear charts for bicycles, where the jump matters as much as the top.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { dayDate, fit, GYM, HOME, HOTEL_GYM, MOVES, names, nextStep, ROOM, tally, TODAY, weekTruth, weightFor, workoutsIn, type Kit, type MoveId, type Place, type Stay } from '../data';
import { Btn, Choice, Field, Gap, Page, Reveal, Stepper, T, Tabs, Tap, Undo, useLarge, useLook, useScreen, useUndo, Wrap, type TabId, type VersionProps } from '../look';
import { MoveLine, OtherTab, Run } from '../shell';

/** Every dumbbell load in the plan, heaviest first. */
const LOADS: readonly { move: MoveId; lb: number }[] = [{ move: 'rdl', lb: 40 }, { move: 'goblet', lb: 25 }, { move: 'floor-press', lb: 25 }, { move: 'row', lb: 25 }, { move: 'calf', lb: 25 }, { move: 'press', lb: 15 }];
const TOP = 50;
const at = (lb: number) => `${(lb / TOP) * 100}%` as const;
type S = { places: readonly Place[]; at: string; try: number | null; taken: readonly number[]; stay: Stay | null; day: number };
const START: S = { places: [HOME, GYM, HOTEL_GYM, ROOM], at: 'home', try: null, taken: [], stay: null, day: TODAY };
const OPEN: Record<string, Partial<S>> = { try: { try: 35 }, hotel: { at: 'hotel-gym', day: 8, stay: { from: 7, to: 11, place: 'hotel-gym' } }, empty: { at: 'room' }, back: { day: 12 } };
const sorted = (list: readonly number[]) => [...new Set(list)].sort((a, b) => a - b);

export function V8({ state, onScreen }: VersionProps) {
  const look = useLook(), large = useLarge(), { s, set, undo, settle, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) }), [tab, setTab] = useState<TabId>('progress'), [open, setOpen] = useState<MoveId | null>(null), [pair, setPair] = useState<number | null>(null), [run, setRun] = useState(false), [naming, setNaming] = useState(false), [name, setName] = useState('');
  useScreen(`${tab}-${s.at}-${s.try}-${run}`, onScreen);
  const place = s.places.find((one) => one.id === s.at)!, pairs = place.kit.pairs.filter((lb) => !s.taken.includes(lb)), shown = s.try && !pairs.includes(s.try) ? sorted([...pairs, s.try]) : pairs;
  const kit: Kit = { has: { ...place.kit.has, dumbbells: pairs.length > 0 }, pairs }, trips = s.stay ? workoutsIn(s.stay.from, s.stay.to) : [], start = s.stay?.place === s.at ? trips[0]?.workout : workoutsIn(s.day, s.day + 6)[0].workout;
  if (run) return <Run name={start!.name} fits={fit(start!, kit)} kit={kit} where={place.name.toLowerCase()} away={place.id !== 'home' && place.id !== 'gym'} onClose={() => setRun(false)} onScreen={onScreen} closeLabel="My weights" />;
  if (tab !== 'progress') return <OtherTab tab={tab} go={setTab} day={s.day} stay={s.stay} places={s.places} link="My weights" onLink={() => setTab('progress')} say="Open Progress. Pick the place, or add the pairs you’ve found, and every load in the plan is worked out again." />;

  const edit = (next: readonly number[], text: string) => set({ places: s.places.map((one) => (one.id === s.at ? { ...one, kit: { has: { ...one.kit.has, dumbbells: next.length > 0 }, pairs: sorted(next) } } : one)), try: null }, text);
  const rows = LOADS.map((one) => { const now = weightFor(one.lb, pairs), then = weightFor(one.lb, shown), step = then === null ? null : nextStep(then, shown); return { ...one, now, then, step, full: then === one.lb }; });
  const covered = rows.filter((one) => one.full).length, steps = rows.flatMap((one) => (one.step ? [one.step.by] : [])), biggest = steps.length ? Math.max(...steps) : null;
  const helped = s.try ? rows.filter((one) => one.then !== one.now || nextStep(one.now ?? 0, pairs)?.next !== one.step?.next) : [], known = !!s.try && place.kit.pairs.includes(s.try);
  // Movements with the same load share one scale.
  const scales = rows.filter((one, i) => rows.findIndex((x) => x.lb === one.lb) === i).map((one) => ({ ...one, moves: rows.filter((x) => x.lb === one.lb).map((x) => MOVES[x.move].name) }));
  const whole = place.kit.pairs.length > 5;
  const stat = (value: string, label: string) => <View style={large ? css.rows : css.fill}><T v="display" live>{value}</T><T v="small" c={look.soft}>{label}</T></View>;

  return (
    <Page id="weights" pad={20} tabs={<Tabs at="progress" onGo={setTab} />} dock={(
      <><View style={css.row}><T v="small" c={look.soft} style={css.fill}>{!s.try ? (s.at === 'home' ? 'Thinking about another pair? Nothing is for sale here.' : 'Found another pair?') : known ? 'That pair is already here.' : helped.length ? `Changes ${helped.length} of ${rows.length} movements` : 'Changes nothing in the plan today'}</T>{s.try ? <Tap label="Stop trying" onPress={() => set({ try: null })}><T v="strong" c={look.accent}>Clear</T></Tap> : null}</View>
        <Stepper label="Pair to try" value={s.try ?? 20} text={s.try ? `${s.try} lb pair` : 'Try a pair'} min={(s.try ?? 20) <= 5} max={(s.try ?? 20) >= TOP} onMinus={() => set({ try: s.try ? s.try - 5 : 20 })} onPlus={() => set({ try: s.try ? s.try + 5 : 20 })} />
        {s.try && !known ? <Btn kind="soft" label={s.at === 'home' ? `I have a ${s.try} lb pair now` : `There’s a ${s.try} lb pair here`} onPress={() => edit([...place.kit.pairs, s.try!], `${s.try} lb pair added to ${place.name.toLowerCase()}`)} testID="v8-add" /> : null}</>
    )}>
      <Gap h={6} /><T v="title" header>{s.day === 12 ? 'My weights, as you left them' : 'My weights'}</T><Gap h={10} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={css.bleed} contentContainerStyle={css.places} accessibilityRole="tablist">
        {s.places.map((one) => <Choice key={one.id} label={one.name} on={one.id === s.at} onPress={() => { set({ at: one.id, try: null, taken: [] }); settle(); setPair(null); }} />)}<Choice role="checkbox" label="New place" on={naming} onPress={() => setNaming(!naming)} />
      </ScrollView>
      {naming ? <Reveal><Gap h={10} /><Field label="Name of the new place" placeholder="Parents’ house" value={name} onChange={setName} onDone={() => { const id = `own-${s.places.length}`; set({ places: [...s.places, { id, name: name.trim() || 'New place', at: 'there', note: '', kit: { has: {}, pairs: [] } }], at: id }, 'Place added'); setNaming(false); setName(''); }} /></Reveal> : null}
      <Gap h={18} />
      <View style={[css.stats, large && css.stack]}>{stat(`${covered} of ${rows.length}`, 'movements covered')}{stat(shown.length ? String(shown[shown.length - 1]) : '0', 'lb, heaviest pair')}{stat(biggest ? `+${biggest}` : 'None', biggest ? 'lb, biggest step' : 'steps up left')}</View>
      <Gap h={18} />

      <View style={css.row}><T v="strong" style={css.fill}>Pairs here</T>{whole ? <T c={look.soft}>{`every 5 lb to ${place.kit.pairs[place.kit.pairs.length - 1]}`}</T> : null}</View>
      {whole ? null : place.kit.pairs.length ? <Wrap style={css.up}>{place.kit.pairs.map((lb) => <Choice key={lb} role="checkbox" label={s.taken.includes(lb) ? `${lb}, taken` : `${lb} lb`} say={`${lb} pound pair, options`} on={pair === lb} onPress={() => setPair(pair === lb ? null : lb)} />)}</Wrap> : <T c={look.soft}>None that you know of. The plan uses body weight here until you add a pair you’ve seen.</T>}
      {pair !== null && !whole ? <Reveal><View style={css.wrap}><Btn kind="plain" wide={false} label={s.taken.includes(pair) ? 'It’s free again' : 'Taken today'} onPress={() => { set({ taken: s.taken.includes(pair) ? s.taken.filter((x) => x !== pair) : [...s.taken, pair] }, s.taken.includes(pair) ? `${pair} lb pair is free again` : `${pair} lb pair taken, today only`); setPair(null); }} /><Btn kind="plain" wide={false} label="Not here any more" onPress={() => { edit(place.kit.pairs.filter((x) => x !== pair), `${pair} lb pair taken off`); setPair(null); }} /></View></Reveal> : null}
      <Undo text={last} onUndo={() => undo()} /><Gap h={14} />

      <View style={css.legend}><View style={[css.dot, { backgroundColor: look.accent }]} /><T v="small" c={look.soft}>now</T><View style={[css.dot, { borderWidth: 2, borderColor: look.accent }]} /><T v="small" c={look.soft}>next pair up</T><View style={[css.want, { backgroundColor: look.wait }]} /><T v="small" c={look.soft}>planned, not here</T></View>
      {scales.map((one) => {
        const on = open === one.move, load = one.then ?? 0, many = one.moves.length > 1;
        const says = one.then === null ? (pairs.length ? 'no pair light enough' : 'no pair here') : !one.full ? `closest here is ${one.then}` : one.step ? `next pair is ${one.step.next}` : 'your top pair here';
        return (
          <View key={one.lb}><Tap label={`${one.lb} pounds, ${says}. ${names(one.moves)}`} on={on} onPress={() => setOpen(on ? null : one.move)} style={css.load}>
            <View style={[css.row, large && css.rows]}><T v="title" style={large ? undefined : css.fill}>{`${one.lb} lb`}</T><T c={one.full ? look.soft : look.wait}>{says}</T></View>
            <View style={css.track}>
              <View style={[css.line, { backgroundColor: look.line }]} />
              {shown.map((lb) => <View key={lb} style={[css.tick, { left: at(lb), backgroundColor: lb === s.try ? look.accent : look.soft, opacity: lb === s.try ? 1 : 0.55 }]} />)}
              {one.step ? <View style={[css.span, { left: at(load), width: at(one.step.by), backgroundColor: look.accent, opacity: 0.32 }]} /> : null}
              {!one.full && one.then !== null ? <View style={[css.span, { left: at(load), width: at(one.lb - load), backgroundColor: look.wait, opacity: 0.25 }]} /> : null}
              {!one.full ? <View style={[css.goal, { left: at(one.lb), backgroundColor: look.wait }]} /> : null}
              {one.step && one.full ? <View style={[css.mark, { left: at(one.step.next), borderWidth: 2, borderColor: look.accent, backgroundColor: look.bg }]} /> : null}
              {one.then === null ? null : <View style={[css.mark, { left: at(one.then), backgroundColor: look.accent }]} />}
            </View>
            <T v="small" c={look.soft}>{names(one.moves.map((x, i) => (i ? x.toLowerCase() : x)))}</T>
          </Tap>
          {on ? <Reveal><T style={css.note}>{one.then === null ? `Here ${many ? 'these become movements' : 'this becomes a movement'} without weights.` : !one.full ? `${one.then} lb is the closest here, so you do more repeats. That makes up part of the difference, not all of it.` : one.step ? (one.step.big ? `The next pair is ${one.step.by} lb heavier, a big step from ${one.lb}. Repeats go up to 15 first.` : `A ${one.step.by} lb step. The weight goes up when all sets feel steady.`) : 'There’s no heavier pair here. Repeats go up first, then a slower way down.'}</T></Reveal> : null}</View>
        );
      })}
      <View style={css.axis} accessible={false}>{[0, 10, 20, 30, 40, 50].map((lb) => <T key={lb} v="small" c={look.soft}>{lb}</T>)}</View>

      <Gap h={18} /><T v="title">{`Training ${place.id === 'home' ? 'at home' : `at ${place.name.toLowerCase()}`}`}</T><Gap h={8} />
      <Wrap><Choice label="Today" on={!s.stay} onPress={() => set({ stay: null }, 'Today only')} /><Choice label="Mon 11 to Fri 15" on={s.stay?.place === s.at} onPress={() => set({ stay: { from: 7, to: 11, place: s.at } }, `${place.name}, Mon 11 to Fri 15`)} /></Wrap>
      {s.stay?.place === s.at ? <Reveal><Gap h={8} />{trips.map(({ day, workout }) => <View key={day}><Gap h={8} /><T v="strong">{`${dayDate(day)}, ${workout.name.toLowerCase()}`}</T>{fit(workout, kit).map((one) => <MoveLine key={one.slot.id} one={one} />)}</View>)}<T c={look.soft}>{`${weekTruth(tally(trips.flatMap(({ workout }) => fit(workout, kit))))} From Sat 16 it’s home and your own loads again.`}</T></Reveal> : null}
      <Gap h={12} /><Btn label={`Start ${start?.name.toLowerCase() ?? 'today'} with these`} icon="play" onPress={() => setRun(true)} testID="v8-start" />
    </Page>
  );
}
const css = StyleSheet.create({
  fill: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, stack: { flexDirection: 'column' }, rows: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }, bleed: { marginHorizontal: -20, flexGrow: 0 }, places: { gap: 8, paddingHorizontal: 20 }, stats: { flexDirection: 'row', gap: 10 }, up: { marginTop: 8 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7, marginBottom: 4 }, dot: { width: 12, height: 12, borderRadius: 6 }, want: { width: 4, height: 16, borderRadius: 2, marginLeft: 6 },
  load: { paddingVertical: 8 }, track: { height: 24, marginHorizontal: 8, justifyContent: 'center' }, line: { height: 2, borderRadius: 1 }, tick: { position: 'absolute', width: 2, height: 10, top: 7, marginLeft: -1 }, span: { position: 'absolute', height: 6, top: 9, borderRadius: 3 },
  mark: { position: 'absolute', width: 16, height: 16, top: 4, marginLeft: -8, borderRadius: 8 }, goal: { position: 'absolute', width: 4, height: 18, top: 3, marginLeft: -2, borderRadius: 2 }, note: { marginBottom: 8 }, axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
