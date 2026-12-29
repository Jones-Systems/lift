// 6. Refined: one page a week, written with your coach. You answer in a tap or a few words and the next page follows from
// it. Moving on is agreed between the two of you; a week with nothing in it simply gets a shorter page.
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { amount, easierStep, goodDays, MOVEMENTS, MOVE_IDS, nextStep, type MoveId } from './data';
import { Box, Btn, Choices, Elsewhere, Field, I, More, Review, Rise, Soft, Stage, T, Tap, Title, Undo, useEnv, type TabId, type VersionProps } from './kit';
import { CanDo, Days, dayWords, keptLine, Practice, RealTry, useKeep } from './parts';
import { Person } from './person/Person';
import { Still } from './person/Still';

type Kind = 'first' | 'on' | 'same' | 'less' | 'gap' | 'real';
type Page = Readonly<{ on: string; kind: Kind; step: number }>;
type V = 'coach' | 'what' | 'why' | 'check' | 'page' | 'go' | 'real' | 'can';
type S = { view: V; tab: TabId; move: MoveId; why: string; pages: Page[]; at: number; days: number[]; heard: string | null; pain: boolean; kept: string | null };
const HEADS: Readonly<Record<Kind, string>> = { first: 'Your first page', on: 'One step on', same: 'The same again', less: 'A step back', gap: 'A short page', real: 'Try it this week' };
function words(move: MoveId, { kind, step }: Page): string {
  const m = MOVEMENTS[move], x = m.steps[step], what = `${x.name}, ${amount(x, kind === 'gap' ? 0.5 : 1)}.`;
  if (kind === 'first') return `This is where we begin. ${what} ${x.how}`;
  if (kind === 'on') return `Last week was steady, so this week is one step on. ${what} ${x.how}`;
  if (kind === 'same') return `Let’s have another week of the same. ${what} The second week often feels different from the first.`;
  if (kind === 'less') return `That was a step too far, and that’s mine to fix. ${what} ${x.how}`;
  if (kind === 'gap') return `Nothing last week, and nothing to catch up on. The same step, half as much. ${what}`;
  return `Only one thing this week. Pick a quiet moment, set up as always, and try the whole movement. ${m.day}`;
}
const PAGES: Page[] = [{ on: 'December 6', kind: 'first', step: 0 }, { on: 'December 13', kind: 'on', step: 1 }, { on: 'December 20', kind: 'same', step: 1 }, { on: 'December 27', kind: 'on', step: 2 }];
const SUNDAYS = ['January 3', 'January 10', 'January 17', 'January 24', 'January 31', 'February 7', 'February 14', 'February 21'];
const base: S = { view: 'page', tab: 'coach', move: 'hang', why: MOVEMENTS.hang.whys[0], pages: PAGES, at: 3, days: [0, 3, 6], heard: null, pain: false, kept: null };
const STARTS: Record<string, Partial<S>> = {
  coach: { view: 'coach' }, empty: { view: 'coach', pages: [], at: 0 }, what: { view: 'what' }, why: { view: 'why' }, check: { view: 'check' }, page: {}, practice: { view: 'go' }, pain: { heard: 'My shoulder hurt after', pain: true },
  gap: { pages: [...PAGES, { on: 'January 3', kind: 'gap', step: 2 }], at: 4, heard: 'Nothing this week' }, real: { pages: [...PAGES, { on: 'January 3', kind: 'real', step: 4 }], at: 4 }, can: { view: 'can' }, later: { view: 'coach', kept: MOVEMENTS.hang.after[0] },
};
/** Reads a few words for what they say about the week. Anything about pain comes first. */
export function readWeek(said: string): 'pain' | 'gap' | 'less' | 'on' | 'same' {
  if (/pain|hurt|sore|ache|dizz/i.test(said)) return 'pain';
  if (/noth|miss|busy|sick|ill\b|away|didn/i.test(said)) return 'gap';
  if (/hard|too much|tough|couldn/i.test(said)) return 'less';
  return /easy|fine|good|steady|ready|well/i.test(said) ? 'on' : 'same';
}

export default function V6({ start }: VersionProps) {
  const { look, short } = useEnv(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = MOVEMENTS[s.move], [typed, setTyped] = useState('');
  const newest = s.pages[s.pages.length - 1] ?? { on: 'December 30', kind: 'first' as const, step: 0 };
  const answer = (kind: 'on' | 'same' | 'less' | 'gap', heard: string) => {
    const step = kind === 'on' ? nextStep(newest.step) : kind === 'less' ? easierStep(newest.step) : newest.step, whole = kind === 'on' && newest.step === 4, on = SUNDAYS[SUNDAYS.indexOf(newest.on) + 1] ?? 'Next Sunday';
    keep.change({ view: 'page', pages: [...s.pages, { on, kind: whole ? 'real' : kind, step }], at: s.pages.length, heard, pain: false }, 'Your next page is written'); setTyped('');
  };
  const send = () => { const said = typed.trim(); if (!said) return; const r = readWeek(said); if (r === 'pain') { keep.set({ heard: said, pain: true }); setTyped(''); } else answer(r, said); };
  if (s.view === 'coach') return (
    <Elsewhere tab={s.tab} onGo={(tab) => keep.set({ tab })} entry={s.tab !== 'coach' ? undefined : s.kept ? (
      <Box mt={12} g={6}><T s={23} f="display">{`You can ${m.can}.`}</T><Soft>{`${keptLine(s.kept)} Your pages stay here.`}</Soft><Btn kind="text" left label="Start a new first page" onPress={() => keep.set({ view: 'what', kept: null, pages: [] })} /></Box>
    ) : s.pages.length ? (
      <Tap label="Open this week’s page" onPress={() => keep.set({ view: 'page' })} style={{ marginTop: 14 }}><Box row g={14} al="center" p={16} bg={look.quiet} r={look.radius}><Box flex={1} g={2}><T s={23} f="display">This week’s page</T><Soft>{m.steps[newest.step].name}</Soft></Box><I name="chevron-right" c={look.soft} /></Box></Tap>
    ) : <Box mt={14} g={10}><T s={23} f="display">Is there something you can’t do yet, and would like to?</T><T>Tell me, and I’ll write you one page a week about it.</T><Btn small label="Yes" onPress={() => keep.set({ view: 'what' })} /></Box>} />
  );
  if (s.view === 'what') return (
    <Stage onBack={() => keep.set({ view: 'coach', tab: 'coach' })} back="Coach"><Title>Which one shall we write about?</Title>
      <Box mt={10}>{MOVE_IDS.map((id) => <Tap key={id} label={MOVEMENTS[id].name} onPress={() => keep.set({ move: id, days: goodDays(id), view: 'why' })}><Box row g={16} al="center" min={short ? 84 : 108}><Box w={96} al="center"><Still pose={MOVEMENTS[id].real} at={id === 'floor' ? 0 : 1} height={id === 'push' ? 58 : 94} /></Box><Box flex={1}><T s={21} f="display">{MOVEMENTS[id].name}</T></Box></Box></Tap>)}</Box></Stage>
  );
  if (s.view === 'why') return (
    <Stage onBack={() => keep.set({ view: 'what' })} foot={<Field value={typed} onChange={setTyped} label="Or in your own words" onSend={() => { if (typed.trim()) { keep.set({ why: typed.trim(), view: 'check' }); setTyped(''); } }} />}>
      <Title>What would it change for you?</Title><Box mt={18}><Choices of={m.whys.map((w) => [w, w] as const)} at={null} onPick={(why) => keep.set({ why, view: 'check' })} /></Box></Stage>
  );
  if (s.view === 'check') return (
    <Stage onBack={() => keep.set({ view: 'why' })}><Title>{m.check.ask}</Title><Box mt={8}><T>{m.check.how}</T></Box><Person pose={m.check.pose} height={short ? 180 : 280} label={m.check.ask} />
      <Box mt={12} g={8}><Choices of={m.check.answers.map(([l], i) => [i, l] as const)} at={null} onPick={(i) => keep.set(i === 2 ? { view: 'coach', tab: 'coach' } : { view: 'page', pages: [{ on: 'December 30', kind: 'first', step: m.check.answers[i][1] }], at: 0 })} /><Review move={s.move} /></Box></Stage>
  );
  const page = s.pages[Math.min(s.at, s.pages.length - 1)] ?? newest, now = s.at >= s.pages.length - 1, x = m.steps[page.step], whole = page.kind === 'real';
  if (s.view === 'go') return <Practice move={s.move} step={x} share={page.kind === 'gap' ? 0.5 : 1} back="Page" onLeave={() => keep.set({ view: 'page' })} onDone={() => keep.change({ view: 'page' }, 'Noted on this page: practiced today')} />;
  if (s.view === 'real') return <RealTry move={s.move} back="Page" onDid={() => keep.set({ view: 'can' })} onNearly={() => answer('same', 'Nearly')} onNot={() => keep.set({ view: 'page' })} />;
  if (s.view === 'can') return <CanDo move={s.move} onPick={(kept) => keep.set({ kept, view: 'coach', tab: 'coach' })}><T>{`On your first page you said: ${s.why[0].toLowerCase()}${s.why.slice(1)}. This is the last page.`}</T></CanDo>;
  const days = dayWords(s.days);
  return (
    <Stage id={`page-${s.at}`} onBack={() => keep.set({ view: 'coach', tab: 'coach' })} back="Coach" side={<Box px={8}><Soft>{now ? 'This week' : 'Earlier'}</Soft></Box>} foot={s.pain ? undefined : now ? (
      <Box g={8}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -look.gutter }} contentContainerStyle={{ paddingHorizontal: look.gutter, gap: 8 }}>{whole ? <Btn small label="I’m ready to try" onPress={() => keep.set({ view: 'real' })} /> : <Btn small label="Practice now" onPress={() => keep.set({ view: 'go' })} />}{whole ? null : <Btn small kind="quiet" label="It went well" onPress={() => answer('on', 'It went well')} />}<Btn small kind="quiet" label="Nothing this week" onPress={() => answer('gap', 'Nothing this week')} />{whole ? null : <Btn small kind="quiet" label="Too much" onPress={() => answer('less', 'Too much')} />}</ScrollView>
        <Field value={typed} onChange={setTyped} label="How was the week?" onSend={send} />
      </Box>
    ) : <Btn kind="quiet" label="Back to this week" onPress={() => keep.set({ at: s.pages.length - 1 })} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 4 }} contentContainerStyle={{ gap: 18 }}>
        {[...s.pages].reverse().map((p, r) => { const i = s.pages.length - 1 - r, on = i === s.at; return <Tap key={p.on + i} role="tab" on={on} label={`Page of ${p.on}`} onPress={() => keep.set({ at: i })}><T f={on ? 'strong' : 'body'} c={on ? look.accent : look.soft}>{p.on}</T></Tap>; })}
      </ScrollView>
      {s.heard && now ? <Rise id={s.heard}><Box mb={6}><Soft>{`You said: ${s.heard}`}</Soft></Box></Rise> : null}
      {s.pain && now ? (
        <Rise id="pain"><Box g={12}><Title>Let’s leave this one alone.</Title><T s={19}>I can’t tell what’s behind pain, and it isn’t something to train through. Please have a doctor or physical therapist look at it.</T><T s={19}>This page waits for you. Your other training can go on without this movement.</T><Btn kind="text" left label="It wasn’t pain, go back" onPress={() => keep.set({ heard: null, pain: false })} /></Box></Rise>
      ) : (
        <Rise id={s.at}><Title>{HEADS[page.kind]}</Title>
          <Box my={8}><Person pose={whole ? m.real : x.pose} height={short ? 150 : s.move === 'hang' ? 270 : 230} label={x.name} /></Box>
          <T s={19} lh={1.5}>{words(s.move, page)}</T>
          {whole ? null : <Box mt={6}><Soft>{`${x.help}. ${days[0].toUpperCase()}${days.slice(1)}, about ${x.minutes} minutes.`}</Soft></Box>}
          {now ? <><Undo said={keep.said} onUndo={keep.undo} /><Box mt={4}><More label="Change the days"><Days move={s.move} on={s.days} onChange={(d) => keep.set({ days: d })} /></More></Box></> : null}
        </Rise>
      )}
    </Stage>
  );
}
