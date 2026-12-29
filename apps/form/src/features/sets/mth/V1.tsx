// 1. Standard. Ask in the middle of a set. The question takes the place of the picture; the set, rep, weight and log controls
// below never move. The first trainer who is free answers, and the workout goes on around the wait.
// Learned from asking at a pharmacy counter: one short question, whoever is free, no appointment.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { MoveId } from '../../../variants/d/moves';
import { ADVICE, example, MOVE, NEEDS, needOf, planNow, trainerOf, useAsk, wayOf, WAYS, type Ask } from './data';
import { Btn, By, Checks, Chip, Credit, Enter, Field, Fold, Grow, H, Hurts, Later, Line, Lnk, Pair, Screen, Shares, Stepper, T, Tag, Undo, useNav, usePhone, useRoomy, useStage, V } from './kit';
import { Person } from './Person';
import { useSkin } from './skin';
import { Thumb } from './Still';
import { px, sp } from './tokens';

export const states = ['set', 'ask', 'terms', 'waiting', 'answer', 'used', 'unhappy', 'nobody', 'hurts', 'today'] as const;
type At = (typeof states)[number];
const begin = (at?: string): Partial<Ask> => at === 'waiting' ? { need: 'back', who: 'a', agreed: 6, status: 'booked' } : at === 'answer' || at === 'unhappy' ? { need: 'back', who: 'a', agreed: 6, status: 'answered' }
  : at === 'used' || at === 'today' ? { need: 'back', who: 'a', agreed: 6, status: 'answered', kept: ['cue'] } : at === 'terms' || at === 'nobody' ? { need: 'back', who: 'a' } : {};
const CALF = { id: 'calf-raise' as MoveId, name: 'Calf raise', cue: 'Rise, pause, lower.', kg: 8, reps: 12 };

export function V1({ start }: { start?: string }) {
  const nav = useNav<At>('set', states, start), api = useAsk(begin(start)), [a, act] = api, skin = useSkin(), { calm, tall } = usePhone(), high = useStage(tall ? 0.49 : 0.47);
  const [first, setFirst] = useState<'hinge' | 'calf'>('hinge'), [done, setDone] = useState({ hinge: 0, calf: 0 }), [reps, setReps] = useState<number>(MOVE.reps), [kg, setKg] = useState<number>(MOVE.kg), [ways, setWays] = useState(false);
  const plan = planNow(a), calf = first === 'calf', name = calf ? CALF.name : MOVE.name, cue = calf ? CALF.cue : plan.cue, count = calf ? done.calf : done.hinge, over = count >= MOVE.sets, person = trainerOf(a.who), advice = ADVICE[a.need ?? 'back'], way = wayOf(a.way);
  /** With large words a question needs more room: it covers the name and cue, never the controls. */
  const cover = useRoomy() && !['set', 'used'].includes(nav.at), roomy = useRoomy();
  const swap = (to: 'hinge' | 'calf') => { setFirst(to); setReps(to === 'calf' ? CALF.reps : MOVE.reps); setKg(to === 'calf' ? CALF.kg : MOVE.kg); };
  const send = () => { act({ type: 'agree' }); act({ type: 'book' }); nav.land('waiting'); };

  if (nav.at === 'today') return (
    <Screen name="today" tabs="today" onTab={(id) => { if (id === 'workout') nav.go('set'); }}>
      <V g={5}>
        <T k="title" head style={s.topGap}>Friday</T>
        <V g={1}><T k="head" head>Full-body strength</T><T k="small" c="soft">35 min · 11 sets</T></V>
        <V g={1}>
          <Line left={<Thumb move="romanian-deadlift" size={px.thumbSmall} />} title={MOVE.name} detail={plan.from.cue ? `${plan.cue} From ${person.name}` : plan.cue} onPress={() => nav.go('used')} id="to-hinge" />
          <Line left={<Thumb move="back-squat" size={px.thumbSmall} />} title="Back squat" detail="Sit between your feet." />
          <Line left={<Thumb move="bent-over-row" size={px.thumbSmall} />} title="Bent-over row" detail="Pull toward your belly." />
        </V>
        <Btn label="Start workout" onPress={() => nav.go('used')} />
        <V g={1}>
          <By who={person.id} note="A person. Answered you on Wednesday" />
          <T k="small" c="soft">{`You can ask ${person.name} about this answer until tonight. After that, a new question starts.`}</T>
          <Lnk label="Read it again" onPress={() => nav.go('answer')} />
        </V>
      </V>
    </Screen>
  );

  const stage = (at: number, moving: boolean) => <Person room={skin.quiet} label={`A 3D person doing a ${name.toLowerCase()}`} move={calf ? CALF.id : 'romanian-deadlift'} playing={moving && !calm} at={calm ? 0.5 : at} zoom={tall ? 0.86 : 0.7} style={roomy ? s.above : s.fill} />;
  const strip = nav.at === 'waiting' ? 'Trainer A has your question' : null;
  const panel = (inside: React.ReactNode) => <ScrollView style={[s.fill, { backgroundColor: skin.person }]} contentContainerStyle={[s.panel, { paddingHorizontal: skin.gutter }]} showsVerticalScrollIndicator={false}><Enter key={nav.at}>{inside}</Enter></ScrollView>;

  return (
    <Screen name="set" still pad={false} crown={['set', 'used', 'waiting'].includes(nav.at) ? skin.quiet : skin.person} tabs="workout" onTab={(id) => { if (id === 'today') nav.go('today'); }}>
      <View style={[s.stage, roomy ? s.fill : { height: high }, { backgroundColor: skin.quiet }]}>
        {nav.at === 'set' || nav.at === 'used' || nav.at === 'waiting' ? (
          <>
            {/* With large words the person stands above the button, or makes way where only half of them would show. */}
            {roomy && (!tall || nav.at === 'waiting') ? null : stage(0, true)}
            <View style={[s.over, { paddingHorizontal: skin.gutter }]} pointerEvents="box-none">
              <Grow />
              {strip ? (
                <Enter style={[s.strip, { backgroundColor: skin.raised, borderRadius: skin.radius }]}>
                  <By who={person.id} note="A person. Reading it now" size={px.discSmall} right={<Lnk label="Cancel" onPress={() => { act({ type: 'cancel' }); nav.land('set'); }} />} />
                  {calf ? <H g={2}><T k="small" c="soft" style={s.grow}>Calf raises first. This waits for the answer.</T><Lnk label="Undo" onPress={() => swap('hinge')} id="undo-swap" /></H> : <Lnk label="Do calf raises while you wait" onPress={() => swap('calf')} id="calf-first" />}
                  <View style={s.wait}><Later label="the answer arrives" onPress={() => { act({ type: 'answer' }); swap('hinge'); nav.land('answer'); }} /></View>
                </Enter>
              ) : null}
              {nav.at === 'set' ? <Chip fill={skin.raised} role="button" icon="user-round" label="Not sure? Ask a person" onPress={() => nav.go('ask')} id="ask" /> : null}
              {nav.at === 'used' ? <Chip fill={skin.raised} role="button" label={roomy && !tall ? 'Ask again, free' : `Ask ${person.name} again, free`} onPress={() => nav.go('unhappy')} id="again" /> : null}
            </View>
          </>
        ) : null}
        {nav.at === 'ask' ? panel(
          <V g={3}>
            <H between><T k="head" head style={s.grow}>What are you unsure about?</T><Lnk label="Close" onPress={() => nav.land('set')} /></H>
            <H g={2} wrap>{NEEDS.map((n) => <Chip key={n.id} fill={skin.raised} label={tall ? n.label : n.short} on={a.need === n.id} onPress={() => { act({ type: 'set', patch: { need: n.id, who: 'a' } }); nav.go('terms'); }} id={`need-${n.id}`} />)}</H>
            <Lnk label="Something hurts" onPress={() => nav.go('hurts')} />
          </V>) : null}
        {nav.at === 'hurts' ? panel(<Hurts onBack={() => nav.land('ask')} />) : null}
        {nav.at === 'terms' ? panel(
          <V g={2}>
            <H between top><V style={s.grow}><T k="head" head>{needOf(a.need).label}</T><T k="small" c="soft">The first trainer who is free answers. A person, not the app.</T></V><Lnk label="Back" onPress={() => nav.land('ask')} id="panel-back" /></H>
            {ways ? <V>{WAYS.map((w) => <Line key={w.id} title={`${w.name} · ${example(w.price)}`} detail={`${w.what}. ${w.when}`} on={a.way === w.id} onPress={() => { act({ type: 'set', patch: { way: w.id } }); setWays(false); }} id={`way-${w.id}`} />)}</V>
              : <Line title={`${way.name} · ${example(way.price)}`} detail={`${way.when}. You pay only once they have answered`} right={<Lnk label="Change" onPress={() => setWays(true)} id="change-way" />} />}
            <Btn label={`Ask for ${example(way.price)}`} small onPress={send} id="send" style={s.full} />
            <Fold label="What they see and who they are">
              <V g={3}><Shares api={api} ids={['sets', 'note', 'history']} /><Checks version={1} /></V>
            </Fold>
            <Lnk label="What if nobody is free?" onPress={() => nav.go('nobody')} />
          </V>) : null}
        {nav.at === 'nobody' ? panel(
          <V g={3}>
            <T k="head" head>No trainer is free right now</T><T>Your set can wait. Choose what suits you.</T>
            <Line title="Leave the question for tonight" detail="Skip this movement today. Pay only if they answer" onPress={() => { send(); swap('calf'); }} id="tonight" />
            <Line title="Do calf raises first" detail="You know them. This movement waits" onPress={() => { swap('calf'); nav.land('set'); }} id="instead" />
            <Fold label="Go through it with Form’s coach" id="coach"><V g={2}><By who="app" note="The app, not a person. Free" size={px.discSmall} /><T>Stand a hand’s width from a wall, facing away. Reach back with your hips until they touch it. That is the whole bend.</T><Lnk label="Back to my set" onPress={() => nav.land('set')} id="coach-done" /></V></Fold>
          </V>) : null}
        {nav.at === 'answer' ? panel(
          <V g={3}>
            <By who={person.id} right={<Tag fill={skin.raised}>Sample</Tag>} /><T>{advice.say}</T>
            <H g={2} wrap><Btn small label="Use as my cue" onPress={() => { act({ type: 'keep', id: 'cue' }); nav.land('used'); }} /><Btn small kind="plain" label="Didn’t help" onPress={() => nav.go('unhappy')} id="no-help" /></H>
            {tall ? <Person room={skin.person} label={`The moment ${person.name} means`} at={advice.at} style={s.moment} /> : null}
          </V>) : null}
        {nav.at === 'unhappy' ? panel(
          <V g={2}>
            <H between><T k="head" head style={s.grow}>What would help?</T><Lnk label="Back" onPress={() => nav.land(a.kept.length ? 'used' : 'answer')} id="panel-back" /></H>
            <Field placeholder={`Ask ${person.name} once more, free`} onSend={() => { act({ type: 'reset', to: { need: a.need, who: person.id, agreed: 0, status: 'booked', shares: a.shares } }); nav.land('waiting'); }} id="once-more" />
            <Line title="Let someone else answer" detail="Free. They see your question, not the first answer" onPress={() => { act({ type: 'swap' }); act({ type: 'agree', price: 0 }); act({ type: 'book' }); nav.land('waiting'); }} id="someone-else" />
            <Line title="Money back" detail="No reason needed" onPress={() => { act({ type: 'cancel' }); nav.land('set'); }} id="refund" />
          </V>) : null}
      </View>
      <View style={[s.controls, roomy ? null : s.fill, { paddingHorizontal: skin.gutter }]}>
        {cover ? null : <><T k="title" head lines={1}>{name}</T><T testID="cue">{cue}</T></>}
        {cover ? null : nav.at === 'used' && a.undo ? <Undo api={api} onUndo={() => nav.land('answer')} /> : a.status === 'cancelled' && a.undo ? <Undo api={api} onUndo={() => nav.land('waiting')} /> : <T k="small" c="soft">{over ? 'All 3 sets logged' : `Set ${count + 1} of 3 · ${!calf && plan.from.cue ? `cue from ${person.name}, a person` : 'aim for 8–10'}`}</T>}
        {cover ? null : <Grow />}
        <Pair g={roomy ? 1 : 4}><Stepper id="reps" unit="reps" value={reps} onStep={(by) => setReps((n) => Math.max(1, n + by))} /><Stepper id="kg" unit="kg" value={kg} onStep={(by) => setKg((n) => Math.max(0, n + by * 2))} /></Pair>
        <Btn label={over ? (calf ? 'Back to the deadlift' : 'Next movement') : 'Log set'} icon={over ? undefined : 'check'} id="log" onPress={() => { if (over) swap(calf ? 'hinge' : 'calf'); else setDone({ ...done, [first]: count + 1 }); }} style={s.log} />
      </View>
      {tall && !roomy ? <View style={{ paddingHorizontal: skin.gutter }}><Credit /></View> : null}
    </Screen>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, above: { ...StyleSheet.absoluteFill, bottom: sp(28) }, full: { alignSelf: 'stretch' }, grow: { flex: 1 }, topGap: { paddingTop: sp(4) }, stage: { overflow: 'hidden', borderBottomLeftRadius: px.corner, borderBottomRightRadius: px.corner },
  over: { ...StyleSheet.absoluteFill, paddingVertical: sp(3), alignItems: 'flex-start', gap: sp(2) }, strip: { alignSelf: 'stretch', paddingHorizontal: sp(4), paddingTop: sp(2) },
  panel: { paddingVertical: sp(4) }, moment: { height: px.stageLeast }, controls: { paddingTop: sp(3), gap: sp(1) }, wait: { paddingBottom: sp(3) }, log: { marginTop: sp(3) },
});
