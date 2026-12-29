// 4. Standard: tell Coach, like ringing in sick to someone sensible. The person uses their own words; Coach repeats what it
// understood, changes the plan pinned above the conversation, and picks the thread up again on the day it said it would.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { careFor, minutesAt, planFor, plannedWeek, saidFor, understand, wayBack, weekOf, whyFor, wordFor, type Plan, type Reason, type Sign } from './data';
import { Btn, CarePage, Chip, Enter, Page, Press, Row, s, Say, T, useGlide, useLook } from './kit';

type Line = { from: 'me' | 'coach' | 'day'; text: string; undo?: boolean };
type Ask = 'open' | 'signs' | 'next' | 'argue' | 'still' | 'serious' | 'done' | 'waiting';
type Chat = { lines: Line[]; ask: Ask; plan: Plan; reason: Reason | null };
const HELLO: Line = { from: 'coach', text: 'Tell me how you are, if you’d like to. I only change your plan when you do.' };
const EMPTY: Chat = { lines: [HELLO], ask: 'open', plan: plannedWeek, reason: null };
const chipsFor: Record<Ask, string[]> = {
  open: ['I slept badly', 'I have a cold', 'I’m worn out', 'I’d rather not say'],
  signs: ['None of those', 'I have a fever', 'Chest pain', 'I’m short of breath'],
  next: ['Thanks, that’s right', 'I want to train anyway', 'Rest instead'],
  argue: ['Ten easy minutes', 'The lighter one', 'No, rest then'],
  still: ['Still ill', 'I’m better', 'It got serious'], serious: ['My doctor says yes', 'Not yet'], done: ['Change something'], waiting: ['Go to Saturday'],
};

export function V4({ state }: { state: string }) {
  const [chat, setChat] = useState<Chat>(() => seed(state)), [past, setPast] = useState<Chat[]>([]), [care, setCare] = useState<Sign[]>(state === 'care' ? ['fever'] : []), [today, setToday] = useState(state === 'today');
  const look = useLook(), scroll = useRef<ScrollView>(null);
  useEffect(() => { const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 60); return () => clearTimeout(id); }, [chat]);
  const go = (me: string | null, coach: string[], patch: Partial<Chat>) => { setPast((p) => [...p, chat]); setChat({ ...chat, ...patch, lines: [...chat.lines, ...(me ? [{ from: 'me', text: me } as Line] : []), ...coach.map((text, i) => ({ from: 'coach', text, undo: !!patch.plan && i === 0 }) as Line)] }); };
  const undo = () => { const last = past[past.length - 1]; if (last) { setChat({ ...last, lines: [...last.lines, { from: 'coach', text: 'Put back as it was.' }] }); setPast(past.slice(0, -1)); } };
  const adjust = (me: string, reason: Reason) => go(me, [`I heard ${saidFor[reason]}. ${whyFor(reason)}`, 'Does that sound right?'], { plan: planFor(reason), reason, ask: 'next' });

  const hear = (text: string) => {
    const { signs, reason } = understand(text), t = text.toLowerCase();
    if (signs.length) { go(text, [careFor(signs)!.title + '. I’ve put workouts away.'], { plan: planFor('ill'), reason: 'ill', ask: 'waiting' }); setCare(signs); return; }
    if (chat.ask === 'signs' && /none|\bno\b/.test(t)) return go(text, [`I heard you have a cold. ${whyFor('ill')}`, 'I’ll ask how you are on Saturday, once.'], { plan: planFor('ill'), reason: 'ill', ask: 'next' });
    if (/thanks|that’s right|that's right/.test(t)) return go(text, [chat.reason === 'ill' ? 'Rest well. Nothing to do until Saturday.' : 'Good. Today shows the change, and you can undo it there too.'], { ask: chat.reason === 'ill' ? 'waiting' : 'done' });
    if (/anyway|train/.test(t)) return go(text, ['It’s your call. With no fever and nothing in your chest, something smaller is the sensible size. Stop if you feel worse than when you began.'], { ask: 'argue' });
    if (/ten easy/.test(t)) return go(text, ['Ten easy minutes today, no weights. The rest stays as we said.'], { plan: { ...chat.plan, today: 'easy' }, ask: 'done' });
    if (/lighter/.test(t)) return go(text, ['Done. 24 minutes with lighter weights.'], { plan: { ...chat.plan, today: 'lighter' }, ask: 'done' });
    if (/rest/.test(t)) return go(text, ['Rest today. There’s nothing to make up.'], { plan: { ...chat.plan, today: 'rest' }, ask: chat.reason === 'ill' ? 'waiting' : 'done' });
    if (/rather not say/.test(t)) return go(text, ['That’s fine, no reason needed. I’ve made today a rest day and Saturday short.', 'Does that suit you?'], { plan: planFor('life'), reason: 'life', ask: 'next' });
    if (/saturday/.test(t) && chat.ask === 'waiting') return setChat({ ...chat, ask: 'still', lines: [...chat.lines, { from: 'day', text: 'Saturday 16 January' }, { from: 'coach', text: 'You had a cold on Thursday. How is it today?' }] });
    if (chat.ask === 'still' && /still/.test(t)) return go(text, ['Then workouts stay put away, and I won’t ask again. Write when you’re better.'], { ask: 'still' });
    if (/serious/.test(t)) return go(text, ['I’m sorry. Please ask your doctor before you train again. Workouts stay away until you tell me they’ve agreed.'], { ask: 'serious' });
    if (/not yet/.test(t)) return go(text, ['No hurry. I’ll be here.'], { ask: 'serious' });
    if (/doctor says yes/.test(t) || (chat.ask === 'still' && reason === 'fine')) { const way = wayBack(5); return go(text, [`Good to hear. The first one back is ${way[0].minutes} minutes with lighter weights, on Monday.`, `Your usual weights return over the next ${way.length - 1} workouts. Would you rather have your original plan?`], { plan: { today: 'rest', saturday: 'rest', monday: 'lighter' }, ask: 'done' }); }
    if (/change something/.test(t)) return go(text, ['Of course. What’s different?'], { ask: 'open' });
    if (/original/.test(t)) return go(text, ['Your original plan is back from Monday.'], { plan: { ...chat.plan, monday: 'planned' }, ask: 'done' });
    if (reason === 'ill') return go(text, ['Sorry to hear it. Do you have a fever, chest pain, or trouble breathing, or have you fainted?'], { ask: 'signs' });
    if (reason) return adjust(text, reason);
    return go(text, ['I didn’t catch how you’re feeling. Is it close to one of these?'], { ask: 'open' });
  };

  if (care.length) return <CarePage reported={care} onMistake={() => { setCare([]); undo(); }} onDone={() => setCare([])} />;
  if (today) return <Today chat={chat} onCoach={() => setToday(false)} onUndo={past.length ? undo : undefined} />;
  return (
    <Page name={chat.ask === 'still' ? 'Coach, on Saturday' : chat.reason ? 'Coach changed the plan' : 'Coach'} tab="coach" onTab={(id) => id === 'today' && setToday(true)} still
      head={<Pinned plan={chat.plan} onOpen={() => setToday(true)} />}
      foot={<View style={s.gap8}>{chat.ask === 'open' ? <Row wrap gap={8}>{chipsFor.open.map((c) => <Chip key={c} label={c} onPress={() => hear(c)} testID={`c-${c.toLowerCase().replace(/[^a-z]+/g, '-')}`} />)}</Row> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips} style={st.chipRow}>{chipsFor[chat.ask].map((c) => <Chip key={c} label={c} onPress={() => hear(c)} testID={`c-${c.toLowerCase().replace(/[^a-z]+/g, '-')}`} />)}</ScrollView>}<Say placeholder="Tell Coach how you are" onSend={hear} testID="typed" /></View>}>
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
  const look = useLook(), glide = useGlide(), week = weekOf(plan), days = [week[3], week[5]], monday = { day: 'Mon', minutes: plan.monday === 'lighter' ? 24 : 39 };
  return (
    <Press onPress={onOpen} testID="pinned" label="Your plan now. Open Today" style={[st.pinned, { backgroundColor: look.card, borderColor: look.faint }]}>
      <View style={st.pins}>
        {[...days, monday].map((d, i) => (
          <View key={i} style={s.fill}>
            <T r="smallStrong" color={look.soft} most={1.4}>{i === 0 ? 'Today' : d.day === 'Mon' ? 'Monday' : 'Saturday'}</T>
            <View key={d.minutes} style={glide('opacity')}><Enter from={6}><T r="head" most={1.2} live>{d.minutes ? `${d.minutes} min` : 'Rest'}</T></Enter></View>
          </View>
        ))}
      </View>
    </Press>
  );
}
function Today({ chat, onCoach, onUndo }: { chat: Chat; onCoach: () => void; onUndo?: () => void }) {
  const look = useLook(), level = chat.plan.today;
  return (
    <Page name="Today, after telling Coach" tab="today" onTab={(id) => id === 'coach' && onCoach()} color={level === 'rest' ? look.quiet : undefined} foot={level === 'rest' ? undefined : <Btn label="Start" testID="start" />}>
      <T r="small" color={look.soft}>Thursday 14 January</T><T r="title" header>{level === 'rest' ? 'Rest today' : level === 'easy' ? 'Ten easy minutes' : 'Full-body strength'}</T>
      {level === 'rest' ? null : <T style={st.min}>{`${minutesAt(level)} minutes`}</T>}
      <View style={st.told}><T>{chat.reason ? `You told Coach: ${wordFor[chat.reason].replace(/^I’m|^I /, (x) => x.toLowerCase().replace('i', 'I'))}. ${whyFor(chat.reason)}` : 'Not feeling right? Tell Coach in your own words.'}</T></View>
      <Row wrap>{onUndo ? <Chip label="Undo" onPress={onUndo} style={level === 'rest' ? st.white : null} /> : null}<Chip label={chat.reason ? 'Back to Coach' : 'Tell Coach'} onPress={onCoach} testID="to-coach" style={level === 'rest' ? st.white : null} /></Row>
    </Page>
  );
}
function seed(state: string): Chat {
  if (state === 'adjusted') return { plan: planFor('sleep'), reason: 'sleep', ask: 'next', lines: [HELLO, { from: 'me', text: 'I slept badly' }, { from: 'coach', text: `I heard you slept badly. ${whyFor('sleep')}`, undo: true }, { from: 'coach', text: 'Does that sound right?' }] };
  if (state === 'ill' || state === 'today') return { plan: planFor('ill'), reason: 'ill', ask: 'waiting', lines: [HELLO, { from: 'me', text: 'I have a cold' }, { from: 'coach', text: `I heard you have a cold. ${whyFor('ill')}` }, { from: 'coach', text: 'I’ll ask how you are on Saturday, once.' }] };
  if (state === 'back') return { plan: planFor('ill'), reason: 'ill', ask: 'still', lines: [{ from: 'day', text: 'Thursday 14 January' }, { from: 'me', text: 'I have a cold' }, { from: 'coach', text: whyFor('ill') }, { from: 'day', text: 'Saturday 16 January' }, { from: 'coach', text: 'You had a cold on Thursday. How is it today?' }] };
  if (state === 'lost') return { ...EMPTY, lines: [HELLO, { from: 'me', text: 'Bit meh' }, { from: 'coach', text: 'I didn’t catch how you’re feeling. Is it close to one of these?' }] };
  return EMPTY;
}

const st = StyleSheet.create({
  talk: { paddingHorizontal: 24, paddingTop: 18, paddingBottom: 12, gap: 10, flexGrow: 1 }, bubble: { borderRadius: 24, paddingHorizontal: 18, paddingVertical: 13, maxWidth: '88%' }, mine: { alignSelf: 'flex-end', borderBottomRightRadius: 6 }, coach: { alignSelf: 'flex-start', borderBottomLeftRadius: 6 },
  date: { marginTop: 14 }, undo: { alignItems: 'flex-start' }, chips: { gap: 8, paddingRight: 24 }, chipRow: { marginRight: -24, flexGrow: 0 }, pinned: { marginHorizontal: 16, marginTop: 6, borderRadius: 24, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 14 }, pins: { flexDirection: 'row', gap: 10 },
  min: { marginTop: 6 }, told: { marginTop: 18, marginBottom: 14 }, white: { backgroundColor: '#ffffff' },
});
