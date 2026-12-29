// 9. Clinical: begin with one honest try. How far it got picks today's practice, so nobody has to know which step they are
// on. Tries are spaced out, and after time away the try is left out.
import { useState } from 'react';
import { View } from 'react-native';
import { amount, MOVEMENTS, type MoveId } from './data';
import { Box, Btn, Elsewhere, FourMoves, I, Lifts, More, Review, Rise, SetUp, Soft, Stage, StopRow, T, Tabs, Tap, Title, Undo, useEnded, useEnv, useTall, type TabId, type VersionProps } from './kit';
import { CanDo, keptLine, needsPlace, Practice, useKeep, Why } from './parts';
import { Person } from './person/Person';
import { Still } from './person/Still';

/** How far a try can get: what to call it, the moment to draw, and the step that works on it. */
const FAR: Readonly<Record<MoveId, readonly (readonly [name: string, short: string, share: number, step: number])[]>> = {
  floor: [['I needed both hands early on', 'Both hands', 0.16, 3], ['Up to one knee', 'One knee', 0.42, 1], ['Nearly up, one hand helped', 'One hand', 0.68, 2], ['All the way up', 'All of it', 1, 4]],
  squat: [['As low as a chair', 'Chair', 0.5, 1], ['Low, but I tipped back', 'Low, tipping', 0.76, 2], ['Down, but my heels came up', 'Heels up', 0.93, 3], ['Down, heels flat', 'All of it', 1, 4]],
  push: [['I stayed near the top', 'Near the top', 0.25, 0], ['Halfway down and back', 'Halfway', 0.52, 1], ['Down, but not back up', 'Down only', 1, 3], ['Down and back up', 'All of it', 0, 4]],
  hang: [['Feet stayed flat', 'Feet flat', 0, 1], ['My arms took some weight', 'Some weight', 0.3, 2], ['Feet off for a moment', 'A moment', 0.75, 3], ['I hung there', 'All of it', 1, 4]],
};
type Try = Readonly<{ on: string; far: number }>;
type V = 'home' | 'pick' | 'setup' | 'try' | 'far' | 'today' | 'go' | 'can';
type S = { view: V; tab: TabId; move: MoveId | null; tries: Try[]; step: number; tried: boolean; done: boolean; gap: boolean; kept: string | null };
const TRIES: Try[] = [{ on: 'Dec 2', far: 0 }, { on: 'Dec 9', far: 0 }, { on: 'Dec 16', far: 1 }, { on: 'Dec 23', far: 1 }];
const base: S = { view: 'home', tab: 'workout', move: 'push', tries: TRIES, step: 1, tried: false, done: false, gap: false, kept: null };
const STARTS: Record<string, Partial<S>> = {
  home: {}, empty: { move: null, tries: [] }, choose: { view: 'pick', move: null, tries: [] }, setup: { view: 'setup' }, try: { view: 'try' }, far: { view: 'far' }, today: { view: 'today', tried: true, step: 3, tries: [...TRIES, { on: 'Today', far: 2 }] },
  less: { view: 'today', tried: true, step: 0, tries: [...TRIES, { on: 'Today', far: 0 }] }, done: { tried: true, done: true, step: 3, tries: [...TRIES, { on: 'Today', far: 2 }] }, gap: { gap: true }, can: { view: 'can', tries: [...TRIES, { on: 'Today', far: 3 }] }, later: { kept: MOVEMENTS.push.after[0] },
};

/** Every try on one small chart: when along the bottom, how far up the side. Words name each height. */
function Tries({ move, tries }: { move: MoveId; tries: readonly Try[] }) {
  const { look, scale } = useEnv(), rows = FAR[move], high = scale > 1.4 ? 56 : 40, show = tries.slice(scale > 1.4 ? -4 : -6);
  return (
    <View accessible accessibilityLabel={`Your tries. ${show.map((t) => `${t.on}: ${rows[t.far][1]}`).join('. ')}`}>
      {[3, 2, 1, 0].map((r) => (
        <View key={r} style={{ flexDirection: 'row', alignItems: 'center', height: high }}>
          <View style={{ width: scale > 1.4 ? 150 : 104 }}><T s={16} c={r === 3 ? look.ink : look.soft} f={r === 3 ? 'strong' : 'body'} lh={1.15}>{rows[r][1]}</T></View>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: r === 3 ? look.accent : look.line }} />
            {show.map((t, i) => { const now = i === show.length - 1, on = t.far === r; return <View key={t.on + i} style={{ flex: 1, alignItems: 'center' }}>{on ? <View style={{ width: now ? 20 : 14, height: now ? 20 : 14, borderRadius: 10, backgroundColor: now ? look.accent : look.soft, borderWidth: 3, borderColor: look.paper }} /> : null}</View>; })}
          </View>
        </View>
      ))}
      <View style={{ flexDirection: 'row', paddingLeft: scale > 1.4 ? 150 : 104 }}>{show.map((t, i) => <View key={t.on + i} style={{ flex: 1, marginHorizontal: -12 }}><T s={16} c={look.soft} center lh={1.15} lines={1}>{scale > 1.4 && t.on === 'Today' ? '30' : t.on.replace('Dec ', '')}</T></View>)}</View>
    </View>
  );
}

export default function V9({ start }: VersionProps) {
  const { look, short } = useEnv(), tall = useTall(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = s.move ? MOVEMENTS[s.move] : null, go = (tab: TabId) => keep.set({ tab, view: 'home' }), [pick, setPick] = useState<number | null>(null), [why, setWhy] = useState<string | null>(null);
  useEnded(() => keep.set({ view: 'home', tab: 'workout', tried: true, done: true }));
  if (s.view === 'pick') return <Stage onBack={() => keep.set({ view: 'home' })} back="Workout"><Title>What are you going to try?</Title><Box mt={6} mb={12}><Soft>You don’t need to be able to do it. How far you get is what’s useful.</Soft></Box><FourMoves at={null} onPick={(move) => keep.set({ move, tries: [], view: 'setup', tried: false, done: false })} size={short ? 90 : 116} /></Stage>;
  if (s.view === 'setup' && m) return (
    <Stage onBack={() => keep.set({ view: 'home' })} back="Workout"><Title>One try, while you’re fresh</Title><Box mt={6} mb={10}><T>{`${m.day} Stop wherever it stops.`}</T></Box>
      <SetUp move={m.id} onReady={() => keep.set({ view: 'try' })} onNot={() => keep.set({ view: 'today', step: s.step })} />
      {s.tries.length ? null : <Box mt={10}><More label="Not sure you should try?" open><T>{`First: ${m.check.ask[0].toLowerCase()}${m.check.ask.slice(1)} If that’s a no, skip the try today and start with practice.`}</T><Btn small kind="quiet" label="Skip the try, start gently" onPress={() => keep.set({ view: 'today', step: 0, tried: false })} /></More></Box>}<Review move={m.id} /></Stage>
  );
  if (s.view === 'try' && m) return (
    <Stage scroll={false} onBack={() => keep.set({ view: 'home' })} back="Workout" foot={<Box g={2}><Btn label="That was my try" onPress={() => { setPick(null); keep.set({ view: 'far' }); }} /><Btn kind="text" label="Skip it today" onPress={() => keep.set({ view: 'today' })} /><StopRow /></Box>}>
      <Box flex={1} ju="space-evenly"><Box g={6}><T s={short ? 28 : 36} f="display" head>Once. No second try.</T><T>{m.day}</T></Box><Person pose={m.real} height={tall(short ? 150 : m.id === 'push' ? 224 : 290)} label={m.name} /></Box>
    </Stage>
  );
  if (s.view === 'far' && s.move) {
    const move = s.move, rows = FAR[move];
    return (
      <Stage onBack={() => keep.set({ view: 'try' })} foot={<Btn label="That’s how far" disabled={pick === null} onPress={() => { if (pick === null) return; if (pick === 3) keep.set({ view: 'can', tries: [...s.tries, { on: 'Today', far: 3 }], tried: true }); else keep.set({ view: 'today', step: rows[pick][3], tried: true, tries: [...s.tries, { on: 'Today', far: pick }] }); }} />}>
        <Title>How far did you get?</Title>
        <Box mt={10} g={6}>{rows.map(([name, , share], i) => { const on = pick === i; return (
          <Tap key={name} role="radio" on={on} label={name} onPress={() => setPick(i)} style={{ borderRadius: look.radius, backgroundColor: on ? look.deep : look.quiet, paddingHorizontal: 12, paddingVertical: 4 }}><Box row al="center" g={12} min={short ? 86 : 122}><Person pose={MOVEMENTS[move].real} at={share} height={move === 'push' ? 82 : short ? 80 : 114} label={name} ground={on ? look.deep : look.quiet} /><Box flex={1}><T s={18} f="strong" lh={1.25}>{name}</T></Box>{on ? <I name="check" c={look.accent} /> : null}</Box></Tap>); })}</Box>
      </Stage>
    );
  }
  if (s.view === 'today' && m && s.move) {
    const x = m.steps[s.step], got = s.tried ? s.tries[s.tries.length - 1] : null, was = s.tries[s.tries.length - 2], swaps = [s.step - 1, s.step + 1].filter((i) => i >= 0 && i < 4);
    return (
      <Stage onBack={() => keep.set({ view: 'home' })} back="Workout" foot={<><Btn label={`Practice, ${x.minutes} minutes`} onPress={() => keep.set({ view: 'go' })} /><Btn kind="text" label="Leave it at the try" onPress={() => keep.set({ view: 'home', done: true })} /></>}>
        <Title>{got ? `${FAR[s.move][got.far][0]}.` : 'Straight to practice.'}</Title>
        <Box mt={6}><T>{!got ? 'No try today. This keeps you going all the same.' : was && got.far < was.far ? 'Less far than last week. That’s one day, so today is lighter and next week tells more.' : was && got.far > was.far ? 'Further than last week. So today works on what came next.' : 'So today works on what comes next.'}</T></Box>
        <Person pose={x.pose} height={short ? 150 : s.move === 'push' ? 210 : 260} label={x.name} />
        <Box g={2}><T s={22} f="display">{`${x.name}, ${amount(x, s.gap ? 0.5 : 1)}`}</T><T>{x.how}</T><Soft>{`${x.help}.`}</Soft></Box><Undo said={keep.said} onUndo={keep.undo} />
        <Box mt={6}><More label="Swap it">{swaps.map((i) => <Tap key={i} label={m.steps[i].name} onPress={() => keep.change({ step: i }, `Swapped for ${m.steps[i].short.toLowerCase()}`)}><Box row g={12} al="center" min={64}><Box w={90} al="center"><Still pose={m.steps[i].pose} height={s.move === 'push' ? 52 : 66} /></Box><Box flex={1}><T f="strong" lh={1.25}>{m.steps[i].name}</T><Soft s={16}>{i < s.step ? 'Easier' : 'Harder'}</Soft></Box></Box></Tap>)}</More></Box>
      </Stage>
    );
  }
  if (s.view === 'go' && m) return <Practice move={m.id} step={m.steps[s.step]} share={s.gap ? 0.5 : 1} back="Workout" onLeave={() => keep.set({ view: 'home', tab: 'workout' })} onDone={() => keep.set({ view: 'home', tab: 'workout', done: true, gap: false })} />;
  if (s.view === 'can' && m && s.move) return <CanDo move={m.id} onPick={(kept) => keep.set({ kept, view: 'home', tab: 'workout' })}><Box p={14} r={look.radius} bg={look.paper}><Tries move={s.move} tries={s.tries} /></Box></CanDo>;
  if (s.tab !== 'workout') return <Elsewhere tab={s.tab} onGo={go} entry={s.tab === 'today' && m && !s.done && !s.kept ? <Tap label="Open Workout" onPress={() => go('workout')}><Soft>{`Begins with one try: ${m.short.toLowerCase()}`}</Soft></Tap> : undefined} />;
  return (
    <Stage id="home" tabs={<Tabs at="workout" onGo={go} />} foot={!m || s.kept || s.done ? undefined : s.gap ? <Btn label="Start with practice" onPress={() => keep.set({ view: 'today', tried: false })} /> : <Btn label="Make today’s try" onPress={() => keep.set({ view: 'setup' })} />}>
      <Soft>Upper body, 40 minutes</Soft>
      {!m || !s.move ? <Box g={10} mt={4}><Title>Begin with something you can’t do yet</Title><T>One try at the start of a workout, then three minutes of whatever the try shows. Your lifts follow as always.</T><Btn small label="Choose a movement" onPress={() => keep.set({ view: 'pick' })} /><Box mt={14}><Lifts /></Box></Box>
        : s.kept ? <Box g={8} mt={4}><Title>{`You can ${m.can}.`}</Title><Soft>{`${keptLine(s.kept)} The first four minutes are free again.`}</Soft><Btn kind="text" left label="Try something else" onPress={() => keep.set({ view: 'pick', kept: null, move: null })} /><Box mt={14}><Lifts /></Box></Box>
        : <Box g={8}>
          <Title>{s.done ? 'Done. Next try on January 6' : s.gap ? 'No try today' : m.short}</Title>
          <T>{s.done ? 'One try a week is plenty. Practice is on Friday, in the warm-up.' : s.gap ? 'You’ve been away ten days. Practice first, at half the amount, and try again next week.' : 'One try first. How far you get picks the three minutes after it.'}</T>
          {s.done ? null : <Person pose={m.real} height={short ? 120 : s.move === 'push' ? 190 : 220} label={m.name} />}
          <Rise id={s.tries.length}>{s.tries.length ? <Tries move={s.move} tries={s.tries} /> : <Soft>No tries yet. The first one is only a starting point.</Soft>}</Rise>
          <Box mt={4}><More label="How this fits the week"><T>The try and the practice take the place of 4 warm-up minutes on Wednesdays. On Fridays there’s practice only.</T></More><Why move={m.id} at={why} onPick={setWhy} />{needsPlace(m.id) ? <Soft s={16}>You’ll set up safely before every try.</Soft> : null}</Box>
          <Box g={4} mt={4}><Soft>{s.done ? 'Next, as always' : 'After that, as always'}</Soft>{s.done ? <Box mt={6}><Lifts /></Box> : <T>Press, 3 sets of 9. Row, 3 sets of 10. Carry, 4 times.</T>}</Box></Box>}
    </Stage>
  );
}
