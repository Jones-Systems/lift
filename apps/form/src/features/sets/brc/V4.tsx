// 4. Standard: tell Coach, like ringing in sick to someone sensible. The person uses their own words; Coach repeats what it
// understood, changes the plan pinned above the conversation, and picks the thread up again on the day it said it would.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { careFor, fullBody, minutesAt, movesAt, planFor, plannedWeek, putAway, saidFor, understand, wayBack, weekOf, whyFor, wordFor, type Hold, type Plan, type Reason, type Sign } from './data';
import { Btn, CarePage, Chip, Enter, Page, Press, Row, s, Say, T, useLook, useRoomy, useStage } from './kit';
import { part, sp, tint } from './tokens';

type Line = { from: 'me' | 'coach' | 'day'; text: string; undo?: boolean };
type Ask = 'open' | 'signs' | 'next' | 'argue' | 'size' | 'still' | 'serious' | 'fever' | 'back' | 'done' | 'waiting';
type Chat = { lines: Line[]; ask: Ask; plan: Plan; reason: Reason | null; hold: Hold | null };
const HELLO: Line = { from: 'coach', text: 'Tell me how you are, if you’d like to. I only change your plan when you do.' };
const EMPTY: Chat = { lines: [HELLO], ask: 'open', plan: plannedWeek, reason: null, hold: null };
const chipsFor: Record<Ask, string[]> = {
  open: ['I slept badly', 'I have a cold', 'I’m worn out', 'I’d rather not say'],
  signs: ['None of those', 'I have a fever', 'Chest pain', 'I’m short of breath'],
  next: ['Thanks, that’s right', 'I want to train anyway', 'Rest instead'],
  argue: ['Ten easy minutes', 'The lighter one', 'No, rest then'], size: ['The full workout', 'The lighter one', 'Ten easy minutes', 'No, rest then'],
  still: ['Still ill', 'I’m better', 'It got serious'], serious: ['My doctor says yes', 'Not yet'], fever: ['Yes, a full day', 'Not yet'], back: ['The easier one is good', 'My original plan'], done: ['Change something'], waiting: ['Go to Saturday'],
};

export function V4({ state }: { state: string }) {
  const roomy = useRoomy();
  const [chat, setChat] = useState<Chat>(() => seed(state)), [past, setPast] = useState<Chat[]>([]), [care, setCare] = useState<Sign[]>(state === 'care' ? ['fever'] : []), [today, setToday] = useState(state === 'today');
  const look = useLook(), scroll = useRef<ScrollView>(null);
  useEffect(() => { const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 60); return () => clearTimeout(id); }, [chat]);
  const go = (me: string | null, coach: string[], patch: Partial<Chat>) => { setPast((p) => [...p, chat]); setChat({ ...chat, ...patch, lines: [...chat.lines, ...(me ? [{ from: 'me', text: me } as Line] : []), ...coach.map((text, i) => ({ from: 'coach', text, undo: !!patch.plan && i === 0 }) as Line)] }); };
  const undo = () => { const last = past[past.length - 1]; if (last) { setChat({ ...last, lines: [...last.lines, { from: 'coach', text: 'Put back as it was.' }] }); setPast(past.slice(0, -1)); } };
  const adjust = (me: string, reason: Reason) => go(me, [`${reason === 'life' || reason === 'care' ? 'I’m sorry, that’s a lot.' : `I heard ${saidFor[reason]}.`} ${whyFor(reason)}`, 'Does that suit you?'], { plan: planFor(reason), reason, ask: 'next' });

  const hear = (text: string) => {
    const { signs, reason } = understand(text), t = text.toLowerCase();
    if (signs.length) { go(text, [careFor(signs)!.hold === 'doctor' ? 'Please get help first. Workouts are put away until a doctor says you may exercise.' : 'No workouts with a fever. They’re put away until it has been gone for a full day.'], { plan: putAway, reason: 'ill', ask: 'waiting', hold: careFor(signs)!.hold }); setCare(signs); return; }
    if (chat.ask === 'signs' && /none|\bno\b/.test(t)) return go(text, [`I heard you have a cold. ${whyFor('ill')}`, 'I’ll ask how you are on Saturday, once.'], { plan: planFor('ill'), reason: 'ill', ask: 'next' });
    if (/thanks|that’s right|that's right/.test(t)) return go(text, [chat.reason === 'ill' ? 'Rest well. Nothing to do until Saturday.' : 'Good. Today shows the change, and you can undo it there too.'], { ask: chat.reason === 'ill' ? 'waiting' : 'done' });
    if (/anyway|train/.test(t) && !chat.hold) return chat.reason === 'ill' ? go(text, ['It’s your call. With a cold, keep it small, and stop if you feel worse than when you began.'], { ask: 'argue' }) : go(text, ['It’s your call. What size would be good?'], { ask: 'size' });
    if (/full workout/.test(t)) return go(text, ['The full workout it is, 42 minutes. You can stop halfway and keep what you did.'], { plan: { ...chat.plan, today: 'planned' }, ask: 'done' });
    if (/easier one is good/.test(t)) return go(text, ['Good. It waits for you on Monday. If you’re not up to it, it waits longer.'], { ask: 'done' });
    if (/ten easy/.test(t) && !chat.hold) return go(text, ['Ten easy minutes today, no weights. The rest stays as we said.'], { plan: { ...chat.plan, today: 'easy' }, ask: 'done' });
    if (/lighter/.test(t) && !chat.hold) return go(text, ['Done. 24 minutes with lighter weights.'], { plan: { ...chat.plan, today: 'lighter' }, ask: 'done' });
    if (/rest/.test(t)) return go(text, ['Rest today. There’s nothing to make up.'], { plan: { ...chat.plan, today: 'rest' }, ask: chat.reason === 'ill' ? 'waiting' : 'done' });
    if (/rather not say/.test(t)) return go(text, ['That’s fine, no reason needed. Today is a rest day and Saturday is short.', 'Does that suit you?'], { plan: planFor('life'), reason: 'life', ask: 'next' });
    if (/saturday/.test(t) && chat.ask === 'waiting') return setChat({ ...chat, ask: 'still', lines: [...chat.lines, { from: 'day', text: 'Saturday 16 January' }, { from: 'coach', text: chat.hold ? 'You weren’t well on Thursday. How is it today?' : 'You had a cold on Thursday. How is it today?' }] });
    if (chat.ask === 'still' && reason === 'fine' && chat.hold) return go(text, [chat.hold === 'doctor' ? 'I’m glad. Before you start again, please ask a doctor whether you can exercise. Have they agreed?' : 'I’m glad. Has the fever been gone for a full day, and do you feel up to an ordinary day?'], { ask: chat.hold === 'doctor' ? 'serious' : 'fever' });
    if (chat.ask === 'still' && /still/.test(t)) return go(text, ['Then workouts stay put away, and I won’t ask again. Write when you’re better.'], { ask: 'still' });
    if (/serious/.test(t)) return go(text, ['I’m sorry. Please ask your doctor before you train again. Workouts stay away until you tell me they’ve agreed.'], { ask: 'serious', plan: putAway, hold: 'doctor' });
    if (/not yet/.test(t)) return go(text, ['No hurry. Workouts stay put away until you write.'], {});
    if (/doctor says yes|yes, a full day/.test(t) || (chat.ask === 'still' && reason === 'fine')) { const way = wayBack(5); return go(text, [`Good to hear. The first one back is ${way[0].minutes} minutes with lighter weights, on Monday.`, `Your usual weights return over the next three workouts. Does the easier one suit you?`], { plan: { today: 'rest', saturday: 'rest', monday: 'lighter' }, hold: null, ask: 'back' }); }
    if (/change something/.test(t)) return go(text, ['Of course. What’s different?'], { ask: 'open' });
    if (/original/.test(t)) return go(text, ['Your original plan is back from Monday.'], { plan: { ...chat.plan, monday: 'planned' }, ask: 'done' });
    if (chat.hold && reason !== 'ill') return go(text, [chat.hold === 'doctor' ? 'Workouts are put away until a doctor has agreed. Has that happened?' : 'Workouts are put away because of the fever. Has it been gone for a full day?'], { ask: chat.hold === 'doctor' ? 'serious' : 'fever' });
    if (reason === 'ill') return go(text, ['Sorry to hear it. Do you have a fever, chest pain, or trouble breathing, or have you fainted?'], { ask: 'signs' });
    if (reason) return adjust(text, reason);
    return go(text, ['I didn’t catch how you’re feeling. Is it close to one of these?'], { ask: 'open' });
  };

  if (care.length) return <CarePage reported={care} onMistake={() => { setCare([]); undo(); }} onDone={() => setCare([])} />;
  if (today) return <Today chat={chat} onCare={(signs) => { setToday(false); setChat({ ...chat, plan: putAway, reason: 'ill', hold: careFor(signs)!.hold, ask: 'waiting', lines: [...chat.lines, { from: 'coach', text: 'You stopped your workout with a warning sign. Workouts are put away for now.' }] }); setCare(signs); }} onCoach={() => setToday(false)} onUndo={past.length ? undo : undefined} />;
  return (
    <Page name={chat.ask === 'still' ? 'Coach, on Saturday' : chat.reason ? 'Coach changed the plan' : 'Coach'} tab="coach" onTab={(id) => id === 'today' && setToday(true)} still
      head={<Pinned plan={chat.plan} onOpen={() => setToday(true)} />}
      foot={<View style={s.gap8}>{chat.ask === 'open' ? <Row wrap gap={8}>{chipsFor.open.map((c) => <Chip key={c} label={c} onPress={() => hear(c)} testID={`c-${c.toLowerCase().replace(/[^a-z]+/g, '-')}`} />)}</Row> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips} style={st.chipRow}>{chipsFor[chat.ask].map((c) => <Chip key={c} label={c} onPress={() => hear(c)} testID={`c-${c.toLowerCase().replace(/[^a-z]+/g, '-')}`} />)}</ScrollView>}<Say placeholder={roomy ? 'Tell Coach' : 'Tell Coach how you are'} onSend={hear} testID="typed" /></View>}>
      <ScrollView ref={scroll} contentContainerStyle={st.talk} style={s.fill}>
        {chat.lines.map((line, i) => line.from === 'day' ? <T key={i} r="smallStrong" color={look.soft} center style={st.date}>{line.text}</T> : (
          <Enter key={i} style={[st.bubble, line.from === 'me' ? [st.mine, { backgroundColor: look.accent }] : [st.coach, { backgroundColor: look.quiet }]]}>
            <T color={line.from === 'me' ? look.on : look.ink} live={line.from === 'coach'}>{line.text}</T>
            {line.undo && past.length && i >= chat.lines.length - 2 ? <Press onPress={undo} testID="undo" style={st.undo}><Row gap={6}><Icon name="undo-2" size={18} color={look.accent} /><T r="strong" color={look.accent}>Undo</T></Row></Press> : null}
          </Enter>
        ))}
      </ScrollView>
    </Page>
  );
}

/** The plan stays above the talk, so what Coach says and what is true can't drift apart. */
function Pinned({ plan, onOpen }: { plan: Plan; onOpen: () => void }) {
  const look = useLook(), week = weekOf(plan), days = [week[3], week[5]], monday = { day: 'Mon', minutes: plan.monday === 'off' ? 0 : plan.monday === 'lighter' ? 24 : 39 };
  return (
    <Press onPress={onOpen} testID="pinned" label="Your plan now. Open Today" style={[st.pinned, { backgroundColor: look.card, borderColor: look.faint }]}>
      <View style={st.pins}>
        {[...days, monday].map((d, i) => (
          <View key={i} style={s.fill}>
            <T r="smallStrong" color={look.soft} most={1.4}>{i === 0 ? 'Today' : d.day === 'Mon' ? 'Monday' : 'Saturday'}</T>
            <Enter key={d.minutes} from={6}><T r="head" most={1.2} live>{d.minutes ? `${d.minutes} min` : i === 2 ? 'Not set' : 'Rest'}</T></Enter>
          </View>
        ))}
      </View>
    </Press>
  );
}
function Today({ chat, onCoach, onUndo, onCare }: { chat: Chat; onCare: (signs: Sign[]) => void; onCoach: () => void; onUndo?: () => void }) {
  const look = useLook(), { begin } = useStage(), level = chat.plan.today;
  return (
    <Page name="Today, after telling Coach" tab="today" onTab={(id) => id === 'coach' && onCoach()} color={level === 'rest' ? look.quiet : undefined} foot={level === 'rest' ? undefined : <Btn label="Start" onPress={() => begin({ moves: level === 'easy' ? 'easy' : level === 'planned' ? fullBody : movesAt(level), onCare })} testID="start" />}>
      <T r="small" color={look.soft}>Thursday 14 January</T><T r="title" header>{level === 'rest' ? 'Rest today' : level === 'easy' ? 'Ten easy minutes' : 'Full-body strength'}</T>
      {level === 'rest' ? null : <T style={st.min}>{`${minutesAt(level)} minutes`}</T>}
      <View style={st.told}><T>{chat.reason ? `You told Coach: ${wordFor[chat.reason].replace(/^I’m|^I /, (x) => x.toLowerCase().replace('i', 'I'))}. ${whyFor(chat.reason)}` : 'Not feeling right? Tell Coach in your own words.'}</T></View>
      <Row wrap>{onUndo ? <Chip label="Undo" onPress={onUndo} style={level === 'rest' ? st.white : null} /> : null}<Chip label={chat.reason ? 'Back to Coach' : 'Tell Coach'} onPress={onCoach} testID="to-coach" style={level === 'rest' ? st.white : null} /></Row>
    </Page>
  );
}
function seed(state: string): Chat {
  if (state === 'adjusted') return { plan: planFor('sleep'), reason: 'sleep', hold: null, ask: 'next', lines: [HELLO, { from: 'me', text: 'I slept badly' }, { from: 'coach', text: `I heard you slept badly. ${whyFor('sleep')}`, undo: true }, { from: 'coach', text: 'Does that suit you?' }] };
  if (state === 'ill' || state === 'today') return { plan: planFor('ill'), reason: 'ill', hold: null, ask: 'waiting', lines: [HELLO, { from: 'me', text: 'I have a cold' }, { from: 'coach', text: `I heard you have a cold. ${whyFor('ill')}` }, { from: 'coach', text: 'I’ll ask how you are on Saturday, once.' }] };
  if (state === 'back') return { plan: planFor('ill'), reason: 'ill', hold: null, ask: 'still', lines: [{ from: 'day', text: 'Thursday 14 January' }, { from: 'me', text: 'I have a cold' }, { from: 'coach', text: whyFor('ill') }, { from: 'day', text: 'Saturday 16 January' }, { from: 'coach', text: 'You had a cold on Thursday. How is it today?' }] };
  if (state === 'lost') return { ...EMPTY, lines: [HELLO, { from: 'me', text: 'Bit meh' }, { from: 'coach', text: 'I didn’t catch how you’re feeling. Is it close to one of these?' }] };
  return EMPTY;
}

const st = StyleSheet.create({
  talk: { paddingHorizontal: sp[24], paddingTop: sp[18], paddingBottom: sp[12], gap: sp[10], flexGrow: 1 }, bubble: { borderRadius: sp[24], paddingHorizontal: sp[18], paddingVertical: sp[13], maxWidth: part.most }, mine: { alignSelf: 'flex-end', borderBottomRightRadius: sp[6] }, coach: { alignSelf: 'flex-start', borderBottomLeftRadius: sp[6] },
  date: { marginTop: sp[14] }, undo: { alignItems: 'flex-start' }, chips: { gap: sp[8], paddingRight: sp[24] }, chipRow: { marginRight: -sp[24], flexGrow: 0 }, pinned: { marginHorizontal: sp[16], marginTop: sp[6], borderRadius: sp[24], borderWidth: sp[1], paddingHorizontal: sp[18], paddingVertical: sp[14] }, pins: { flexDirection: 'row', gap: sp[10] },
  min: { marginTop: sp[6] }, told: { marginTop: sp[18], marginBottom: sp[14] }, white: { backgroundColor: tint.white },
});
