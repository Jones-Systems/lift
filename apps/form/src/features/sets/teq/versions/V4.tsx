// 4. Standard. Today starts from the things, not the plan: tap what's in front of you and the workouts that fit come up, closest
// to the plan first. Learned from cook-with-what-you-have recipe finders, including "you're one thing short".
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { BAND, fit, FLOOR, gain, GYM, HOME, names, pairsText, PRESS, RACK, tally, THING_IDS, THINGS, WEEK, weekTruth, type Kit, type Thing, type Workout } from '../data';
import { Back, Btn, Choice, Gap, Page, Reveal, Stepper, T, Tabs, Tap, Undo, useLarge, useLook, useScreen, useUndo, Wrap, type TabId, type VersionProps } from '../look';
import { MoveList, OtherTab, PairPicker, Run } from '../shell';

type S = { step: 'here' | 'workout' | 'run' | 'new'; kit: Kit; home: Kit; pick: string; got: string | null };
const EMPTY: Kit = { has: {}, pairs: [] }, SOME: Kit = { has: { dumbbells: true, chair: true }, pairs: [5, 10, 15, 20] };
const START: S = { step: 'here', kit: HOME.kit, home: HOME.kit, pick: PRESS.id, got: null };
const OPEN: Record<string, Partial<S>> = { some: { kit: SOME }, empty: { kit: EMPTY }, workout: { step: 'workout', kit: SOME }, new: { step: 'new' } };
const ALL: readonly Workout[] = [PRESS, ...WEEK.filter((one) => one.id !== PRESS.id), BAND, FLOOR];
const WISH: readonly { id: string; name: string; add: { thing?: Thing; pair?: number } }[] = [
  { id: 'p40', name: 'A 40 lb pair', add: { pair: 40 } }, { id: 'bench', name: 'A flat bench', add: { thing: 'bench' } }, { id: 'band', name: 'A long band', add: { thing: 'band' } }, { id: 'p20', name: 'A 20 lb pair', add: { pair: 20 } },
];
const small = (one: Workout) => one.id === FLOOR.id || one.id === BAND.id;

export function V4({ state, onScreen }: VersionProps) {
  const look = useLook(), large = useLarge(), { s, set, undo, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) }), [tab, setTab] = useState<TabId>('today'), [rack, setRack] = useState(state === 'some'), [weigh, setWeigh] = useState(false);
  useScreen(`${s.step}-${tab}`, onScreen);
  const go = (next: TabId) => { setTab(next); if (next === 'today') set({ step: 'here' }); };
  if (tab !== 'today') return <OtherTab tab={tab} go={go} work={{ name: PRESS.name, minutes: PRESS.minutes, fits: fit(PRESS, s.kit), kit: s.kit, at: s.kit === s.home ? 'at home' : 'with what’s here', away: s.kit !== s.home }} places={[{ ...HOME, kit: s.home }, GYM]} link={tab === 'progress' ? 'What would one new thing change?' : 'Use what’s here'} onLink={() => { setTab('today'); set({ step: tab === 'progress' ? 'new' : 'here' }); }} say="Tap what you can see around you, and I’ll put the closest workouts first." />;
  const workout = ALL.find((one) => one.id === s.pick) ?? PRESS, fits = fit(workout, s.kit), top = s.kit.pairs[s.kit.pairs.length - 1] ?? 20, atHome = s.kit === s.home;
  if (s.step === 'run') return <Run name={workout.name} fits={fits} kit={s.kit} where={atHome ? 'at home' : 'with what’s here'} away={!atHome} onClose={() => set({ step: 'here' })} onScreen={onScreen} />;

  if (s.step === 'workout') {
    return (
      <Page id={`workout-${workout.id}`} top={<Back label="Today" onPress={() => set({ step: 'here' })} />} dock={<Btn label="Start" onPress={() => set({ step: 'run' })} testID="v4-start" />}>
        <Gap h={8} /><T v="display" header>{workout.name}</T><Gap h={8} /><T c={look.soft}>{small(workout) ? `${workout.minutes} minutes. Made for days without much around.` : weekTruth(tally(fits), 'day')}</T><Gap h={14} /><MoveList fits={fits} />
      </Page>
    );
  }
  if (s.step === 'new') {
    const list = WISH.map((one) => ({ ...one, ...gain(s.home, one.add) })).sort((a, b) => b.names.length - a.names.length);
    return (
      <Page id="new" top={<Back label="Progress" onPress={() => { set({ step: 'here' }); setTab('progress'); }} />}>
        <Gap h={8} /><T v="display" header>One new thing at home</T><Gap h={8} /><T c={look.soft}>Worked out from your own three workouts. Nothing is for sale here, and your plan works as it is.</T><Undo text={last} onUndo={() => undo({ step: 'new' })} /><Gap h={14} />
        {list.map((one, i) => {
          const have = one.add.pair ? s.home.pairs.includes(one.add.pair) : s.home.has[one.add.thing!] === true;
          return (
            <View key={one.id} style={css.wish}>
              <T v={i === 0 && !have ? 'title' : 'strong'}>{one.name}</T>
              <T c={look.soft}>{have ? 'Yours now. The plan already uses it.' : one.names.length ? `Brings these closer to how you do them at the gym: ${names(one.names.map((x) => x.toLowerCase()))}.` : one.add.pair === 20 ? 'Wouldn’t change a movement. It would halve the step from 15 to 25.' : 'Wouldn’t change a movement in your plan.'}</T>
              {have ? null : <Btn kind="plain" wide={false} label="I have one now" onPress={() => set({ home: one.kit, kit: atHome ? one.kit : s.kit, got: one.id }, `${one.name} added to home`)} testID={`v4-got-${one.id}`} />}
            </View>
          );
        })}
        {s.got ? <Reveal><Gap /><T v="title">Legs and back, if you did it at home</T><MoveList fits={fit(WEEK[0], s.home)} /></Reveal> : null}
      </Page>
    );
  }

  /* Today: what's here, and what it makes possible */
  const flip = (thing: Thing) => {
    const on = s.kit.has[thing] !== true;
    if (thing === 'dumbbells') { setRack(true); setWeigh(on); }
    set({ kit: { has: { ...s.kit.has, [thing]: on }, pairs: thing === 'dumbbells' ? (on ? RACK.filter((lb) => lb <= 20) : []) : s.kit.pairs } }, `${THINGS[thing].name} ${on ? 'here' : 'taken off'}`);
  };
  const nothing = !THING_IDS.some((thing) => thing !== 'chair' && s.kit.has[thing] === true);
  // The plan leads whenever something is here. The two small workouts lead only on an empty floor, or with one band.
  const score = (one: Workout) => {
    if (one.id === FLOOR.id) return nothing ? 1 : 0.4;
    if (one.id === BAND.id) return s.kit.has.band && !s.kit.has.dumbbells ? 0.9 : 0.3;
    const c = tally(fit(one, s.kit)); return ((c.same + c.other + c.lighter * 0.6) / c.all) * (nothing ? 0.8 : 1) + (one.id === PRESS.id ? 0.05 : 0);
  };
  const words = (one: Workout) => {
    const c = tally(fit(one, s.kit));
    if (small(one)) return c.same === c.all ? `${one.minutes} minutes, nothing missing` : `${one.minutes} minutes, ${c.all - c.same} done another way`;
    return c.same === c.all ? 'Everything as planned' : [`${c.same + c.other} of ${c.all} close to plan`, c.lighter ? `${c.lighter} lighter` : '', c.wait ? `${c.wait} left out` : ''].filter(Boolean).join(', ');
  };
  const ranked = [...ALL].sort((a, b) => score(b) - score(a) || ALL.indexOf(a) - ALL.indexOf(b)), first = ranked[0], rest = ranked.slice(1, 4);
  const short = THING_IDS.filter((thing) => s.kit.has[thing] !== true).map((thing) => ({ thing, ...gain(s.kit, thing === 'dumbbells' ? { thing, pair: 20 } : { thing }, [PRESS]) })).filter((one) => one.names.length).sort((a, b) => b.names.length - a.names.length)[0];
  return (
    <Page id="here" tabs={<Tabs at="today" onGo={go} />} dock={<Btn label="Open this workout" onPress={() => set({ step: 'workout', pick: first.id })} testID="v4-open" />}>
      <View style={large ? undefined : css.head}><T c={look.soft} style={large ? undefined : css.fill}>Thursday 7 January</T><Tap label={atHome ? 'Not at home' : 'Same as home'} onPress={() => { setRack(false); setWeigh(false); set({ kit: atHome ? EMPTY : s.home }, atHome ? 'Starting from nothing' : 'Same as home'); }} testID="v4-clear"><T v="strong" c={look.accent}>{atHome ? 'Not at home' : 'Same as home'}</T></Tap></View>
      <T v="display" header>{atHome ? 'What you have' : nothing ? 'What can you see?' : 'What’s here'}</T><Gap h={12} />
      <Wrap>{THING_IDS.map((thing) => <Choice key={thing} role="checkbox" label={THINGS[thing].name} on={s.kit.has[thing] === true} onPress={() => flip(thing)} />)}</Wrap>
      {s.kit.has.dumbbells ? (
        <Reveal><View style={css.row}><T style={css.fill}>{`Weights: ${pairsText(s.kit.pairs)}`}</T><Tap label="Change the weights" on={weigh} onPress={() => setWeigh(!weigh)} testID="v4-weigh"><T v="strong" c={look.accent}>{weigh ? 'Done' : 'Change'}</T></Tap></View>
          {weigh ? <Reveal>{rack ? <Stepper label="Heaviest pair" value={top} text={`up to ${top} lb`} min={top <= 5} max={top >= 50} onMinus={() => set({ kit: { ...s.kit, pairs: RACK.filter((lb) => lb <= top - 5) } })} onPlus={() => set({ kit: { ...s.kit, pairs: RACK.filter((lb) => lb <= top + 5) } })} /> : <PairPicker kit={s.kit} onChange={(kit, text) => set({ kit }, text)} />}
            <Btn kind="plain" wide={false} label={rack ? 'Only a few pairs' : 'It’s a whole rack'} onPress={() => { setRack(!rack); if (!rack) set({ kit: { ...s.kit, pairs: RACK.filter((lb) => lb <= top) } }); }} /></Reveal> : null}</Reveal>
      ) : null}
      <Undo text={last} onUndo={() => undo({ step: 'here' })} /><Gap h={12} />
      <Reveal key={first.id}>
        <Tap label={`${first.name}, ${words(first)}`} onPress={() => set({ step: 'workout', pick: first.id })} testID="v4-first" style={[css.first, { backgroundColor: look.tint }]}>
          <T c={look.soft}>{first.id === PRESS.id ? 'Today’s plan' : nothing ? 'With nothing at all' : 'Fits best here'}</T><T v="title">{first.name}</T><T>{words(first)}</T>
        </Tap>
      </Reveal>
      {short ? <><Gap h={12} /><Tap label={`${THINGS[short.thing].name} would help. I see one`} onPress={() => flip(short.thing)}><View style={css.row}><View style={css.fill}><T v="strong">{`${short.thing === 'dumbbells' ? 'Are there' : 'Is there'} ${THINGS[short.thing].ask}?`}</T><T v="small" c={look.soft}>{`Today’s plan would get back ${names(short.names.map((x) => x.toLowerCase()))}.`}</T></View><Icon name="plus" size={22} color={look.accent} /></View></Tap></> : null}
      <Gap h={14} /><T v="title">Also possible</T>
      {rest.map((one) => <Tap key={one.id} label={`${one.name}, ${words(one)}`} onPress={() => set({ step: 'workout', pick: one.id })}><View style={css.row}><View style={css.fill}><T v="strong">{one.name}</T><T v="small" c={look.soft}>{words(one)}</T></View><Icon name="chevron-right" size={20} color={look.soft} /></View></Tap>)}
      <Gap h={12} /><T v="small" c={look.soft}>{atHome ? 'Thinking of something new for home? You’ll find what it would change under Progress.' : 'This is for today only. Your plan stays as it is.'}</T>
    </Page>
  );
}
const css = StyleSheet.create({ fill: { flex: 1 }, head: { flexDirection: 'row', alignItems: 'center', gap: 12 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 4 }, first: { borderRadius: 26, paddingHorizontal: 22, paddingVertical: 18, gap: 4 }, wish: { marginBottom: 14, gap: 3 } });
