// 1. Standard: the five steps stand side by side and you slide to where you are. The person decides when to move on.
import { useEffect, useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { amount, comeBack, easierStep, goodDays, MOVEMENTS, MOVE_IDS, nextStep, type MoveId } from './data';
import { Box, Btn, Choices, Elsewhere, I, More, Review, Soft, st, Stage, T, Tabs, Tap, Title, Undo, useEnv, useRoomy, type TabId, type VersionProps } from './kit';
import { CanDo, Days, dayWords, keptLine, Practice, RealTry, useKeep } from './parts';
import { Person } from './person/Person';
import { Still } from './person/Still';

type View = 'find' | 'why' | 'check' | 'steps' | 'go' | 'felt' | 'real' | 'can';
type S = { view: View; tab: TabId; move: MoveId; why: string | null; step: number; look: number; days: number[]; away: number; kept: string | null };
const base: S = { view: 'find', tab: 'progress', move: 'floor', why: null, step: 2, look: 2, days: goodDays('floor'), away: 0, kept: null };
const STARTS: Record<string, Partial<S>> = { find: {}, choose: { view: 'why' }, check: { view: 'check' }, steps: { view: 'steps', why: MOVEMENTS.floor.whys[0] }, practice: { view: 'go' }, gap: { view: 'steps', away: 9 }, real: { view: 'real', step: 4, look: 4 }, can: { view: 'can', step: 4 }, later: { view: 'find', kept: MOVEMENTS.floor.after[0] } };

export default function V1({ start }: VersionProps) {
  const { look, short, width } = useEnv(), roomy = useRoomy(), keep = useKeep<S>({ ...base, ...STARTS[start] }), s = keep.now, m = MOVEMENTS[s.move], back = comeBack(s.step, s.away), share = s.away && s.look === s.step ? back.share : 1, strip = useRef<ScrollView | null>(null), [editing, setEditing] = useState(false), cell = roomy ? 128 : 92;
  useEffect(() => { strip.current?.scrollTo({ x: Math.max(0, s.look * cell - width / 2 + cell / 2 + look.gutter), animated: true }); }, [s.look, width, look.gutter, cell]);
  const go = (tab: TabId) => keep.set({ tab, view: 'find' });
  if (s.view === 'find') return (
    <Elsewhere tab={s.tab} onGo={go} entry={s.tab === 'progress' ? (
      s.kept ? <Box g={8}><T s={20} f="strong">{`You can ${m.can}`}</T><Soft>{`Since December 30. ${keptLine(s.kept)}`}</Soft><Btn kind="text" left label="Work toward something else" onPress={() => keep.set({ kept: null })} /></Box> : (
        <Box g={10}><T s={20} f="strong">Something you can’t do yet</T><Soft>Pick one. It takes weeks, a few minutes at a time.</Soft>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -look.gutter }} contentContainerStyle={{ paddingHorizontal: look.gutter, gap: 10 }}>
            {MOVE_IDS.map((id) => <Tap key={id} label={MOVEMENTS[id].name} onPress={() => keep.set({ move: id, view: 'why', days: goodDays(id) })} style={{ width: 152, borderRadius: look.radius, backgroundColor: look.quiet, padding: 12 }}><Box al="center" g={6}><Still pose={MOVEMENTS[id].real} at={id === 'floor' ? 0 : 1} height={id === 'push' ? 84 : 112} /><T f="strong" center lh={1.25}>{MOVEMENTS[id].short}</T></Box></Tap>)}
          </ScrollView></Box>)
    ) : undefined} />
  );
  if (s.view === 'why') return (
    <Stage onBack={() => keep.set({ view: 'find' })} back="Progress" foot={<Btn label={s.why ? 'Next' : 'Skip this'} kind={s.why ? 'main' : 'quiet'} onPress={() => keep.set({ view: 'check' })} />}>
      <Title>{m.name}</Title><Box mt={8} mb={16}><Person pose={m.real} height={short ? 170 : 250} label={m.name} /></Box>
      <Box g={10}><T s={20} f="strong">Why this one?</T><Choices of={m.whys.map((w) => [w, w] as const)} at={s.why} onPick={(why) => keep.set({ why })} /><Review move={s.move} /></Box>
    </Stage>
  );
  if (s.view === 'check') return (
    <Stage onBack={() => keep.set({ view: 'why' })}>
      <Title>{m.check.ask}</Title><Box my={8} mt={8}><Soft>{m.check.how}</Soft></Box><Person pose={m.check.pose} height={short ? 180 : 270} label={m.check.ask} />
      <Box mt={12}><Choices of={m.check.answers.map(([label], i) => [i, label] as const)} at={null} onPick={(i) => { const step = m.check.answers[i][1]; keep.set({ view: i === 2 ? 'find' : 'steps', step, look: step }); }} /></Box>
      <Box mt={8}><Soft s={16}>Stop if it hurts. Any answer is a fine place to start.</Soft></Box>
    </Stage>
  );
  if (s.view === 'go') return <Practice move={s.move} step={m.steps[s.look]} share={share} back="Steps" onLeave={() => keep.set({ view: 'steps' })} onDone={() => keep.set({ view: 'felt', away: 0 })} />;
  if (s.view === 'felt') return (
    <Stage><Box flex={1} ju="center" g={16}><Title>How was that?</Title><Choices of={[['more', 'I had more in me'], ['right', 'About right'], ['hard', 'Too much']] as const} at={null} onPick={(f) => (f === 'hard' ? keep.change({ view: 'steps', look: easierStep(s.step), step: easierStep(s.step) }, 'You’re back a step. It was the step, not you') : keep.set({ view: 'steps' }))} /><Soft>Nothing moves on by itself. When you want the next step, slide to it.</Soft></Box></Stage>
  );
  if (s.view === 'real') return <RealTry move={s.move} back="Steps" onDid={() => keep.set({ view: 'can' })} onNearly={() => keep.change({ view: 'steps', look: 4, step: 4 }, 'Nearly counts as practice. Your step is the same')} onNot={() => keep.set({ view: 'steps' })} />;
  if (s.view === 'can') return <CanDo move={s.move} onPick={(kept) => keep.set({ kept, view: 'find', tab: 'progress' })} />;
  const st_ = m.steps[s.look], here = s.look === s.step, tall = short ? 164 : roomy ? 210 : 268;
  return (
    <Stage id="steps" onBack={() => keep.set({ view: 'find', tab: 'progress' })} back="Progress" tabs={<Tabs at="progress" onGo={go} />} foot={(
      <Box row={!roomy} g={8}>{here ? <Btn grow={!roomy} label={`Practice, ${st_.minutes} min`} onPress={() => keep.set({ view: 'go' })} /> : <Btn grow={!roomy} label={s.look > s.step ? 'Make this my step' : 'Go back to this one'} onPress={() => keep.change({ step: s.look, away: 0 }, s.look > s.step ? 'This is your step now' : 'Back here for a while. Steps go both ways')} />}
        {here && s.step === 4 ? <Btn kind="quiet" label="Try it for real" onPress={() => keep.set({ view: 'real' })} /> : here ? <Btn kind="quiet" label="Try the next" onPress={() => keep.set({ look: nextStep(s.step) })} /> : <Btn kind="quiet" label="My step" onPress={() => keep.set({ look: s.step })} />}</Box>
    )}>
      <Title s={short ? 23 : 27}>{m.name}</Title>
      {s.away && here ? <Box mt={8} p={14} r={look.radius} bg={look.wash}><T lh={1.35}>{`${s.away} days off. ${back.say}`}</T></Box> : null}
      <Box mt={4}><Person pose={st_.pose} height={tall} label={st_.name} /></Box>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -look.gutter, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: look.gutter }} accessibilityRole="tablist">
        {m.steps.map((x, i) => <Tap key={x.pose} role="tab" on={i === s.look} label={`Step ${i + 1}: ${x.name}${i === s.step ? ', your step' : ''}`} onPress={() => keep.set({ look: i })} style={{ width: cell, alignItems: 'center', borderRadius: 18, paddingVertical: 6, backgroundColor: i === s.look ? look.quiet : undefined }}>
          <Still pose={x.pose} at={x.pose === 'floor-stand' || x.pose === 'floor-knee' ? 0 : 1} height={x.pose.startsWith('push') ? 48 : 62} /><T s={16} f={i === s.step ? 'strong' : 'body'} c={i === s.step ? look.accent : look.soft} lh={1.2}>{i === s.step ? 'You' : i < s.step ? 'Before' : i === 4 ? 'All of it' : 'Later'}</T>
        </Tap>)}
      </ScrollView>
      <Undo said={keep.said} onUndo={keep.undo} />
      <Box g={2} mt={8}><T s={20} f="strong">{st_.name}</T><T>{st_.how}</T><Soft>{`${amount(st_, share)}. ${st_.help}.`}</Soft></Box>
      <Tap label={`Days: ${dayWords(s.days)}. Change`} onPress={() => setEditing(!editing)}><Box row g={10} al="center"><I name="calendar-days" size={20} c={look.accent} /><T f="strong" c={look.accent} style={st.shrink}>{`Next: ${dayWords(s.days)}`}</T><I name={editing ? 'chevron-up' : 'chevron-down'} size={18} c={look.accent} /></Box></Tap>
      {editing ? <Days move={s.move} on={s.days} onChange={(days) => keep.set({ days })} /> : null}
      <More label="When am I ready for the next one?"><T>When this one feels steady two days in a row and nothing hurts. Slide to the next, look at it, and make it yours. You can slide back just as easily.</T>{s.why ? <Soft>{`You said: ${s.why}.`}</Soft> : null}</More>
    </Stage>
  );
}
