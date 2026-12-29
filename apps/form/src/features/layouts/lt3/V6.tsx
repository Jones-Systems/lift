// 6. A conversation. The coach opens the day; you answer by tapping or writing, and the plan changes in the thread. New
// here: a short check on how your body feels, which swaps movements that load a sore spot.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { clock, fullName, SNACK, TODAY, weight, type Length } from './data';
import { Ask, Btn, Enter, Fill, IconBtn, k, Leave, LogBtn, LogSteps, Month, Note, Row, T, useEnv, useSnack, useWork, WeekRow } from './kit';
import { list, useLead } from './lead';
import { c, gutter, r } from './look';
import { Bubble, Felt, Figure, MoveLine, Screen, useFinish } from './parts';
import { useToday } from './state';

type Said = { who: 'you' | 'coach'; text: string };
type Topic = 'open' | 'sore' | 'short' | 'day';
/** The thread outlives a workout, so coming back finds it where it was. */
let thread: { key: string; said: Said[] } = { key: '', said: [] };
export function V6() { const { s } = useToday(); return s.view === 'workout' ? <Work /> : s.view === 'snack' ? <Snack /> : s.view === 'finish' ? <Finish /> : <Talk />; }

function useEnd(on: unknown) { const { calm } = useEnv(), ref = useRef<ScrollView | null>(null); useEffect(() => { if (on === '') return undefined; const id = setTimeout(() => ref.current?.scrollToEnd({ animated: !calm }), 60); return () => clearTimeout(id); }, [on, calm]); return ref; }
const opening = (kind: string, title: string): string => ({ workout: 'Good morning. Here is today. Does it suit you?', missed: `${title}. Shall we do it today?`, rest: 'Good morning. Today is for resting.', later: 'This is the plan for that day.', done: 'That is today done. Well worked.', open: 'You have a workout open. Ready to carry on?', past: 'Nothing was planned that day.' }[kind] ?? '');

function Talk() {
  const { s, act, day, moves } = useToday(), lead = useLead(true), { scale, short } = useEnv(), key = `${s.scenario}-${s.selected}`, [said, setSaid] = useState<Said[]>(thread.key === key ? thread.said : []), [topic, setTopic] = useState<Topic>('open'), [month, setMonth] = useState(false);
  const plan = lead.kind === 'workout' || lead.kind === 'later', first = s.scenario === 'first';
  useEffect(() => { if (thread.key !== key) { setSaid([]); setTopic('open'); } }, [key]);
  useEffect(() => { thread = { key, said }; }, [key, said]);
  const say = (you: string, coach: string, next: Topic = 'open') => { setSaid((v) => [...v, { who: 'you', text: you }, { who: 'coach', text: coach }]); setTopic(next); };
  const shorten = (length: Length, you = `${length} minutes`) => { act({ type: 'length', length }); say(you, length === 35 ? 'All five movements, then.' : length === 20 ? 'Squat, press and row stay, with fewer sets.' : 'Two movements, two sets each. That still counts.'); };
  const sore = (part: string | null, you = part ?? 'All fine') => { act({ type: 'sore', part }); say(you, part ? `I have swapped what loads your ${part.toLowerCase()}. If it hurts, stop and tell me.` : 'Good. The plan stays as it was.'); };
  const shift = (to: number) => { act({ type: 'move', from: day.date, to }); thread = { key: `${s.scenario}-${to}`, said: [] }; };
  const answers = !plan ? [...(lead.main ? [lead.main] : []), ...lead.others]
    : topic === 'sore' ? ['Knees', 'Back', 'Shoulders'].map((p) => ({ label: p, run: () => sore(p) })).concat([{ label: 'All fine', run: () => sore(null) }])
    : topic === 'short' ? ([10, 20, 35] as Length[]).filter((n) => n !== day.length).map((n) => ({ label: `${n} minutes`, run: () => shorten(n) }))
    : topic === 'day' ? [{ label: day.date === TODAY ? 'Tomorrow' : 'Today', run: () => shift(day.date === TODAY ? TODAY + 1 : TODAY) }, { label: 'Rest instead', run: () => act({ type: 'rest-day' }) }, { label: 'Keep it', run: () => setTopic('open') }]
    : [{ label: day.length === 35 ? 'Less time' : 'Other length', run: () => say('I have a different amount of time', 'How long do you have?', 'short') }, { label: 'Something is sore', run: () => say('Something is sore', 'Where do you feel it?', 'sore') }, { label: 'Another day', run: () => say('Not today', 'When would you like it?', 'day') }, { label: '4-minute snack', run: () => act({ type: 'snack' }) }];
  const write = (text: string) => { const t = text.toLowerCase(), part = /knee/.test(t) ? 'Knees' : /back/.test(t) ? 'Back' : /shoulder/.test(t) ? 'Shoulders' : null;
    if (plan && part) sore(part, text); else if (plan && /10|ten/.test(t)) shorten(10, text); else if (plan && /short|less|time|20|twenty/.test(t)) shorten(20, text); else if (/snack/.test(t)) act({ type: 'snack' }); else say(text, 'I can change the length, work round a sore spot, or move the day. Which would help?'); };
  const end = useEnd(said.length ? `${said.length}-${topic}` : '');
  return (
    <Screen>
      <Row style={{ paddingHorizontal: gutter, justifyContent: 'space-between' }}><T strong v="lead">{day.date === TODAY ? 'Today' : fullName(day.date)}</T><IconBtn testID="lt3-month" tone="clear" icon={month ? 'x' : 'calendar-days'} label={month ? 'Close the month' : 'Open the month'} onPress={() => setMonth(!month)} /></Row>
      {month ? <Enter y={-10} style={{ paddingHorizontal: 12 }}><Month high={44} onPick={(d) => { act({ type: 'select', date: d }); setMonth(false); }} /></Enter> : <WeekRow style={{ paddingHorizontal: 12 }} />}
      <ScrollView ref={end} style={k.fill} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 14, paddingBottom: 14, gap: 14, flexGrow: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <T v={said.length || short ? 'lead' : 'head'} display={!said.length} header>{first && !s.session && lead.kind === 'workout' ? 'Good morning. Nothing is recorded yet, so here is a gentle first workout.' : opening(lead.kind, lead.title)}</T>
        {said.map((m, i) => <Bubble key={i} who={m.who}>{m.text}</Bubble>)}
        {plan ? <Enter key={`${day.length}-${s.sore}-${day.date}`} style={{ gap: 6, backgroundColor: c.mint, borderRadius: r.big, borderTopLeftRadius: 8, padding: short ? 14 : 18 }}><T v="lead" strong>{lead.title}</T><T soft>{lead.line}</T><Note at={['day', 'length', 'body', 'time']} />{short ? <T>{list(moves)}</T> : <View>{moves.map((m) => <MoveLine key={m.id} m={m} length={day.length} />)}</View>}{lead.main ? <Btn testID={`lt3-${lead.main.id}`} onPress={lead.main.run} style={{ marginTop: 6 }}>{lead.main.label}</Btn> : null}</Enter>
          : <Enter style={{ gap: 4 }}><T>{lead.line}</T><Note at={['day', 'length', 'body', 'time']} />{lead.kind === 'rest' || lead.kind === 'done' ? <Figure move={SNACK[0].id} style={{ height: 230 }} /> : null}</Enter>}
        {scale > 1.3 ? <Ask answers={answers} onSend={write} /> : null}
      </ScrollView>
      {scale > 1.3 ? null : <Ask line={short} answers={answers} onSend={write} style={{ paddingHorizontal: 14, paddingBottom: 6 }} />}
    </Screen>
  );
}
function Work() {
  const w = useWork(), { s } = useToday(), end = useEnd(`${w?.x.logged.length}-${w?.x.move}`), { short, big } = useEnv(), [asked, setAsked] = useState(-1); if (!w) return null; const { x, m, act } = w, last = x.logged[x.logged.length - 1];
  const felt = (by: number) => { setAsked(x.logged.length); if (by) act({ type: 'kg', by }); };
  return (
    <Screen>
      <Row style={{ paddingHorizontal: 14 }} gap={8}><Leave /><Fill><T soft center>{`${x.move + 1} of ${x.moves.length}, ${clock(x.seconds)}`}</T></Fill><Btn testID="lt3-finish" tone="text" onPress={() => act({ type: 'finish' })}>Finish</Btn></Row>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <ScrollView ref={end} style={{ flex: 4 }} contentContainerStyle={{ paddingLeft: gutter, paddingVertical: 10, gap: 12, flexGrow: 1, justifyContent: 'flex-end' }} showsVerticalScrollIndicator={false}>
          {x.logged.slice(0, s.note?.place === 'set' ? -1 : undefined).map((l, i) => <Bubble key={i} who="you">{`${l.move === x.move ? `Set ${l.set}` : `${x.moves[l.move].name} ${l.set}`}: ${l.reps}, ${weight(l.kg)}`}</Bubble>)}
          {s.note?.place === 'set' ? <Note at="set" /> : null}
          <Enter key={`${x.move}-${w.resting}`} y={8} style={{ gap: 4 }}><T v="head" display header>{m.name}</T><T v="lead">{m.cue}</T>{big ? null : <T soft>{m.more}</T>}</Enter>
        </ScrollView>
        <Figure move={m.id} style={{ flex: 3 }} />
      </View>
      <View style={{ paddingHorizontal: gutter, gap: short ? 6 : 10 }}>
        <View style={{ minHeight: 92, justifyContent: 'flex-end', gap: 6 }}>{w.resting && last && asked !== x.logged.length && x.move === last.move ? <><T>How was that set?</T><Row gap={8}>{([['Easy', 1], ['Right', 0], ['Hard', -1]] as const).map(([label, by]) => <Btn key={label} testID={`lt3-felt-${label.toLowerCase()}`} small tone="quiet" onPress={() => felt(by)} style={{ flex: 1, paddingHorizontal: 6 }}>{label}</Btn>)}</Row></> : <T soft>{w.resting && asked === x.logged.length ? `Noted. ${x.reps} reps, ${weight(x.kg)} next.` : w.aim}</T>}</View>
        <T strong v="lead" live>{w.line}</T><Row gap={14}><LogSteps /></Row><LogBtn />
      </View>
    </Screen>
  );
}
function Snack() {
  const n = useSnack(); if (!n) return null;
  return <Screen><Row style={{ paddingHorizontal: 14 }}><IconBtn testID="lt3-snack-stop" icon="x" label="Stop the snack" onPress={() => n.act({ type: 'snack-stop' })} /></Row><Figure move={n.move.id} style={{ flex: 1 }} />
    <View style={{ paddingHorizontal: gutter, gap: 12 }}><Enter key={n.part} style={{ gap: 4 }}><T soft>{n.part ? (n.last ? 'Last one.' : 'Good. Now this one.') : 'Four minutes. Start with this.'}</T><T v="title" display header>{n.move.name}</T><T v="lead">{n.move.cue}</T></Enter><Row style={{ justifyContent: 'space-between' }}><T v="head">{clock(n.left)}</T><Btn testID="lt3-snack-pause" tone="text" onPress={() => n.act({ type: 'snack-pause' })}>{n.paused ? 'Carry on' : 'Pause'}</Btn></Row><Btn testID="lt3-snack-next" onPress={n.next}>{n.last ? 'That was the last one' : 'Done, what is next?'}</Btn></View></Screen>;
}
function Finish() {
  const f = useFinish(), { s } = useToday();
  return <Screen><View style={{ flex: 1, paddingHorizontal: gutter, justifyContent: 'flex-end', gap: 16, paddingBottom: 20 }}><T v="title" display header>{f.title}</T><T v="lead">{`${f.line}. ${s.scenario === 'first' ? 'That is your first one recorded.' : 'It is in your calendar.'}`}</T>{f.sets ? <Felt /> : null}<T soft>{f.next}</T></View><View style={{ paddingHorizontal: gutter }}><Btn testID="lt3-close" onPress={f.close}>Back to today</Btn></View></Screen>;
}
