// 3. Now in the middle. The week runs downward: what happened above, today in a wide band where you speak, what is coming below.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { AUDIENCES, nameOf, OPEN_QUESTION, SLOTS, slotText, STORIES, type Audience } from './data';
import { Bar, Btn, c, Ease, Field, HiddenNote, IconBtn, Pick, Screen, T, Undo } from './kit';
import { useStore } from './store';

/** One moment of the week. The day stands at the left; a tap opens the rest in place. */
function Moment({ day, title, note, on, onPress, id, children }: { day: string; title: string; note: string; on?: boolean; onPress?: () => void; id?: string; children?: ReactNode }) {
  return (
    <View style={z.moment}>
      <T r="head" soft most={1.1} style={z.day}>{day}</T>
      <View style={z.flex}><Pressable testID={id} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityState={onPress ? { expanded: !!on } : undefined} onPress={onPress} style={z.head}><View style={z.flex}><T r="strong">{title}</T><T r="small" soft>{note}</T></View>{onPress ? <Icon name={on ? 'chevron-up' : 'chevron-down'} size={20} color={c.soft} /> : null}</Pressable>{children}</View>
    </View>
  );
}
export function V3() {
  const { s, act, open, visible } = useStore(), low = useWindowDimensions().height < 740, [shown, setShown] = useState<'ruth' | 'daniel' | null>(null), [job, setJob] = useState<'answer' | 'ask'>('answer'), [text, setText] = useState(''), [seen, setSeen] = useState(false), tip = STORIES.ruth, mei = visible('mei') && job === 'answer';
  const answer = (a: string) => { act('answer', 'Sent to Mei and the group', { answer: a }); setText(''); };
  const send = () => { const t = text.trim(); if (!t) return; if (mei) answer(t); else { act('asked', `Sent to ${AUDIENCES[s.audience].toLowerCase()}`, { asked: { text: t, to: s.audience } }); setText(''); } };
  const toggle = (p: 'ruth' | 'daniel') => setShown(shown === p ? null : p), later = SLOTS.filter((x) => x.id !== 'sat16');
  return (
    <Screen title="Steady knees" note="Ruth, Daniel, Mei and you" pad={false}>
      <View style={z.part}>
        <Undo at="people" />{s.hidden.map((h) => <HiddenNote key={h} id={h} />)}
        {visible('daniel') ? <Moment day="Tue" title="Daniel is back" note="41 min, all lighter" on={shown === 'daniel'} id="open-daniel" onPress={() => toggle('daniel')}>
          {shown === 'daniel' ? <Ease style={z.open}><T>First session after 9 days off.</T><View style={z.acts}><Btn small tone="quiet" label={s.notes.daniel ? 'Sent' : 'Encourage'} disabled={!!s.notes.daniel} id="cheer" onPress={() => open('note', 'daniel')} /><IconBtn icon="flag" label="Report or hide Daniel" id="flag-daniel" onPress={() => open('report', 'daniel')} /></View></Ease> : null}<Undo at="note-daniel" /></Moment> : null}
        {visible('ruth') ? <Moment day="Wed" title="Ruth shared what worked" note={`${tip.title}, 5 to 10 reps`} on={shown === 'ruth'} id="open-ruth" onPress={() => toggle('ruth')}>
          {shown === 'ruth' ? <Ease style={z.open}><T>{tip.line}</T>{tip.steps.map((x) => <View key={x.week} style={z.step}><T r="small" soft style={z.week}>Week {x.week}</T><View style={z.flex}><Bar value={x.reps / 10} high={12} /></View><T r="smallStrong">{x.reps} reps</T></View>)}<View style={z.acts}><Btn small tone="quiet" label={s.notes.ruth ? 'Sent' : 'Thank Ruth'} disabled={!!s.notes.ruth} id="thank" onPress={() => open('note', 'ruth')} /><IconBtn icon="flag" label="Report or hide Ruth" id="flag-ruth" onPress={() => open('report', 'ruth')} /></View></Ease> : null}<Undo at="note-ruth" /></Moment> : null}
      </View>
      <View style={z.now}>
        <View style={z.nowHead}><T r="title" color={c.accentDown} style={z.flex}>Today</T><Pick label={job === 'ask' ? 'Back to Mei' : 'Ask instead'} face={c.white} on={false} id="switch" onPress={() => { setJob(job === 'ask' ? 'answer' : 'ask'); setText(''); setSeen(false); }} /></View>
        {mei ? <><T r="smallStrong" color={c.accentDown}>Mei asks</T><T r="lead">{OPEN_QUESTION.text}</T>
          {s.answer ? <Ease style={z.mine}><T r="small" soft>You</T><T r="strong">{s.answer}</T></Ease> : <View style={z.wrap}>{OPEN_QUESTION.starts.slice(0, low ? 2 : 3).map((q, i) => <Pick key={q} label={q} face={c.white} on={false} id={`quick-${i}`} onPress={() => answer(q)} />)}</View>}<Undo at="answer" /></>
          : <><T r="lead">What do you want to know?</T>{s.asked ? <Ease style={z.mine}><T r="small" soft>You asked {AUDIENCES[s.asked.to].toLowerCase()}</T><T r="strong">{s.asked.text}</T></Ease> : null}<Undo at="asked" />
            <Pick icon="eye" face={c.white} label={`Seen by: ${AUDIENCES[s.audience].toLowerCase()}`} on={seen} id="seen-by" onPress={() => setSeen(!seen)} />{seen ? <Ease style={z.wrap}>{(Object.keys(AUDIENCES) as Audience[]).filter((a) => a !== 'one').map((a) => <Pick key={a} face={c.white} label={AUDIENCES[a]} on={s.audience === a} id={`aud-${a}`} onPress={() => { act('audience', 'Changed', { audience: a }); setSeen(false); }} />)}</Ease> : null}</>}
        {mei && s.answer ? null : <Field id="compose" hint={mei ? 'Or in your own words' : 'Your question'} value={text} onChange={setText} onSend={send} />}
      </View>
      <View style={z.part}>
        {later.map((x) => <Moment key={x.id} day={x.day} title={`${x.time}, 20 min together`} note={s.slot === x.id ? 'You are in' : `${x.free.filter(visible).map(nameOf).join(' and ') || 'Nobody yet'} can make it`}>
          <Undo at={`slot-${x.id}`} /></Moment>).map((row, i) => <View key={later[i].id} style={z.next}><View style={z.flex}>{row}</View><Btn small tone={s.slot === later[i].id ? 'bare' : 'quiet'} label={s.slot === later[i].id ? 'Leave' : 'Join'} a11y={`${s.slot === later[i].id ? 'Leave' : 'Join'} ${slotText(later[i].id)}`} id={`join-${later[i].id}`} onPress={() => act(`slot-${later[i].id}`, s.slot === later[i].id ? 'You are out' : 'You are in', { slot: s.slot === later[i].id ? null : later[i].id })} /></View>)}
      </View>
    </Screen>
  );
}
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, part: { paddingHorizontal: 20, paddingVertical: 8, gap: 4 }, moment: { flexDirection: 'row', gap: 10 }, day: { width: 58, paddingTop: 7 }, head: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 58 }, open: { gap: 8, paddingBottom: 8 }, acts: { flexDirection: 'row', gap: 6 }, step: { flexDirection: 'row', alignItems: 'center', gap: 10 }, week: { minWidth: 58 },
  now: { backgroundColor: c.accentTint, borderRadius: 34, marginHorizontal: 8, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 16, gap: 8 }, nowHead: { flexDirection: 'row', alignItems: 'center', gap: 10 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, mine: { backgroundColor: c.white, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10 }, next: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
