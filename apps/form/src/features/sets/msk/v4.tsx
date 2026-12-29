// 4. Standard: then and now. A private look every two weeks from the same spot, laid beside the last one. The person sees
// whether it is closer and decides. In this sample the 3D person stands in for the clip; nothing is filmed.
import { useState } from 'react';
import { View } from 'react-native';
import { amount, easierStep, goodDays, MOVEMENTS, nextStep, type MoveId } from './data';
import { Box, Btn, Choices, Elsewhere, FourMoves, I, More, Review, Rise, SetUp, Soft, Stage, StopRow, T, Tabs, Tap, Title, Undo, useEnv, useTall, useRoomy, type TabId, type VersionProps } from './kit';
import { CanDo, Days, dayWords, Practice, useKeep, Why } from './parts';
import { Person } from './person/Person';

type Look = { on: string; far: number };
type V = 'home' | 'pick' | 'setup' | 'look' | 'side' | 'compare' | 'go' | 'can';
type S = { view: V; tab: TabId; move: MoveId | null; step: number; looks: Look[]; days: number[]; due: boolean; gap: boolean };
const LOOKS: Look[] = [{ on: 'December 2', far: 0.42 }, { on: 'December 16', far: 0.55 }];
const base: S = { view: 'home', tab: 'progress', move: 'squat', step: 2, looks: LOOKS, days: [2, 5], due: true, gap: false };
const STARTS: Record<string, Partial<S>> = {
  home: {}, empty: { move: null, looks: [] }, first: { looks: [{ on: 'December 23', far: 0.42 }], due: false }, setup: { view: 'setup' }, look: { view: 'look' }, odd: { view: 'side' },
  compare: { view: 'compare', looks: [...LOOKS, { on: 'Today', far: 0.74 }], due: false }, gap: { gap: true, due: false }, can: { view: 'can', step: 4 },
};

/** Two looks at the same moment, as two halves of one picture. */
function Pair({ move, a, b, height }: { move: MoveId; a: Look; b: Look; height: number }) {
  const { look } = useEnv(), roomy = useRoomy(), pose = MOVEMENTS[move].real, stacked = roomy || move === 'push', tall = move === 'push' ? height * 0.52 : height;
  return (
    <View style={{ flexDirection: stacked ? 'column' : 'row', marginHorizontal: -look.gutter, gap: 2 }}>
      {[a, b].map((x, i) => (
        <View key={`${x.on}${i}`} style={{ flex: stacked ? undefined : 1, overflow: 'hidden', alignItems: 'center', backgroundColor: i ? look.wash : look.quiet, paddingVertical: 10 }}>
          <Person pose={pose} at={x.far} height={tall} label={x.on} ground={i ? look.wash : look.quiet} /><T f="strong" center lh={1.2}>{x.on}</T>
        </View>
      ))}
    </View>
  );
}

export default function V4({ start }: VersionProps) {
  const { look, short } = useEnv(), fit = useTall(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = s.move ? MOVEMENTS[s.move] : null;
  const [far, setFar] = useState(0.74), [rolling, setRolling] = useState(false), [why, setWhy] = useState<string | null>(null), go = (tab: TabId) => keep.set({ tab, view: 'home' });
  if (s.view === 'pick') return (
    <Stage onBack={() => keep.set({ view: 'home' })} back="Progress"><Title>What do you want to see change?</Title>
      <Box mt={14}><FourMoves at={null} onPick={(move) => keep.set({ move, looks: [], days: goodDays(move), view: 'setup' })} size={short ? 90 : 118} /></Box>
      <Box mt={12}><Soft>First you take one honest look at today. In two weeks you take another.</Soft></Box></Stage>
  );
  if (!m || !s.move) return s.tab !== 'progress' ? <Elsewhere tab={s.tab} onGo={go} /> : (
    <Elsewhere tab="progress" onGo={go} entry={<Box g={10}><T s={20} f="strong">Compare then and now</T><T>Choose something you can’t do yet, take a look at it today, and compare in two weeks. Only you ever see it.</T><Btn small label="Choose a movement" onPress={() => keep.set({ view: 'pick' })} /></Box>} />
  );
  const x = m.steps[s.step], move = s.move, last = s.looks[s.looks.length - 1];
  if (s.view === 'setup') return (
    <Stage onBack={() => keep.set({ view: 'home' })} back="Progress"><Title>{s.looks.length ? 'Same spot as last time' : 'Your first look'}</Title>
      <Box mt={8} mb={10}><T>{s.looks.length ? 'Phone on the shelf by the window, side on, whole body in view. Go only as far as feels good.' : `Stand the phone where you’ll find the same spot again, side on. ${m.check.how}`}</T></Box>
      <SetUp move={move} ready="Take a look" onReady={() => { setRolling(false); keep.set({ view: 'look' }); }} onNot={() => keep.change({ view: 'home', due: false }, 'No look today. I’ll ask again on Sunday')} /><Review move={move} /></Stage>
  );
  if (s.view === 'look') {
    const tall = fit(short ? 200 : 310);
    return (
      <Stage scroll={false} onBack={() => keep.set({ view: 'home' })} back="Cancel" foot={(
        <Box g={2}><Btn label={rolling ? 'That’s as far as I go' : 'Start'} onPress={() => { if (!rolling) setRolling(true); else keep.set({ view: 'compare', due: false, looks: [...s.looks, { on: 'Today', far }] }); }} /><StopRow /></Box>
      )}>
        <Box flex={1} ju="space-between">
          <Box g={4}><T s={short ? 26 : 32} f="display" head>{rolling ? 'Go as far as feels good' : 'Side on, whole body in view'}</T><Soft>Stand where you stood last time. The start is lined up for you.</Soft></Box>
          <Person pose={m.real} at={rolling ? far : 0} height={tall} label="You, now" />
          <Box g={6}><Soft s={16} center>For this sample, pick how far you went</Soft><Choices across of={[[0.5, 'A bit'], [0.74, 'Further'], [1, 'All of it']] as const} at={far} onPick={(f) => setFar(f)} /></Box>
        </Box>
      </Stage>
    );
  }
  if (s.view === 'side') return (
    <Stage foot={<Box g={6}><Btn label="Take it again" onPress={() => keep.set({ view: 'setup' })} /><Btn kind="text" label="Keep it without comparing" onPress={() => keep.change({ view: 'home', due: false }, 'Kept, but not laid beside the others')} /></Box>}>
      <Box flex={1} ju="center" g={14}><I name="rotate-cw" size={34} /><Title>These two can’t be compared.</Title><T>The phone stood somewhere else this time, so near and far look different. That says nothing about you.</T><Soft>Put it back on the shelf by the window, side on.</Soft></Box></Stage>
  );
  if (s.view === 'compare') {
    const a = s.looks[s.looks.length - 2], b = last, to = (step: number, said: string) => keep.change({ view: 'home', step }, said);
    return (
      <Stage onBack={() => keep.set({ view: 'home' })} back="Progress">
        {a ? (
          <><Title>Does today look closer?</Title><Box my={12}><Pair move={move} a={a} b={b} height={short ? 170 : 210} /></Box>
            <Choices of={[['yes', 'Yes, that’s closer'], ['same', 'About the same'], ['no', 'Further away today']] as const} at={null} onPick={(w) => {
              if (w === 'yes' && b.far >= 1) keep.set({ view: 'can' });
              else if (w === 'yes') to(nextStep(s.step), `Until the next look: ${m.steps[nextStep(s.step)].short.toLowerCase()}`);
              else if (w === 'same') to(s.step, 'Two more weeks of the same step');
              else to(easierStep(s.step), `Easier for two weeks: ${m.steps[easierStep(s.step)].short.toLowerCase()}`);
            }} />
            <Box mt={10}><Soft>You’re the judge. Bodies differ from day to day, so one look back means little.</Soft><Btn kind="text" left label="The phone stood somewhere else" onPress={() => keep.set({ view: 'side' })} /></Box></>
        ) : (
          <><Title>That’s today, December 30.</Title><Person pose={m.real} at={b.far} height={short ? 190 : 290} label="Your first look" /><T>You won’t need to look again until January 13. Until then, practice a little.</T>
            <Box mt={14}><Btn label="See what to practice" onPress={() => to(1, 'First look kept on this phone')} /></Box></>
        )}
      </Stage>
    );
  }
  if (s.view === 'go') return <Practice move={move} step={x} share={s.gap ? 0.5 : 1} back="Progress" onLeave={() => keep.set({ view: 'home' })} onDone={() => keep.change({ view: 'home', gap: false }, 'Practiced. The next look is still January 13')} />;
  if (s.view === 'can') return <CanDo move={move} person={false} onPick={(k) => keep.change({ view: 'home', tab: 'progress', due: false, looks: [LOOKS[0], { on: 'December 30', far: 1 }] }, k)}><Pair move={move} a={LOOKS[0]} b={{ on: 'December 30', far: 1 }} height={short ? 150 : 200} /></CanDo>;
  if (s.tab !== 'progress') return <Elsewhere tab={s.tab} onGo={go} entry={s.tab === 'today' && s.due ? <Tap label="Two weeks since your last look. Take one" onPress={() => keep.set({ tab: 'progress', view: 'setup' })}><Box row g={12} al="center" p={16} bg={look.quiet} r={look.radius}><I name="eye" /><Box flex={1}><T f="strong">Two weeks since your last look</T><Soft>{m.name}</Soft></Box><I name="chevron-right" c={look.soft} /></Box></Tap> : undefined} />;
  const a = s.looks[0], b = s.looks.length > 1 ? last : null;
  return (
    <Stage id="home" tabs={<Tabs at="progress" onGo={go} />} foot={s.due ? <Btn icon="eye" label="Take today’s look" onPress={() => keep.set({ view: 'setup' })} /> : <Btn label={`Practice, ${x.minutes} minutes`} onPress={() => keep.set({ view: 'go' })} />}>
      <Title>{m.short}</Title>
      <Box mt={10}>{b ? <Pair move={move} a={a} b={b} height={short ? 150 : 200} /> : <Person pose={m.real} at={a?.far ?? 0.4} height={short ? 170 : 240} label={`Your look on ${a?.on ?? 'day one'}`} />}</Box>
      {b ? null : <Soft center>{`${a?.on ?? 'Today'}. There’s nothing to compare yet. The next look is on ${a?.on === 'December 23' ? 'January 6' : 'January 13'}.`}</Soft>}
      <Undo said={keep.said} onUndo={keep.undo} />
      {s.gap ? <Rise><Box mt={10} p={14} r={look.radius} bg={look.wash}><T>No practice for a week. A look now would mostly show the week off, so it moved to January 20. Do half as much today.</T></Box></Rise> : null}
      <Box g={2} mt={12}><Soft>Until the next look</Soft><T s={20} f="strong">{x.name}</T><T>{`${amount(x, s.gap ? 0.5 : 1)}, ${dayWords(s.days)}. ${x.help}.`}</T></Box>
      <More label="Change the days"><Days move={move} on={s.days} onChange={(days) => keep.set({ days })} /></More>
      <More label={s.looks.length > 1 ? s.looks.length === 2 ? 'Both looks' : `All ${s.looks.length} looks` : 'Your one look'}>
        {s.looks.map((l, i) => <Box key={l.on + i} row ju="space-between" al="center"><T>{l.on}</T>{s.looks.length > 1 ? <Btn small kind="text" label="Delete" onPress={() => keep.change({ looks: s.looks.filter((_, j) => j !== i) }, `Look from ${l.on} deleted`)} /> : null}</Box>)}
        <Box row g={10} al="center"><I name="lock" size={18} c={look.soft} /><Box flex={1}><Soft s={16}>They stay on this phone. Nobody else sees them.</Soft></Box></Box>
      </More>
      <More label="What if I can’t tell?"><T>Then it’s the same step for two more weeks. You can also practice without ever looking.</T></More>
      <Why move={move} at={why} onPick={setWhy} />
      <Btn kind="text" left label="Work on something else" onPress={() => keep.set({ view: 'pick' })} />
    </Stage>
  );
}
