// 4. Standard: it isn't in the workout at all. The other hand gets one everyday job for the week, in a moment that happens
// anyway: the groceries, the stairs, the coffee. How it went is asked in words, and no number is kept.
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { other, TODAY, type Side } from './model';
import { Btn, Enter, Go, Page, Press, Row, s, Sudden, T, useLook, useStage } from './kit';
import { Figure } from './Figure';
import { sp } from './tokens';

type JobId = 'bag' | 'stairs' | 'counter' | 'chair';
type Job = { id: JobId; when: string; what: (side: Side) => string; how: string; near: string };
const jobs: readonly Job[] = [
  { id: 'bag', when: 'Bringing the groceries in', what: (x) => `Carry one bag in your ${x} hand`, how: 'Stand tall and walk at your usual pace. Change hands when your grip tires.', near: 'A light bag counts.' },
  { id: 'counter', when: 'While the coffee brews', what: (x) => `Stand on your ${x} leg`, how: 'Lift the other foot just off the floor. Put it down whenever you like.', near: 'Face the counter with both hands just above it, away from anything hot.' },
  { id: 'stairs', when: 'Going upstairs', what: (x) => `Lead with your ${x} foot`, how: 'First step only, then climb as you always do.', near: 'Keep a hand on the rail.' },
  { id: 'chair', when: 'Getting up from a chair', what: (x) => `Lean a little more on your ${x} leg`, how: 'Both feet stay down. Go slowly on the way back.', near: 'Use a chair that can’t slide, with a table in reach.' },
];
type Feel = 'left' | 'same' | 'right';

export function V4({ state }: { state: string }) {
  const [at, setAt] = useState<'today' | 'pick' | 'feel' | 'after'>(state === 'pick' ? 'pick' : state === 'feel' ? 'feel' : state === 'after' ? 'after' : 'today');
  const [side, setSide] = useState<Side>('left'), [job, setJob] = useState<JobId | null>(state === 'week' || state === 'sore' || state === 'feel' || state === 'after' ? 'bag' : state === 'counter' ? 'counter' : null), [on, setOn] = useState(0), [did, setDid] = useState<string[]>(state === 'week' ? ['Sunday'] : []), [feel, setFeel] = useState<Feel>('same'), [sore, setSore] = useState(state === 'sore');
  const look = useLook(), { width, short } = useStage(), rail = useRef<ScrollView>(null), mine = jobs.find((x) => x.id === job) ?? null, today = did.includes('today');
  const choose = (id: JobId) => { setJob(id); setDid([]); setSore(false); setAt('today'); };
  const cell = width - look.gutter * 2 - 28;

  if (at === 'pick') return (
    <Page name="Pick a moment" plain onBack={() => setAt('today')} backLabel="Today" foot={<><Btn label="Do this one this week" onPress={() => choose(jobs[on].id)} testID="choose" /><Go center label={`Use my ${other(side)} side instead`} onPress={() => setSide(other(side))} testID="other-side" /></>}>
      <View style={[s.gap8, { paddingHorizontal: look.gutter }]}><T r="title" header>A job for the week</T><View style={st.lead}>{jobs[on].id === 'counter' ? <Sudden /> : <T>{`Something you do anyway, with the ${side} side for a change.`}</T>}</View></View>
      <ScrollView ref={rail} horizontal showsHorizontalScrollIndicator={false} snapToInterval={cell + 16} decelerationRate="fast" contentContainerStyle={[st.rail, { paddingHorizontal: look.gutter }]} onScroll={(e) => setOn(Math.max(0, Math.min(jobs.length - 1, Math.round(e.nativeEvent.contentOffset.x / (cell + 16)))))} scrollEventThrottle={32}>
        {jobs.map((x, i) => (
          <Press key={x.id} testID={`job-${x.id}`} on={i === on} onPress={() => { setOn(i); rail.current?.scrollTo({ x: i * (cell + 16), animated: true }); }} style={[st.job, { width: cell, minHeight: short ? 250 : 340, backgroundColor: i === on ? look.quiet : look.wash, borderRadius: sp[28] }]}>
            <T r="small" color={look.soft}>{x.when}</T>
            <T r="title" size={x.id === 'counter' || short ? 30 : 38}>{x.what(side)}</T>
            {x.id === 'counter' && !short && i === on ? <Figure pose="stand" side={side} bg={look.quiet} label={`3D person standing on the ${side} leg`} style={st.person} /> : <View style={s.fill} />}
            <T>{x.how}</T><T r="strong">{x.near}</T>
          </Press>
        ))}
      </ScrollView>
      <Row gap={4} style={st.dots}>{jobs.map((x, i) => <Press key={x.id} label={x.when} on={i === on} onPress={() => { setOn(i); rail.current?.scrollTo({ x: i * (cell + 16), animated: true }); }} style={st.dotTarget}><View style={[st.dot, { backgroundColor: i === on ? look.accent : look.faint }]} /></Press>)}</Row>
    </Page>
  );
  if (at === 'feel') return (
    <Page name="How does it feel now?" onBack={() => setAt('today')} backLabel="Not now">
      <View style={st.big}>
        <T r="title" header>Which hand finds the groceries easier now?</T><T color={look.soft}>Two weeks ago you said the right.</T>
        <View style={s.gap12}>{([['left', 'The left'], ['same', 'About the same'], ['right', 'Still the right']] as [Feel, string][]).map(([id, label]) => <Btn key={id} kind="quiet" label={label} onPress={() => { setFeel(id); setAt('after'); }} testID={`feel-${id}`} />)}</View>
      </View>
    </Page>
  );
  if (at === 'after') return (
    <Page name="Two weeks on" tab="today" foot={<><Btn label="Pick another moment" onPress={() => { setOn(1); setAt('pick'); }} testID="another" /><Go center label="Stop for now" onPress={() => { setJob(null); setDid([]); setAt('today'); }} testID="stop" /></>}>
      <View style={st.big}>
        <T r="title" header live>{feel === 'same' ? 'About the same in either hand' : feel === 'left' ? 'The left has got used to it' : 'The right still feels easier'}</T>
        <T>{feel === 'right' ? 'That’s ordinary for a right-handed person. Carry on, try another moment, or leave it there.' : 'In October you said the right. Carrying with either hand is worth keeping up, and nothing needs doing beyond that.'}</T>
        <Go label="I meant something else" icon="undo-2" onPress={() => setAt('feel')} testID="undo-feel" />
      </View>
    </Page>
  );

  return (
    <Page name={mine ? 'Today, the other hand' : 'Today'} tab="today">
      <View style={s.gap4}><T r="small" color={look.soft}>{TODAY}</T><T r="title" header>{mine ? 'Nothing to train today' : 'A day off'}</T><T>Next workout: Thursday, legs and back.</T></View>
      {mine?.id === 'counter' && !today && !sore ? <Sudden style={st.top} /> : null}
      {!mine ? (
        <View style={[st.ask, { backgroundColor: look.quiet }]}>
          <T r="head">Your right side does most of the lifting. Give the left a job?</T>
          <T>You said the right hand feels easier for carrying. One small job a day, no workout.</T>
          <Btn label="Pick a moment" onPress={() => setAt('pick')} testID="pick" style={st.top} />
        </View>
      ) : sore ? (
        <Enter style={[st.ask, { backgroundColor: look.quiet }]}>
          <T r="head" testID="sore-title">{`Leave the ${side} alone, then`}</T>
          <Sudden />
          <T>Use whichever hand is comfortable. If it’s swollen, very painful or still sore in a few days, see someone about it.</T>
          <Row wrap gap={18}><Go label="Stop this job" onPress={() => { setJob(null); setSore(false); }} testID="stop-sore" /><Go label="It’s fine after all" icon="undo-2" onPress={() => setSore(false)} testID="undo-sore" /></Row>
        </Enter>
      ) : (
        <Enter key={mine.id} style={[st.ask, { backgroundColor: today ? look.wash : look.quiet }]}>
          <T r="small" color={look.soft}>{`${mine.when}, this week`}</T>
          <T r="title" size={30} testID="job">{mine.what(side)}</T>
          <T>{mine.near}</T>
          {today ? <Row style={s.between}><T r="strong" live testID="did">{did.length > 1 ? 'Done on Sunday and today' : 'Done today'}</T><Go label="Undo" icon="undo-2" onPress={() => setDid(did.filter((x) => x !== 'today'))} testID="undo-did" /></Row>
            : <Btn label="Did it" onPress={() => setDid([...did, 'today'])} testID="did-it" style={st.top} />}
          <Row wrap gap={18}><Go label="Another moment" onPress={() => setAt('pick')} testID="swap-job" /><Go label={`My ${side} is sore`} onPress={() => setSore(true)} testID="sore" /></Row>
        </Enter>
      )}
      {mine && !sore ? <View style={s.gap4}><T color={look.soft}>Days you miss don’t matter. In two weeks Form asks how it feels.</T><Go label="Skip to two weeks on" onPress={() => setAt('feel')} testID="see-feel" /></View> : null}
    </Page>
  );
}

const st = StyleSheet.create({
  rail: { gap: sp[16], paddingTop: sp[22] }, job: { padding: sp[24], gap: sp[10], justifyContent: 'flex-start' }, person: { flex: 1, minHeight: sp[150] }, dots: { justifyContent: 'center' }, dotTarget: { alignItems: 'center', width: sp[44] }, dot: { width: sp[9], height: sp[9], borderRadius: sp[5] },
  lead: { minHeight: sp[84] }, big: { gap: sp[20], paddingTop: sp[28] }, ask: { marginTop: sp[24], marginBottom: sp[14], marginHorizontal: -sp[8], padding: sp[22], gap: sp[12], borderRadius: sp[28] }, top: { marginTop: sp[8] },
});
