// 2. Standard: one minute, tied to something you already do every day. Nothing to plan; the app offers the next step after
// three easy minutes and the person says yes or stay.
import { useEffect, useState } from 'react';
import { easierStep, MOVEMENTS, MOVE_IDS, nextStep, type Feel, type MoveId } from './data';
import { Box, Btn, Choices, Elsewhere, I, More, Review, Rise, Soft, Stage, StopRow, T, Tap, Title, Undo, useEnded, useEnv, useRoomy, useSeconds, type TabId, type VersionProps } from './kit';
import { BeforeStart, CanDo, keptLine, needsPlace, RealTry, useKeep } from './parts';
import { Person } from './person/Person';
import { Still } from './person/Still';

const MOMENTS = [['coffee', 'While the coffee brews'], ['teeth', 'After brushing your teeth'], ['shower', 'Before the shower'], ['lunch', 'Before lunch']] as const;
type Moment = (typeof MOMENTS)[number][0];
type V = 'today' | 'what' | 'when' | 'check' | 'minute' | 'felt' | 'real' | 'can';
type S = { view: V; tab: TabId; move: MoveId | null; when: Moment; step: number; easy: number; minutes: number; done: boolean; skipped: boolean; gap: boolean; kept: string | null; asking: boolean };
const base: S = { view: 'today', tab: 'today', move: 'squat', when: 'coffee', step: 2, easy: 1, minutes: 11, done: false, skipped: false, gap: false, kept: null, asking: false };
const STARTS: Record<string, Partial<S>> = { today: {}, first: { move: null, minutes: 0, easy: 0 }, choose: { view: 'what', move: null, minutes: 0 }, when: { view: 'when' }, minute: { view: 'minute' }, felt: { view: 'felt', easy: 2 }, offer: { easy: 3, done: true }, gap: { gap: true }, real: { view: 'real', step: 4 }, can: { view: 'can', step: 4 }, later: { kept: MOVEMENTS.squat.after[0] } };
const whenWords = (w: Moment) => MOMENTS.find(([id]) => id === w)![1];

function Minute({ move, step, most = 60, onDone, onLeave }: { move: MoveId; step: number; /** Seconds: half a minute after time away. */ most?: number; onDone: () => void; onLeave: () => void }) {
  const { look, short } = useEnv(), roomy = useRoomy(), x = MOVEMENTS[move].steps[step], [ready, setReady] = useState(!needsPlace(move)), [on, setOn] = useState(false), [n] = useSeconds(on, most), part = n < 10 ? 0 : n < most - 8 ? 1 : 2, words = [`Get into place. ${MOVEMENTS[move].place[0]}.`, x.how, 'Stand easy and let it settle.'];
  useEnded(onLeave); useEffect(() => { if (n >= most) onDone(); }, [n, most, onDone]);
  if (!ready) return <BeforeStart move={move} name={x.name} back="Today" onReady={() => setReady(true)} onNot={onLeave} />;
  const clock = <Box row={roomy} g={roomy ? 12 : 0} al="center"><T s={60} f="number" lh={1}>{String(most - n)}</T><Soft>{on ? 'seconds left' : roomy ? 'seconds' : 'seconds, and that’s it'}</Soft></Box>;
  return (
    <Stage bg={look.wash} scroll={false} onBack={onLeave} back="Today" foot={<Box g={2}>{on ? <Btn kind="quiet" label="That’s enough, it counts" onPress={onDone} /> : <Btn label={most < 60 ? 'Start half a minute' : 'Start the minute'} onPress={() => setOn(true)} />}<StopRow /></Box>}>
      <Box flex={1} ju="space-between">{roomy ? clock : null}<Box g={6}><T s={short || roomy ? 28 : 36} f="display" head>{on ? ['Get ready', x.cue, 'And rest'][part] : x.name}</T><T live>{words[on ? part : 1]}</T></Box>
        <Person pose={x.pose} height={short ? 180 : roomy ? 230 : 300} label={x.name} ground={look.wash} />
        {roomy ? null : clock}</Box>
    </Stage>
  );
}

export default function V2({ start }: VersionProps) {
  const { look, short } = useEnv(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = s.move ? MOVEMENTS[s.move] : null, go = (tab: TabId) => keep.set({ tab, view: 'today' });
  if (s.view === 'what') return (
    <Stage onBack={() => keep.set({ view: 'today' })} back="Today"><Title>What would you like to be able to do?</Title>
      <Box mt={14} g={4}>{MOVE_IDS.map((id) => <Tap key={id} label={MOVEMENTS[id].name} onPress={() => keep.set({ move: id, view: 'check' })}><Box row g={14} al="center" min={96}><Box w={96} al="center"><Still pose={MOVEMENTS[id].real} at={id === 'floor' ? 0 : 1} height={id === 'push' ? 60 : 90} /></Box><Box flex={1}><T s={19} f="strong" lh={1.25}>{MOVEMENTS[id].name}</T><Soft s={16}>{MOVEMENTS[id].whys[0]}</Soft></Box></Box></Tap>)}</Box>
    </Stage>
  );
  if (s.view === 'check' && m) return (
    <Stage onBack={() => keep.set({ view: 'what' })}><Title>{m.check.ask}</Title><Box mt={6}><Soft>{m.check.how}</Soft></Box><Person pose={m.check.pose} height={short ? 180 : 260} label={m.check.ask} />
      <Box mt={10} g={8}><Choices of={m.check.answers.map(([l], i) => [i, l] as const)} at={null} onPick={(i) => keep.set(i === 2 ? { view: 'today', move: null } : { view: 'when', step: m.check.answers[i][1], easy: 0 })} /><Review move={m.id} /></Box></Stage>
  );
  if (s.view === 'when') return (
    <Stage onBack={() => keep.set({ view: 'today' })} back="Today" foot={<Btn label="That’s my minute" onPress={() => keep.change({ view: 'today', gap: false }, `Your minute: ${whenWords(s.when).toLowerCase()}`)} />}>
      <Title>When do you have a minute anyway?</Title><Box mt={8} mb={16}><Soft>Hang it on something you already do. Then there’s nothing to remember.</Soft></Box>
      <Choices of={MOMENTS} at={s.when} onPick={(when) => keep.set({ when })} />
      {s.move === 'hang' ? <Box mt={12}><Soft>A bar isn’t in most kitchens. Choose a moment near one, or do this after upper body days.</Soft></Box> : null}
      <Box mt={12}><Soft>On workout days the minute can be your warm-up. No extra time.</Soft></Box>
    </Stage>
  );
  if (s.view === 'minute' && m) return <Minute move={m.id} step={s.step} most={s.gap ? 30 : 60} onLeave={() => keep.set({ view: 'today' })} onDone={() => keep.set({ view: 'felt', minutes: s.minutes + 1, done: true, gap: false })} />;
  if (s.view === 'felt') return (
    <Stage><Box flex={1} ju="center" g={16}><Title>How was your minute?</Title><Choices<Feel> of={[['easy', 'I could do more'], ['right', 'About right'], ['hard', 'Too much']]} at={null} onPick={(f) => (f === 'hard' ? keep.change({ view: 'today', step: easierStep(s.step), easy: 0 }, 'Tomorrow is one step easier') : keep.set({ view: 'today', easy: f === 'easy' ? s.easy + 1 : s.easy }))} /></Box></Stage>
  );
  if (s.view === 'real' && m) return <RealTry move={m.id} back="Today" onDid={() => keep.set({ view: 'can' })} onNearly={() => keep.change({ view: 'today', step: 3, easy: 0, done: true }, 'Close. Your minute stays one step before it')} onNot={() => keep.set({ view: 'today' })} />;
  if (s.view === 'can' && m) return <CanDo move={m.id} onPick={(kept) => keep.set({ kept, view: 'today', tab: 'today' })}><Soft>{`It took ${s.minutes + 24} separate minutes.`}</Soft></CanDo>;
  const x = m?.steps[s.step], offer = !!m && s.easy >= 3, last = s.step === 4;
  return (
    <Elsewhere tab={s.tab} onGo={go} entry={s.tab !== 'today' ? undefined : !m || !x ? (
      <Box p={18} r={look.radius} bg={look.quiet} g={10}><T s={20} f="strong">Got one minute a day?</T><T>Pick something you can’t do yet. A minute on most days is a good start.</T><Btn small label="Choose something" onPress={() => keep.set({ view: 'what' })} /></Box>
    ) : s.kept ? (
      <Box p={18} r={look.radius} bg={look.wash} g={8}><T s={20} f="strong">Your minute is free again</T><T>{`You can ${m.can}. ${keptLine(s.kept)}`}</T><Btn kind="text" left label="Use the minute for something new" onPress={() => keep.set({ view: 'what', kept: null, move: null })} /></Box>
    ) : (
      <Box p={16} r={look.radius} bg={look.quiet} g={8}>
        <Tap label={`${whenWords(s.when)}. Change the moment`} onPress={() => keep.set({ view: 'when' })}><Box row g={8} al="center"><I name="clock-3" size={18} c={look.soft} /><Box flex={1}><T c={look.soft} lh={1.2}>{whenWords(s.when)}</T></Box><I name="pencil" size={17} c={look.soft} /></Box></Tap>
        {s.gap ? <Rise><Box g={6}><T s={20} f="strong">No minutes last week. That happens.</T><T>{`Does “${whenWords(s.when).toLowerCase()}” still suit you?`}</T><Box row g={8} wrap><Btn small label="Yes, half a minute today" onPress={() => keep.set({ view: 'minute' })} /><Btn small kind="quiet" label="Pick another" onPress={() => keep.set({ view: 'when' })} /></Box></Box></Rise>
          : offer ? <Rise><Box g={8}><Box row g={12} al="center"><Still pose={m.steps[nextStep(s.step)].pose} height={96} /><Box flex={1} g={2}><T s={20} f="strong" lh={1.25}>{last ? 'Try the whole thing?' : 'Three easy minutes'}</T><T>{last ? m.day : `Next could be: ${m.steps[nextStep(s.step)].short.toLowerCase()}.`}</T></Box></Box><Box row g={8} wrap><Btn small label={last ? 'Try it' : 'Yes, tomorrow'} onPress={() => (last ? keep.set({ view: 'real' }) : keep.change({ step: nextStep(s.step), easy: 0 }, `From tomorrow: ${m.steps[nextStep(s.step)].short.toLowerCase()}`))} /><Btn small kind="quiet" label="Stay with this one" onPress={() => keep.set({ easy: 0 })} /></Box></Box></Rise>
          : s.done ? <Box row g={12} al="center"><I name="circle-check" size={26} c={look.accent} /><Box flex={1}><T s={20} f="strong" lh={1.25}>That’s your minute</T><Soft>See you tomorrow.</Soft></Box></Box>
          : s.skipped ? <T>Not today, then. Tomorrow is as good.</T>
          : <Box g={10}><Box row g={12} al="center"><Still pose={x.pose} height={112} /><Box flex={1} g={2}><T s={21} f="strong" lh={1.22}>{x.name}</T><Soft>{x.help}</Soft></Box></Box><Box row g={8}><Btn small grow label="Do my minute" onPress={() => keep.set({ view: 'minute' })} /><Btn small kind="quiet" label="Not today" onPress={() => keep.set({ skipped: true })} /></Box></Box>}
        <Undo said={keep.said} onUndo={keep.undo} />
        <More label={`Toward: ${m.short.toLowerCase()}`}><T>{`${s.minutes} minutes so far. After three minutes you call easy, I’ll offer the next step.`}</T><Box g={2}>{m.steps.map((y, i) => <Box key={y.pose} row g={10} al="center"><Still pose={y.pose} height={y.pose.startsWith('push') ? 34 : 50} /><T f={i === s.step ? 'strong' : 'body'} c={i <= s.step ? look.ink : look.soft} style={{ flex: 1 }} lh={1.25}>{i === s.step ? `${y.short}, now` : y.short}</T></Box>)}</Box><Btn kind="text" left label="Try the whole thing now" onPress={() => keep.set({ view: 'real' })} />{needsPlace(m.id) ? <Soft s={16}>You’ll be asked to set up safely first.</Soft> : null}</More>
      </Box>
    )} />
  );
}
