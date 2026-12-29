// 10. Clinical: what the movement needs. Four things, each with its own small check, numbered on the person. The first one
// that isn't there yet is what gets practiced, and any of them can be checked again at any time.
import { useState } from 'react';
import { View } from 'react-native';
import { amount, goodDays, MOVEMENTS, type MoveId } from './data';
import { Box, Btn, Choices, Elsewhere, FourMoves, I, More, Review, Rise, Soft, Stage, T, Tabs, Tap, Title, Undo, useEnv, type TabId, type VersionProps } from './kit';
import { BeforeStart, CanDo, Days, dayWords, keptLine, needsPlace, Practice, RealTry, useKeep, Why } from './parts';
import { Person } from './person/Person';
import { shapeOf } from './person/size';
import { Still } from './person/Still';

type Have = 'yes' | 'almost' | 'no';
type Need = Readonly<{ name: string; ask: string; step: number; /** Where it sits on the picture, as shares of its width and height. */ at: readonly [number, number] }>;
const NEEDS: Readonly<Record<MoveId, readonly [Need, Need, Need, Need]>> = {
  floor: [
    { name: 'Legs that stand you up', ask: 'Can you stand up from a dining chair three times without hands?', step: 0, at: [0.6, 0.7] }, { name: 'A front leg that pushes', ask: 'From one knee, can you stand with only a light hand on a seat?', step: 1, at: [0.45, 0.88] },
    { name: 'Balance on one knee', ask: 'Can you stay on one knee for twenty seconds, each side?', step: 2, at: [0.69, 0.57] }, { name: 'Hips that roll forward', ask: 'From sitting, can you roll up onto one knee with a light hand on the floor?', step: 3, at: [0.78, 0.79] },
  ],
  squat: [
    { name: 'Control on the way down', ask: 'Can you lower to a dining chair without dropping the last bit?', step: 0, at: [0.42, 0.7] }, { name: 'Legs that hold low down', ask: 'Can you stop just above a low stool and wait five seconds?', step: 1, at: [0.57, 0.7] },
    { name: 'Hips that fold', ask: 'Holding on to a counter, can you sink all the way down?', step: 2, at: [0.72, 0.75] }, { name: 'Ankles that bend', ask: 'All the way down, do your heels stay on the floor?', step: 3, at: [0.57, 0.885] },
  ],
  push: [
    { name: 'Arms that press', ask: 'Can you do eight push-ups on a counter?', step: 0, at: [0.39, 0.62] }, { name: 'A body in one line', ask: 'On a bench, do your hips stay level for six push-ups?', step: 1, at: [0.56, 0.54] },
    { name: 'Strength near the floor', ask: 'Can you do five on the bottom stair?', step: 2, at: [0.28, 0.8] }, { name: 'A slow way down', ask: 'Can you take four seconds to lower to the floor?', step: 3, at: [0.27, 0.46] },
  ],
  hang: [
    { name: 'Hands that hold', ask: 'Feet flat on the step, can you hold the bar for twenty seconds?', step: 0, at: [0.39, 0.15] }, { name: 'Shoulders that reach', ask: 'Are your arms comfortable straight overhead?', step: 0, at: [0.42, 0.35] },
    { name: 'Arms that take weight', ask: 'With bent knees, can you hold for twenty seconds?', step: 1, at: [0.62, 0.25] }, { name: 'Trust without your feet', ask: 'Toes only, can you hold for fifteen seconds?', step: 2, at: [0.64, 0.7] },
  ],
};
/** The first thing that isn't fully there, in the order they build on each other. Null when all four are. */
export const holding = (have: readonly Have[]): number | null => { const i = have.findIndex((h) => h !== 'yes'); return i < 0 ? null : i; };
type V = 'home' | 'pick' | 'ask' | 'go' | 'felt' | 'real' | 'can';
type S = { view: V; tab: TabId; move: MoveId | null; have: Have[]; open: number | null; asking: number; days: number[]; gap: boolean; kept: string | null };
const base: S = { view: 'home', tab: 'progress', move: 'squat', have: ['yes', 'yes', 'almost', 'no'], open: null, asking: 0, days: [2, 5], gap: false, kept: null };
const STARTS: Record<string, Partial<S>> = {
  home: {}, empty: { move: null }, choose: { view: 'pick', move: null }, ask: { view: 'ask', have: ['no', 'no', 'no', 'no'] }, part: { open: 3 }, practice: { view: 'go' }, felt: { view: 'felt' }, gap: { gap: true }, all: { have: ['yes', 'yes', 'yes', 'yes'] }, real: { view: 'real', have: ['yes', 'yes', 'yes', 'yes'] },
  can: { view: 'can', have: ['yes', 'yes', 'yes', 'yes'] }, later: { kept: MOVEMENTS.squat.after[1] },
};
const SAID: Readonly<Record<Have, string>> = { yes: 'Yes', almost: 'Almost', no: 'Not yet' };
const ANSWERS = [['yes', 'Yes'], ['almost', 'Almost'], ['no', 'Not yet']] as const;

/** The whole movement with the four things numbered on it. */
function Numbered({ move, have, now, height, onPick }: { move: MoveId; have: readonly Have[]; now: number | null; height: number; onPick: (i: number) => void }) {
  const { look } = useEnv(), wide = height * shapeOf(MOVEMENTS[move].real), low = move === 'floor' || move === 'squat' ? height * 0.27 : 0;
  return (
    // Low positions leave the top of the picture empty, so that part is cut off.
    <View style={{ height: height - low, overflow: 'hidden' }}><View style={{ width: wide, height, marginTop: -low, alignSelf: 'center' }}>
      <Person pose={MOVEMENTS[move].real} at={move === 'floor' ? 0 : 1} height={height} label={MOVEMENTS[move].name} />
      {NEEDS[move].map((n, i) => { const hot = i === now, there = have[i] === 'yes'; return (
        <Tap key={n.name} label={`${i + 1}. ${n.name}: ${SAID[have[i]]}`} onPress={() => onPick(i)} style={{ position: 'absolute', left: n.at[0] * wide - 22, top: n.at[1] * height - 22, width: 44, height: 44, alignItems: 'center' }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: there || hot ? look.accent : look.soft, backgroundColor: hot ? look.accent : look.raised }}>{there ? <I name="check" size={17} c={look.accent} /> : <T s={16} f="strong" lh={1.1} c={hot ? look.onAccent : look.ink}>{String(i + 1)}</T>}</View>
        </Tap>); })}
    </View></View>
  );
}

export default function V10({ start }: VersionProps) {
  const { look, short } = useEnv(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = s.move ? MOVEMENTS[s.move] : null, go = (tab: TabId) => keep.set({ tab, view: 'home' }), [why, setWhy] = useState<string | null>(null), [placed, setPlaced] = useState(false);
  const mark = (i: number, h: Have) => s.have.map((was, j) => (j === i ? h : was));
  if (s.view === 'pick') return <Stage onBack={() => keep.set({ view: 'home' })} back="Progress"><Title>Pick a movement and see what it needs</Title><Box mt={14}><FourMoves at={null} onPick={(move) => keep.set({ move, view: 'ask', days: goodDays(move), asking: 0, have: ['no', 'no', 'no', 'no'] })} size={short ? 92 : 120} /></Box></Stage>;
  if (s.view === 'ask' && s.move && m) {
    if (needsPlace(s.move) && !placed) return <BeforeStart move={s.move} name="Four short questions, tried out" back="Movements" onReady={() => setPlaced(true)} onNot={() => keep.set({ view: 'home', tab: 'progress' })} />;
    const n = NEEDS[s.move][s.asking], x = m.steps[n.step], on = (h: Have) => { const have = mark(s.asking, h); if (s.asking === 3 || h === 'no') keep.set({ have, view: 'home', tab: 'progress' }); else keep.set({ have, asking: s.asking + 1 }); };
    return (
      <Stage id={s.asking} onBack={() => (s.asking ? keep.set({ asking: s.asking - 1 }) : keep.set({ view: 'pick' }))} side={<Box px={8}><Soft>{`${s.asking + 1} of 4`}</Soft></Box>}>
        <Title>{n.ask}</Title><Person pose={x.pose} height={short ? 180 : 300} label={x.name} /><Box mt={6} mb={10}><Soft>{`${x.how} Something sturdy within reach. Stop if it hurts.`}</Soft></Box><Choices of={ANSWERS} at={null} onPick={on} />
        <Box mt={8} g={2}><Btn kind="text" left label="I’d rather not try that today" onPress={() => keep.set({ view: 'home', tab: 'progress' })} /><Review move={s.move} /></Box>
      </Stage>
    );
  }
  const now = holding(s.have);
  if (s.view === 'go' && s.move && m) { const i = s.open ?? now ?? 3; return <Practice move={s.move} step={m.steps[NEEDS[s.move][i].step]} share={s.gap ? 0.5 : 1} back="Progress" onLeave={() => keep.set({ view: 'home' })} onDone={() => keep.set({ view: 'felt', open: i })} />; }
  if (s.view === 'felt' && s.move) { const i = s.open ?? now ?? 3, n = NEEDS[s.move][i]; return (
    <Stage><Box flex={1} ju="center" g={16}><Soft>{n.name}</Soft><Title>{n.ask}</Title><Choices of={ANSWERS} at={null} onPick={(h) => { const have = mark(i, h), next = holding(have); keep.change({ have, view: 'home', open: null, gap: false }, h === 'yes' ? (next === null ? 'All four are there' : `That’s there. Next: ${NEEDS[s.move ?? 'squat'][next].name.toLowerCase()}`) : h === s.have[i] ? 'Practiced. Same answer as before' : `${n.name}: ${SAID[h].toLowerCase()}`); }} /><Soft>Compare with the first day you were asked, not with yesterday.</Soft></Box></Stage>
  ); }
  if (s.view === 'real' && s.move) return <RealTry move={s.move} back="Progress" onDid={() => keep.set({ view: 'can' })} onNearly={() => keep.change({ view: 'home', have: mark(3, 'almost') }, `Back to practicing: ${NEEDS[s.move ?? 'squat'][3].name.toLowerCase()}`)} onNot={() => keep.set({ view: 'home' })} />;
  if (s.view === 'can' && s.move) return <CanDo move={s.move} onPick={(kept) => keep.set({ kept, view: 'home', tab: 'progress' })}><Soft>{`${NEEDS[s.move][3].name} came last.`}</Soft></CanDo>;
  if (s.tab !== 'progress' || !m || !s.move || s.kept) return (
    <Elsewhere tab={s.tab} onGo={go} entry={s.tab === 'today' && m && now !== null && !s.kept ? <Tap label="Open Progress" onPress={() => go('progress')}><Box row al="center" ju="space-between" p={14} bg={look.quiet} r={look.radius}><Box flex={1}><T f="strong">{NEEDS[m.id][now].name}</T><Soft>{`3 minutes toward ${m.short.toLowerCase()}`}</Soft></Box><I name="chevron-right" c={look.soft} /></Box></Tap>
      : s.tab !== 'progress' ? undefined : s.kept && m ? <Box g={6}><T s={20} f="strong">{`You can ${m.can}`}</T><Soft>{`Since December 30. ${keptLine(s.kept)}`}</Soft><Btn kind="text" left label="See what another one needs" onPress={() => keep.set({ view: 'pick', kept: null, move: null })} /></Box>
      : <Box g={8} p={16} bg={look.quiet} r={look.radius}><T s={20} f="strong">What’s between you and it?</T><Soft>Pick something you can’t do yet and see which part needs work.</Soft><Btn small label="Pick a movement" onPress={() => keep.set({ view: 'pick' })} /></Box>} />
  );
  const move = s.move, needs = NEEDS[move], x = now === null ? null : m.steps[needs[now].step];
  return (
    <Stage id="home" tabs={<Tabs at="progress" onGo={go} />} foot={x ? <Btn label={`Practice, ${amount(x, s.gap ? 0.5 : 1)}`} onPress={() => keep.set({ view: 'go', open: null })} /> : <Btn label="Try the whole thing" onPress={() => keep.set({ view: 'real' })} />}>
      <Title>{`What a ${m.short.toLowerCase().replace(/^up from the floor$/, 'floor get-up').replace(/^hang from a bar$/, 'hang')} needs`}</Title>
      <Box my={6}><Numbered move={move} have={s.have} now={now} height={move === 'push' ? (short ? 190 : 226) : move === 'hang' ? (short ? 230 : 300) : short ? 250 : 330} onPick={(i) => keep.set({ open: s.open === i ? null : i })} /></Box>
      {now !== null && x ? <Rise id={now}><Box g={2}><Soft>Holding it back now</Soft><T s={22} f="display">{needs[now].name}</T><T>{`${x.name}, ${amount(x, s.gap ? 0.5 : 1)}. ${x.how}`}</T></Box></Rise> : <Rise><Box g={2}><T s={22} f="display">All four are there</T><T>Pick a day when you’re fresh and try the whole thing.</T></Box></Rise>}
      <Undo said={keep.said} onUndo={keep.undo} />
      {s.gap ? <Rise><Box my={8} p={12} r={look.radius} bg={look.wash} g={2}><T lh={1.35}>Twelve days since you checked these. They may have shifted a little, either way.</T><Btn small kind="text" left label="Check all four again, 3 minutes" onPress={() => keep.set({ view: 'ask', asking: 0, gap: false })} /></Box></Rise> : null}
      <Box mt={8}>{needs.map((n, i) => { const open = s.open === i, y = m.steps[n.step]; return (
        <View key={n.name}><Tap label={`${n.name}: ${SAID[s.have[i]]}. ${open ? 'Close' : 'Open'}`} onPress={() => keep.set({ open: open ? null : i })}><Box row al="center" g={10} min={46}><I name={s.have[i] === 'yes' ? 'circle-check' : s.have[i] === 'almost' ? 'circle-dot' : 'circle-dashed'} size={22} c={s.have[i] === 'no' ? look.soft : look.accent} /><Box flex={1}><T f={i === now ? 'strong' : 'body'} lh={1.25}>{`${i + 1}. ${n.name}`}</T></Box><T c={look.soft} lh={1.25}>{SAID[s.have[i]]}</T><I name={open ? 'chevron-up' : 'chevron-down'} size={18} c={look.soft} /></Box></Tap>
          {open ? <Rise><Box row g={12} al="center" mb={10}><Still pose={y.pose} height={move === 'push' ? 60 : 92} /><Box flex={1} g={4}><T lh={1.35}>{n.ask}</T></Box></Box><Choices across of={ANSWERS} at={s.have[i]} onPick={(h) => keep.change({ have: mark(i, h) }, `${n.name}: ${SAID[h].toLowerCase()}`)} /><Btn kind="text" left label="Practice this one" onPress={() => keep.set({ view: 'go' })} /></Rise> : null}</View>); })}</Box>
      <More label={`Days: ${dayWords(s.days)}`}><Days move={move} on={s.days} onChange={(days) => keep.set({ days })} /></More>
      <Why move={move} at={why} onPick={setWhy} />
      <Btn kind="text" left label="Try the whole thing today" onPress={() => keep.set({ view: 'real' })} />
    </Stage>
  );
}
