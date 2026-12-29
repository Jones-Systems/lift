// 3. Coach does one real thing first. The month's questions are used up, so the next one is on the house: the plan really
// changes, in the conversation, and stays changed whatever is answered. Then paying is talked about like anything else.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { EXTRAS, FIRST_CHARGE, FREE_QUESTIONS, money, PRICE, QUESTIONS_BACK, reminderDate, shortDate, yearlyTruth } from './data';
import { Answer, Appear, Button, Head, Legal, Link, Page, PriceLines, s as k, Standing, T, Tap, useSet } from './kit';
import { isMember, outcome } from './store';
import { BUBBLE, HAIR, u } from './tokens';

type TaskId = 'short' | 'bench' | 'move';
const TASKS: Record<TaskId, { ask: string; says: string; what: string; was: string; now: string }> = {
  short: { ask: 'I only have 20 minutes today', says: 'Then do squat, press and row today. The other two can wait until Saturday.', what: 'Today', was: '35 min, 5 movements', now: '20 min, 3 movements' },
  bench: { ask: 'The bench is always taken', says: 'Press from the floor instead. It works the same muscles and needs only the dumbbells you already use.', what: 'Press', was: 'Bench press', now: 'Floor press' },
  move: { ask: 'Thursday does not work this week', says: 'Friday is free. You still have days between it and today, and Saturday stays easy.', what: 'Lower body', was: 'Thursday', now: 'Friday' },
};
type QuestionId = 'cost' | 'stop' | 'keep' | 'more';
const QUESTIONS: Record<QuestionId, { ask: string; says: string }> = {
  cost: { ask: 'What does it cost?', says: `${money(PRICE.year)} for a year, or ${money(PRICE.month)} a month. ${yearlyTruth()} The first seven days are free.` },
  stop: { ask: 'How do I stop?', says: `Open your account and tap Stop membership. Before ${shortDate(FIRST_CHARGE)} you pay nothing at all. I will remind you on ${shortDate(reminderDate(2))}.` },
  keep: { ask: 'What if I say no?', says: `Your plan, history and today’s change stay. You have ${FREE_QUESTIONS} questions again on ${shortDate(QUESTIONS_BACK)}.` },
  more: { ask: 'What else is in it?', says: `${EXTRAS[0].name}, a filmed set played beside the movement, and six-minute sets for ankles, hips and shoulders.` },
};
type Turn = { from: 'me' | 'coach'; text: string };
const UNSURE = 'I would rather not guess at that. I can tell you what it costs, how to stop, or what stays yours.';
function find(text: string): string {
  const t = text.toLowerCase();
  if (/stop|cancel|quit/.test(t)) return QUESTIONS.stop.says;
  if (/cost|price|pay|much|month|year/.test(t)) return QUESTIONS.cost.says;
  if (/\bno\b|keep|lose|free|without/.test(t)) return QUESTIONS.keep.says;
  if (/what|get|include|else|more/.test(t)) return QUESTIONS.more.says;
  return UNSURE;
}

export function V3() {
  const { state, send, look, big, start } = useSet(), member = isMember(state), asking = state.view === 'ask';
  const [task, setTask] = useState<TaskId | null>(start === 'home' ? null : 'short'), [undone, setUndone] = useState(false), [turns, setTurns] = useState<readonly Turn[]>([]), [asked, setAsked] = useState<readonly QuestionId[]>([]);
  const [text, setText] = useState(''), scroll = useRef<ScrollView | null>(null), busy = !!outcome(state);
  useEffect(() => { if (!turns.length) return undefined; const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60); return () => clearTimeout(id); }, [turns.length]);
  const say = (ask: string, says: string) => setTurns([...turns, { from: 'me', text: ask }, { from: 'coach', text: says }]);
  const choose = (id: TaskId) => { setTask(id); setUndone(false); if (!member) send({ type: 'open' }); };
  const post = () => { const words = text.trim(); if (!words) return; setText(''); if (!task && !member) { choose('short'); return; } say(words, member ? 'I would change one thing at a time. Tell me what got in the way, and I will move it in your plan.' : find(words)); };
  const t = task ? TASKS[task] : null, declined = !asking && !member && !!task;
  const chips = asking || declined
    ? (Object.keys(QUESTIONS) as QuestionId[]).filter((id) => !asked.includes(id)).map((id) => ({ id: id as string, label: QUESTIONS[id].ask, go: () => { setAsked([...asked, id]); say(QUESTIONS[id].ask, QUESTIONS[id].says); } }))
    : (Object.keys(TASKS) as TaskId[]).filter((id) => id !== task).map((id) => ({ id: id as string, label: TASKS[id].ask, go: () => choose(id) }));

  const composer = asking && busy ? <Answer /> : (
    <View style={s.composer}>
      {chips.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -look.gutter, flexGrow: 0 }} contentContainerStyle={[s.chips, { paddingHorizontal: look.gutter }]} {...{ dataSet: { sideways: '1' } }}>
          {chips.map((chip) => <Tap key={chip.id} label={chip.label} testID={`mpw-chip-${chip.id}`} onPress={chip.go} style={[s.chip, { backgroundColor: look.quiet, borderRadius: look.corner.chip }]}><T r="strong" size={16}>{chip.label}</T></Tap>)}
        </ScrollView>
      ) : null}
      <View style={[s.field, { borderColor: look.line, backgroundColor: look.surface }]}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={post} placeholder={asking ? 'Ask about any of this' : 'Ask Coach'} placeholderTextColor={look.soft} accessibilityLabel="Your message" testID="mpw-message"
          style={[s.input, { fontFamily: look.text, fontSize: look.size.body, color: look.ink }]} />
        <Tap label="Send" testID="mpw-send" onPress={post} style={k.round}><Icon name="send" size={20} color={look.accent} /></Tap>
      </View>
      {asking ? <View style={k.pair}><Button plain label="Not now" testID="mpw-no" onPress={() => send({ type: 'decline' })} style={k.no} /><Button label="Start free week" testID="mpw-yes" onPress={() => send({ type: 'buy' })} style={k.yes} /></View> : null}
    </View>
  );

  return (
    <Page tabs={asking ? undefined : 'coach'} dock={composer} scrollRef={scroll}>
      <Head name="Coach" onClose={asking ? () => send({ type: 'decline' }) : undefined} />
      {!t ? (
        <View style={s.open}>
          <T r="small" c="soft">January 8</T>
          <Said me text="How heavy should the row be?" />
          <Said text="Stay at 10 kg until three sets of twelve feel even on both sides." />
          <T r="title" header style={s.now}>What is in the way today?</T>
          <T c="soft">{`You have used your ${FREE_QUESTIONS} questions this month. The next one is on us, so you can see what members do with Coach.`}</T>
          <T c="soft">Whatever it changes in your plan, you keep.</T>
        </View>
      ) : (
        <View style={s.talk}>
          <Said me text={t.ask} />
          <Said text={t.says} />
          <Appear style={[s.change, big && s.stack, { backgroundColor: undone ? look.quiet : look.wash, borderRadius: look.corner.panel }]}>
            <View style={big ? null : k.fill}><T r="small" c="soft">{t.what}</T><T r="head" testID="mpw-change">{undone ? t.was : t.now}</T><T r="small" c="soft">{undone ? 'As it was before' : `Was ${t.was}`}</T></View>
            <Link label={undone ? 'Change it' : 'Undo'} icon={undone ? 'redo-2' : 'undo-2'} testID="mpw-undo" onPress={() => setUndone(!undone)} />
          </Appear>
          {asking ? (
            <View style={s.offer}>
              <T>{undone ? 'Your plan is back as it was. ' : 'It stays, member or not. '}Members get this as often as they like, and a plan that refits after every workout.</T>
              <PriceLines />
            </View>
          ) : member ? <Standing /> : <T c="soft" testID="mpw-after-no">{`${undone ? 'Your plan is as it was before.' : 'Your change is kept.'} You have ${FREE_QUESTIONS} questions again on ${shortDate(QUESTIONS_BACK)}, and how a movement is done is always free to look up.`}</T>}
          {turns.map((turn, i) => <Said key={i} me={turn.from === 'me'} text={turn.text} />)}
          {asking ? <Legal style={s.legal} /> : null}
        </View>
      )}
    </Page>
  );
}
function Said({ text, me }: { text: string; me?: boolean }) {
  const { look } = useSet();
  return <Appear style={me ? [s.mine, { backgroundColor: look.quiet, borderRadius: look.corner.chip }] : s.theirs}><T live={!me}>{text}</T></Appear>;
}

const s = StyleSheet.create({
  open: { gap: u * 3, marginTop: u * 2 }, now: { marginTop: u * 6 }, talk: { gap: u * 3, marginTop: u * 2 }, mine: { alignSelf: 'flex-end', maxWidth: BUBBLE.mine, paddingHorizontal: u * 4, paddingVertical: u * 2.5 }, theirs: { maxWidth: BUBBLE.theirs },
  change: { flexDirection: 'row', alignItems: 'center', gap: u * 2, padding: u * 4 }, stack: { flexDirection: 'column', alignItems: 'flex-start' }, offer: { gap: u * 1.5 }, legal: { justifyContent: 'flex-start' },
  composer: { gap: u * 2.5 }, chips: { gap: u * 2 }, chip: { paddingHorizontal: u * 4, justifyContent: 'center' }, field: { flexDirection: 'row', alignItems: 'center', borderWidth: HAIR, borderRadius: u * 7, paddingLeft: u * 4.5, paddingRight: u }, input: { flex: 1, minWidth: 0, minHeight: u * 13 },
});
