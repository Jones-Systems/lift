// 4. Standard. A setup you read with the 3D person: each step moves the person to that moment and stops there. It ends with
// five practice reps together. From newspaper explainers, where the picture changes with the paragraph.
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { amount, CHANGES, piece, planMove, pounds, useReading, type State, type VersionProps } from './model';
import { MOMENTS } from './person/props';
import { Person } from './person/Person';
import { k, sp } from './tokens';
import { Arrive, Ask, Button, Offline, Round, Sample, T, Tabs, Tap, Title, Undo, useCalm, useLook, useRoom, Words } from './ui';

const P = piece('hinge'), MOVE = planMove('hinge'), LAST = P.full.length;
const STEPS = ['Stand', 'Soften', 'Hips back', 'Stop', 'Stand up'] as const;
const LABELS = ['standing tall with the bar against the thighs', 'standing with soft knees', 'with the hips going back', 'at the lowest point, back long', 'standing tall again'] as const;
type Phase = 'move' | 'read' | 'try' | 'after';
type Start = { phase: Phase; step?: number; state?: Partial<State>; hidden?: boolean };
const STARTS: Record<string, Start> = {
  read: { phase: 'read', step: 2 }, try: { phase: 'try' }, after: { phase: 'after' }, later: { phase: 'move', state: { place: { hinge: 3 }, changes: [CHANGES.practiceHinge] } }, 'no-3d': { phase: 'read', step: 3, state: { offline: true } }, 'not-for-me': { phase: 'move', hidden: true },
};

export function V04({ initial = '', onScreen }: VersionProps) {
  const start = STARTS[initial] ?? { phase: 'move' }, [state, go] = useReading(start.state), [phase, setPhase] = useState<Phase>(start.phase), [step, setStep] = useState(start.step ?? 0), [turn, setTurn] = useState(0), [reps, setReps] = useState(0), [count, setCount] = useState(0), [unsure, setUnsure] = useState(false), [asking, setAsking] = useState(false), [away, setAway] = useState(!!start.hidden), [live, setLive] = useState(true);
  const room = useRoom(), calm = useCalm(), { color } = useLook(), place = state.place.hinge ?? 0, planned = state.changes.length > 0;
  useEffect(() => onScreen?.(`${phase} ${step}`), [phase, step, onScreen]);
  const onLive = useCallback((x: boolean) => setLive(x), []);
  useEffect(() => { if (phase === 'try' && count >= 5) setPhase('after'); }, [phase, count]);
  const at = phase === 'read' ? MOMENTS[step] : phase === 'move' ? MOMENTS[3] : 0;
  const goTo = (n: number) => { setAsking(false); if (n >= LAST) { go({ type: 'finish', id: 'hinge' }); setPhase('try'); return; } setStep(n); go({ type: 'place', id: 'hinge', at: n }); setPhase('read'); };
  const leave = () => { setPhase('move'); setReps(0); setCount(0); setUnsure(false); };
  const high = Math.round(room.high * (room.large || room.small ? k.stageSmall : k.stage));
  const doing = phase === 'try' && reps > 0 && count < 5;
  return (
    <View style={[s.fill, { backgroundColor: color.paper }]} testID="srd-v4">
      <View style={[s.stage, { height: high + room.top, backgroundColor: color.calm, paddingTop: room.top }]}>
        <Person at={at} go={reps} onRep={setCount} bar={phase === 'move' || phase === 'read'} turn={turn} still={calm} onLive={onLive} style={s.fill} testID="srd-person" label={`3D person ${phase === 'read' ? LABELS[step] : 'doing a hinge'}`} />
        <View style={[s.over, { top: room.top }]} pointerEvents="box-none">
          {phase === 'move' ? <View /> : <Round icon="chevron-left" label="Back" onPress={() => (phase === 'read' && step > 0 ? goTo(step - 1) : leave())} fill="paper" testID="srd-back" />}
          {live ? <Round icon="rotate-ccw" label="Turn the person" onPress={() => setTurn((x) => x + 1)} fill="paper" testID="srd-turn" /> : null}
        </View>
      </View>
      <ScrollView style={s.fill} contentContainerStyle={[s.words, { paddingBottom: phase === 'move' ? sp[8] : room.bottom }]} showsVerticalScrollIndicator={false}>
        {phase === 'move' ? <>
          <T as="note" c="soft">Second in today’s workout</T><Title>{MOVE.name}</Title><T as="body" c="soft">{`${amount(MOVE)} · ${pounds(MOVE)}`}</T>
          {planned ? <View style={s.gap}><Undo onUndo={() => go({ type: 'undo', move: 'hinge' })}>Five practice hinges come first today</Undo></View> : null}
          {away ? <View style={s.gap}><Undo onUndo={() => setAway(false)}>The setup is put away for this movement</Undo></View> : <>
            <T as="read" style={s.gap}>{P.line}</T><Sample minutes={P.minutes} topic="five steps" />
            <View style={s.push} />
            <Button onPress={() => goTo(place)} testID="srd-read">{place > 0 ? `Go on at step ${place + 1}, ${STEPS[place].toLowerCase()}` : 'Set it up with me'}</Button>
            <View style={s.pair}>{place > 0 ? <Words onPress={() => goTo(0)} testID="srd-first">From the start</Words> : null}<Words onPress={() => setAway(true)} c="soft" testID="srd-hide">I know how to hinge</Words></View>
          </>}
        </> : phase === 'read' ? <>
          <View style={s.steps}>
            {STEPS.map((x, i) => <Tap key={x} onPress={() => goTo(i)} label={`Step ${i + 1}, ${x}`} on={i === step} style={s.step} testID={`srd-step-${i}`}><View style={[s.stroke, { backgroundColor: color[i <= step ? 'accent' : 'line'] }]} /></Tap>)}
          </View>
          <Arrive key={step} style={s.step1}><T as="title" accessibilityRole="header">{STEPS[step]}</T><T as="read">{P.full[step]}</T></Arrive>
          {live ? null : state.offline ? <Offline>Offline. The words are all here; the moving person needs a connection the first time.</Offline> : <T as="note" c="soft">The moving person can’t be shown on this device, so here are pictures.</T>}
          {asking ? <View style={s.gap}><Ask first={['Is a hinge the same as a squat?', 'What if my back hurts?']} offline={state.offline} /></View> : null}
          <View style={s.push} />
          <View style={s.pair}><Words onPress={() => setAsking((a) => !a)} testID="srd-ask-open">{asking ? 'Close question' : 'Ask about this step'}</Words></View>
          <Button onPress={() => goTo(step + 1)} testID="srd-next">{step === LAST - 1 ? 'Try it' : `Next: ${STEPS[step + 1].toLowerCase()}`}</Button>
        </> : phase === 'try' ? <>
          <Title>{doing ? (count ? `${count} of 5` : 'Go down slowly') : 'Five slow ones, no weight'}</Title>
          <T as="read">{doing ? ['Hips back, back long.', 'Knees stay where they are.', 'Stop at the stretch.', 'Push the floor away.', 'Stand tall.'][count] : live ? 'Stand up and put the phone where you can see it. The person does them with you, at an easy pace.' : 'Stand up and do five at an easy pace. Tap when you are done.'}</T>
          <T as="note" c="soft">If anything hurts, stop and leave the movement out today.</T>
          <View style={s.push} />
          {doing ? <Button tone="quiet" onPress={() => { setReps(0); setCount(0); }} testID="srd-stop">Stop here</Button> : live ? <Button onPress={() => { setCount(0); setReps((r) => r + 1); }} testID="srd-go">Start the five</Button> : null}
          {doing ? <Words onPress={() => setPhase('after')} testID="srd-did">I’m done</Words> : live ? <Words onPress={() => setPhase('after')} testID="srd-did">I did them on my own</Words> : <Button onPress={() => setPhase('after')} testID="srd-did">Done</Button>}
        </> : <>
          <Title>{unsure ? 'Which part felt off?' : 'How did that go?'}</Title>
          {unsure ? <View style={s.which}>{STEPS.map((x, i) => <Tap key={x} onPress={() => { setUnsure(false); goTo(i); }} fill="quiet" style={s.part} testID={`srd-part-${i}`}><T as="strong">{x}</T></Tap>)}</View>
            : <><View style={s.pairWide}><Button tone="quiet" onPress={leave} testID="srd-good" style={s.fill}>It made sense</Button><Button tone="quiet" onPress={() => setUnsure(true)} testID="srd-unsure" style={s.fill}>Not sure yet</Button></View>
              <T as="body" style={s.gap}>You can also start today’s Romanian deadlift with five of these, before you pick up the bar.</T>
              {planned ? <Undo onUndo={() => go({ type: 'undo', move: 'hinge' })}>Added before your first set today</Undo> : <Button onPress={() => go({ type: 'change', change: CHANGES.practiceHinge })} testID="srd-add">Add five before the first set</Button>}</>}
          <View style={s.push} /><Words onPress={leave} testID="srd-leave">Back to the movement</Words>
        </>}
      </ScrollView>
      {phase === 'move' ? <Tabs on="plan" /> : null}
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, stage: { overflow: 'hidden' }, over: { position: 'absolute', left: sp[0], right: sp[0], flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: sp[14], paddingTop: sp[8] },
  words: { flexGrow: 1, paddingHorizontal: k.gutter, paddingTop: sp[16], gap: sp[8] }, gap: { marginTop: sp[8] }, push: { flexGrow: 1, minHeight: sp[8] }, pair: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -sp[12] }, pairWide: { flexDirection: 'row', gap: sp[10] },
  steps: { flexDirection: 'row', gap: sp[6], marginTop: -sp[14] }, step: { flex: 1, minWidth: sp[0] }, stroke: { height: k.bar - 2, borderRadius: k.bar }, step1: { gap: sp[6], marginTop: -sp[8] },
  which: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] }, part: { paddingHorizontal: sp[16] },
});
