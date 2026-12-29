// 3. Standard: a few minutes inside the workout you already do. Something else gives way, the total stays the same, and
// two full practices in a row bring the next step by themselves, with Undo.
import { useState } from 'react';
import { amount, easierStep, MOVEMENTS, nextStep, readyByCount, type MoveId, type Practice } from './data';
import { Box, Btn, Choices, Elsewhere, FourMoves, I, More, Review, Rise, Soft, st, Stage, StopRow, T, Tabs, Tap, Title, Undo, useEnded, useEnv, useRoomy, useSeconds, type TabId, type VersionProps } from './kit';
import { BeforeStart, CanDo, needsPlace, RealTry, useKeep } from './parts';
import { Person } from './person/Person';
import { Still } from './person/Still';

type Slot = 'warm' | 'end' | 'free';
type V = 'plan' | 'pick' | 'check' | 'where' | 'set' | 'real' | 'can';
type S = { view: V; tab: TabId; move: MoveId | null; step: number; slot: Slot; log: Practice[]; missed: boolean; done: boolean; tryNext: boolean };
const base: S = { view: 'plan', tab: 'plan', move: 'push', step: 1, slot: 'warm', log: [{ ago: 2, step: 1, done: 6, feel: 'right' }], missed: false, done: false, tryNext: false };
const STARTS: Record<string, Partial<S>> = { plan: {}, empty: { move: null, log: [] }, choose: { view: 'pick', move: null }, check: { view: 'check' }, where: { view: 'where' }, set: { view: 'set' }, moved: { done: true, step: 2, log: [] }, gap: { missed: true }, real: { view: 'real', step: 4 }, can: { view: 'can', step: 4 } };
const SLOTS: readonly (readonly [Slot, string, string])[] = [['warm', 'In the warm-up', 'The bike gives up 3 of its 9 minutes.'], ['end', 'At the end', 'The last row set makes room.'], ['free', 'On its own, on free days', 'Your workouts stay as they are.']];

const PUT: Readonly<Record<Slot, string>> = { warm: 'Put it in the warm-up', end: 'Put it at the end', free: 'Keep it for free days' };
/** Said when the slot is taken out again. */
const BACK: Readonly<Record<Slot, string>> = { warm: 'The bike has its 9 minutes back', end: 'The row has its 11 minutes back', free: 'Your free days are free again' };
/** Today's workout: each part, its minutes, and the slot it makes room for. */
const PARTS: readonly (readonly [string, number, Slot | null])[] = [['Bike, easy', 9, 'warm'], ['Press', 11, null], ['Row', 11, 'end'], ['Carry', 9, null]];

/** The set screen: set, count and log never move. The cue is what you read. */
function SetScreen({ move, step, onDone, onLeave }: { move: MoveId; step: number; onDone: (least: number, hard: boolean) => void; onLeave: () => void }) {
  const { look, short } = useEnv(), x = MOVEMENTS[move].steps[step], [ready, setReady] = useState(!needsPlace(move)), [set, setSet] = useState(1), [n, setN] = useState(x.dose), [least, setLeast] = useState(99), [rest, setRest] = useState(false), [left] = useSeconds(rest, 45), by = x.unit === 'seconds' ? 5 : 1;
  useEnded(onLeave);
  const log = (hard: boolean) => { const low = Math.min(least, n); setLeast(low); if (set === 3 || hard) onDone(low, hard); else { setRest(true); setSet(set + 1); } };
  if (!ready) return <BeforeStart move={move} name={x.name} back="Plan" onReady={() => setReady(true)} onNot={onLeave} />;
  return (
    <Stage scroll={false} onBack={onLeave} back="Plan" side={<Box px={8}><Soft>Then press</Soft></Box>} foot={(
      <Box g={6}>
        <Box row al="center" ju="space-between" bg={look.quiet} r={look.radius} px={8} min={76}><Tap label="One less" onPress={() => setN(Math.max(0, n - by))} style={[st.round, { backgroundColor: look.paper }]}><I name="minus" /></Tap><Box al="center"><T s={34} f="number" lh={1.05}>{String(n)}</T><Soft s={16}>{x.unit === 'seconds' ? 'seconds' : 'reps'}</Soft></Box><Tap label="One more" onPress={() => setN(n + by)} style={[st.round, { backgroundColor: look.paper }]}><I name="plus" /></Tap></Box>
        <Btn label={rest ? 'Rest over, go on' : `Log set ${set} of 3`} onPress={() => (rest ? setRest(false) : log(false))} /><Btn kind="text" label="Too hard today" onPress={() => log(true)} /><StopRow />
      </Box>
    )}>
      <Box flex={1} ju="space-evenly"><Box g={4}><T s={short ? 27 : 36} f="display" head>{rest ? 'Rest, then set ' + set : x.cue}</T><Soft live={rest}>{rest ? `${45 - left} seconds, or as long as you like` : x.name}</Soft></Box><Person pose={x.pose} height={short ? 130 : 230} label={x.name} /></Box>
    </Stage>
  );
}

/** The workout as one stack, each part as tall as its minutes. What gave way says so. With `onSlot` it also shows where the
 * new part could go instead. */
function Stack({ move, step, slot, said, onSlot }: { move: MoveId | null; step: number; slot: Slot; said?: string; onSlot?: (slot: Slot) => void }) {
  const { look, short } = useEnv(), roomy = useRoomy(), x = move ? MOVEMENTS[move].steps[step] : null, unit = short ? 4.6 : 8;
  const mine = (at: Slot) => (!x ? null : slot === at ? (
    <Rise id={`${x.pose}${at}`}><Box row g={12} al="center" px={14} py={8} min={short ? 78 : 92} r={16} bg={look.deep}><Still pose={x.pose} height={x.pose.startsWith('push') ? 66 : short ? 62 : 80} /><Box flex={1} g={2}><T s={19} f="strong" lh={1.22}>{x.name}</T>{said ? <T s={16} c={look.soft} lh={1.25}>{said}</T> : null}{roomy ? <T f="strong" lh={1.2}>{`${x.minutes} min`}</T> : null}</Box>{roomy ? null : <T f="strong" lh={1.2}>{`${x.minutes} min`}</T>}</Box></Rise>
  ) : onSlot ? <Tap label={PUT[at]} onPress={() => onSlot(at)} style={{ minHeight: 48, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: look.soft, alignItems: 'center' }}><T f="strong" c={look.accent} lh={1.25}>{PUT[at]}</T></Tap> : null);
  return (
    <Box g={4}>
      {PARTS.map(([name, mins, gives]) => { const less = x && gives === slot ? x.minutes : 0; return (
        <Box key={name} g={4}><Box row={!roomy} al={roomy ? 'flex-start' : 'center'} ju={roomy ? 'center' : 'space-between'} px={16} py={roomy ? 6 : 0} min={Math.max(44, (mins - less) * unit)} r={16} bg={look.quiet}><T s={19} f="strong" lh={1.2}>{name}</T><T c={look.soft} lh={1.2}>{less ? `${mins - less} min, was ${mins}` : `${mins} min`}</T></Box>{gives === 'warm' ? mine('warm') : null}</Box>); })}
      {mine('end')}{slot === 'free' || onSlot ? <Box g={4} mt={10}>{slot === 'free' ? <Soft>Thursday and Saturday</Soft> : null}{mine('free')}</Box> : null}
    </Box>
  );
}

export default function V3({ start }: VersionProps) {
  const { look, short } = useEnv(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = s.move ? MOVEMENTS[s.move] : null, go = (tab: TabId) => keep.set({ tab, view: 'plan' });
  if (s.view === 'pick') return <Stage onBack={() => keep.set({ view: 'plan' })} back="Plan"><Title>Make room for something new</Title><Box mt={6} mb={14}><Soft>Three or four minutes inside a workout you already do.</Soft></Box><FourMoves at={null} onPick={(move) => keep.set({ move, view: 'check' })} size={short ? 90 : 118} /></Stage>;
  if (s.view === 'check' && m) return (
    <Stage onBack={() => keep.set({ view: 'pick' })}><Title>{m.check.ask}</Title><Box mt={6}><Soft>{m.check.how}</Soft></Box><Person pose={m.check.pose} height={short ? 150 : 230} label={m.check.ask} /><Box mt={10} g={4}><Choices of={m.check.answers.map(([l], i) => [i, l] as const)} at={null} onPick={(i) => keep.set(i === 2 ? { view: 'plan', move: null } : { view: 'where', step: m.check.answers[i][1], log: [] })} /><More label="Why are you doing this?"><Soft>{`It could be one of these. ${m.whys.join('. ')}.`}</Soft></More><Review move={m.id} /></Box></Stage>
  );
  if (s.view === 'where' && m) return (
    <Stage onBack={() => keep.set({ view: 'plan' })} back="Plan" foot={<Btn label="Put it there" onPress={() => keep.change({ view: 'plan', tab: 'plan' }, SLOTS.find(([id]) => id === s.slot)![1] + '. Your workout is still 40 minutes')} />}>
      <Title>Where should it go?</Title>
      <Box mt={6} mb={14}><Soft>{s.slot === 'warm' ? `The bike gives up ${m.steps[s.step].minutes} of its 9 minutes.` : SLOTS.find(([id]) => id === s.slot)![2]}</Soft></Box><Stack move={m.id} step={s.step} slot={s.slot} onSlot={(slot) => keep.set({ slot })} />
      {needsPlace(m.id) ? <Box mt={14}><Soft>{`You’ll need: ${m.place.join('. ')}.`}</Soft></Box> : null}
    </Stage>
  );
  if (s.view === 'set' && m) return <SetScreen move={m.id} step={s.step} onLeave={() => keep.set({ view: 'plan', tab: 'plan' })} onDone={(least, hard) => {
    const log: Practice[] = [{ ago: 0, step: s.step, done: least, feel: hard ? 'hard' : 'right' }, ...s.log], ready = readyByCount(m.id, s.step, log);
    if (hard) keep.change({ view: 'plan', tab: 'plan', done: true, log: [], step: easierStep(s.step) }, s.step ? `Friday goes back to: ${m.steps[easierStep(s.step)].short.toLowerCase()}` : 'Friday asks for half as much', { done: true, log });
    else if (ready && s.step < 4) keep.change({ view: 'plan', tab: 'plan', done: true, log: [], step: nextStep(s.step) }, `Two full practices. Friday: ${m.steps[nextStep(s.step)].short.toLowerCase()}`, { done: true, log });
    else if (ready) keep.change({ view: 'plan', tab: 'plan', done: true, log, tryNext: true }, 'Friday’s slot is for trying the whole thing', { done: true, log });
    else keep.set({ view: 'plan', tab: 'plan', done: true, log });
  }} />;
  if (s.view === 'real' && m) return <RealTry move={m.id} back="Plan" lead="First thing today, while you’re fresh" onDid={() => keep.set({ view: 'can' })} onNearly={() => keep.change({ view: 'plan', done: true, step: 3 }, 'Friday practices the step before it')} onNot={() => keep.set({ view: 'plan' })} />;
  if (s.view === 'can' && m) return <CanDo move={m.id} onPick={(k) => keep.change({ view: 'plan', tab: 'plan', move: null, done: false }, /Leave/.test(k) ? BACK[s.slot] : k)}><Soft>It took a few minutes of the workouts you were doing anyway.</Soft></CanDo>;
  if (s.tab !== 'plan') return <Elsewhere tab={s.tab} onGo={go} entry={s.tab === 'today' && m ? <Tap label="Open today’s workout" onPress={() => go('plan')}><Soft>{`Starts with ${m.steps[s.step].minutes} minutes toward ${m.short.toLowerCase()}`}</Soft></Tap> : undefined} />;
  const x = m?.steps[s.step];
  return (
    <Stage id="plan" tabs={<Tabs at="plan" onGo={go} />} foot={m ? s.done ? <Btn kind="quiet" label="On to press" onPress={() => go('workout')} /> : <Btn label="Start with this" onPress={() => keep.set({ view: 'set' })} /> : <Btn kind="quiet" icon="plus" label="Make room for something new" onPress={() => keep.set({ view: 'pick' })} />}>
      <Soft>Wednesday, December 30</Soft><Title>Upper body, 40 minutes</Title><Undo said={keep.said} onUndo={keep.undo} />
      {s.missed && m ? <Rise><Box p={14} mt={8} r={look.radius} bg={look.wash} g={4}><T f="strong">You missed two workouts, so nothing moved.</T><T>{`Same step today, ${amount(m.steps[s.step], 0.5)} a set. Friday is back to normal.`}</T></Box></Rise> : null}
      <Box mt={12}><Stack move={s.move} step={s.step} slot={s.slot} said={!x ? '' : s.done ? (s.tryNext ? 'Done. Friday: the whole thing' : 'Done. Next on Friday') : `3 sets, ${amount(x, s.missed ? 0.5 : 1)}`} /></Box>
      {m && x ? <Box mt={6}><More label="How it moves on"><T>{`Three full sets, two workouts in a row, bring the next step. You can undo it here.`}</T>{m.steps.map((y, i) => <Tap key={y.pose} label={`${y.name}${i === s.step ? ', now' : '. Move here'}`} onPress={() => { if (i !== s.step) keep.change({ step: i, log: [] }, `Now: ${y.short.toLowerCase()}`); }}><Box row g={10} al="center"><I name={i < s.step ? 'check' : i === s.step ? 'circle-dot' : 'circle-dashed'} size={18} c={i <= s.step ? look.accent : look.soft} /><T f={i === s.step ? 'strong' : 'body'}>{y.short}</T></Box></Tap>)}<Box row g={16} wrap><Btn kind="text" left label="Move it in the workout" onPress={() => keep.set({ view: 'where' })} /><Btn kind="text" left label="Try the whole thing" onPress={() => keep.set({ view: 'real' })} /><Btn kind="text" left label="Take it out" onPress={() => keep.change({ move: null }, BACK[s.slot])} /></Box></More></Box> : null}
    </Stage>
  );
}
