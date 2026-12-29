// 6. Refined: each side has its own state. After an operation or an injury one side rests, the plan carries on with the
// other, and the two are not compared at all. When the resting side comes back it starts from its own first day.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Name, other, type Side } from './model';
import { Btn, Enter, Go, Page, Press, Row, s, Stepper, Sudden, T, useGlide, useLook, useRoomy, useStage } from './kit';
import { sp } from './tokens';

type Why = 'operation' | 'injury' | 'sore';
const whys: [Why, string, string][] = [['operation', 'An operation', 'after an operation'], ['injury', 'An injury', 'after an injury'], ['sore', 'It’s just sore', 'because it’s sore']];
type Step = 'sides' | 'which' | 'why' | 'resting' | 'log' | 'agreed' | 'back';
const START_REPS = 5;

export function V6({ state }: { state: string }) {
  const known: Step[] = ['which', 'why', 'resting', 'log', 'agreed', 'back'];
  const [at, setAt] = useState<Step>(known.includes(state as Step) ? (state as Step) : 'sides'), [side, setSide] = useState<Side>('left'), [why, setWhy] = useState<Why>('operation'), [resting, setResting] = useState(['resting', 'log', 'agreed'].includes(state));
  const [back, setBack] = useState(state === 'back'), [reps, setReps] = useState(10), [sets, setSets] = useState<number[]>([]), [own, setOwn] = useState(START_REPS), [days, setDays] = useState<{ reps: number; felt: 'fine' | 'much' }[]>([]);
  const look = useLook(), glide = useGlide(), roomy = useRoomy(), { short } = useStage(), works = other(side), saidWhy = whys.find(([id]) => id === why)?.[2] ?? '';

  if (at === 'which') return (
    <Page name="Which side?" onBack={() => setAt('sides')} backLabel="Your two sides"><View style={st.page}>
      <T r="title" header>Which side needs a rest?</T>
      <Sudden />
      <Row gap={12}>{(['left', 'right'] as const).map((x) => <Press key={x} onPress={() => { setSide(x); setAt('why'); }} testID={`which-${x}`} style={[st.halfPick, { minHeight: short ? 180 : 260, backgroundColor: look.quiet }]}><T r="title" center>{Name[x]}</T></Press>)}</Row>
    </View></Page>
  );
  if (at === 'why') return (
    <Page name="Why is it resting?" onBack={() => setAt('which')} backLabel={`${Name[side]} side`}><View style={st.page}>
      <T r="title" header>{`Why is your ${side} side resting?`}</T>
      <View style={s.gap12}>{whys.map(([id, label]) => <Btn key={id} kind="quiet" label={label} onPress={() => { setWhy(id); setResting(true); setBack(false); setSets([]); setAt('resting'); }} testID={`why-${id}`} />)}</View>
      <T color={look.soft}>This stays on your phone. It only decides what the plan asks for.</T>
    </View></Page>
  );
  if (at === 'agreed') return (
    <Page name="Can it start again?" onBack={() => setAt('resting')} backLabel="Resting" foot={<><Btn kind="quiet" label={why === 'sore' ? 'Yes, it feels ready' : 'Yes, they’ve agreed'} onPress={() => { setResting(false); setBack(true); setDays([]); setOwn(START_REPS); setAt('back'); }} testID="agreed" /><Btn kind="quiet" label="Not yet" onPress={() => setAt('resting')} testID="not-yet" /></>}><View style={st.page}>
      <T r="title" header>{why === 'sore' ? `Has your ${side} side settled?` : 'Has your surgeon or physical therapist agreed?'}</T>
      <T>{why === 'sore' ? 'If it still hurts, give it longer. If it’s swollen, or hasn’t eased in a week or so, have someone look at it.' : `They decide when your ${side} side can start, and how. If their advice and this plan differ, follow theirs.`}</T>
    </View></Page>
  );
  if (at === 'log') return (
    <Page name={`Thursday, ${works} side only`} still={!roomy} plain onBack={() => setAt('resting')} backLabel="Resting" foot={<><Stepper value={reps} onChange={setReps} unit={`reps, ${works} side`} testID="reps" size={short ? 52 : 64} /><Btn label={sets.length >= 3 ? 'Done' : `Log set ${sets.length + 1}`} onPress={() => (sets.length >= 3 ? setAt('resting') : setSets([...sets, reps]))} testID="log" /><Go center label={sets.length ? `Undo set ${sets.length}` : 'Skip today'} icon={sets.length ? 'undo-2' : undefined} onPress={() => (sets.length ? setSets(sets.slice(0, -1)) : setAt('resting'))} testID="undo-set" /></>}>
      <View style={[st.page, { paddingHorizontal: look.gutter }]}>
        <T r="title" header>One-arm row</T><T>{`${Name[works]} arm, 30 lb. There’s no ${side} number to fill in, and nothing is saved up for later.`}</T>
        <View style={s.gap8}>{sets.map((n, i) => <Enter key={i}><T r="head">{`Set ${i + 1}: ${n}`}</T></Enter>)}</View>
        {sets.length >= 3 ? <T live>{`That’s the ${works} side done for Thursday.`}</T> : null}
      </View>
    </Page>
  );
  if (at === 'back') {
    const latest = days[days.length - 1], ease = latest?.felt === 'much';
    return (
      <Page name={`${Name[side]} side, starting again`} onBack={() => setAt('sides')} backLabel="Your two sides" foot={<><Stepper value={own} onChange={setOwn} unit="reps, no weight" testID="own" size={short ? 52 : 64} min={1} /><Row gap={12}><Btn kind="quiet" label="Felt fine" onPress={() => { setDays([...days, { reps: own, felt: 'fine' }]); setOwn(own + 1); }} testID="fine" style={s.fill} /><Btn kind="quiet" label="Too much" onPress={() => { setDays([...days, { reps: own, felt: 'much' }]); setOwn(Math.max(1, own - 2)); }} testID="much" style={s.fill} /></Row></>}>
        <View style={st.page}>
          <T r="title" header>{days.length ? `Day ${days.length + 1} for your ${side} side` : `Your ${side} side’s first day`}</T>
          {ease ? <Sudden /> : null}
          <T>{days.length ? (ease ? 'Two fewer next time. If it was painful, or it swells, stop and tell whoever is treating you.' : 'One more next time, if you’d like. There’s no date to be ready by.') : 'It starts from here, not from where it was before. If your physical therapist gave you a number, use theirs.'}</T>
          {days.length ? <Enter key={days.length} style={s.gap4}>{days.map((d, i) => <T key={i} color={i === days.length - 1 ? look.ink : look.soft}>{`Day ${i + 1}: ${plural(d.reps)}, ${d.felt === 'fine' ? 'felt fine' : 'too much'}`}</T>)}<Go label="Undo" icon="undo-2" onPress={() => { setOwn(days[days.length - 1].reps); setDays(days.slice(0, -1)); }} testID="undo-day" /></Enter> : null}
          <T color={look.soft}>{`Compared only with its own first day. The ${works} side carries on as usual.`}</T>
        </View>
      </Page>
    );
  }

  const Half = ({ x }: { x: Side }) => {
    const rests = resting && x === side, returns = back && x === side, alone = resting && x !== side;
    return (
      <View testID={`side-${x}`} style={[st.half, { backgroundColor: rests ? look.quiet : 'transparent' }, glide('background-color', 420)]}>
        <T r="title" color={rests ? look.soft : look.ink}>{Name[x]}</T>
        <T>{rests ? `Resting ${saidWhy}, since today. Nothing is asked of it.` : returns ? 'Starting again, from its own first day.' : alone ? 'Carries on. Same days, about half as long.' : x === 'right' ? 'In every workout, as usual.' : 'In every workout, as usual. Goes first on lunges.'}</T>
        {rests ? <Go label="It can start again" onPress={() => setAt('agreed')} testID="start-again" /> : returns ? <Go label="Open its days" onPress={() => setAt('back')} testID="open-back" /> : alone ? <Go label="See Thursday" onPress={() => { setSets([]); setAt('log'); }} testID="see-thursday" /> : null}
      </View>
    );
  };
  return (
    <Page name={resting ? `${Name[side]} side resting` : 'Your two sides'} tab="plan">
      <View style={st.page}>
        <View style={s.gap4}><T color={look.soft}>Plan</T><T r="title" header>{resting ? 'One side is resting' : 'Your two sides'}</T></View>
        <View style={st.halves}><Half x="left" /><Half x="right" /></View>
        {resting ? (
          <Enter style={s.gap8}>
            <T color={look.soft}>Form doesn’t compare the two while one is resting. Reminders for one-leg tests are off as well.</T>
            <Row wrap gap={18}><Go label={`It’s the ${works} side`} icon="repeat" onPress={() => setSide(works)} testID="other-side" /><Go label="Undo" icon="undo-2" onPress={() => { setResting(false); setAt('sides'); }} testID="undo-rest" /></Row>
          </Enter>
        ) : <View style={s.gap12}><Btn kind="quiet" label={back ? 'Rest a side again' : 'Rest one side'} onPress={() => setAt('which')} testID="rest" /><T color={look.soft}>For an operation, an injury or a sore spell. The other side keeps its workouts.</T></View>}
        <Sudden />
      </View>
    </Page>
  );
}
const plural = (n: number) => `${n} ${n === 1 ? 'rep' : 'reps'}`;

const st = StyleSheet.create({ page: { gap: sp[22], paddingTop: sp[12] }, halfPick: { flex: 1, borderRadius: sp[28], alignItems: 'center' }, halves: { gap: sp[6], marginHorizontal: -sp[12] }, half: { borderRadius: sp[24], paddingHorizontal: sp[12], paddingVertical: sp[14], gap: sp[6] } });
