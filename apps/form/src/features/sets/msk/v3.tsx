// 3. Standard: a few minutes inside the workout you already do. Something else gives way, the total stays the same, and
// two full practices in a row bring the next step by themselves, with Undo.
import { useState } from 'react';
import { amount, easierStep, MOVEMENTS, nextStep, readyByCount, type MoveId, type Practice } from './data';
import { Box, Btn, Choices, Elsewhere, FourMoves, I, More, Review, Rise, Soft, st, Stage, StopRow, T, Tabs, Tap, Title, Undo, useEnded, useEnv, useSeconds, type TabId, type VersionProps } from './kit';
import { CanDo, needsPlace, RealTry, useKeep } from './parts';
import { Person } from './person/Person';
import { Still } from './person/Still';

type Slot = 'warm' | 'end' | 'free';
type V = 'plan' | 'pick' | 'check' | 'where' | 'set' | 'real' | 'can';
type S = { view: V; tab: TabId; move: MoveId | null; step: number; slot: Slot; log: Practice[]; missed: boolean; done: boolean; tryNext: boolean };
const base: S = { view: 'plan', tab: 'plan', move: 'push', step: 1, slot: 'warm', log: [{ ago: 2, step: 1, done: 6, feel: 'right' }], missed: false, done: false, tryNext: false };
const STARTS: Record<string, Partial<S>> = { plan: {}, empty: { move: null, log: [] }, choose: { view: 'pick', move: null }, check: { view: 'check' }, where: { view: 'where' }, set: { view: 'set' }, moved: { done: true, step: 2, log: [] }, gap: { missed: true }, real: { view: 'real', step: 4 }, can: { view: 'can', step: 4 } };
const SLOTS: readonly (readonly [Slot, string, string])[] = [['warm', 'In the warm-up', 'The bike gives up 3 of its 9 minutes.'], ['end', 'At the end', 'The last row set makes room.'], ['free', 'On its own, on free days', 'Your workouts stay as they are.']];

/** The set screen: set, count and log never move. The cue is what you read. */
function SetScreen({ move, step, onDone, onLeave }: { move: MoveId; step: number; onDone: (least: number, hard: boolean) => void; onLeave: () => void }) {
  const { look, short } = useEnv(), x = MOVEMENTS[move].steps[step], [set, setSet] = useState(1), [n, setN] = useState(x.dose), [least, setLeast] = useState(99), [rest, setRest] = useState(false), [left] = useSeconds(rest, 45), by = x.unit === 'seconds' ? 5 : 1;
  useEnded(onLeave);
  const log = (hard: boolean) => { const low = Math.min(least, n); setLeast(low); if (set === 3 || hard) onDone(low, hard); else { setRest(true); setSet(set + 1); } };
  return (
    <Stage scroll={false} onBack={onLeave} back="Plan" side={<Soft>{`1 of 4, then ${move === 'floor' || move === 'squat' ? 'split squat' : 'press'}`}</Soft>} foot={(
      <Box g={6}>
        <Box row al="center" ju="space-between" bg={look.quiet} r={look.radius} px={8} min={76}><Tap label="One less" onPress={() => setN(Math.max(0, n - by))} style={[st.round, { backgroundColor: look.paper }]}><I name="minus" /></Tap><Box al="center"><T s={34} f="number" lh={1.05}>{String(n)}</T><Soft s={16}>{x.unit === 'seconds' ? 'seconds' : 'reps'}</Soft></Box><Tap label="One more" onPress={() => setN(n + by)} style={[st.round, { backgroundColor: look.paper }]}><I name="plus" /></Tap></Box>
        <Btn label={rest ? 'Rest over, go on' : `Log set ${set} of 3`} onPress={() => (rest ? setRest(false) : log(false))} /><Btn kind="text" label="Too hard today" onPress={() => log(true)} /><StopRow />
      </Box>
    )}>
      <Box flex={1} ju="space-evenly"><Box g={4}><T s={short ? 27 : 36} f="display" head>{rest ? 'Rest, then set ' + set : x.cue}</T><Soft live={rest}>{rest ? `${45 - left} seconds, or as long as you like` : x.name}</Soft></Box><Person pose={x.pose} height={short ? 130 : 230} label={x.name} /></Box>
    </Stage>
  );
}

export default function V3({ start }: VersionProps) {
  const { look, short } = useEnv(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = s.move ? MOVEMENTS[s.move] : null, go = (tab: TabId) => keep.set({ tab, view: 'plan' });
  if (s.view === 'pick') return <Stage onBack={() => keep.set({ view: 'plan' })} back="Plan"><Title>Make room for something new</Title><Box mt={6} mb={14}><Soft>Three or four minutes inside a workout you already do.</Soft></Box><FourMoves at={null} onPick={(move) => keep.set({ move, view: 'check' })} size={short ? 90 : 118} /></Stage>;
  if (s.view === 'check' && m) return (
    <Stage onBack={() => keep.set({ view: 'pick' })}><Title>{m.check.ask}</Title><Box mt={6}><Soft>{m.check.how}</Soft></Box><Person pose={m.check.pose} height={short ? 150 : 230} label={m.check.ask} /><Box mt={10} g={4}><Choices of={m.check.answers.map(([l], i) => [i, l] as const)} at={null} onPick={(i) => keep.set(i === 2 ? { view: 'plan', move: null } : { view: 'where', step: m.check.answers[i][1], log: [] })} /><More label="Why are you doing this?"><Soft>{`Many people say: ${m.whys.join('. ')}.`}</Soft></More><Review move={m.id} /></Box></Stage>
  );
  if (s.view === 'where' && m) return (
    <Stage onBack={() => keep.set({ view: 'plan' })} back="Plan" foot={<Btn label="Put it there" onPress={() => keep.change({ view: 'plan', tab: 'plan' }, SLOTS.find(([id]) => id === s.slot)![1] + '. Your workout is still 40 minutes')} />}>
      <Title>{`Where does ${m.short.toLowerCase()} go?`}</Title>
      <Box g={8} mt={16}>{SLOTS.map(([id, a, b]) => <Tap key={id} role="radio" on={s.slot === id} label={`${a}. ${b}`} onPress={() => keep.set({ slot: id })} style={{ borderRadius: look.radius, padding: 16, backgroundColor: s.slot === id ? look.deep : look.quiet }}><Box row g={12} al="center"><Box flex={1}><T s={19} f="strong">{a}</T><T c={look.soft}>{b}</T></Box>{s.slot === id ? <I name="check" c={look.accent} /> : null}</Box></Tap>)}</Box>
      {needsPlace(m.id) ? <Box mt={14}><Soft>{`You’ll need: ${m.place.join('. ')}.`}</Soft></Box> : null}
    </Stage>
  );
  if (s.view === 'set' && m) return <SetScreen move={m.id} step={s.step} onLeave={() => keep.set({ view: 'plan', tab: 'plan' })} onDone={(least, hard) => {
    const log: Practice[] = [{ ago: 0, step: s.step, done: least, feel: hard ? 'hard' : 'right' }, ...s.log], ready = readyByCount(m.id, s.step, log);
    if (hard) keep.change({ view: 'plan', tab: 'plan', done: true, log: [], step: easierStep(s.step) }, s.step ? `Friday goes back to: ${m.steps[easierStep(s.step)].short.toLowerCase()}` : 'Friday asks for half as much');
    else if (ready && s.step < 4) keep.change({ view: 'plan', tab: 'plan', done: true, log: [], step: nextStep(s.step) }, `Two full practices. Friday: ${m.steps[nextStep(s.step)].short.toLowerCase()}`);
    else if (ready) keep.change({ view: 'plan', tab: 'plan', done: true, log, tryNext: true }, 'Friday’s slot is for trying the whole thing');
    else keep.set({ view: 'plan', tab: 'plan', done: true, log });
  }} />;
  if (s.view === 'real' && m) return <RealTry move={m.id} back="Plan" lead="First thing today, while you’re fresh" onDid={() => keep.set({ view: 'can' })} onNearly={() => keep.change({ view: 'plan', done: true, step: 3 }, 'Friday practises the step before it')} onNot={() => keep.set({ view: 'plan' })} />;
  if (s.view === 'can' && m) return <CanDo move={m.id} onPick={(k) => keep.change({ view: 'plan', tab: 'plan', move: null, done: false }, /Leave/.test(k) ? 'The warm-up has its 9 minutes back' : k)}><Soft>It took a few minutes of the workouts you were doing anyway.</Soft></CanDo>;
  if (s.tab !== 'plan') return <Elsewhere tab={s.tab} onGo={go} entry={s.tab === 'today' && m ? <Tap label="Open today’s workout" onPress={() => go('plan')}><Soft>{`Starts with ${m.steps[s.step].minutes} minutes toward ${m.short.toLowerCase()}`}</Soft></Tap> : undefined} />;
  const x = m?.steps[s.step], slot = m && x ? { name: x.name, mins: x.minutes } : null;
  const blocks: { name: string; mins: number; mine?: boolean }[] = [{ name: 'Bike, easy', mins: slot && s.slot === 'warm' ? 6 : 9 }, ...(slot && s.slot === 'warm' ? [{ ...slot, mine: true }] : []), { name: 'Press', mins: 11 }, { name: 'Row', mins: slot && s.slot === 'end' ? 8 : 11 }, { name: 'Carry', mins: 9 }, ...(slot && s.slot !== 'warm' ? [{ ...slot, mine: true }] : [])];
  return (
    <Stage id="plan" tabs={<Tabs at="plan" onGo={go} />} foot={m ? <Btn label={s.done ? 'Done for today' : 'Start with this'} disabled={s.done} onPress={() => keep.set({ view: 'set' })} /> : <Btn kind="quiet" icon="plus" label="Make room for something new" onPress={() => keep.set({ view: 'pick' })} />}>
      <Soft>Wednesday 30 December</Soft><Title>Upper body, 40 minutes</Title><Undo said={keep.said} onUndo={keep.undo} />
      {s.missed && m ? <Rise><Box p={14} mt={8} r={look.radius} bg={look.wash} g={4}><T f="strong">You missed two workouts, so nothing moved.</T><T>{`Same step today, for ${amount(m.steps[s.step], 0.5)} a set. Friday is back to normal.`}</T></Box></Rise> : null}
      <Box g={3} mt={14}>
        {blocks.map((b) => b.mine && x ? (
          <Rise key="mine" id={x.pose}><Box row g={12} al="center" p={12} my={0} r={look.radius} bg={look.quiet}><Still pose={x.pose} height={x.pose.startsWith('push') ? 72 : 100} /><Box flex={1} g={2}><T s={19} f="strong" lh={1.25}>{b.name}</T><Soft s={16}>{s.done ? `Done. Next on Friday` : `3 sets, ${amount(x, s.missed ? 0.5 : 1)}`}</Soft></Box><T f="strong" lh={1.2}>{`${b.mins} min`}</T></Box></Rise>
        ) : <Box key={b.name} row al="center" ju="space-between" min={Math.max(44, b.mins * (short ? 4.4 : 5.6))} px={14}><T s={19} f="strong">{b.name}</T><Soft>{`${b.mins} min`}</Soft></Box>)}
      </Box>
      {m && x ? <Box mt={6}><More label={`Toward ${m.short.toLowerCase()}: how it moves on`}><T>{`Three full sets, two workouts running, bring the next step. You can undo it here.`}</T>{m.steps.map((y, i) => <Tap key={y.pose} label={`${y.name}${i === s.step ? ', now' : '. Move here'}`} onPress={() => { if (i !== s.step) keep.change({ step: i, log: [] }, `Now: ${y.short.toLowerCase()}`); }}><Box row g={10} al="center"><I name={i < s.step ? 'check' : i === s.step ? 'circle-dot' : 'circle-dashed'} size={18} c={i <= s.step ? look.accent : look.soft} /><T f={i === s.step ? 'strong' : 'body'}>{y.short}</T></Box></Tap>)}<Box row g={16} wrap><Btn kind="text" label="Move it in the workout" onPress={() => keep.set({ view: 'where' })} /><Btn kind="text" label="Try the whole thing" onPress={() => keep.set({ view: 'real' })} /><Btn kind="text" label="Take it out" onPress={() => keep.change({ move: null }, 'The warm-up has its 9 minutes back')} /></Box></More></Box> : null}
    </Stage>
  );
}
