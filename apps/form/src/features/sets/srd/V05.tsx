// 5. Refined. One letter on Sunday, about the week just done, with one idea and one question. Your answer goes into next week.
// Between Sundays there is nothing to read. From the Sunday paper: it comes on its day, it is finite, and then it is over.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { amount, piece, planMove, pounds, type PieceId, type Topic, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Arrive, Box, Button, Chip, Offline, Page, Sample, Source, T, Tap, Title, Undo, useLook, Words } from './ui';

const ROW = planMove('row');
type Reply = 'slow50' | 'slow55' | 'same';
const REPLIES: Record<Reply, { say: string; plan: string; done: string }> = {
  slow50: { say: 'Yes, and a little lighter', plan: `${amount(ROW)} · 50 lb, down over three counts`, done: 'Changed for Wednesday' },
  slow55: { say: 'Yes, at the same weight', plan: `${amount(ROW)} · 55 lb, down over three counts`, done: 'Changed for Wednesday' },
  same: { say: 'Leave the row as it is', plan: `${amount(ROW)} · ${pounds(ROW)}`, done: 'Nothing changes' },
};
type Letter = { id: PieceId; date: string; opening: readonly string[] };
const LETTER: Letter = { id: 'slow', date: 'Sunday, May 17', opening: ['You trained three times this week. The squat went up to 85 lb on Wednesday, and you stopped with reps to spare.', 'After the row you wrote “rushed” twice. So this Sunday is about the half of a rep that is easy to hurry.'] };
const EARLIER: readonly Letter[] = [
  { id: 'two-left', date: 'May 10', opening: ['You trained twice, and both times the last squat set was the hardest one.', 'This Sunday is about knowing where a set ends.'] },
  { id: 'rest', date: 'May 3', opening: ['You trained three times. The workouts ran a little long, mostly between sets.', 'This Sunday is about the time in between.'] },
];
const SUBJECTS: readonly Topic[] = ['Choosing weights', 'Effort', 'Resting', 'Technique'];
type View_ = 'home' | 'letter' | 'when';
type Start = { view: View_; stopped?: boolean; reply?: Reply; quiet?: boolean; offline?: boolean; off?: boolean; weekday?: boolean };
const STARTS: Record<string, Start> = {
  letter: { view: 'letter' }, answered: { view: 'letter', reply: 'slow50' }, later: { view: 'home', stopped: true }, 'quiet-week': { view: 'home', quiet: true }, offline: { view: 'home', offline: true }, 'no-letters': { view: 'home', off: true }, weekday: { view: 'home', weekday: true, reply: 'slow50' }, when: { view: 'when' },
};
const DAYS = ['Sunday morning', 'Saturday morning', 'Monday morning'] as const;

export function V05({ initial = '', onScreen }: VersionProps) {
  const start: Start = STARTS[initial] ?? { view: 'home' }, [view, setView] = useState(start.view), [letter, setLetter] = useState<Letter>(LETTER), [stopped, setStopped] = useState(!!start.stopped), [read, setRead] = useState(!!start.weekday), [reply, setReply] = useState<Reply | null>(start.reply ?? null), [own, setOwn] = useState<string | null>(null), [next, setNext] = useState<Topic | null>(null), [day, setDay] = useState<string>(DAYS[0]), [off, setOff] = useState(!!start.off);
  const { color } = useLook(), page = useRef<ScrollView | null>(null), mark = useRef(0), high = useRef({ page: 1, seen: 0 });
  useEffect(() => onScreen?.(`${view} ${letter.id}`), [view, letter, onScreen]);
  const open = (l: Letter) => { setLetter(l); setView('letter'); };

  if (view === 'when') return (
    <Page onBack={() => setView('home')} testID="srd-v5-when">
      <Title>When should it come?</Title><T as="body" c="soft" style={s.after}>One letter a week, about the week you had. No reminders if you don’t open it.</T>
      <View style={s.days} accessibilityRole="radiogroup">{DAYS.map((d) => <Chip key={d} on={!off && day === d} onPress={() => { setDay(d); setOff(false); }} style={s.day}>{d}</Chip>)}<Chip on={off} onPress={() => setOff(true)} testID="srd-off" style={s.day}>No letters</Chip></View>
      <T as="body" style={s.after}>{off ? 'No letters will come. The earlier ones stay where they are.' : `The next one comes on ${day}.`}</T>
    </Page>
  );
  if (view === 'home') return (
    <Page testID="srd-v5" tab="today" right={<Words onPress={() => setView('when')} testID="srd-when" c="soft">{off ? 'No letters' : 'When it comes'}</Words>}>
      {start.weekday ? <>
        <T as="body" c="soft">Wednesday</T><Title>Legs and back</Title>
        {reply && reply !== 'same' ? <View style={s.after}><T as="lead">{ROW.name}</T><T as="body" c="accent">{REPLIES[reply].plan}</T><Undo onUndo={() => setReply(null)}>From your answer on Sunday</Undo></View> : <View style={s.after}><T as="lead">{ROW.name}</T><T as="body" c="soft">{REPLIES.same.plan}</T></View>}
        <T as="body" c="soft" style={s.after}>No letter today. The next one comes on Sunday.</T>
      </> : off ? <><T as="body" c="soft">{LETTER.date}</T><Title>No letter today</Title><T as="read" style={s.after}>You asked for none, so there is none.</T><Button tone="quiet" onPress={() => setOff(false)} testID="srd-on" style={s.after}>Start them again</Button></>
        : start.quiet ? <><T as="body" c="soft">{LETTER.date}</T><Title>A quiet week</Title><T as="read" style={s.after}>You didn’t train this week. That happens, and there is nothing to catch up on.</T><T as="read" style={s.after}>There is nothing to read today either. Monday’s workout is there when you want it, and it also comes in a 15-minute version.</T></>
          : <>
            <T as="body" c="soft">{LETTER.date}</T><Title>{read ? 'You have read this week’s letter' : 'Your week, and one idea'}</Title>
            <T as="lead" style={s.after}>{LETTER.opening[0]}</T>
            <View style={s.after}><Sample topic={piece('slow').title} minutes={3} />{start.offline ? <Offline>Offline. It arrived last night and is kept on this phone.</Offline> : null}</View>
            <Button onPress={() => open(LETTER)} testID="srd-open" style={s.after}>{stopped && !read ? 'Go on where you stopped' : read ? 'Open it again' : 'Read the letter'}</Button>
            {next ? <T as="body" c="soft" style={s.after}>{`Next Sunday: ${next.toLowerCase()}.`}</T> : null}
          </>}
      <View style={s.earlier}><T as="body" c="soft">Earlier letters</T>{EARLIER.map((l) => <Tap key={l.id} onPress={() => open(l)} down="quiet" style={s.old} testID={`srd-old-${l.id}`}><T as="read">{piece(l.id).title}</T><T as="note" c="soft">{l.date}</T></Tap>)}</View>
    </Page>
  );

  const p = piece(letter.id), current = letter === LETTER;
  return (
    <Page onBack={() => setView('home')} right={<Words onPress={() => { setStopped(true); setView('home'); }} c="soft" testID="srd-stop">Stop here for now</Words>} testID="srd-v5-letter" scroll={page}>
      <T as="body" c="soft">{letter.date}</T>
      <Title style={s.letterTitle}>{p.title}</Title>
      {letter.opening.map((x) => <T key={x} as="read" style={s.para}>{x}</T>)}
      <View style={[s.break, { backgroundColor: color.accent }]} />
      {p.full.map((x, i) => (
        <View key={i} onLayout={i === 2 ? (e) => { mark.current = e.nativeEvent.layout.y; if (stopped && current) page.current?.scrollTo({ y: Math.max(0, mark.current - sp[24]), animated: false }); } : undefined}>
          {stopped && current && i === 2 ? <T as="note" c="accent" style={s.para}>You stopped here</T> : null}<T as="read" style={s.para}>{x}</T>
        </View>
      ))}
      <Source of={p} />
      <T as="note" c="soft" style={s.after}>Sample article, written for this preview.</T>
      {current ? (
        <View style={s.question}>
          <T as="lead" accessibilityRole="header">Shall we slow the row down on Wednesday?</T>
          {reply ? <Arrive style={s.answer}><T as="strong">{ROW.name}</T><T as="body" c="accent">{REPLIES[reply].plan}</T><Undo onUndo={() => setReply(null)}>{REPLIES[reply].done}</Undo></Arrive>
            : own ? <Undo onUndo={() => setOwn(null)} word="Take back">{`Coach will answer: “${own}”`}</Undo>
              : <>{(Object.keys(REPLIES) as Reply[]).map((r) => <Tap key={r} onPress={() => setReply(r)} fill="quiet" style={s.reply} testID={`srd-reply-${r}`}><T as="body">{REPLIES[r].say}</T></Tap>)}<Box onSend={setOwn} prompt="Or answer in your own words" testID="srd-own" /></>}
          {reply || own ? <Arrive style={s.answer}>
            <T as="body" style={s.after}>What should next Sunday be about?</T>
            <View style={s.subjects}>{SUBJECTS.map((x) => <Chip key={x} on={next === x} onPress={() => setNext(next === x ? null : x)} testID={`srd-next-${x}`}>{x}</Chip>)}</View>
            <T as="note" c="soft">{next ? `Next Sunday: ${next.toLowerCase()}.` : 'Leave it open and the week decides.'}</T>
            <Button onPress={() => { setRead(true); setStopped(false); setView('home'); }} testID="srd-done">Until next Sunday</Button>
          </Arrive> : null}
        </View>
      ) : <Button tone="quiet" onPress={() => setView('home')} style={s.after}>Back to this week</Button>}
    </Page>
  );
}
const s = StyleSheet.create({
  after: { marginTop: sp[14], gap: sp[6] }, days: { gap: sp[8], marginTop: sp[20] }, day: { alignItems: 'flex-start' }, earlier: { marginTop: sp[40], gap: sp[4] }, old: { marginHorizontal: -sp[12], paddingHorizontal: sp[12], paddingVertical: sp[8] },
  letterTitle: { marginTop: sp[4], marginBottom: sp[8] }, para: { marginTop: sp[12] }, break: { width: sp[40], height: k.stroke, marginTop: sp[24], marginBottom: sp[8] },
  question: { marginTop: sp[32], gap: sp[10] }, reply: { paddingHorizontal: sp[18], paddingVertical: sp[12] }, answer: { gap: sp[8] }, subjects: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] },
});
