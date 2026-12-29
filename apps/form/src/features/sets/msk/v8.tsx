// 8. Clinical: numbers decide. Three signs have to be there before the next step comes, and they are always on the screen
// with where they stand now. The person can overrule them in either direction.
import { useState } from 'react';
import { View } from 'react-native';
import { amount, easierStep, goodDays, MOVEMENTS, nextStep, type Feel, type MoveId } from './data';
import { Box, Btn, Choices, Elsewhere, FourMoves, I, More, Review, Rise, SetUp, Soft, st, Stage, StopRow, T, Tabs, Tap, Title, Undo, useEnded, useEnv, useTall, useRoomy, useSeconds, type TabId, type VersionProps } from './kit';
import { CanDo, Days, dayWords, keptLine, RealTry, useKeep, Why } from './parts';
import { Person } from './person/Person';
import { Still } from './person/Still';

type Go = Readonly<{ on: string; step: number; done: number; feel: Feel; pain: boolean; /** Somebody qualified has looked at the pain, so days can be planned again. The note stays. */ seen?: boolean }>;
type V = 'home' | 'pick' | 'check' | 'place' | 'hold' | 'log' | 'real' | 'can';
type S = { view: V; tab: TabId; move: MoveId | null; step: number; log: Go[]; days: number[]; gap: boolean; kept: string | null };
const g = (on: string, step: number, done: number, feel: Feel = 'right'): Go => ({ on, step, done, feel, pain: false });
const LOG: Go[] = [g('6', 0, 12, 'hard'), g('9', 0, 20), g('12', 0, 20, 'easy'), g('15', 1, 14), g('19', 1, 20), g('22', 1, 20), g('26', 2, 9, 'hard'), g('28', 2, 15)];
/** What the bars show once it is learned. */
const SINCE: Go[] = [g('9', 1, 20), g('12', 1, 20), g('15', 2, 15), g('18', 2, 15), g('21', 3, 5), g('24', 3, 5), g('27', 4, 16), g('30', 4, 20)];
const base: S = { view: 'home', tab: 'progress', move: 'hang', step: 2, log: LOG, days: [3, 6], gap: false, kept: null };
const STARTS: Record<string, Partial<S>> = {
  home: {}, empty: { move: null, log: [] }, choose: { view: 'pick', move: null, log: [] }, check: { view: 'check', log: [] }, first: { log: [], step: 1 }, setup: { view: 'place' }, hold: { view: 'hold' }, log: { view: 'log' },
  gap: { gap: true }, real: { view: 'real', step: 4 }, can: { view: 'can', step: 4 }, later: { kept: MOVEMENTS.hang.after[0] },
};
/** The three signs, from the last two practices of this step. */
export function signs(move: MoveId, step: number, log: readonly Go[]) {
  const x = MOVEMENTS[move].steps[step], last = log.slice(-2).filter((l) => l.step === step), short = [...last].reverse().findIndex((l) => l.done < x.dose), full = short < 0 ? last.length : short;
  return [
    { name: `${amount(x)[0].toUpperCase()}${amount(x).slice(1)}, twice in a row`, now: `${full} of 2`, met: full === 2 },
    { name: 'Felt easy or about right', now: `${last.filter((l) => l.feel !== 'hard').length} of 2`, met: last.length === 2 && last.every((l) => l.feel !== 'hard') },
    { name: 'No pain', now: last.some((l) => l.pain) ? 'Pain noted' : `${last.length} of 2`, met: last.length === 2 && last.every((l) => !l.pain) },
  ];
}

/** How many more steady practices it takes: full, not hard, no pain, one after the other. */
export function goesLeft(move: MoveId, step: number, log: readonly Go[]): number {
  const x = MOVEMENTS[move].steps[step]; let run = 0;
  for (const l of [...log].reverse()) { if (l.step !== step || l.done < x.dose || l.feel === 'hard' || l.pain) break; run += 1; }
  return Math.max(0, 2 - run);
}

const BAR = 48;
/** Each practice as a bar: how much of that step's amount was done. The number stands on the bar, the step's name below. */
function Bars({ move, log }: { move: MoveId; log: readonly Go[] }) {
  const { look } = useEnv(), roomy = useRoomy(), wide = roomy ? 84 : BAR, show = log.slice(roomy ? -4 : -8), high = 92, groups = show.reduce<{ step: number; n: number }[]>((all, l) => { const end = all[all.length - 1]; if (end && end.step === l.step) end.n += 1; else all.push({ step: l.step, n: 1 }); return all; }, []), unit = MOVEMENTS[move].steps[0].unit === 'seconds' ? 'seconds' : 'reps';
  return (
    <View accessible accessibilityLabel={`Your last ${show.length} practices. ${show.map((l) => `December ${l.on}, ${MOVEMENTS[move].steps[l.step].short}, ${l.done} ${unit}`).join('. ')}`}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: high + 26, gap: 6 }}>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: high, height: 1.5, backgroundColor: look.deep }} />
        {show.map((l, i) => { const share = Math.min(1, l.done / MOVEMENTS[move].steps[l.step].dose), now = i === show.length - 1; return (
          <View key={`${l.on}${i}`} style={{ flex: 1, maxWidth: wide, alignItems: 'center', justifyContent: 'flex-end' }}><T s={16} f={now ? 'strong' : 'body'} lh={1.4} c={now ? look.ink : look.soft}>{String(l.done)}</T><View style={{ width: '100%', height: Math.max(6, high * share), borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: now ? look.accent : look.deep }} /></View>); })}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>{groups.map((p, i) => <View key={i} style={{ flex: p.n, maxWidth: p.n * wide + (p.n - 1) * 6, borderTopWidth: 2, borderTopColor: look.line, paddingTop: 4 }}>{p.n > 1 ? <T s={16} c={look.soft} lh={1.2} lines={2}>{MOVEMENTS[move].steps[p.step].short}</T> : null}</View>)}</View>
    </View>
  );
}
/** Eyes stay on the bar: the whole lower half is one button. */
function Hold({ move, step, share, onDown, onLeave }: { move: MoveId; step: number; share: number; onDown: (n: number) => void; onLeave: () => void }) {
  const { look, short } = useEnv(), tall = useTall(), x = MOVEMENTS[move].steps[step], goal = Math.max(1, Math.round(x.dose * share)), held = x.unit === 'seconds', [on, setOn] = useState(false), [t] = useSeconds(on, held ? goal + 5 : 0), [count, setCount] = useState(0), getting = on && t < 5, n = held ? Math.max(0, t - 5) : count, full = n >= goal;
  useEnded(onLeave);
  const press = () => { if (!on) setOn(true); else if (held) onDown(n); else if (full) onDown(n); else setCount(count + 1); };
  return (
    <Stage scroll={false} onBack={onLeave} back="Progress" bg={full ? look.wash : look.paper} foot={<><Tap label={!on ? 'Start' : held ? 'I’m down' : full ? 'Done' : 'One more done'} onPress={press} style={{ minHeight: short ? 104 : 168, borderRadius: 32, backgroundColor: look.accent, alignItems: 'center', padding: 14 }}><T s={28} f="display" c={look.onAccent} center>{!on ? 'Start' : held ? 'I’m down' : full ? 'Done' : 'One more done'}</T>{on || !held ? null : <T c={look.onAccent} center>Five seconds to get your hands on</T>}</Tap>{on && !held && !full && count ? <Btn kind="text" label="Stop here" onPress={() => onDown(count)} /> : null}<StopRow /></>}>
      <Box flex={1} ju="space-between"><Box row ju="space-between" al="flex-end"><Box><Soft>{getting ? 'Get ready' : full ? 'That’s the amount' : held ? 'Seconds' : 'Reps'}</Soft><T s={76} f="number" lh={1} live>{String(getting ? 5 - t : n)}</T></Box><Box al="flex-end"><Soft>Aim</Soft><T s={30} f="number">{String(goal)}</T></Box></Box>
        <Person pose={x.pose} height={tall(short ? 140 : 270)} label={x.name} ground={full ? look.wash : look.paper} /><T s={20} f="strong" center>{full && held ? 'Come down onto the step' : x.cue}</T></Box>
    </Stage>
  );
}

export default function V8({ start }: VersionProps) {
  const { look, short } = useEnv(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = s.move ? MOVEMENTS[s.move] : null, go = (tab: TabId) => keep.set({ tab, view: 'home' }), [got, setGot] = useState(15), [why, setWhy] = useState<string | null>(null), [feel, setFeel] = useState<Feel | null>(null), [pain, setPain] = useState<'no' | 'yes' | null>(null);
  if (s.view === 'pick') return <Stage onBack={() => keep.set({ view: 'home' })} back="Progress"><Title>Pick a movement to work toward</Title><Box mt={14}><FourMoves at={null} onPick={(move) => keep.set({ move, view: 'check', days: goodDays(move), log: [] })} size={short ? 92 : 120} /></Box></Stage>;
  if (s.view === 'check' && m) return (
    <Stage onBack={() => keep.set({ view: 'pick' })}><Title>{m.check.ask}</Title><Box mt={6}><Soft>{m.check.how}</Soft></Box><Person pose={m.check.pose} height={short ? 190 : 310} label={m.check.ask} />
      <Box mt={10} g={6}><Choices of={m.check.answers.map(([l], i) => [i, l] as const)} at={null} onPick={(i) => keep.set(i === 2 ? { view: 'home', move: null } : { view: 'home', tab: 'progress', step: m.check.answers[i][1], log: [] })} /><Review move={m.id} /></Box></Stage>
  );
  if (s.view === 'place' && m) return <Stage onBack={() => keep.set({ view: 'home' })} back="Progress"><Title>Check the set-up</Title><Box mt={6} mb={10}><Soft>Every time, also when you’ve done it before.</Soft></Box><SetUp move={m.id} onReady={() => keep.set({ view: 'hold' })} onNot={() => keep.set({ view: 'home' })} /></Stage>;
  if (s.view === 'hold' && m) return <Hold move={m.id} step={s.step} share={s.gap ? 0.5 : 1} onLeave={() => keep.set({ view: 'home' })} onDown={(n) => { setGot(n); setFeel(null); setPain(null); keep.set({ view: 'log' }); }} />;
  if (s.view === 'log' && m && s.move) {
    const move = s.move, x = m.steps[s.step];
    const save = () => {
      const log = [...s.log, { on: '30', step: s.step, done: got, feel: feel ?? 'right', pain: pain === 'yes' }], ready = signs(move, s.step, log).every((q) => q.met), next = m.steps[nextStep(s.step)].short.toLowerCase();
      if (pain === 'yes') keep.change({ view: 'home', log, gap: false, days: [] }, 'Pain noted. No days are planned until someone has had a look');
      else if (ready && s.step < 4) keep.change({ view: 'home', log, gap: false, step: nextStep(s.step) }, `All three signs. Next: ${next}`, { log, gap: false });
      else keep.change({ view: 'home', log, gap: false }, ready ? 'All three signs. You can try the whole movement' : 'Saved');
    };
    return (
      <Stage onBack={() => keep.set({ view: 'home' })} back="Leave it out" foot={<Btn label="Save" disabled={!feel || !pain} onPress={save} />}>
        <Title>Is this right?</Title>
        <Box row al="center" ju="space-between" bg={look.quiet} r={look.radius} px={10} min={88} mt={12}><Tap label="One less" onPress={() => setGot(Math.max(0, got - 1))} style={[st.round, { backgroundColor: look.paper }]}><I name="minus" /></Tap><Box al="center"><T s={40} f="number" lh={1.05} live>{String(got)}</T><Soft s={16}>{x.unit === 'seconds' ? 'seconds' : 'reps'}</Soft></Box><Tap label="One more" onPress={() => setGot(got + 1)} style={[st.round, { backgroundColor: look.paper }]}><I name="plus" /></Tap></Box>
        <Box mt={18} g={8}><T f="strong">How did it feel?</T><Choices<Feel> across of={[['easy', 'Easy'], ['right', 'About right'], ['hard', 'Hard']]} at={feel} onPick={setFeel} /></Box>
        <Box mt={18} g={8}><T f="strong">Any pain?</T><Choices<'no' | 'yes'> across of={[['no', 'None'], ['yes', 'Yes']]} at={pain} onPick={setPain} />{pain === 'yes' ? <Rise><T>Leave this movement out for now and have someone qualified look at it. The number is kept, but it won’t move you on.</T></Rise> : null}</Box>
      </Stage>
    );
  }
  if (s.view === 'real' && m) return <RealTry move={m.id} back="Progress" onDid={() => keep.set({ view: 'can' })} onNearly={() => keep.change({ view: 'home', step: 3 }, 'Noted as practice for the step before it')} onNot={() => keep.set({ view: 'home' })} />;
  if (s.view === 'can' && m) return <CanDo move={m.id} onPick={(kept) => keep.set({ kept, view: 'home', tab: 'progress' })}>{m.id === 'hang' ? <Soft>24 days and 11 practices, from both feet flat on the step.</Soft> : null}</CanDo>;
  if (s.tab !== 'progress') return <Elsewhere tab={s.tab} onGo={go} entry={m && s.tab === 'today' && !s.kept ? <Tap label={`${m.short}. Open`} onPress={() => go('progress')}><Box row ju="space-between" al="center" p={14} bg={look.quiet} r={look.radius}><Box><T f="strong">{m.steps[s.step].name}</T><Soft>{`Aim ${amount(m.steps[s.step])}, ${dayWords(s.days)}`}</Soft></Box><I name="chevron-right" c={look.soft} /></Box></Tap> : undefined} />;
  if (!m || !s.move || s.kept) return (
    <Elsewhere tab="progress" onGo={go} entry={s.kept && m ? <Box g={6}><T s={20} f="strong">{`You can ${m.can}`}</T><Soft>{`Since December 30. ${keptLine(s.kept)}`}</Soft><Bars move={m.id} log={SINCE} /><Btn kind="text" left label="Pick another movement" onPress={() => keep.set({ view: 'pick', kept: null, move: null })} /></Box>
      : <Box g={8} p={16} bg={look.quiet} r={look.radius}><T s={20} f="strong">Learn a movement</T><Soft>Clear signs for when to go on, and every practice in one place.</Soft><Btn small label="Pick one" onPress={() => keep.set({ view: 'pick' })} /></Box>} />
  );
  const x = m.steps[s.step], list = signs(s.move, s.step, s.gap ? [] : s.log), last = s.log[s.log.length - 1], all = list.every((q) => q.met), stopped = !!last?.pain && !last.seen, left = goesLeft(s.move, s.step, s.gap ? [] : s.log), next = s.step < 4 ? `“${m.steps[nextStep(s.step)].short.toLowerCase()}”` : 'all of it';
  return (
    <Stage id="home" tabs={<Tabs at="progress" onGo={go} />} foot={stopped ? <Btn kind="quiet" label="Someone has had a look, go on" onPress={() => keep.change({ log: s.log.map((l) => (l.pain ? { ...l, seen: true } : l)), days: goodDays(m.id) }, 'Planned again, same step')} /> : <Btn label={s.gap ? `Start at half, ${amount(x, 0.5)}` : `Start, ${amount(x)}`} onPress={() => keep.set({ view: s.move === 'floor' || s.move === 'hang' ? 'place' : 'hold' })} />}>
      <Box row ju="space-between" al="center" g={8}><Box flex={1} g={4}><Soft>{`${m.short}: ${x.short.toLowerCase()}`}</Soft><T s={short ? 26 : 29} f="display" head>{stopped ? 'Nothing planned until someone has had a look' : left ? `${left === 1 ? 'One more steady practice' : 'Two steady practices in a row'}, then ${next}` : `Ready for ${next}`}</T></Box><Still pose={x.pose} height={s.move === 'push' ? 76 : 128} /></Box>
      <Undo said={keep.said} onUndo={keep.undo} />
      {s.gap ? <Rise><Box my={8} p={12} r={look.radius} bg={look.wash}><T lh={1.35}>Nine days since the last one. The signs start again from today, at half the amount.</T></Box></Rise> : null}
      <Box mt={12} g={2}>{list.map((q) => <Box key={q.name} row al="center" g={10} min={40}><I name={q.met ? 'circle-check' : 'circle-dashed'} size={22} c={q.met ? look.accent : look.soft} /><Box flex={1}><T lh={1.25}>{q.name}</T></Box><T f="strong" c={q.met ? look.accent : look.soft} lh={1.25}>{q.now}</T></Box>)}</Box>
      <Box mt={14}>{s.log.length ? <Bars move={s.move} log={s.log} /> : <Box p={16} r={look.radius} bg={look.quiet}><T f="strong">No numbers yet</T><Soft>Your first practice sets the starting point.</Soft></Box>}</Box>
      <Box row g={16} wrap>{s.step < 4 ? <Btn kind="text" left label="Move on anyway" onPress={() => keep.change({ step: nextStep(s.step) }, `Your call. Now: ${m.steps[nextStep(s.step)].short.toLowerCase()}`)} /> : <Btn kind="text" left label={all ? 'Try the whole thing' : 'Try it anyway'} onPress={() => keep.set({ view: 'real' })} />}{s.step ? <Btn kind="text" left label="Go back a step" onPress={() => keep.change({ step: easierStep(s.step) }, `Now: ${m.steps[easierStep(s.step)].short.toLowerCase()}. Earlier numbers stay`)} /> : null}</Box>
      <More label={`Days: ${dayWords(s.days)}`}><Days move={s.move} on={s.days} onChange={(days) => keep.set({ days })} /></More>
      <Why move={s.move} at={why} onPick={setWhy} />
      <More label="All five steps">{m.steps.map((y, i) => <Box key={y.pose} row g={10} al="center" min={56}><Box w={62} al="center"><Still pose={y.pose} height={s.move === 'push' ? 38 : 56} /></Box><Box flex={1}><T f={i === s.step ? 'strong' : 'body'} lh={1.25}>{y.short}</T></Box><Soft>{amount(y)}</Soft></Box>)}</More>
    </Stage>
  );
}
