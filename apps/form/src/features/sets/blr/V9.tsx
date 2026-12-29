// 9. Clinical: the plan makes one change, for a fixed time, and then it ends. You see the week each choice would give you,
// pick how long, and at the end get the two numbers it started and finished with. Doing nothing at the end changes it back.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { last, lunges, Name, SIDES, TODAY, type Pair, type Side } from './model';
import { Btn, Chip, Enter, Go, Page, Press, Row, s, Sudden, T, useGlide, useLook, useRoomy, useStage } from './kit';

type Way = 'pace' | 'extra' | 'leave';
type Plan = { name: string; line: string; sets: Record<Side, number>; reps: Record<Side, number>; more: string };
const ways: Record<Way, Plan> = {
  pace: { name: 'Left sets the reps', line: 'Both sides do what the left can do. The right does a little less for now.', sets: { left: 3, right: 3 }, reps: { left: 10, right: 10 }, more: 'No extra time' },
  extra: { name: 'One more set, left', line: 'The left gets a fourth set after the others. The right stays as it is.', sets: { left: 4, right: 3 }, reps: { left: 10, right: 12 }, more: '3 minutes more each time' },
  leave: { name: 'Leave it', line: 'Nothing changes. The left has been gaining on its own since October.', sets: { left: 3, right: 3 }, reps: { left: 10, right: 12 }, more: 'No extra time' },
};
const lengths = [{ weeks: 2, end: 'January 14' }, { weeks: 4, end: 'January 28' }, { weeks: 6, end: 'February 11' }] as const;
const start: Pair = last(lunges), order: Way[] = ['pace', 'extra', 'leave'];

export function V9({ state }: { state: string }) {
  const [at, setAt] = useState<'plan' | 'choose' | 'on' | 'end'>(state === 'choose' ? 'choose' : state === 'on' || state === 'sore' ? 'on' : state === 'end' || state === 'flat' ? 'end' : 'plan'), [way, setWay] = useState<Way>('extra'), [len, setLen] = useState(1), [running, setRunning] = useState(state === 'on' || state === 'sore'), [stopped, setStopped] = useState(false), [paused, setPaused] = useState(state === 'sore'), [flat, setFlat] = useState(state === 'flat'), [finished, setFinished] = useState(false);
  const look = useLook(), glide = useGlide(), roomy = useRoomy(), { short } = useStage(), plan = ways[way], length = lengths[len], endPair: Pair = flat ? { left: 10, right: 12 } : { left: 12, right: 12 };
  const begin = () => { if (way === 'leave') { setRunning(false); setStopped(false); setAt('plan'); return; } setRunning(true); setStopped(false); setPaused(false); setAt('on'); };

  const Sets = ({ side, plan: p }: { side: Side; plan: Plan }) => (
    <View style={s.gap4}>
      <Row style={s.between}><T r="strong">{Name[side]}</T><T testID={`sets-${side}`}>{`${p.sets[side]} sets of ${p.reps[side]}`}</T></Row>
      <Row gap={6}>{[0, 1, 2, 3].map((n) => <View key={n} style={[st.set, { backgroundColor: n >= p.sets[side] ? look.wash : n >= 3 ? look.accent : side === 'left' ? '#8fb3cd' : look.faint }, glide('background-color', 260)]} />)}</Row>
    </View>
  );

  if (at === 'choose') return (
    <Page name={`Choose: ${plan.name}`} onBack={() => setAt('plan')} backLabel="Plan" foot={<Btn label={way === 'leave' ? 'Leave the plan as it is' : `Start Thursday, ends ${length.end}`} onPress={begin} testID="begin" />}>
      <View style={{ gap: short ? 14 : 20 }}>
        <T r="title" header>What should the plan do?</T>
        <View style={s.gap8}>{order.map((id) => (
          <Press key={id} role="radio" on={way === id} onPress={() => setWay(id)} testID={`way-${id}`} style={[st.way, { backgroundColor: way === id ? look.quiet : 'transparent' }, glide('background-color', 200)]}>
            <Row gap={12}><View style={[st.dot, { borderColor: way === id ? look.accent : look.edge }]}>{way === id ? <View style={[st.dotIn, { backgroundColor: look.accent }]} /> : null}</View><View style={[s.fill, roomy ? null : s.between]}><T r="strong" style={s.shrink}>{ways[id].name}</T><T r="small" color={look.soft}>{ways[id].more.replace(' each time', '')}</T></View></Row>
          </Press>))}</View>
        <Enter key={way} style={s.gap16}><T>{plan.line}</T>{SIDES.map((x) => <Sets key={x} side={x} plan={plan} />)}</Enter>
        {way === 'leave' ? <T color={look.soft}>A fair choice. Everyone has a stronger side.</T> : (
          <View style={s.gap8}><T r="strong">For how long</T><Row gap={8} wrap>{lengths.map((l, n) => <Chip key={l.weeks} role="radio" label={`${l.weeks} weeks`} on={len === n} onPress={() => setLen(n)} testID={`len-${l.weeks}`} />)}</Row><T r="small" color={look.soft}>{`After ${length.end} the plan goes back to three sets each by itself.`}</T></View>
        )}
      </View>
    </Page>
  );
  if (at === 'on') return (
    <Page name={paused ? 'Extra set paused' : 'Under way'} onBack={() => setAt('plan')} backLabel="Plan" foot={<Btn kind="quiet" label={`Skip ahead to ${length.end}`} onPress={() => { setRunning(false); setAt('end'); }} testID="see-end" />}>
      <View style={s.gap24}>
        <View style={s.gap8}><T r="small" color={look.soft}>{plan.name}</T><T r="title" header>{`Week 1 of ${length.weeks}`}</T>
          <Row gap={6}>{Array.from({ length: length.weeks }, (_, n) => <View key={n} style={[st.week, { backgroundColor: n === 0 ? look.accent : look.quiet }]} />)}</Row>
          <T>{`Ends ${length.end} by itself. Then it’s three sets each again.`}</T></View>
        {paused ? <Enter style={[st.paused, { backgroundColor: look.quiet }]}><T r="strong" testID="paused">The extra set is off for now</T><Sudden /><T>Thursday is back to three sets each. If the left still aches after a few easy days, or it’s painful or swollen, see someone about it.</T><Go label="Put it back" icon="undo-2" onPress={() => setPaused(false)} testID="unpause" /></Enter>
          : <View style={s.gap12}><T r="head">Thursday, reverse lunge</T>{SIDES.map((x) => <Sets key={x} side={x} plan={plan} />)}</View>}
        <View style={s.gap4}>
          {paused ? null : <Go label="My left has been aching" onPress={() => setPaused(true)} testID="ache" />}
          <Go label="Change it" onPress={() => setAt('choose')} testID="edit" /><Go label="Stop now" onPress={() => { setRunning(false); setStopped(true); setAt('plan'); }} testID="stop" />
        </View>
      </View>
    </Page>
  );
  if (at === 'end') return (
    <Page name={flat ? 'Finished, no change' : 'Finished'} onBack={() => setAt('plan')} backLabel="Plan" foot={<><Btn label="Leave it there" onPress={() => { setFinished(true); setAt('plan'); }} testID="leave-it" /><Go center label="Another two weeks" onPress={() => { setLen(0); setPaused(false); setRunning(true); setAt('on'); }} testID="again" /></>}>
      <View style={s.gap24}>
        <View style={s.gap4}><T r="small" color={look.soft}>{`${length.end}, ${length.weeks} weeks done`}</T><T r="title" header>{flat ? 'Same two numbers as before' : 'The left now does what the right does'}</T></View>
        <View style={s.gap16}>{SIDES.map((x) => <Row key={x} style={st.result}><T r="strong" style={st.name}>{Name[x]}</T><T r="number" size={44} color={look.soft}>{start[x]}</T><T color={look.soft}>to</T><T r="number" size={44} testID={`end-${x}`}>{endPair[x]}</T><T r="small" color={look.soft}>reps</T></Row>)}</View>
        <T>{flat ? 'That happens. Nothing is wrong, and the plan is already back to three sets each.' : 'The plan is already back to three sets each. This shows what changed in those weeks, not what caused it.'}</T>
        <Go label={flat ? 'And if the left had gained?' : 'And if nothing had moved?'} onPress={() => setFlat(!flat)} testID="toggle-flat" />
      </View>
    </Page>
  );
  return (
    <Page name={running ? 'Plan, one change under way' : 'Plan'} tab="plan">
      <View style={s.gap24}>
        <View style={s.gap4}><T r="small" color={look.soft}>{finished ? `Finished ${length.end}` : TODAY}</T><T r="title" header>This week</T></View>
        <View style={s.gap16}>
          {[['Thu', 'Legs and back', '34 minutes'], ['Sat', 'Upper body', '30 minutes']].map(([d, name, how]) => <Row key={d} gap={16} style={s.start}><T r="strong" color={look.accent} style={st.dayName}>{d}</T><View style={s.shrink}><T r="strong">{name}</T><T r="small" color={look.soft}>{d === 'Thu' && running && way === 'extra' && !paused ? '37 minutes, one more lunge set on the left' : how}</T></View></Row>)}
        </View>
        <View style={[st.change, { backgroundColor: look.quiet }]}>
          {running ? <><T r="head">{plan.name}</T><T>{`${paused ? 'Paused' : `Week 1 of ${length.weeks}`}. Ends ${length.end}.`}</T><Go label="Open" icon="chevron-right" onPress={() => setAt('on')} testID="open-on" /></> : (
            <>
              <T r="head" testID="card">{finished ? `Lunges: left ${endPair.left}, right ${endPair.right}` : 'Lunges: left 10, right 12'}</T>
              <T>{finished ? (flat ? 'The same as before the change. Try something else, or let it be.' : 'Level now, so there’s nothing to choose. Three sets each, as before.') : 'In early October it was 6 and 11. You can give the left something extra for a few weeks, or let it be.'}</T>
              {finished && !flat ? <Go label="Choose something anyway" onPress={() => { setFinished(false); setAt('choose'); }} testID="choose" /> : <Btn label="See three choices" onPress={() => { setFinished(false); setAt('choose'); }} testID="choose" style={st.top} />}
            </>
          )}
        </View>
        {stopped ? <Enter><Row style={s.between}><T style={s.shrink} live testID="stopped">Stopped. Lunges are three sets each.</T><Go label="Undo" icon="undo-2" onPress={() => { setStopped(false); setRunning(true); setAt('on'); }} testID="undo-stop" /></Row></Enter> : null}
      </View>
    </Page>
  );
}

const st = StyleSheet.create({ set: { flex: 1, height: 14, borderRadius: 7 }, week: { flex: 1, height: 8, borderRadius: 4 }, way: { borderRadius: 18, paddingHorizontal: 14, minHeight: 52, marginHorizontal: -8 }, dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, dotIn: { width: 12, height: 12, borderRadius: 6 }, paused: { borderRadius: 22, padding: 18, paddingBottom: 6, gap: 6 }, change: { borderRadius: 24, padding: 20, gap: 8 }, top: { marginTop: 8 }, result: { alignItems: 'baseline' }, name: { width: 56 }, dayName: { width: 40 } });
