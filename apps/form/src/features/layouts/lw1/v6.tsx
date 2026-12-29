// 6. Log by talking with Coach. The workout is one conversation: Coach gives the set and the cue, and the answer is the log.
// Brings: typing a set the way people say it, such as "5 at 70", with one-tap answers for the likely ones.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { Enter, Finish, Icon, ListButton, Main, Movement, PauseButton, Quiet, Round, s0, SwapButton, T, Undo, useApi, useFlow } from './kit';
import { answer, clock, kgText, minutesLeft, readSet, TITLE, totalSets } from './model';
import { useTheme } from './theme';
import { radius, share, size, space } from './tokens';

export function V6() {
  const { s, act, top, bottom, height, open, calm } = useApi(), small = height < 720, th = useTheme(), { it, cues, main, resting, left } = useFlow(), { fontScale } = useTextScale(), [text, setText] = useState(''), [show, setShow] = useState(!small), [topic, setTopic] = useState(''), roll = useRef<ScrollView | null>(null);
  
  const down = () => roll.current?.scrollToEnd({ animated: !calm });
  const page = [st.page, { paddingTop: top, paddingBottom: bottom }];
  if (s.phase === 'saved') return <View style={page}><Finish /></View>;
  const say = (said: string, reply?: string) => act({ type: 'say', text: said, reply });
  const log = (reps: number, kg: number | null, said: string) => { act({ type: 'values', reps, kg }); say(said, s.kg === null ? `Got it: ${reps} reps.` : `Got it: ${reps} × ${kgText(kg ?? s.kg, it.each)}.`); act({ type: 'log', now: Date.now() }); setTopic(''); };
  const send = () => {
    const words = text.trim(); if (!words) return; setText(''); const set = readSet(words);
    if (set && s.phase === 'set') { log(set.reps, set.kg ?? s.kg, words); return; }
    if (set && resting) { say(words, 'You’re resting. Start the set first, then tell me how it went.'); return; }
    setTopic(words.toLowerCase()); say(words, answer(words, s));
  };
  const load = (reps: number) => `${reps}${s.kg === null ? ' reps' : ` at ${s.kg} kg`}`;
  const picks: [string, () => void, string][] = s.phase === 'start' ? [['Make it 30 minutes', () => { say('Make it 30 minutes', 'Done. I took sets from the end and kept every exercise.'); act({ type: 'fit', minutes: 30 }); }, 'short'], ['Show the workout', () => open('list'), 'list']]
    : s.phase === 'done' ? [] : resting ? [['30 more seconds', () => act({ type: 'more-rest' }), 'more-rest'], ['Make it lighter', () => act({ type: 'lighter' }), 'lighter']]
    : /hurt|pain|dizzy|unwell/.test(topic) ? [['Swap it', () => open('swap'), 'swap-it'], ['Finish here', () => act({ type: 'finish' }), 'finish']]
    : [[load(Math.max(1, s.reps - 1)), () => log(Math.max(1, s.reps - 1), s.kg, load(Math.max(1, s.reps - 1))), 'fewer'], [load(s.reps + 1), () => log(s.reps + 1, s.kg, load(s.reps + 1)), 'more'], ['Too heavy', () => { act({ type: 'lighter' }); say('Too heavy', 'Taken down about ten percent.'); }, 'heavy']];
  const answerNow = s.phase === 'start' ? { label: 'Start workout', press: () => { say('Let’s start'); act({ type: 'start', now: Date.now() }); }, id: 'lw1-start' } : s.phase === 'set' ? { label: `I did ${load(s.reps)}`, press: () => log(s.reps, s.kg, load(s.reps)), id: 'lw1-main' } : { label: main.label, press: () => { if (resting) say(main.label); main.press(); }, id: 'lw1-main' };
  return (
    <View style={page}>
      <View style={s0.between}>{s.phase === 'start' ? <T size={26} kind="title" accessibilityRole="header" style={st.coachHead}>Coach</T> : <PauseButton />}{s.phase === 'start' ? null : <><T size={16} color={th.soft} style={s0.tab}>{`${s.log.length} of ${totalSets(s)} sets`}</T><View style={s0.row8}><ListButton /><SwapButton /></View></>}</View>
      <ScrollView ref={roll} style={[s0.fill, st.talkBox]} contentContainerStyle={st.talk} onContentSizeChange={down} showsVerticalScrollIndicator={false} testID="lw1-talk">
        {s.chat.length === 0 && s.log.length ? <View style={[st.you, { backgroundColor: th.tint }]}><T size={17}>{`${s.log[s.log.length - 1].reps}${s.log[s.log.length - 1].kg === null ? ' reps' : ` at ${s.log[s.log.length - 1].kg} kg`}`}</T></View> : null}
        {s.chat.slice(-8).map((c, i) => (c.who === 'you' ? <View key={`${s.chat.length}${i}`} style={[st.you, { backgroundColor: th.tint }]}><T size={17}>{c.text}</T></View> : <T key={`${s.chat.length}${i}`} size={17} color={th.soft} style={st.coach}>{c.text}</T>))}
        <Enter key={`${s.phase}${s.at}${s.set}`} style={[st.card, { backgroundColor: th.surface, borderRadius: th.radius, boxShadow: th.shadow }]}>
          {s.phase === 'start' ? <><T size={30} kind="title">{TITLE}</T><T size={17} style={s0.tab}>{`${totalSets(s)} sets, about ${minutesLeft(s)} minutes. Here’s the plan.`}</T><View style={st.plan}>{s.items.map((x) => <View key={x.id} style={s0.between}><T size={17} kind="strong" style={s0.shrink}>{x.name}</T><T size={16} color={th.soft} style={s0.tab}>{`${x.sets} × ${x.reps} · ${kgText(x.kg, x.each)}`}</T></View>)}</View><T size={17} color={th.soft}>Ready to start?</T></>
            : s.phase === 'done' ? <><T size={26} kind="title">That’s the workout</T><T size={17}>{`${s.log.length} sets are in. Shall I save it?`}</T></>
            : resting ? <><T size={small ? 52 : 68} kind="number" testID="lw1-rest">{left ? clock(left) : 'Ready'}</T><T size={17} color={th.soft}>{`Then ${it.name.toLowerCase()}, set ${s.set} of ${it.sets}: ${s.kg === null ? `${s.reps} reps` : `${s.reps} × ${kgText(s.kg, it.each)}`}.`}</T></>
            : <><T size={17} color={th.soft}>{`${it.name}, set ${s.set} of ${it.sets}`}</T><T size={small ? 34 : 44} kind="number">{s.kg === null ? `${s.reps} reps` : `${s.reps} × ${s.kg} kg`}</T><T size={20} kind="strong">{`${cues[(s.set - 1) % cues.length]}.`}</T>
              {show ? <Enter><Movement style={st.stage} /></Enter> : <Quiet label="Show me" icon="play" onPress={() => { setShow(true); setTimeout(down, 60); }} testID="lw1-grow" style={st.show} />}</>}
        </Enter>
      </ScrollView>
      <Undo quiet={<T size={16} color={th.soft}>{s.phase === 'set' ? 'How did it go?' : s.phase === 'start' ? 'Nothing starts until you say so.' : ''}</T>} />
      <Main label={answerNow.label} onPress={answerNow.press} testID={answerNow.id} />
      {picks.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.picks} contentContainerStyle={st.picksIn}>{picks.map(([l, f, id]) => <Quiet key={id} label={l} onPress={f} testID={`lw1-pick-${id}`} />)}</ScrollView> : null}
      <View style={[s0.box, { backgroundColor: th.surface }]}><Icon name="pencil" size={18} color={th.soft} /><TextInput value={text} onChangeText={setText} onSubmitEditing={send} placeholder={s.phase === 'set' && s.kg !== null ? 'Or type 5 at 70' : 'Ask anything'} placeholderTextColor={th.soft} accessibilityLabel="Tell Coach" testID="lw1-say" style={[s0.input, st.input, { fontFamily: th.body, color: th.ink, fontSize: 17 * Math.min(1.5, fontScale) }]} /><Round icon="send" label="Send" fill={th.tint} color={th.accent} onPress={send} testID="lw1-send" /></View>
    </View>
  );
}
const st = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.s18, gap: space.s8 }, coachHead: { minHeight: size.s46, paddingTop: space.s12 }, talk: { flexGrow: 1, justifyContent: 'flex-end', gap: space.s12, paddingTop: space.s8, paddingBottom: space.s18, paddingHorizontal: space.s18 }, talkBox: { marginHorizontal: -space.s18, marginBottom: -space.s12 }, you: { alignSelf: 'flex-end', maxWidth: share.p82, borderRadius: radius.s22, borderBottomRightRadius: radius.s8, paddingHorizontal: space.s16, paddingVertical: space.s11 }, coach: { maxWidth: share.p86, paddingHorizontal: space.s4 },
  card: { padding: space.s20, gap: space.s10, borderBottomLeftRadius: radius.s8 }, plan: { gap: space.s10, paddingVertical: space.s4 }, stage: { height: size.s220, borderRadius: radius.s20 }, show: { alignSelf: 'flex-start' }, picks: { flexGrow: 0, marginHorizontal: -space.s18 }, picksIn: { gap: space.s8, paddingHorizontal: space.s18 }, input: { marginLeft: space.s10 },
});
