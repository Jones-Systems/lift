// 7. Refined: always the real movement, with as much help as today needs. The help is furniture you already have. Going
// back is turning the help up, which people do anyway, so there is nothing to fail.
import { useState } from 'react';
import { View } from 'react-native';
import { amount, goodDays, MOVEMENTS, MOVE_IDS, type MoveId } from './data';
import { Box, Btn, Choices, Elsewhere, I, More, Review, Rise, Soft, st, Stage, T, Tap, Title, Undo, useEnv, type TabId, type VersionProps } from './kit';
import { CanDo, Days, dayWords, keptLine, Practice, RealTry, useKeep } from './parts';
import { Person } from './person/Person';
import { Still } from './person/Still';

/** What gives the help at home, from most to least. The last one is no help at all. */
const HELP: Readonly<Record<MoveId, readonly [string, string, string, string, string]>> = {
  floor: ['Dining chair', 'One hand on a stool', 'A stool within reach', 'A hand on the floor', 'No help'],
  squat: ['Dining chair', 'Low stool', 'Kitchen counter to hold', 'A thin book under each heel', 'No help'],
  push: ['Kitchen counter', 'Patio bench', 'Bottom stair', 'Knees on the way up', 'No help'],
  hang: ['Step, both feet flat', 'Step, knees bent', 'Step, toes only', 'Step under you, feet off briefly', 'Step only to get down'],
};
type V = 'home' | 'pick' | 'check' | 'have' | 'go' | 'felt' | 'real' | 'can';
type S = { view: V; tab: TabId | null; move: MoveId | null; help: number; least: number; have: number[]; days: number[]; gap: boolean; kept: string | null };
const base: S = { view: 'home', tab: 'today', move: 'push', help: 1, least: 2, have: [0, 1, 2, 3], days: [0, 3, 5], gap: false, kept: null };
const STARTS: Record<string, Partial<S>> = {
  today: {}, first: { move: null }, choose: { view: 'pick', move: null }, check: { view: 'check' }, have: { view: 'have' }, home: { tab: null }, less: { tab: null, help: 3, least: 3 }, gap: { tab: null, gap: true, help: 0 },
  practice: { view: 'go' }, felt: { view: 'felt' }, none: { tab: null, help: 4, least: 3 }, real: { view: 'real', help: 4 }, can: { view: 'can', help: 4, least: 4 }, later: { kept: MOVEMENTS.push.after[0] },
};
/** The next kind of help in one direction, skipping what somebody doesn't have at home. No help is always there. */
export function turnHelp(help: number, by: 1 | -1, have: readonly number[]): number {
  for (let to = help + by; to >= 0 && to <= 4; to += by) if (to === 4 || have.includes(to)) return to;
  return help;
}

export default function V7({ start }: VersionProps) {
  const { look, short } = useEnv(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = s.move ? MOVEMENTS[s.move] : null, names = HELP[s.move ?? 'push'], [asked, setAsked] = useState(false);
  const home = (p: Partial<S> = {}) => keep.set({ view: 'home', tab: null, ...p });
  if (s.view === 'pick') return (
    <Stage onBack={() => keep.set({ view: 'home', tab: 'today' })} back="Today"><Title>What would you like to do one day without help?</Title>
      <Box mt={8}>{MOVE_IDS.map((id) => <Tap key={id} label={MOVEMENTS[id].name} onPress={() => { setAsked(true); keep.set({ move: id, days: goodDays(id), view: 'check' }); }}><Box row g={16} al="center" min={short ? 84 : 106}><Box flex={1}><T s={22} f="display">{MOVEMENTS[id].short}</T><Soft s={16}>{MOVEMENTS[id].whys[0]}</Soft></Box><Still pose={MOVEMENTS[id].real} at={id === 'floor' ? 0 : 1} height={id === 'push' ? 60 : 92} /></Box></Tap>)}</Box></Stage>
  );
  if (s.view === 'check' && m) return (
    <Stage onBack={() => keep.set({ view: 'pick' })}><Title>{m.check.ask}</Title><Box mt={8}><T>{m.check.how}</T></Box><Person pose={m.check.pose} height={short ? 170 : 250} label={m.check.ask} />
      <Box mt={10} g={8}><Choices of={m.check.answers.map(([l], i) => [i, l] as const)} at={null} onPick={(i) => keep.set(i === 2 ? { view: 'home', tab: 'today', move: null } : { view: 'have', help: m.check.answers[i][1], least: m.check.answers[i][1] })} /><Review move={m.id} /></Box></Stage>
  );
  if (s.view === 'have' && m) return (
    <Stage onBack={() => (asked ? keep.set({ view: 'check' }) : home())} foot={<Btn label="That’s what I have" onPress={() => home({ help: s.have.includes(s.help) || s.help === 4 ? s.help : turnHelp(s.help, -1, s.have) })} />}>
      <Title>What can help you at home?</Title><Box mt={8} mb={8}><Soft>Sturdy things only. Anything that could slide goes against a wall. Leave out what you don’t have.</Soft></Box>
      {names.slice(0, 4).map((name, i) => { const on = s.have.includes(i); return (
        <Tap key={name} role="checkbox" on={on} label={name} onPress={() => { if (!on) keep.set({ have: [...s.have, i].sort((a, b) => a - b) }); else if (s.have.length > 1) keep.set({ have: s.have.filter((h) => h !== i) }); }}>
          <Box row g={14} al="center" min={short ? 74 : 98}><Box w={112} al="center"><Still pose={m.steps[i].pose} height={s.move === 'push' ? 66 : 92} /></Box><Box flex={1}><T s={20} f="strong" c={on ? look.ink : look.soft}>{name}</T></Box><View style={[st.tick, { borderColor: on ? look.accent : look.soft, backgroundColor: on ? look.accent : undefined }]}>{on ? <I name="check" size={17} c={look.onAccent} /> : null}</View></Box>
        </Tap>); })}
    </Stage>
  );
  if (s.view === 'go' && m && s.move) return <Practice move={s.move} step={m.steps[s.help]} share={s.gap ? 0.5 : 1} note={`Today’s help: ${names[s.help].toLowerCase()}.`} onLeave={() => home()} onDone={() => keep.set({ view: 'felt' })} />;
  if (s.view === 'felt' && m) return (
    <Stage><Box flex={1} ju="center" g={18}><Title>Was that the right amount of help?</Title>
      <Choices of={[['less', 'I needed less'], ['right', 'Just right'], ['more', 'I wanted more']] as const} at={null} onPick={(f) => {
        const help = f === 'less' ? turnHelp(s.help, 1, s.have) : f === 'more' ? turnHelp(s.help, -1, s.have) : s.help;
        keep.change({ view: 'home', tab: null, help, least: f === 'more' ? s.least : Math.max(s.least, s.help), gap: false }, help === s.help ? 'Same help next time' : `Next time: ${names[help].toLowerCase()}`);
      }} /></Box></Stage>
  );
  if (s.view === 'real' && s.move) return <RealTry move={s.move} lead="With no help at all" onDid={() => keep.set({ view: 'can', least: 4 })} onNearly={() => keep.change({ view: 'home', tab: null, help: 3 }, 'A little help again, and close')} onNot={() => home({ help: 3 })} />;
  if (s.view === 'can' && s.move) return <CanDo move={s.move} onPick={(kept) => keep.set({ kept, view: 'home', tab: 'today' })}><T>The help stays where it is. Use it any day you like.</T></CanDo>;
  if (s.tab) return (
    <Elsewhere tab={s.tab} onGo={(tab) => keep.set({ tab })} entry={s.tab !== 'today' ? undefined : !m ? (
      <Box g={10}><T s={24} f="display">Some things need a little help at first.</T><T>Choose one you’d like to do without, some day.</T><Btn small label="Choose" onPress={() => keep.set({ view: 'pick' })} /></Box>
    ) : (
      <Tap label={`${m.name}. Open`} onPress={() => (s.kept ? keep.set({ view: 'pick', kept: null, move: null }) : home())}><Box row g={14} al="center"><Box flex={1} g={2}><T s={24} f="display">{s.kept ? `You can ${m.can}` : m.short}</T><Soft>{s.kept ? keptLine(s.kept) : `Today with: ${names[s.help].toLowerCase()}`}</Soft></Box><Still pose={m.steps[s.help].pose} height={s.move === 'push' ? 74 : 96} /></Box></Tap>
    )} />
  );
  if (!m || !s.move) return <Stage foot={<Btn label="Choose" onPress={() => keep.set({ view: 'pick' })} />}><Title>Nothing chosen yet</Title></Stage>;
  const x = m.steps[s.help], none = s.help === 4, most = turnHelp(s.help, -1, s.have) === s.help, big = { width: 58, height: 58, borderRadius: 29, backgroundColor: look.quiet };
  return (
    <Stage id="home" onBack={() => keep.set({ tab: 'today' })} back="Today" foot={none ? <Btn label="Try it with no help" onPress={() => keep.set({ view: 'real' })} /> : <Btn label={x.unit === 'seconds' ? `Hold for ${amount(x, s.gap ? 0.5 : 1)}` : `Do it ${amount(x, s.gap ? 0.5 : 1)}`} onPress={() => keep.set({ view: 'go' })} />}>
      <Title>How much help today?</Title>
      {s.gap ? <Rise><Box mt={6}><T>You’ve been away a week, so I turned the help up. Turn it down if you feel like it.</T></Box></Rise> : <Box mt={4}><Soft>{m.name}</Soft></Box>}
      <Box my={short ? 4 : 14}><Person pose={x.pose} height={short ? 170 : s.move === 'push' ? 222 : 290} label={x.name} /></Box>
      <Box row al="center" g={10}>
        <Tap label="More help" disabled={most} onPress={() => home({ help: turnHelp(s.help, -1, s.have) })} style={[st.round, big]}><I name="plus" /></Tap>
        <Box flex={1} al="center"><T s={24} f="display" center live>{names[s.help]}</T></Box>
        <Tap label="Less help" disabled={none} onPress={() => home({ help: turnHelp(s.help, 1, s.have) })} style={[st.round, big]}><I name="minus" /></Tap>
      </Box>
      <Box row ju="space-between" mt={4}><Soft s={16}>More help</Soft><Soft s={16}>Less help</Soft></Box>
      <Undo said={keep.said} onUndo={keep.undo} />
      <Box mt={12} g={2}><T>{x.how}</T><Soft>{`Least help so far: ${names[s.least].toLowerCase()}, on Sunday.`}</Soft></Box>
      <Box mt={4}>
        <More label={`Days: ${dayWords(s.days)}`}><Days move={s.move} on={s.days} onChange={(days) => keep.set({ days })} /></More>
        <More label="When to turn it down"><T>When the last few felt like the first few, and nothing hurt. Try less for one go. If you want the help back, take it.</T></More>
        <Btn kind="text" left label="What I have at home" onPress={() => { setAsked(false); keep.set({ view: 'have' }); }} />
      </Box>
    </Stage>
  );
}
