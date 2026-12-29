// 7. Refined. Nothing to set up: every workout already comes in arrangements, the way a piece of music is arranged for an
// orchestra or for one piano. Turn to the one that fits on the day, or even halfway through. Learned from sheet music.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { dayDate, dose, doseLoad, fit, GYM, HOME, LEGS, load, MOVES, pairsText, plannedText, ROOM, tally, WEEK, workoutsIn, type Fit, type Kit } from '../data';
import { Back, Btn, Choice, Field, Gap, Page, Reveal, T, Tabs, Tap, Undo, useLarge, useLook, useScreen, useUndo, Wrap, type TabId, type VersionProps } from '../look';
import { KitEditor, OtherTab, Run } from '../shell';

type Arr = { id: string; title: string; short: string; kit: Kit };
type S = { arrs: readonly Arr[]; at: string; workout: string; screen: 'today' | 'open' | 'edit' | 'run'; week: string | null; /** Today's page, kept while another day is open. */ keep: { workout: string; at: string } | null };
const ARRS: readonly Arr[] = [{ id: 'gym', title: 'for a full gym', short: 'Full gym', kit: GYM.kit }, { id: 'home', title: 'for two pairs of dumbbells', short: 'Two pairs', kit: HOME.kit }, { id: 'room', title: 'for an empty room', short: 'Empty room', kit: ROOM.kit }];
const START: S = { arrs: ARRS, at: 'gym', workout: 'legs', screen: 'today', week: null, keep: null };
const OPEN: Record<string, Partial<S>> = { open: { screen: 'open', workout: 'press', at: 'home', keep: { workout: 'legs', at: 'gym' } }, home: { at: 'home' }, room: { at: 'room' }, edit: { screen: 'edit', at: 'home' }, run: { screen: 'run', at: 'gym' }, back: { workout: 'whole', at: 'home' } };

export function V7({ state, onScreen }: VersionProps) {
  const look = useLook(), large = useLarge(), { s, set, undo, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) }), [tab, setTab] = useState<TabId>('today'), [open, setOpen] = useState<string | null>(null), [way, setWay] = useState(1), [name, setName] = useState(''), [adding, setAdding] = useState(false), [turning, setTurning] = useState(false);
  useScreen(`${tab}-${s.screen}-${s.at}`, onScreen);
  const workout = WEEK.find((one) => one.id === s.workout) ?? LEGS, index = Math.max(0, s.arrs.findIndex((one) => one.id === s.at)), arr = s.arrs[index], fits = fit(workout, arr.kit), back = state === 'back', page = s.keep ? 'open' : 'today';
  const turn = (id: string) => { setWay(s.arrs.findIndex((one) => one.id === id) >= index ? 1 : -1); set({ at: id }); };
  const step = (by: 1 | -1) => { const next = s.arrs[index + by]; if (next) turn(next.id); };
  if (tab !== 'today') return <OtherTab tab={tab} go={setTab} day={back ? 12 : 1} work={{ name: workout.name, minutes: workout.minutes, fits, kit: arr.kit, at: arr.title, away: arr.id !== 'gym' && arr.id !== 'home' }} places={[HOME, GYM]} link="Your arrangements" onLink={() => setTab('today')} say="Every workout is already written three ways. Open it and turn to the one that fits where you are." />;

  if (s.screen === 'run') {
    return <Run name={workout.name} fits={fits} kit={arr.kit} where={arr.short.toLowerCase()} away={arr.id !== 'gym' && arr.id !== 'home'} onClose={() => set({ screen: page })} onScreen={onScreen} closeLabel="Workout" extra={() => (
      <View>{turning ? <Reveal><T v="strong">Go on with another arrangement</T><T v="small" c={look.soft}>What you’ve logged stays.</T><Gap h={8} /><Wrap>{s.arrs.map((one) => <Choice key={one.id} label={one.short} on={one.id === arr.id} onPress={() => { turn(one.id); setTurning(false); }} />)}</Wrap></Reveal> : <Btn kind="plain" wide={false} label="Something’s missing here" onPress={() => setTurning(true)} testID="v7-missing" />}</View>
    )} />;
  }
  if (s.screen === 'edit') {
    return (
      <Page id="edit" pad={26} top={<Back label="Workout" onPress={() => set({ screen: page })} />} dock={<Btn label="Done" onPress={() => set({ screen: page })} />}>
        <Gap h={10} /><T v="display" header>{`Arranged ${arr.title}`}</T><Gap h={10} /><T c={look.soft}>Correct what it counts on, and every workout in this arrangement follows.</T><Gap h={20} />
        <KitEditor kit={arr.kit} onChange={(kit, text) => set({ arrs: s.arrs.map((one) => (one.id === arr.id ? { ...one, kit, title: one.id === 'home' ? (kit.pairs.length === 2 ? ARRS[1].title : 'for what you have at home') : one.title, short: one.id === 'home' ? (kit.pairs.length === 2 ? ARRS[1].short : 'At home') : one.short } : one)) }, text)} /><Undo text={last} onUndo={() => undo({ screen: 'edit' })} />
      </Page>
    );
  }
  const wide = fit(workout, GYM.kit), count = tally(fits);
  const line = (one: Fit, i: number) => {
    const was = MOVES[one.slot.move], on = open === one.slot.id;
    return (
      <Tap key={one.slot.id} label={`${one.move?.name ?? `${was.name} rests here`}, ${doseLoad(one)}. ${one.note}`} on={on} onPress={() => setOpen(on ? null : one.slot.id)} style={large ? undefined : css.slot}>
        <Reveal key={`${one.move?.id}-${one.lb}`} from={0} side={wide[i].move?.id === one.move?.id ? 0 : way * 18}>
          <View style={css.row}><T v="title" style={css.fill} c={one.move ? look.ink : look.soft}>{one.move?.name ?? 'A rest here'}</T><T c={look.soft}>{one.move ? dose(one) : ''}</T></View>
          <T c={one.kind === 'lighter' || one.kind === 'wait' ? look.wait : look.soft}>{one.move ? `${load(one.lb, one.move) || (one.move.id.startsWith('band') ? 'your band' : 'body weight')}${one.kind === 'lighter' ? ', lighter' : ''}` : `No ${was.name.toLowerCase()} without something to hold`}</T>
        </Reveal>
        {on ? <Reveal><T c={look.soft} style={css.note}>{one.move?.id === was.id && one.kind === 'same' ? `${one.move.cues.join('. ')}.` : `${one.note} The plan says ${was.name.toLowerCase()}, ${plannedText(one.slot)}.`}</T></Reveal> : null}
      </Tap>
    );
  };
  return (
    <Page id={`${page}-${workout.id}`} pad={26} top={s.keep ? <Back label="Today" onPress={() => { set({ ...s.keep, keep: null, screen: 'today' }); setAdding(false); }} /> : undefined} tabs={s.keep ? undefined : <Tabs at="today" onGo={setTab} />} dock={<Btn label={`Begin, ${arr.title}`} onPress={() => { setTurning(false); set({ screen: 'run' }); }} testID="v7-begin" />}>
      {s.keep ? null : <><Gap h={10} /><T c={look.soft}>{back ? 'Saturday 16 January' : 'Tuesday 5 January'}</T><Gap h={4} /></>}
      <T v={s.keep ? 'display' : 'hero'} header>{workout.name}</T><Gap h={4} />
      <View style={css.turn}>
        <Tap label="Previous arrangement" off={index === 0} onPress={() => step(-1)} testID="v7-prev" style={css.arrow}><Icon name="chevron-left" size={26} color={look.accent} /></Tap>
        <View style={css.fill}><Reveal key={arr.id} from={0} side={way * 24}><T v="lead" center live style={{ fontFamily: look.displayItalic, color: look.accent }}>{arr.title}</T></Reveal><View style={css.marks}>{s.arrs.map((one) => <View key={one.id} style={[css.mark, { backgroundColor: one.id === arr.id ? look.accent : look.tintDeep }]} />)}</View></View>
        <Tap label="Next arrangement" off={index === s.arrs.length - 1} onPress={() => step(1)} testID="v7-next" style={css.arrow}><Icon name="chevron-right" size={26} color={look.accent} /></Tap>
      </View>
      <Gap h={6} />{fits.map(line)}<Gap h={12} />
      <T c={look.soft}>{arr.id === workout.place && count.same === count.all ? (back ? 'As planned, with the weights you left on the 9th.' : 'This is the workout as planned.') : count.lighter + count.wait === 0 ? 'About as hard as the original.' : `Not equal to the original: ${[count.lighter ? `${count.lighter} of ${count.all} are lighter` : '', count.wait ? `${count.wait} rests` : ''].filter(Boolean).join(', ')}. The weights in your other arrangements don’t change.`}</T><Undo text={last} onUndo={() => undo({ screen: page })} />
      <Btn kind="plain" wide={false} label={arr.kit.has.dumbbells && arr.id !== 'gym' ? `Correct this one: ${pairsText(arr.kit.pairs)}` : 'Correct this one'} onPress={() => { setAdding(false); set({ screen: 'edit' }); }} testID="v7-edit" />
      {adding ? <Reveal><T c={look.soft}>It starts as a copy of this one.</T><Gap h={8} /><Field label="Name of the arrangement" placeholder="For my parents’ house" value={name} onChange={setName} onDone={() => { const id = `own-${s.arrs.length}`, short = (name.trim() || 'another place').replace(/^for /i, ''); set({ arrs: [...s.arrs, { id, title: `for ${short}`, short: short.charAt(0).toUpperCase() + short.slice(1), kit: arr.kit }], at: id, screen: 'edit' }, 'New arrangement added'); setAdding(false); setName(''); }} /></Reveal> : <Btn kind="plain" wide={false} label="Write another arrangement" onPress={() => setAdding(true)} />}
      {s.keep ? null : (
        <><Gap h={24} /><T v="title">Coming up</T><Gap h={4} />
          {workoutsIn(back ? 12 : 1, back ? 17 : 10).slice(1).map(({ day, workout: w }) => { const id = s.week && day >= 7 ? s.week : w.place; return <Tap key={day} label={`${dayDate(day)}, ${w.name}`} onPress={() => set({ keep: { workout: s.workout, at: s.at }, workout: w.id, at: id, screen: 'open' })} testID={`v7-day-${day}`}><View style={[css.row, css.next]}><View style={css.fill}><T v="strong">{w.name}</T><T c={look.soft}>{`${dayDate(day)}, ${s.arrs.find((one) => one.id === id)?.title ?? ''}`}</T></View><Icon name="chevron-right" size={20} color={look.soft} /></View></Tap>; })}
          {back ? null : <><Gap h={14} /><T c={look.soft}>Away next week? Open all of it one way.</T><Gap h={8} /><Wrap><Choice label="As usual" on={s.week === null} onPress={() => set({ week: null }, 'Next week as usual')} /><Choice label="For an empty room" on={s.week === 'room'} onPress={() => set({ week: 'room' }, 'Next week opens for an empty room')} /></Wrap></>}</>
      )}
    </Page>
  );
}
const css = StyleSheet.create({ fill: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, turn: { flexDirection: 'row', alignItems: 'center', minHeight: 60 }, arrow: { width: 48, alignItems: 'center' }, marks: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 6 }, mark: { width: 22, height: 3, borderRadius: 2 }, slot: { minHeight: 68 }, note: { marginTop: 2, marginBottom: 8 }, next: { paddingVertical: 7 } });
