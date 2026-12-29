// 1. Standard. No equipment list, ever: at the start of a workout the app asks "Can you do this here?", only about what it
// still needs, and the workout fills in underneath. Learned from interviews that skip questions already answered.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { fit, GYM, HOME, HOTEL_GYM, LEGS, MOVES, nextQuestion, names, plannedText, RACK, tally, THINGS, weekTruth, type Kit, type Thing } from '../data';
import { Back, Btn, Choice, Field, Gap, Page, Reveal, T, Tabs, Tap, Undo, useLook, useScreen, useUndo, Wrap, type TabId, type VersionProps } from '../look';
import { MoveLine, MoveList, OtherTab, Run } from '../shell';

type Step = 'today' | 'ask' | 'ready' | 'run';
type S = { step: Step; kit: Kit; heaviest: boolean; later: readonly string[]; saved: string | null; back: boolean };
const NONE: Kit = { has: {}, pairs: [] };
const START: S = { step: 'today', kit: NONE, heaviest: false, later: [], saved: null, back: false };
const OPEN: Record<string, Partial<S>> = {
  ask: { step: 'ask' }, ready: { step: 'ready', kit: HOTEL_GYM.kit }, empty: { step: 'ready', kit: { has: { dumbbells: false, barbell: false, cable: false, band: false }, pairs: [] } },
  back: { back: true, saved: 'Hotel near the station', kit: HOTEL_GYM.kit },
};

export function V1({ state, onScreen }: VersionProps) {
  const look = useLook(), { s, set, undo, last } = useUndo<S>({ ...START, ...(OPEN[state ?? ''] ?? {}) }), [tab, setTab] = useState<TabId>('today'), [name, setName] = useState('');
  useScreen(`${s.step}-${tab}`, onScreen);
  const ask = nextQuestion(LEGS, s.kit), fits = fit(LEGS, s.kit), ordered = [...fits.filter((one) => !s.later.includes(one.slot.id)), ...fits.filter((one) => s.later.includes(one.slot.id))];
  const go = (next: TabId) => { setTab(next); set({ step: 'today' }); };
  if (tab !== 'today') return <OtherTab tab={tab} go={go} day={8} work={Object.keys(s.kit.has).length ? { name: LEGS.name, minutes: LEGS.minutes, fits: ordered, kit: s.kit, at: s.kit === GYM.kit ? 'at the gym' : s.saved ?? 'with what’s here', away: s.kit !== GYM.kit } : undefined} places={[HOME, GYM]} link="Start somewhere new" onLink={() => { setTab('today'); set({ step: 'ask', kit: NONE, later: [] }); }} say="You don’t need to list anything. Start your workout where you are, and I’ll ask about two or three things as they come up." />;
  if (s.step === 'run') return <Run name={LEGS.name} fits={ordered} kit={s.kit} where={s.saved ?? 'away'} away onClose={() => set({ step: 'today', back: s.saved !== null })} onScreen={onScreen} />;

  /* Today */
  if (s.step === 'today') {
    return (
      <Page id={`today-${s.back}`} tabs={<Tabs at="today" onGo={go} />} dock={s.back ? <><Btn label="Same as last time" onPress={() => set({ step: 'ready' })} testID="v1-same" /><Btn kind="plain" label="Something’s different" onPress={() => set({ step: 'ask', kit: NONE, later: [] })} /></> : <><Btn label="Yes, at the gym" onPress={() => set({ step: 'ready', kit: GYM.kit })} /><Btn kind="soft" label="No, somewhere else" onPress={() => set({ step: 'ask', kit: NONE, later: [] })} testID="v1-else" /></>}>
        <Gap h={10} /><T c={look.soft}>{s.back ? 'Tuesday 19 January' : 'Tuesday 12 January'}</T><Gap h={26} /><T v="hero" header>{s.back ? `At ${s.saved} again?` : 'Are you at the gym?'}</T><Gap h={14} />
        <T v="lead">{s.back ? 'Then today is ready, with what you found there last week.' : 'It’s Tuesday, so legs and back is planned for there.'}</T><Gap h={26} />
        <T v="title">Legs and back</T><Gap h={6} /><T c={look.soft}>{`${LEGS.minutes} minutes. ${(s.back ? fits : fit(LEGS, GYM.kit)).map((one, i) => (i ? one.move!.name.toLowerCase() : one.move!.name)).join(', ')}.`}</T><Gap h={12} />
        <T c={look.soft}>{s.back ? weekTruth(tally(fits), 'day') : 'Somewhere else? You’ll get two or three short questions, only about what this workout needs.'}</T>
      </Page>
    );
  }

  /* The one question that settles the most */
  if (s.step === 'ask' && (ask || s.heaviest)) {
    const answer = (thing: Thing, yes: boolean) => {
      const kit: Kit = { has: { ...s.kit.has, [thing]: yes }, pairs: thing === 'dumbbells' && yes ? RACK : s.kit.pairs }, more = nextQuestion(LEGS, kit);
      set({ kit, heaviest: thing === 'dumbbells' && yes, step: more || (thing === 'dumbbells' && yes) ? 'ask' : 'ready' }, `${THINGS[thing].name}: ${yes ? 'here' : 'not here'}`);
    };
    const weigh = (lb: number | null) => { const kit: Kit = { ...s.kit, pairs: lb ? RACK.filter((x) => x <= lb) : [5, 10, 15] }; set({ kit, heaviest: false, step: nextQuestion(LEGS, kit) ? 'ask' : 'ready' }, lb ? `Heaviest is ${lb} lb` : 'Heaviest not known, 15 lb assumed'); };
    const settled = LEGS.slots.filter((slot) => !(s.heaviest ? MOVES[slot.move].needs.includes('dumbbells') || nextQuestion({ ...LEGS, slots: [slot] }, s.kit) : nextQuestion({ ...LEGS, slots: [slot] }, s.kit)));
    const first = ask?.slots[0], thing = ask?.thing;
    return (
      <Page id={`ask-${thing}-${s.heaviest}`} color={look.deep} top={<Back label="Today" onPress={() => set({ step: 'today' })} right={<T v="small" c={look.onDeepSoft}>{`${settled.length} of ${LEGS.slots.length} settled`}</T>} />}
        dock={s.heaviest ? <Wrap>{[10, 20, 30, 40, 50].map((lb) => <Choice key={lb} deep on={false} label={`${lb} lb`} onPress={() => weigh(lb)} />)}<Choice deep on={false} label="I can’t tell" onPress={() => weigh(null)} /></Wrap> : (
          <><Btn label="Yes, it’s here" onPress={() => answer(thing!, true)} testID="v1-yes" />
            <View style={css.two}><Btn kind="onDeep" label="Not here" onPress={() => answer(thing!, false)} style={css.half} testID="v1-no" /><Btn kind="onDeep" label="Here, but taken" onPress={() => { const kit: Kit = { has: { ...s.kit.has, [thing!]: true }, pairs: thing === 'dumbbells' ? RACK : s.kit.pairs }; set({ kit, later: [...s.later, ...ask!.slots.map((slot) => slot.id)], heaviest: thing === 'dumbbells', step: nextQuestion(LEGS, kit) || thing === 'dumbbells' ? 'ask' : 'ready' }, `${THINGS[thing!].name}: later, when it’s free`); }} style={css.half} testID="v1-taken" /></View></>
        )}>
        <Reveal key={`${thing}-${s.heaviest}`}>
          <Gap h={22} /><T v="lead" c={look.onDeepSoft}>{s.heaviest ? 'You found dumbbells.' : 'Can you do this here?'}</T><Gap h={6} />
          <T v="hero" header>{s.heaviest ? 'What’s the heaviest pair?' : MOVES[first!.move].name}</T><Gap h={10} />
          <T v="lead">{s.heaviest ? 'A rough look is fine. You can change the weight while you train.' : `It needs ${THINGS[thing!].ask}.${ask!.slots.length > 1 ? ` That also settles ${names(ask!.slots.slice(1).map((slot) => MOVES[slot.move].name.toLowerCase()))}.` : ''}`}</T>
        </Reveal>
        <Gap h={12} /><Undo text={last} onUndo={() => undo()} /><Gap h={10} />
        {LEGS.slots.map((slot) => {
          const one = fits.find((x) => x.slot.id === slot.id)!;
          return settled.includes(slot) ? <Reveal key={`${slot.id}-${one.move?.id}-${one.lb}`}><MoveLine one={one} /></Reveal> : <View key={slot.id} style={css.open}><T v="strong" c={look.onDeepSoft} style={css.name}>{MOVES[slot.move].name}</T><T v="small" c={slot === first || s.heaviest ? look.accent : look.onDeepSoft}>{slot === first || s.heaviest ? 'This one' : 'Not asked yet'}</T></View>;
        })}
      </Page>
    );
  }

  /* Ready */
  const count = tally(fits), nothing = Object.values(s.kit.has).every((x) => x !== true), gym = s.kit === GYM.kit;
  return (
    <Page id="ready" top={<Back label="Today" onPress={() => set({ step: 'today' })} right={gym ? undefined : <Tap label="Ask me again" onPress={() => set({ step: 'ask', kit: NONE, later: [], heaviest: false }, 'Answers cleared')}><T v="strong" c={look.accent}>Ask me again</T></Tap>} />} dock={<Btn label="Start" onPress={() => set({ step: 'run' })} testID="v1-start" />}>
      <Gap h={8} /><T v="display" header>{gym ? 'Ready at the gym' : nothing ? 'A floor and a wall will do' : 'Here’s today, in this room'}</T><Gap h={8} />
      <T c={look.soft}>{gym ? 'Everything as planned.' : weekTruth(count, 'day')}</T><Undo text={last} onUndo={() => undo()} /><Gap h={12} />
      <MoveList fits={ordered} more={(one) => (s.later.includes(one.slot.id) ? <><T v="small">Taken when you looked, so it comes last. If it’s still taken, say so and you’ll get the closest thing.</T><Btn kind="plain" wide={false} label="It’s still taken" onPress={() => { const thing = one.move!.needs[0]; set({ kit: { has: { ...s.kit.has, [thing]: false }, pairs: thing === 'dumbbells' ? [] : s.kit.pairs }, later: s.later.filter((id) => id !== one.slot.id) }, `${THINGS[thing].name}: not today`); }} /></> : null)} />
      {gym ? null : s.saved ? <><Gap /><T c={look.soft}>{`Saved as ${s.saved}. Next time there’s one question instead of ${nothing ? 'four' : 'three'}.`}</T></> : (
        <><Gap h={20} /><T v="title">Coming back here?</T><Gap h={4} /><T c={look.soft}>Give it a name and you won’t be asked again.</T><Gap h={10} />
          <Field label="Name of this place" placeholder="Hotel near the station" value={name} onChange={setName} onDone={() => set({ saved: name.trim() || 'Hotel near the station' }, 'Place saved')} />
          <Btn kind="plain" wide={false} label="Save this place" onPress={() => set({ saved: name.trim() || 'Hotel near the station' }, 'Place saved')} /></>
      )}
    </Page>
  );
}
const css = StyleSheet.create({ two: { flexDirection: 'row', gap: 10, marginTop: 6 }, half: { flex: 1, paddingHorizontal: 10 }, open: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12 }, name: { flex: 1 } });
