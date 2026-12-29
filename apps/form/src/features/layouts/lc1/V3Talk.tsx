// 3. One conversation. Questions, tips and plans are all messages, and one composer at the bottom does every job.
import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AUDIENCES, nameOf, near, OPEN_QUESTION, SLOTS, slotText, STORIES, type Audience, type PersonId } from './data';
import { Bar, Btn, c, Ease, Field, HiddenNote, IconBtn, Mark, Pick, Screen, T, Undo, useBig } from './kit';
import { useStore } from './store';

type Job = 'say' | 'ask' | 'answer';
const JOBS: { id: Job; label: string; hint: string }[] = [{ id: 'say', label: 'Say', hint: 'Write to the group' }, { id: 'ask', label: 'Ask', hint: 'What do you want to know?' }, { id: 'answer', label: 'Answer Mei', hint: 'Your answer for Mei' }];
function Message({ who, when, children }: { who: PersonId; when: string; children: ReactNode }) {
  const { open } = useStore();
  return <View style={z.msg}><Mark id={who} size={36} /><View style={z.flex}><View style={z.by}><T r="smallStrong">{nameOf(who)}, {near(who).age}</T><T r="small" soft style={z.flex}>{when}</T><IconBtn icon="ellipsis" label={`Report or hide ${nameOf(who)}`} id={`flag-${who}`} style={z.dots} onPress={() => open('report', who)} /></View><View style={z.bubble}>{children}</View></View></View>;
}
const Mine = ({ children }: { children: ReactNode }) => <Ease style={z.mine}>{children}</Ease>;
export function V3() {
  const { s, act, open, visible } = useStore(), list = useRef<ScrollView>(null), [job, setJob] = useState<Job>('say'), [text, setText] = useState(''), [steps, setSteps] = useState(false), [whoTo, setWhoTo] = useState(false), big = useBig(), tip = STORIES.ruth;
  const send = () => {
    const t = text.trim(); if (!t) return;
    if (job === 'ask') act('asked', `Sent to ${AUDIENCES[s.audience].toLowerCase()}`, { asked: { text: t, to: s.audience } });
    else if (job === 'answer') act('answer', 'Sent to Mei and the group', { answer: t });
    else act('said', `Sent to ${AUDIENCES[s.audience].toLowerCase()}`, { said: [...s.said, t] });
    setText(''); setJob('say'); setWhoTo(false); if (job !== 'answer') setTimeout(() => list.current?.scrollToEnd({ animated: true }), 60);
  };
  const thread = (
    <View style={z.thread}>
      <Undo at="people" />{s.hidden.map((h) => <HiddenNote key={h} id={h} />)}
      {visible('daniel') ? <Message who="daniel" when="Tuesday"><T>Back after 9 days off. 41 min, 14 sets, all lighter.</T><View style={z.acts}>{s.notes.daniel ? <T r="smallStrong" color={c.accentDown}>You: {s.notes.daniel}</T> : <Btn small tone="quiet" label="Good steady week" id="cheer" onPress={() => act('note-daniel', 'Only Daniel sees this', { notes: { ...s.notes, daniel: 'Good steady week' } })} />}</View><Undo at="note-daniel" /></Message> : null}
      {visible('ruth') ? <Message who="ruth" when="Wednesday"><T r="strong">{tip.title}</T><T>{tip.line}</T>
        {steps ? <Ease style={z.steps}>{tip.steps.map((x) => <View key={x.week} style={z.step}><T r="small" soft style={z.week}>Week {x.week}</T><View style={z.flex}><Bar value={x.reps / 10} high={12} /></View><T r="smallStrong" style={z.reps}>{x.reps} reps</T></View>)}</Ease> : null}
        <View style={z.acts}><Btn small tone="quiet" label={steps ? 'Hide steps' : '5 to 10 reps, 8 weeks'} icon={steps ? 'chevron-up' : 'chevron-down'} id="steps" onPress={() => setSteps(!steps)} /></View></Message> : null}
      {visible('mei') ? <Message who="mei" when="Today"><T>{OPEN_QUESTION.text}</T>
        {s.answer ? <Mine><T color={c.accentDown}>{s.answer}</T></Mine> : <View style={z.acts}>{OPEN_QUESTION.starts.slice(0, 2).map((q, i) => <Btn key={q} small tone="quiet" label={q} id={`quick-${i}`} onPress={() => act('answer', 'Sent to Mei and the group', { answer: q })} />)}</View>}<Undo at="answer" /></Message> : null}
      {s.said.map((t, i) => <Mine key={i}><T color={c.accentDown}>{t}</T></Mine>)}<Undo at="said" />
      {s.asked ? <Mine><T r="smallStrong" color={c.accentDown}>You asked</T><T color={c.accentDown}>{s.asked.text}</T></Mine> : null}<Undo at="asked" />
      <T r="small" soft center>You are up to date.</T>
    </View>
  );
  const plan = <View style={z.plan}><View style={z.flex}><T r="strong">{s.slot ? `You are in, ${slotText(s.slot)}` : `${SLOTS[0].day} ${SLOTS[0].time}, 20 min together`}</T><T r="small" soft>{SLOTS[0].free.filter(visible).map(nameOf).join(' and ')} can make it</T></View><Btn small tone={s.slot ? 'line' : 'main'} label={s.slot ? 'Change' : 'Join'} id="join" onPress={() => (s.slot ? open('together') : act('slot', `You are in, ${slotText('sat9')}`, { slot: 'sat9' }))} /></View>;
  return (
    <Screen title="Steady knees" note="Ruth, Daniel, Mei and you" scroll={false} pinned={(
      <View style={z.composer}>
        <View style={z.jobs}>{JOBS.map((j) => <Pick key={j.id} label={j.label} on={job === j.id} id={`job-${j.id}`} onPress={() => setJob(j.id)} />)}</View>
        <Field id="compose" hint={JOBS.find((j) => j.id === job)!.hint} value={text} onChange={setText} onSend={send} />
        {whoTo ? <Ease style={z.jobs}>{(Object.keys(AUDIENCES) as Audience[]).filter((a) => a !== 'one').map((a) => <Pick key={a} label={AUDIENCES[a]} on={s.audience === a} id={`aud-${a}`} onPress={() => { act('audience', 'Changed', { audience: a }); setWhoTo(false); }} />)}</Ease>
          : <Btn small tone="bare" icon="eye" label={`Seen by: ${job === 'answer' ? 'my group' : AUDIENCES[s.audience].toLowerCase()}`} id="seen-by" style={z.seen} onPress={() => setWhoTo(job !== 'answer')} />}
      </View>
    )}>
      {plan}<Undo at="slot" />
      {big ? thread : <ScrollView ref={list} style={z.flex} showsVerticalScrollIndicator={false}>{thread}</ScrollView>}
    </Screen>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, thread: { gap: 14, paddingTop: 12, paddingBottom: 8 }, msg: { flexDirection: 'row', gap: 10 }, by: { flexDirection: 'row', alignItems: 'center', gap: 8 }, dots: { marginVertical: -8 }, bubble: { backgroundColor: c.white, borderRadius: 22, borderTopLeftRadius: 8, padding: 14, gap: 4 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }, mine: { alignSelf: 'flex-end', maxWidth: '86%', backgroundColor: c.accentTint, borderRadius: 22, borderBottomRightRadius: 8, padding: 14 }, steps: { gap: 8, marginTop: 6 }, step: { flexDirection: 'row', alignItems: 'center', gap: 10 }, week: { width: 58 }, reps: { width: 58 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.tint, borderRadius: 24, paddingLeft: 18, paddingRight: 8, paddingVertical: 8 }, composer: { gap: 8 }, jobs: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' }, seen: { alignSelf: 'flex-start', minHeight: 44, marginVertical: -4 },
});
